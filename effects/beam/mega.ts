import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow, ring, screenTint } from '../../shapes/basic.ts';
import { megaBeam, megaOrb, megaRings } from '../../shapes/mega-beam.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'width' | 'length' | 'duration' | 'windup' | 'ripple' | 'rings' | 'dust' | 'motes';

const TOTAL_DUR = 2.55;

/**
 * Shared builder for both normal and reduced-motion (`calm`) versions.
 * In `calm`, the beam still charges, fires along +x and thins away with all sounds,
 * while ripples and shock rings glide gently with no camera shake, zoom punch, screen flash or violent starburst.
 */
function buildMega(fx: Fx<Param>, calm: boolean): void {
  const { width: W, length: L, windup, duration: fireDur, ripple, rings, dust: dustCount, motes: moteCount } = fx.p as Record<Param, number>;
  const halfW = W * 0.5;
  const fireEnd = windup + fireDur;
  const n = fx.intensity;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const ringCount = Math.round(rings);

  // Quad framing for the beam and its marching rings: generous padding on all four sides so neither
  // the muzzle cap, the tapered tip, peak ripples nor the neon outer halo ever touch the quad border.
  const padLeft = 1.4 * halfW;
  const padRight = 1.75 * halfW;
  const beamHw = (L + padLeft + padRight) * 0.5;
  const beamCx = (L + padRight - padLeft) * 0.5;
  const beamHh = halfW * 2.15;
  const ringHh = halfW * 2.2;

  // ---- 1. Wind-up (0 .. windup): energy gathers into a pulsing ball at the origin with inward streaks.
  const orbQuad = Math.max(0.85, halfW * 1.08 * k);
  // Compresses slightly right before ignition (0.84..0.95) to telegraph the eruption.
  const chargeRad = keys([0, 0.08], [0.52, 0.44], [0.82, 0.56], [0.94, 0.42], [1, 0.64]);
  const chargeRingR = ramp(0.95, 0.28, ease.inCubic);
  const chargeRingW = keys([0, 0.025], [0.2, 0.08], [0.85, 0.06], [1, 0]);
  fx.shape(megaOrb, {
    name: 'charge', dur: windup, size: orbQuad, color: 'primary', color2: 'accent', color3: 'core', glow: 0.9,
    p: {
      radius: chargeRad,
      ringR: chargeRingR,
      ringW: chargeRingW,
      rays: 5,
      rayLen: calm ? 0.12 : 0.28,
      spin: calm ? 0.7 : 3.8,
      flare: keys([0, 0.2], [0.7, 0.8], [1, 1.15]),
      forward: 0,
    },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'charge', dur: windup, size: ramp(halfW * 0.6 * k, halfW * 1.55 * k, ease.in), color: 'secondary', color2: 'primary',
      alpha: ramp(0.15, 0.75, ease.in), glow: 1, p: { power: 1.7 },
    });
  }
  // Inward streaks pulled into the origin orb during wind-up.
  const streakCount = Math.round((calm ? 10 : 24) * n);
  const streakEmit = Math.max(0.06, windup * 0.62);
  const streakLife = Math.max(0.12, windup - streakEmit);
  fx.sprites({
    name: 'charge', sprite: 'spark', count: streakCount, emit: streakEmit, life: [streakLife * 0.72, streakLife * 0.98],
    from: { shape: 'ring', r: halfW * 1.4 }, speed: 0,
    pull: { to: [0, 0], over: ease.in },
    depthOffset: (p) => (p.r[3] - 0.5) * W * (1 - ease.in(p.u)),
    rot: 'radial',
    size: [0.075 * k, 0.12 * k], aspect: [3.4, 5.8],
    sizeOver: pix ? keys([0, 0.4], [0.2, 1], [0.82, 0.85], [1, 0]) : keys([0, 0.2], [0.2, 1], [0.85, 0.75], [1, 0]),
    alphaOver: pix ? undefined : fade(0.08, 0.18),
    color: ['accent', 'primary', 'core'], glow: 0.88,
  });

  // ---- 2. The giant beam (windup .. fireEnd): shoots out fast along +x, ripples outward, then thins to a line.
  // In reduced motion (`calm`), the beam unfurls progressively along +x over ~0.5 s and thins smoothly over ~0.55 s
  // at a gentler width so large areas of the screen never jump in luminance at once (zero WCAG flashes).
  const reachFrac = calm ? Math.min(0.38, 0.5 / Math.max(fireDur, 0.4)) : Math.min(0.14, 0.12 / Math.max(fireDur, 0.3));
  const thinFrac = calm ? Math.min(0.4, 0.54 / Math.max(fireDur, 0.4)) : Math.min(0.36, 0.38 / Math.max(fireDur, 0.4));
  const thinStart = Math.max(0.55, 1 - thinFrac);
  const beamReach = (u: number): number => {
    if (u >= reachFrac) return 1;
    const t = u / reachFrac;
    return calm ? 0.05 + 0.95 * ease.linear(t) : 0.16 + 0.84 * ease.outCubic(t);
  };
  const beamThick = (u: number): number => {
    if (calm) {
      const peak = 0.46;
      if (u < 0.12) return peak * ease.smooth(u / 0.12);
      if (u < thinStart) return peak;
      const e = Math.min(1, (u - thinStart) / (0.98 - thinStart));
      return Math.max(0, peak * (1 - e));
    }
    if (u < reachFrac) return 0.35 + 0.71 * ease.outCubic(u / reachFrac);
    if (u < reachFrac * 2) return 1.06 - 0.06 * ease.out((u - reachFrac) / reachFrac);
    if (u < thinStart) return 1 + 0.03 * Math.sin(u * fireDur * 7.5);
    const e = Math.min(1, (u - thinStart) / (0.98 - thinStart));
    // Curves down to a razor-hot needle line through e = 0.65..0.92 before snapping cleanly to 0.
    return Math.max(0, (1 - e) * (1 - 0.45 * e));
  };

  fx.shape(megaBeam, {
    name: 'beam', at: windup, dur: fireDur, pos: [beamCx, 0, 0], facing: 'upright', size: [beamHw, beamHh],
    color: 'primary', color2: 'secondary', color3: 'core', glow: calm ? 0.45 : 0.88,
    alpha: calm && soft ? keys([0, 0.62], [thinStart, 0.62], [0.98, 0]) : 1,
    p: {
      len: L,
      radius: halfW,
      left: padLeft,
      reach: beamReach,
      thick: beamThick,
      ripple: calm ? ripple * 0.12 : ripple,
      speed: calm ? 0 : 4.5,
      core: calm ? 0.2 : 0.36,
    },
  });

  // A hot filament ripples through the upper core, meeting the axis at both caps.
  const phase = fx.rand.angle();
  fx.ribbon({
    name: 'beam', at: windup, dur: fireDur, color: 'core', glow: calm ? 0.45 : 0.88,
    width: (u) => W * (calm ? 0.08 : 0.13) * beamThick(u),
    taper: (s) => Math.sin(Math.PI * s) * (1 - 0.24 * s),
    path: (s, u) => {
      const x = L * beamReach(u) * s;
      const angle = phase + x * 2.3 / halfW - (calm ? 0 : u * fireDur * 5);
      const r = halfW * beamThick(u) * Math.sin(Math.PI * s);
      return [x, r * (0.25 + 0.04 * Math.sin(angle)), r * 0.27 * Math.cos(angle)];
    },
  });

  // ---- 3. Bright shock rings pulsing outward along the beam.
  // Scale travel speed with ring spacing so rings pass any point at ~1.45 Hz (weighty and WCAG flash-safe).
  if (ringCount > 0) {
    const ringSpeed = calm ? 0 : (L / Math.max(ringCount, 1)) * 1.45;
    fx.shape(megaRings, {
      name: 'rings', at: windup, dur: fireDur, pos: [beamCx, 0, 0], facing: 'upright', size: [beamHw, ringHh],
      color: 'accent', color2: 'core', color3: 'secondary', glow: calm ? 0.45 : 0.88,
      alpha: calm && soft ? keys([0, 0.6], [thinStart, 0.6], [0.98, 0]) : 1,
      p: {
        len: L,
        radius: halfW,
        left: padLeft,
        reach: beamReach,
        thick: beamThick,
        count: ringCount,
        speed: ringSpeed,
        ringW: 0.17,
      },
    });
  }

  // ---- 4. Muzzle blast & anchor flare at the origin (windup .. fireEnd).
  const muzzleSize = halfW * 1.32 * k;
  const muzzleRad = (u: number): number => 0.54 * beamThick(u);
  fx.shape(megaOrb, {
    name: 'muzzle', at: windup, dur: fireDur, pos: [0.06 * halfW, 0], size: muzzleSize,
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.88,
    p: {
      radius: muzzleRad,
      ringR: (u) => (!calm && u < 0.14 ? 0.38 + 0.56 * ease.outCubic(u / 0.14) : 0),
      ringW: (u) => (!calm && u < 0.14 ? 0.11 * (1 - u / 0.14) : 0),
      rays: 5,
      rayLen: calm ? 0.1 : 0.34,
      spin: calm ? -0.35 : -2.6,
      flare: (u) => (calm ? 0.65 * beamThick(u) : u < 0.15 ? 1.15 : 0.85 * beamThick(u)),
      forward: 1,
    },
  });
  if (!calm) {
    // Crisp ignition starburst at origin: uses geometric shrinking so flat themes never ghost.
    fx.shape(burst, {
      name: 'muzzle', at: windup, dur: 0.18, pos: [0.18 * halfW, 0],
      size: keys([0, halfW * 0.55 * k], [0.3, halfW * 1.3 * k], [1, 0]),
      rot: fx.rand.angle(), color: 'accent', color2: 'core', glow: 0.88,
      p: { spikes: 7, sharp: 2.2, inner: 0.26, jitter: 0.5 },
    });
    // Expanding ground shockwave ring on the floor right beneath the muzzle at ignition.
    const waveSize = halfW * 1.45 * k;
    if (flat) {
      fx.shape(solidRing, {
        name: 'muzzle', space: 'ground', at: windup, dur: 0.24, pos: [0.35 * halfW, -halfW * 0.96], size: waveSize,
        color: 'accent', color2: 'core', glow: 0,
        p: { radius: ramp(0.16, 0.92, ease.outCubic), width: keys([0, 0.26], [0.75, 0.1], [1, 0]) },
      });
    } else {
      fx.shape(ring, {
        name: 'muzzle', space: 'ground', at: windup, dur: 0.24, pos: [0.35 * halfW, -halfW * 0.96], size: waveSize,
        color: 'accent', color2: 'core', alpha: fall(0.2, ease.out), glow: 0.88,
        p: { radius: ramp(0.16, 0.92, ease.outCubic), width: ramp(0.24, 0.04, ease.out) },
      });
    }
  }

  // ---- 5. Torn-up floor dust & debris chunks churning along the ground beneath the beam.
  if (dustCount >= 1) {
    const dustAt = windup + 0.04;
    const dustEmit = Math.max(0.14, Math.min(fireDur * 0.78, TOTAL_DUR - 0.54 - dustAt));
    const dustY = -halfW * 1.06;
    const dustLineFrom: [number, number] = [0.4, dustY];
    const dustLineTo: [number, number] = [L * 0.94, dustY];
    const puffScale = Math.min(1.45, Math.max(0.7, Math.sqrt(halfW / 1.5))) / Math.sqrt(fx.look.chunk);

    // Bold rolling dust clouds torn up along the floor line and swept forward by the beam's wake.
    fx.sprites({
      name: 'dust', sprite: 'puff', at: dustAt, count: Math.round(dustCount * 0.65 * n), emit: dustEmit,
      life: [0.28, 0.44], from: { shape: 'line', from: dustLineFrom, to: dustLineTo },
      depthOffset: (p) => (p.r[3] - 0.5) * W * (0.45 + p.u),
      dir: -0.08, spread: 0.42, speed: [2.2, 4.8], drag: 2.6, gravity: -1.8,
      size: [0.46 * puffScale, 0.8 * puffScale],
      sizeOver: pix ? keys([0, 0.4], [0.22, 1], [0.76, 0.9], [1, 0]) : keys([0, 0.35], [0.24, 1.1], [0.74, 0.95], [1, 0]),
      rot: [0, 6.28], spin: [-1.5, 1.5],
      alphaOver: pix ? undefined : fade(0.08, 0.3),
      color: ['secondary', 'primary', 'secondary'], glow: 0.52,
    });

    // Torn-up floor grit & stone shards kicked up from beneath the beam and falling back under real gravity.
    fx.sprites({
      name: 'dust', sprite: 'shard', at: dustAt, count: Math.round(dustCount * 0.38 * n), emit: dustEmit,
      life: [0.26, 0.42], from: { shape: 'line', from: dustLineFrom, to: dustLineTo },
      depthOffset: (p) => (p.r[3] - 0.5) * W * (0.45 + p.u),
      dir: 0.65, spread: 0.65, speed: [3.0, 6.2], drag: 1.4, gravity: 9.5,
      size: [0.13 * k, 0.22 * k], aspect: [1.4, 2.3],
      sizeOver: pix ? keys([0, 0.6], [0.2, 1], [0.78, 0.85], [1, 0]) : fall(0.4),
      alphaOver: pix ? undefined : fade(0.05, 0.25),
      color: ['accent', 'secondary', 'primary'], glow: 0.7,
    });
  }

  // ---- 6. High-energy sparks shedding along the beam & prominent drifting afterglow motes left behind.
  if (moteCount >= 1) {
    // Fast crackling sparks streaming outward off the beam edges while firing.
    const sparkAt = windup + 0.06;
    const sparkEmit = Math.max(0.14, Math.min(fireDur * 0.74, TOTAL_DUR - 0.5 - sparkAt));
    fx.sprites({
      name: 'motes', sprite: 'spark', at: sparkAt, count: Math.round(moteCount * 0.48 * n), emit: sparkEmit,
      life: [0.2, 0.36], from: { shape: 'box', w: L * 0.88, h: W * 0.78, at: [L * 0.46, 0] },
      depthOffset: (p) => (p.r[3] - 0.5) * W * (0.78 + 0.7 * p.u),
      dir: 0, spread: 0.75, speed: calm ? [1.2, 2.8] : [3.2, 6.8], drag: 2.6, gravity: 3.0,
      size: [0.085 * k, 0.14 * k], aspect: [2.6, 4.6],
      sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.78, 0.75], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fade(0.06, 0.25),
      color: ['core', 'accent', 'primary'], glow: 0.88,
    });

    // Luminous drifting motes floating upward along the spent beam path after it thins to a line and vanishes.
    const lingerAt = Math.max(windup + 0.18, fireEnd - 0.24);
    const lingerEmit = Math.min(0.18, Math.max(0.06, TOTAL_DUR - 0.34 - lingerAt));
    const maxLife = Math.max(0.18, Math.min(0.5, TOTAL_DUR - 0.1 - (lingerAt + lingerEmit)));
    fx.sprites({
      name: 'motes', sprite: 'mote', at: lingerAt, count: Math.round(moteCount * 0.9 * n), emit: lingerEmit,
      life: [maxLife * 0.65, maxLife],
      from: { shape: 'box', w: L * 0.94, h: W * 0.72, at: [L * 0.48, 0] },
      dir: 0, spread: 1.5, speed: [0.3, 1.1], drag: 1.4, gravity: -1.8,
      depthOffset: (p) => (p.r[3] - 0.5) * W * (0.72 + 0.4 * p.u),
      wobble: { amp: 0.16, freq: 2.2 },
      size: [0.14 * k, 0.24 * k],
      sizeOver: pix ? keys([0, 0.45], [0.18, 1], [0.75, 0.85], [1, 0]) : keys([0, 0.25], [0.18, 1], [0.72, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.3),
      color: ['core', 'accent', 'primary', 'secondary'], glow: 0.88,
    });
  }

  // ---- 7. Brief screen flash right after ignition (under muzzle, non-calm, dark/mid backdrop only).
  if (!calm && fx.look.backdrop !== 'light') {
    fx.post(screenTint, {
      name: 'muzzle', at: windup + 0.02, dur: 0.1, flash: true, color: 'core',
      alpha: keys([0, 0.28], [0.3, 0.18], [1, 0]),
    });
  }

  // ---- 8. Dynamic lights: charging origin glow + blazing beam illumination along +x.
  fx.light({
    name: 'light', dur: windup, color: 'primary', pos: [0, 0], radius: W * 2.4,
    intensity: ramp(0.3, 1.8, ease.in),
  });
  fx.light({
    name: 'light', at: windup, dur: fireDur, color: 'primary', pos: [L * 0.4, 0], radius: L * 0.85 + W,
    intensity: (u) => 2.8 * beamThick(u),
  });

  // ---- Camera feel & sounds
  if (calm) {
    fx.feel({ at: windup, hitstop: 40 });
  } else {
    fx.feel({ at: windup * 0.62, shake: 0.18 });
    fx.feel({ at: windup, shake: 0.78, hitstop: 55, zoom: 0.06 });
    fx.feel({ at: windup + fireDur * 0.24, shake: 0.5 });
    fx.feel({ at: windup + fireDur * 0.5, shake: 0.46 });
    fx.feel({ at: windup + fireDur * 0.74, shake: 0.36 });
  }

  fx.sound('charge', { volume: 0.85 });
  fx.sound('explosion', { at: windup, volume: 1.0, pitch: 0.82 });
  fx.sound('thunder', { at: windup + 0.04, volume: 0.9, pitch: 0.9 });
  fx.sound('heavy', { at: windup, volume: 0.85 });
  fx.sound('whoosh', { at: Math.max(windup + 0.18, fireEnd - 0.24), volume: 0.65, pitch: 1.15 });
}

