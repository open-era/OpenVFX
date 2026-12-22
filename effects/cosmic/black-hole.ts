import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import {
  blackHoleCore, blackHoleDisc, blackHoleLens, blackHolePhoton, blackHoleRings,
} from '../../shapes/black-hole.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'radius' | 'pull' | 'spin' | 'hole' | 'discTilt' | 'photonRing' | 'arms' | 'dust' | 'stars';

// Two seconds: a whole number of drawings in the stepped themes (30 at 15 fps toon, 24 at 12 fps pixel).
const PERIOD = 2;
// Opening tear duration; standing layers start here, past `attack`, so flat themes never draw half-faded shapes.
const OPEN = 0.35;
// Release after stop(): accretion disc spins down and collapses, event horizon shrinks to a point, then pops.
const RELEASE = 0.75;
// Fraction of the release when the disc finishes spinning down and the shrunk singularity pops.
const SPIN_STOP = 0.66;
const POP_FRAC = 0.64;
const POP_AT = RELEASE * POP_FRAC;
const POP_DUR = RELEASE * 0.33;
// Tilt angle of the flat accretion disc plane, in radians: a slight diagonal makes the 3D wrap unmistakable.
const DISC_ANGLE = -0.24;
// Inner/outer shape fractions inside their quads, leaving margin so no halo clips a quad border.
const CORE_R = 0.72;
const PHOTON_R = 0.56;
const DISC_OUT = 0.84;
const LENS_OUT = 0.82;

/**
 * Counter-turn curve for `close.p.turn` (the standing layer keeps `turn: 1`). Cancels the loop's ongoing spin
 * smoothly from full speed at e = 0 down to dead still by e = SPIN_STOP, with zero kink at stop().
 */
function spinDown(spin: number): (e: number) => number {
  const rate = spin * (RELEASE / PERIOD);
  return (e) => {
    if (e <= SPIN_STOP) return 1 - rate * ((0.5 * e * e) / SPIN_STOP);
    return 1 - rate * (0.5 * SPIN_STOP + (e - SPIN_STOP));
  };
}

/** Event horizon shrinks smoothly to a tiny pinpoint by POP_FRAC, then vanishes as the pop fires. */
function horizonClose(e: number): number {
  if (e < POP_FRAC) return Math.max(0.06, 1 - 0.94 * ease.in(e / POP_FRAC));
  if (e < POP_FRAC + 0.04) return 0.06 * (1 - (e - POP_FRAC) / 0.04);
  return 0;
}

/** Accretion disc pulls inward and vanishes cleanly as it finishes spinning down. */
function discClose(e: number): number {
  if (e >= SPIN_STOP) return 0;
  return 1 - ease.inCubic(e / SPIN_STOP);
}

/** Both full and reduced-motion versions share one builder. `calm` holds the swirl still and slows inward drift. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const pull = fx.p.pull;
  const k = Math.sqrt(fx.intensity);
  const spin = calm ? 0 : Math.round(fx.p.spin);
  const spinDir = fx.p.spin < 0 ? -1 : 1;
  const arms = Math.round(fx.p.arms);
  const flat = fx.p.discTilt;
  const soft = fx.look.edge > 0.2;
  const flatTheme = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const phase = fx.rand.next();

  // Physical radii in effect units.
  const H = R * fx.p.hole;
  const D = R * 1.48;
  const coreQuad = H / CORE_R;
  const photonQuad = H / PHOTON_R;
  const discQuad = D / DISC_OUT;
  const discInner = Math.min(0.68, (H * 0.96) / discQuad);
  const lensR = R * (1.35 + 0.35 * pull);
  const lensQuad = lensR / LENS_OUT;
  const pullReach = R * (1.35 + 0.65 * pull);

  // Photon ring thickness scales gently with chunk so flat/pixel themes keep an unbroken glowing rim.
  const photonW = (soft ? 0.026 : 0.034 * Math.sqrt(chunk)) * fx.p.photonRing;

  // Shared shader parameters for the accretion disc and photon ring.
  const discParams = {
    inner: discInner, outer: DISC_OUT, flat, tilt: DISC_ANGLE, arms,
    twist: 5.5 + 1.5 * pull, phase,
  };
  const photonParams = {
    radius: PHOTON_R, width: photonW, arch: 0.7, tilt: DISC_ANGLE, phase,
  };

  // Opening curves: the singularity tears open and arrives at exact angle 0 and full angular speed at OPEN.
  const introTurn = (u: number): number => spin * (u - 1) * (OPEN / PERIOD) - (calm ? 0 : 0.25 * spinDir * (1 - u) ** 2);
  const introGrow = (u: number): number => 0.24 + 0.76 * ease.outBack(u);
  const introDiscGrow = (u: number): number => 0.25 + 0.75 * ease.outCubic(u);
  const slowDown = spinDown(spin);

  // ---- 1. Gravitational lensing warp (and faint Einstein rings fallback when no scene image is passed)
  const discCos = Math.cos(-DISC_ANGLE);
  const discSin = Math.sin(-DISC_ANGLE);
  const lensFallbackSpec = {
    name: 'lensing', at: OPEN, facing: 'upright' as const, pos: [0, 0, -0.04 * R] as const, size: lensQuad, color: 'secondary' as const, color2: 'primary' as const,
    glow: soft ? 0.5 : 0, alpha: soft ? 0.36 : pixel ? 0.65 : 0.45,
    p: { outer: LENS_OUT, inner: 0.6, width: soft ? 0.011 : 0.014 * Math.sqrt(chunk), pulse: calm ? 0 : 0.022, tilt: DISC_ANGLE },
    close: { size: keys([0, 1], [0.58, 0]) },
  };
  fx.post(blackHoleLens, {
    name: 'lensing', at: OPEN, anchored: true,
    p: {
      radius: R * (0.95 + 0.32 * pull),
      strength: R * (0.16 + 0.18 * pull),
      swirl: calm ? 0 : 0.22 * spinDir,
    },
    close: { alpha: keys([0, 1], [0.62, 0]) },
    fallback: { shape: blackHoleRings, spec: lensFallbackSpec },
  });

  // ---- 2. Opening tear (loop: false, hands off seamlessly at OPEN)
  fx.shape(blackHoleDisc, {
    name: 'accretion', loop: false, dur: OPEN, facing: 'upright', pos: [0, 0], size: (u) => u >= 1 - 1e-8 ? 0 : discQuad * introDiscGrow(u),
    color: 'primary', color2: fx.recoloured('accretion') ? 'accent' : 'core', color3: 'secondary', glow: soft ? 0.72 : 0.15,
    alpha: fade(0.14, 0), p: { ...discParams, spin: 0, turn: introTurn, side: -1 },
  });
  fx.shape(blackHoleCore, {
    name: 'horizon', loop: false, dur: OPEN, facing: 'camera', pos: [0, 0, 0], size: (u) => u >= 1 - 1e-8 ? 0 : coreQuad * introGrow(u),
    color: 'primary', color2: 'secondary', color3: 'dark', glow: 0,
    p: { radius: CORE_R },
  });
  fx.shape(blackHolePhoton, {
    name: 'horizon', loop: false, dur: OPEN, facing: 'camera', pos: [0, 0, 0.0015 * R], size: (u) => u >= 1 - 1e-8 ? 0 : photonQuad * introGrow(u),
    color: fx.recoloured('horizon') ? 'accent' : 'primary', color2: 'core', glow: soft ? 0.92 : 0.2,
    p: { ...photonParams, spin: 0, turn: introTurn },
  });
  fx.shape(blackHoleDisc, {
    name: 'accretion', loop: false, dur: OPEN, facing: 'upright', pos: [0, 0], size: (u) => u >= 1 - 1e-8 ? 0 : discQuad * introDiscGrow(u),
    color: fx.recoloured('accretion') ? 'accent' : 'primary', color2: 'core', color3: 'secondary', glow: soft ? 0.78 : 0.15,
    alpha: fade(0.14, 0), p: { ...discParams, spin: 0, turn: introTurn, side: 1 },
  });
  if (soft) {
    fx.shape(ring, {
      name: 'pop', loop: false, dur: 0.28, facing: 'upright', pos: [0, 0, 0.01 * R], size: R * 1.15, color: 'primary', color2: 'core',
      alpha: fall(0.2, ease.out), glow: 0.85,
      p: { radius: ramp(0.76, 0.24, ease.inCubic), width: ramp(0.08, 0.02, ease.out), bloom: 0.7 },
    });
  } else {
    fx.shape(solidRing, {
      name: 'pop', loop: false, dur: 0.26, facing: 'upright', pos: [0, 0, 0.01 * R], size: R * 1.1, color: 'primary', color2: 'core', glow: 0,
      p: { radius: ramp(0.78, 0.26, ease.inCubic), width: ramp(0.1, 0) },
    });
  }

  // ---- 3. Standing black hole: back accretion disc -> dark event horizon -> photon ring -> front accretion disc
  fx.shape(blackHoleDisc, {
    name: 'accretion', at: OPEN, facing: 'upright', pos: [0, 0], size: discQuad,
    color: 'primary', color2: fx.recoloured('accretion') ? 'accent' : 'core', color3: 'secondary', glow: soft ? 0.72 : 0.15,
    p: { ...discParams, spin, turn: 1, side: -1 },
    close: { size: discClose, p: { turn: slowDown } },
  });
  fx.shape(blackHoleCore, {
    name: 'horizon', at: OPEN, facing: 'camera', pos: [0, 0, 0], size: coreQuad,
    color: 'primary', color2: 'secondary', color3: 'dark', glow: 0,
    p: { radius: CORE_R },
    close: { size: horizonClose },
  });
  fx.shape(blackHolePhoton, {
    name: 'horizon', at: OPEN, facing: 'camera', pos: [0, 0, 0.0015 * R], size: photonQuad,
    color: fx.recoloured('horizon') ? 'accent' : 'primary', color2: 'core', glow: soft ? 0.92 : 0.2,
    p: { ...photonParams, spin, turn: 1 },
    close: { size: horizonClose, p: { turn: slowDown, width: keys([0, 1], [0.55, 1.8], [POP_FRAC, 2.2]) } },
  });
  fx.shape(blackHoleDisc, {
    name: 'accretion', at: OPEN, facing: 'upright', pos: [0, 0], size: discQuad,
    color: fx.recoloured('accretion') ? 'accent' : 'primary', color2: 'core', color3: 'secondary', glow: soft ? 0.78 : 0.15,
    p: { ...discParams, spin, turn: 1, side: 1 },
    close: { size: discClose, p: { turn: slowDown } },
  });

  // ---- 4. Infalling streaks of dust and stars pulled from all sides along curving paths, stretching as they fall
  const pullPow = 1.25 + 0.5 * pull;
  const drain = (u: number): number => u ** pullPow;
  const baseOmega = calm ? 0 : ((TAU * (spin === 0 ? spinDir * 0.5 : spin)) / PERIOD) * (0.7 + 0.3 * pull);
  const dustRate = fx.p.dust * fx.intensity;
  const starRate = fx.p.stars * fx.intensity;

  /**
   * Aligns each infalling particle with the tangent of its curving inward spiral,
   * tidal spaghettification (stretching longer as it accelerates inward), and clean disappearance at the horizon.
   */
  const infall = (omegaScale: number, stretchGain: number): ((p: Particle) => void) => (p) => {
    const r = Math.hypot(p.x, p.y);
    const a = Math.atan2(p.y, p.x);
    const u = p.u;
    const rem = Math.max(1 - drain(u), 0.04);
    const r0 = r / rem;
    const dr = (-r0 * pullPow * Math.max(u, 0.02) ** (pullPow - 1)) / Math.max(p.life, 0.1);
    const vt = r * baseOmega * omegaScale;
    const vx = dr * Math.cos(a) - vt * Math.sin(a);
    const vy = dr * Math.sin(a) + vt * Math.cos(a);
    p.rot = Math.atan2(vy, vx);
    // Stretch dramatically as tidal acceleration climbs; keep flat/pixel streaks bold and unbroken.
    const gain = soft ? stretchGain : pixel ? stretchGain * 0.42 : stretchGain * 0.6;
    const stretch = 1 + gain * (0.45 + 0.55 * pull) * u * u;
    p.aspect = Math.min(p.aspect * stretch, soft ? 9.5 : pixel ? 3.5 : 5.2);
    // Vanish cleanly as the particle crosses the event horizon so nothing paints dots on top of the black void.
    const swallow = Math.max(0, Math.min(1, (r - H * 0.85) / Math.max(H * 0.35, 0.12)));
    p.size *= swallow;
  };

  const dustDepth = (pt: Readonly<Particle>): number => {
    const ry = pt.x * discSin + pt.y * discCos;
    return -ry * 0.72 + (pt.r[3] - 0.5) * 0.4 * R;
  };
  const starDepth = (pt: Readonly<Particle>): number => (pt.r[3] - 0.5) * 1.85 * pullReach * (1 - 0.55 * pt.u);

  if (dustRate > 0) {
    fx.sprites({
      name: 'dust', sprite: 'spark', rate: dustRate, life: [0.55, 1],
      from: { shape: 'ring', r: pullReach }, speed: [-0.32 * pullReach, 0],
      orbit: calm ? 0 : [baseOmega * 0.9, baseOmega * 1.5],
      pull: { to: [0, 0], over: drain },
      depthOffset: dustDepth,
      size: [0.048, 0.075], aspect: [2.1, 3.5],
      sizeOver: keys([0, 0.22], [0.14, 1], [0.82, 0.74], [1, 0]),
      alphaOver: fade(0.12, 0.22),
      color: ['secondary', 'primary', 'core'], glow: soft ? 0.92 : 0.2,
      each: infall(1.18, 2.5),
      close: { size: keys([0, 1], [0.42, 0]) },
    });
  }

  if (starRate > 0) {
    fx.sprites({
      name: 'stars', sprite: 'flare', rate: starRate, life: [0.65, 1],
      from: { shape: 'ring', r: pullReach * 1.02 }, speed: [-0.35 * pullReach, 0],
      orbit: calm ? 0 : [baseOmega * 0.72, baseOmega * 1.25],
      pull: { to: [0, 0], over: drain },
      depthOffset: starDepth,
      size: [0.062, 0.105], aspect: [1.2, 1.8],
      sizeOver: keys([0, 0.18], [0.16, 1], [0.8, 0.8], [1, 0]),
      alphaOver: fade(0.1, 0.2),
      color: ['accent', 'core', 'primary'], glow: soft ? 1 : 0.25,
      each: infall(0.98, 3.1),
      close: { size: keys([0, 1], [0.42, 0]) },
    });
  }

  // ---- 5. Ambient light pulsing around the accretion disc
  fx.light({
    name: 'light', color: 'primary', radius: R * 3.8,
    intensity: (u) => (0.95 + 0.15 * Math.cos(u * TAU)) * k,
    close: { alpha: keys([0, 1], [POP_FRAC, 1.5], [0.95, 0]) },
  });

  // ---- 6. Closing: the last dust drains inward as the disc spins down, then the shrunk centre POPS
  if (dustRate > 0) {
    fx.sprites({
      name: 'dust', when: 'stop', sprite: 'spark', count: Math.max(6, Math.round(fx.p.dust * 0.45 * k)),
      emit: 0.18, life: [0.24, 0.34], from: { shape: 'ring', r: pullReach * 0.82 }, speed: [-0.65 * pullReach, 0],
      orbit: calm ? 0 : [baseOmega * 0.5, baseOmega * 0.8], pull: { to: [0, 0], over: drain },
      depthOffset: dustDepth,
      size: [0.035, 0.058], aspect: [1.8, 3.0],
      sizeOver: keys([0, 0.3], [0.2, 1], [0.85, 0.6], [1, 0]),
      color: ['primary', 'core'], glow: soft ? 0.9 : 0.2,
      each: infall(0.65, 1.8),
    });
  }

  // The pinpoint pop: a crisp burst star, expanding shockwave ring, and a tiny snap of liberated sparks.
  if (soft) {
    fx.shape(glow, {
      name: 'pop', when: 'stop', at: POP_AT - 0.02, dur: 0.2, size: R * 0.95,
      color: 'primary', color2: 'core', glow: 1, alpha: keys([0, 0], [0.22, 1], [1, 0]), p: { power: 1.6 },
    });
    fx.shape(ring, {
      name: 'pop', when: 'stop', at: POP_AT, dur: POP_DUR, facing: 'upright', pos: [0, 0, 0.02 * R], size: R * 1.3,
      color: 'primary', color2: 'core', glow: 0.95, alpha: fall(0.35, ease.out),
      p: { radius: ramp(0.06, 0.86, ease.outCubic), width: ramp(0.16, 0.03, ease.out), bloom: 0.85 },
    });
  } else {
    fx.shape(solidRing, {
      name: 'pop', when: 'stop', at: POP_AT, dur: POP_DUR, facing: 'upright', pos: [0, 0, 0.02 * R], size: R * 1.25,
      color: 'primary', color2: 'core', glow: 0,
      p: { radius: ramp(0.08, 0.86, ease.outCubic), width: ramp(0.18, 0) },
    });
  }
  fx.shape(burst, {
    name: 'pop', when: 'stop', at: POP_AT, dur: flatTheme ? 0.17 : 0.19,
    size: (u) => R * (0.14 + 0.62 * ease.outCubic(u)) * (flatTheme ? 1 - ease.in(u) : 1),
    rot: fx.rand.angle(), color: 'primary', color2: 'core',
    alpha: flatTheme ? 1 : fall(0.3, ease.out), glow: soft ? 1 : 0,
    p: { spikes: 6, sharp: 2.0, inner: ramp(0.34, 0.08), jitter: 0.25 },
  });
  fx.sprites({
    name: 'pop', when: 'stop', at: POP_AT, sprite: 'spark', count: 14 * k,
    life: [0.13, 0.19], from: { shape: 'ring', r: R * 0.08 }, speed: [2.8 * R, 5.2 * R], drag: 5.5,
    depthOffset: (pt) => (pt.r[3] - 0.5) * 1.4 * R * (0.25 + pt.u),
    size: [0.05, 0.08], aspect: [2.2, 3.4],
    sizeOver: keys([0, 0.5], [0.2, 1], [0.65, 0.7], [1, 0]),
    alphaOver: fade(0.04, 0.25), color: ['core', 'primary', 'accent'], glow: soft ? 1 : 0.2,
  });

  // ---- 7. Sound & camera feel
  fx.sound('sweep', { volume: 0.55, pitch: 0.65 });
  fx.sound('portal', { loop: true, volume: 0.7, pitch: 0.72 });
  fx.sound('whoosh', { when: 'stop', volume: 0.55, pitch: 0.75 });
  fx.sound('pop', { when: 'stop', at: POP_AT, volume: 0.85, pitch: 1.15 });
  if (!calm) {
    fx.feel({ shake: 0.12, zoom: 0.025 });
    fx.feel({ when: 'stop', at: POP_AT, shake: 0.22, zoom: 0.035, hitstop: 35 });
  }
}