export default defineEffect({
  id: 'beam.mega',
  title: 'Giant beam',
  category: 'beam',
  kind: 'lightcast',
  objects: [],
  use: 'An ultimate energy beam fires along +x after a wind-up, tearing up dust below before thinning away; place it on the caster and point it toward the target.',
  find: {
    en: ['giant beam', 'mega beam', 'mega laser', 'laser cannon', 'mega laser cannon', 'ultimate beam', 'hyper beam', 'super beam', 'energy cannon', 'charge beam', 'finisher beam'],
    zh: ['巨型光束', '超级光束', '大招激光', '能量炮', '终极光束', '蓄力炮'],
  },
  events: ['charge.release', 'spell.cast'],
  timing: 'once',
  duration: TOTAL_DUR,
  extent: 7.2,
  extentMax: 13.4,
  center: [4.6, 0],
  elemental: true,
  params: {
    width: { default: 3, min: 1.5, max: 4.5, about: 'Full thickness of the beam in units; 3 is three times a character wide.' },
    length: { default: 9, min: 4.5, max: 13.5, about: 'How far the beam reaches along +x from the origin, in units.' },
    duration: { default: 1.5, min: 0.7, max: 1.6, about: 'How many seconds the beam stays firing before thinning away.' },
    windup: { default: 0.5, min: 0.25, max: 0.65, about: 'How many seconds energy gathers at the origin before the beam fires.' },
    ripple: { default: 0.9, min: 0.15, max: 1.6, about: 'How deeply the beam edges ripple in outward waves: 0.15 is nearly smooth, 1.6 is wild plasma.' },
    rings: { default: 4, min: 0, max: 6, about: 'Bright energy rings pulsing along the beam at once; 0 for none. Rounded to a whole number.' },
    dust: { default: 34, min: 0, max: 56, about: 'Floor dust puffs and debris chunks torn up beneath the beam; 0 for none.' },
    motes: { default: 26, min: 0, max: 54, about: 'Sparks along the beam and drifting motes left behind after it fades; 0 for none.' },
  },
  variants: {
    solar: {
      about: 'A blazing solar cannon: golden-orange plasma with wide roaring ripples and dense glowing embers.',
      colors: ['#ff9a1f', '#cc2a00', '#fff066'],
      params: { width: 3.6, ripple: 1.35, rings: 5, motes: 44 },
    },
    solarWake: {
      about: 'Golden shock rings race along a streak of solar plasma and leave a trail of drifting embers.',
      colors: ['#ff7419', '#cc230b', '#ffdb4c'],
      density: 1.5,
      params: { windup: 0.3, duration: 1.25, width: 2.5, length: 10.5, ripple: 1.55, rings: 4, dust: 0, motes: 54 },
      parts: { muzzle: { off: true }, motes: { size: 2.2 } },
    },
    void: {
      about: 'A dark abyssal beam: deep violet energy with smooth edges, heavy magenta shock rings and no floor dust.',
      colors: ['#9b3dff', '#260859', '#ff4df0'],
      params: { ripple: 0.35, rings: 6 },
      parts: { dust: { off: true } },
    },
    hyper: {
      about: 'An overloaded finisher: short wind-up into an extra-long, ultra-wide beam tearing up a storm of dust.',
      colors: ['#22e5ff', '#0055ff', '#ff2d95'],
      params: { windup: 0.3, width: 4.1, length: 12.5, dust: 48, rings: 6 },
      shake: 1.4,
    },
    focused: {
      about: 'A tight precision lance: a slimmer, fast-charging emerald beam with calm edges and crisp shock rings.',
      colors: ['#00f5a0', '#007a5e', '#d8ff70'],
      params: { windup: 0.3, width: 1.8, ripple: 0.25, rings: 3, dust: 12 },
    },
    quick: {
      about: 'A snappy short burst: fast wind-up, brief firing blast and rapid fade with light motes.',
      speed: 1.35,
      params: { windup: 0.3, duration: 0.85, length: 7.5, motes: 16 },
    },
  },
  build(fx) {
    buildMega(fx, false);
  },
  reduced(fx) {
    buildMega(fx, true);
  },
});