export default defineEffect({
  id: 'cosmic.black-hole',
  title: 'Black hole',
  category: 'cosmic',
  use: 'A gravity well pulls everything inward: place it at the singularity where matter, projectiles or enemies are drawn in, and stop it to collapse and pop.',
  find: {
    en: ['black hole', 'singularity', 'gravity well', 'accretion disc', 'cosmic pull', 'vortex pull', 'event horizon', 'absorb'],
    zh: ['黑洞', '奇点', '引力井', '吸积盘', '宇宙漩涡', '吞噬'],
  },
  events: ['absorb'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.35,
  // At radius 2.2 and pull 2, infalling streaks start near 5.7 units (with jitter + stretch ~6.5).
  extentMax: 6.5,
  elemental: true,
  needs: ['scene-image'],
  params: {
    radius: { default: 1, min: 0.45, max: 2.2, about: 'Overall size of the black hole and its accretion disc, in units; 1 is about three units across.' },
    pull: { default: 1, min: 0.4, max: 2, about: 'Strength and reach of the inward gravity pull: higher values draw streaks from farther out, stretch them longer and bend the scene harder.' },
    spin: {
      default: 1, min: -3, max: 3,
      about: 'Turns the outer accretion disc makes per 2 s period (the inner disc turns up to three times faster); negative turns the other way. Rounded to a whole number.',
    },
    hole: { default: 0.42, min: 0.24, max: 0.65, about: 'Size of the dark event horizon as a share of the main radius; larger values swallow more of the inner disc.' },
    discTilt: { default: 0.36, min: 0.18, max: 0.85, about: 'Apparent flatness of the swirling accretion disc: 0.18 is nearly edge-on, 0.85 nearly face-on.' },
    photonRing: { default: 1, min: 0.3, max: 2.5, about: 'Thickness and brightness of the glowing photon ring hugging the event horizon edge.' },
    arms: { default: 3, min: 1, max: 6, about: 'Number of glowing plasma spiral streams winding inward through the accretion disc; rounded to a whole number.' },
    dust: { default: 22, min: 0, max: 56, about: 'Streaks of glowing dust pulled inward along curving paths per second, 0 for none.' },
    stars: { default: 10, min: 0, max: 28, about: 'Bright star flares drawn in from all sides and stretched as they fall per second, 0 for none.' },
  },
  variants: {
    quasar: {
      about: 'A blazing supermassive quasar: huge, fast-spinning golden accretion disc with a blinding photon ring and heavy starfall.',
      colors: ['#ffb84d', '#b83214', '#fff5cc'],
      params: { radius: 1.7, spin: 3, photonRing: 2, arms: 5, pull: 1.5, dust: 40, stars: 22 },
      shake: 1.4,
    },
    singularity: {
      about: 'A bare void singularity: a huge pitch-dark event horizon with a razor-thin violet photon ring and no accretion disc.',
      colors: ['#a855ff', '#2a0b6b', '#f0dcff'],
      params: { hole: 0.62, photonRing: 0.65, pull: 1.6, dust: 16, stars: 18 },
      parts: { accretion: { off: true } },
      pitch: 0.75,
    },
    mini: {
      about: 'A pocket gravity trap: a compact, fast-whirling micro black hole for a grenade or spell.',
      params: { radius: 0.55, spin: 2, pull: 0.7, dust: 14, stars: 6 },
      volume: 0.7, pitch: 1.35,
    },
    edgeOn: {
      about: 'A cinematic edge-on black hole: a razor-flat glowing disc slicing across a bold event horizon.',
      colors: ['#ff7a2e', '#6e1d8a', '#fff0c2'],
      params: { discTilt: 0.2, hole: 0.46, photonRing: 1.5, arms: 4, stars: 14 },
    },
    abyss: {
      about: 'A slow, face-on cosmic maelstrom: a wide emerald-cyan spiral well pulling in dense curved dust streams without stars.',
      colors: ['#22f0c8', '#0a4e8a', '#c8fff4'],
      speed: 0.7,
      params: { discTilt: 0.78, hole: 0.34, spin: -2, arms: 6, dust: 46, stars: 0 },
      parts: { stars: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
