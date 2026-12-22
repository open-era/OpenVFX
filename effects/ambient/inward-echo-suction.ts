import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { echoReel } from '../../shapes/ambient-inward-echo-suction.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { ripple } from '../../shapes/warp.ts';

type Param =
  | 'reach'
  | 'syllableCount'
  | 'reelSpeed'
  | 'ribbonCurl'
  | 'ringWidth'
  | 'glyphNotches'
  | 'motes'
  | 'sparks';

const DURATION = 1.6;
const ROOM = 1.16;
const UP = Math.PI / 2;

/**
 * Shared builder for normal and reduced-motion plays.
 * In calm (reduced motion), the air-bending warp, camera jolt and rapid ribbon spin ease down into a calm
 * inward spool of glowing syllable rings and gentle motes, preserving all sounds and clear reverse-echo feedback.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const R = fx.p.reach * k;
  const syllables = Math.round(fx.p.syllableCount);
  const rSpeed = calm ? Math.min(1.0, fx.p.reelSpeed * 0.72) : fx.p.reelSpeed;
  const curl = calm ? fx.p.ribbonCurl * 0.45 : fx.p.ribbonCurl;
  const rWidth = fx.p.ringWidth;
  const notches = Math.round(fx.p.glyphNotches);
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Total active reel window inside DURATION, scaled cleanly by reelSpeed.
  const reelDur = Math.min(DURATION * 0.94, 1.46 / Math.sqrt(rSpeed));

  // ---- 1. Syllable rings: staggered harmonic echo rings spawning wide and accelerating inward to (0, 0).
  const ringPlane: Vec3 = [0.22, 0.56, 0.8];
  fx.shape(echoReel, {
    name: 'syllableRings',
    facing: ringPlane,
    pos: [0, 0, 0],
    dur: reelDur,
    size: R * ROOM,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.68 : 0.08,
    alpha: flat ? 1 : keys([0, 0.75], [0.08, 1], [0.85, 0.95], [1, 0]),
    p: {
      progress: (u) => Math.min(1, 0.07 + 0.95 * u),
      syllables,
      width: rWidth * (flat ? Math.sqrt(chunk) : 1),
      notches,
      curl,
      bloom: soft ? 1.0 : 0,
      phase,
    },
  });

  // ---- 2. Echo ribbons: three curled vocal threads spooling smoothly from the outer air straight into (0, 0).
  // Kept at alpha 1 and ended cleanly by taking width to 0 and closing tail up to head -> 0% flat-fades.
  const ribbonW = (0.12 + 0.06 * rWidth) * (flat ? Math.sqrt(chunk) : 1) * k;
  const ribCount = 3;
  for (let i = 0; i < ribCount; i += 1) {
    const baseAngle = phase * TAU + (i * TAU) / ribCount;
    const ribAt = i * (reelDur * 0.07);
    const ribDur = Math.min(reelDur * 0.85, DURATION - ribAt - 0.06);
    fx.ribbon({
      name: 'echoRibbons',
      at: ribAt,
      dur: ribDur,
      segments: 24,
      path: (s, u): Vec3 => {
        // s = 0 outer origin, s = 1 focal point (0, 0); inward pull intensifies with u.
        const dist = R * 1.02 * (1 - s) * (1 - 0.18 * u);
        const angle = baseAngle + (1 - s) * curl * 2.3 - u * curl * 1.1;
        const x = Math.cos(angle) * dist;
        const y = Math.sin(angle) * dist;
        const z = -(ringPlane[0] * x + ringPlane[1] * y) / ringPlane[2] + (1 - s) * R * 0.34;
        return [x, y, z];
      },
      head: keys([0, 0.18], [0.46, 1], [1, 1]),
      tail: keys([0, 0], [0.38, 0.12], [0.95, 1], [1, 1]),
      width: keys([0, 0], [0.1, ribbonW], [0.76, ribbonW * 0.92], [0.96, 0], [1, 0]),
      taper: (s) => 0.2 + 0.8 * Math.sin(s * Math.PI),
      color: i === 1 ? ['secondary', 'accent', 'core'] : ['accent', 'secondary', 'core'],
      alpha: 1,
      glow: soft ? 0.9 : 0.22,
    });
  }

  // ---- 3. Focal pinch: glowing centre point that catches each reeling syllable and snaps shut at the final dissolve.
  const pinchAt = reelDur * 0.52;
  const pinchDur = Math.min(0.42, DURATION - pinchAt - 0.08);
  const focalSize = (0.28 + 0.09 * rWidth) * k;
  fx.shape(disc, {
    name: 'focalPinch',
    at: reelDur * 0.08,
    dur: Math.min(reelDur * 0.86, DURATION - reelDur * 0.08 - 0.06),
    size: flat
      ? keys([0, 0.25 * focalSize], [0.35, focalSize], [0.78, focalSize * 1.15], [0.95, 0], [1, 0])
      : keys([0, 0.2 * focalSize], [0.4, focalSize], [0.78, focalSize * 1.2], [1, 0]),
    color: 'accent',
    color2: 'core',
    glow: soft ? 0.92 : 0.2,
    alpha: flat ? 1 : keys([0, 0.3], [0.3, 0.95], [0.8, 1], [1, 0]),
    p: { radius: 0.72, bloom: soft ? 1.1 : 0 },
  });

  if (flat) {
    fx.shape(solidRing, {
      name: 'focalPinch',
      facing: ringPlane,
      pos: [0, 0, 0.04],
      at: pinchAt,
      dur: pinchDur,
      size: R * 0.72,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.92, 0.22, ease.inCubic),
        width: keys([0, 0.14 * chunk], [0.35, 0.12 * chunk], [0.9, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'focalPinch',
      facing: ringPlane,
      pos: [0, 0, 0.04],
      at: pinchAt,
      dur: pinchDur,
      size: R * 1.08,
      color: 'accent',
      color2: 'core',
      glow: 0.9,
      alpha: keys([0, 0], [0.18, calm ? 0.55 : 0.9], [0.85, 0.7], [1, 0]),
      p: {
        radius: ramp(0.64, 0.08, ease.inCubic),
        width: ramp(0.1, 0.02, ease.in),
        bloom: 0.95,
      },
    });
  }

  // Inward-pulling acoustic air distortion warp where the host supplies a scene image.
  if (!calm) {
    fx.post(ripple, {
      name: 'focalPinch',
      anchored: true,
      at: 0.06,
      dur: reelDur * 0.82,
      alpha: fall(0.28, ease.out),
      fallback: 'none',
      p: {
        radius: ramp(R * 1.1, R * 0.14, ease.inCubic),
        width: ramp(0.42 * R, 0.22 * R),
        strength: 0.12 * Math.min(1.4, R),
      },
    });
  }

  fx.light({
    name: 'focalPinch',
    at: 0.04,
    dur: reelDur,
    color: 'accent',
    radius: R * 2.4,
    intensity: keys([0, 0.3], [0.65, calm ? 0.95 : 1.5], [1, 0]),
  });

  // ---- 4. Echo motes: luminous vocal dust reeling inward from the surrounding air with real upward buoyancy.
  if (fx.p.motes >= 1) {
    const moteEmit = Math.min(reelDur * 0.45, DURATION * 0.42);
    const moteLifeMax = Math.min(reelDur * 0.65, DURATION - moteEmit - 0.1);
    fx.sprites({
      name: 'echoMotes',
      sprite: 'mote',
      at: 0.03,
      count: fx.p.motes * n,
      emit: moteEmit,
      life: [moteLifeMax * 0.55, moteLifeMax],
      from: { shape: 'ring', r: R * 1.05 },
      depthOffset: (p) => (p.r[0] - 0.5) * R * 1.1,
      speed: 0,
      orbit: calm ? 0 : [curl * 0.7, curl * 1.4],
      pull: { to: [0, 0], over: (u) => u ** 1.45 },
      gravity: -1.3,
      size: [0.06, 0.105],
      sizeOver: pix
        ? keys([0, 0.45], [0.16, 1], [0.7, 0.85], [1, 0])
        : keys([0, 0.35], [0.16, 1], [0.75, 0.75], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.32),
      color: ['secondary', 'secondary', 'primary', 'core'],
      glow: soft ? 0.85 : 0.15,
    });
  }

  // ---- 5. Silence sparks: crisp acoustic flecks shaken off the reeling syllables and falling under real gravity.
  if (fx.p.sparks >= 1) {
    const sparkEmit = Math.min(reelDur * 0.48, DURATION * 0.45);
    const sparkLifeMax = Math.min(reelDur * 0.55, DURATION - sparkEmit - 0.12);
    fx.sprites({
      name: 'silenceSparks',
      sprite: 'spark',
      at: 0.06,
      count: fx.p.sparks * n,
      emit: sparkEmit,
      life: [sparkLifeMax * 0.52, sparkLifeMax],
      from: { shape: 'ring', r: R * 0.88 },
      depthOffset: (p) => (p.r[0] - 0.5) * R * 0.9,
      dir: -UP,
      spread: 2.2,
      speed: calm ? [0.25, 0.7] : [0.65, 1.65],
      drag: 2.1,
      pull: { to: [0, 0], over: (u) => 0.55 * u * u },
      gravity: 3.1,
      size: [0.052, 0.09],
      aspect: calm ? [1.8, 2.5] : [2.4, 4.0],
      sizeOver: pix
        ? keys([0, 0.45], [0.15, 1], [0.7, 0.85], [1, 0])
        : keys([0, 0.38], [0.15, 1], [0.74, 0.76], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.36),
      color: ['core', 'accent', 'secondary'],
      glow: soft ? 0.9 : 0.22,
    });
  }

  // ---- Feel and sound: reverse-breath suction sweep followed by a soft dissolve chime at the chin.
  fx.feel(calm ? { hitstop: 20 } : { shake: 0.12, zoom: -0.015 });
  fx.sound('whoosh', { volume: 0.55, pitch: 1.28 });
  fx.sound('rise', { at: 0.12, volume: 0.48, pitch: 0.88 });
  fx.sound('pop', { at: pinchAt + pinchDur * 0.65, volume: 0.5, pitch: 1.18 });
}

export default defineEffect({
  id: 'ambient.inward-echo-suction',
  title: 'Inward Echo Suction',
  category: 'ambient',
  kind: 'rings',
  objects: [],
  use: 'Backward-spoken syllables form glowing harmonic rings and curling vocal ribbons that spool inward through the air and dissolve into a single silent pinch. Play it on a reverse chant, counterspell or silence trigger.',
  find: {
    en: ['inward echo', 'sound suction', 'backward chant', 'syllable reel', 'silence spell', 'reverse echo', 'counterspell', 'vocal rings'],
    zh: ['回声内吸', '逆向咏唱', '音节回卷', '沉默法术', '反制吸音', '声波内收'],
  },
  events: ['debuff.clear', 'teleport.out', 'charge.release'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  center: [0, 0],
  // At reach 2.7 and sparks/motes starting on the outer ring, furthest reach stays within ~3.8 units.
  extentMax: 4.0,
  elemental: true,
  needs: ['scene-image'],
  source: 'inward-echo-suction/tallowcant-syllable-reel',
  params: {
    reach: {
      default: 1.85,
      min: 1.0,
      max: 2.7,
      about: 'Outer radius where the backward-spoken syllable rings begin reeling inward, in units.',
    },
    syllableCount: {
      default: 5,
      min: 3,
      max: 8,
      about: 'Number of distinct glowing syllable rings spooling inward one after another; rounded to a whole number.',
    },
    reelSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.8,
      about: 'How briskly the echo rings and vocal ribbons spool back into the focal point.',
    },
    ribbonCurl: {
      default: 1.25,
      min: 0.35,
      max: 2.4,
      about: 'Tightness of the spiral curl on the vocal ribbons reeling inward: 0.35 gentle arcs, 2.4 tight coils.',
    },
    ringWidth: {
      default: 1.0,
      min: 0.55,
      max: 1.75,
      about: 'Thickness of each glowing acoustic syllable ring and its harmonic glyph ticks.',
    },
    glyphNotches: {
      default: 10,
      min: 5,
      max: 18,
      about: 'Number of acoustic waveform ticks etched round each syllable ring; rounded to a whole number.',
    },
    motes: {
      default: 20,
      min: 0,
      max: 44,
      about: 'Luminous echo dust motes drawn inward from the surrounding air; 0 for none.',
    },
    sparks: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Crisp silence sparks shaken off the reeling ribbons under gravity; 0 for none.',
    },
  },
  variants: {
    tallowWhisper: {
      about: 'A candlelit amber backward chant: five slow curling golden rings spooling into a warm ivory silence pinch.',
      colors: ['#f2b857', '#6e3d28', '#ffe89e', '#fffbf0'],
      speed: 0.78,
      params: { ribbonCurl: 1.8, syllableCount: 5, motes: 28 },
    },
    counterspellSnap: {
      about: 'A sharp crimson-violet counterspell suction: eight fast syllable rings, tight coils, heavy sparks and a brisk jolt.',
      colors: ['#ff477e', '#4b1c82', '#ffdd59', '#ffffff'],
      speed: 1.3,
      shake: 1.8,
      params: { syllableCount: 8, reelSpeed: 1.65, ribbonCurl: 2.0, sparks: 28 },
    },
    batSonar: {
      about: 'A cool midnight-cyan echolocation return: wide crisp six-ring sonar pullback with straight arcs and no sparks.',
      colors: ['#38d9ff', '#1a3b7a', '#8affd4', '#f0ffff'],
      params: { reach: 2.3, syllableCount: 6, ribbonCurl: 0.45, ringWidth: 0.78 },
      parts: { silenceSparks: { off: true } },
    },
    hushSigil: {
      about: 'A compact jade-indigo single-breath silence seal: small thick acoustic rings with no curling ribbons.',
      colors: ['#4ce6a6', '#214063', '#c2ff73', '#f5fff0'],
      scale: 0.76,
      params: { reach: 1.35, ringWidth: 1.55, syllableCount: 3 },
      parts: { echoRibbons: { off: true } },
    },
    dockLights: {
      about: 'Teal docking lights spiralling inward: tight coiled ribbons and a dense swarm of bright lamps reeling toward a single port pinch.',
      colors: ['#00d9c8', '#0a4f6e', '#8afff0', '#ffffff'],
      glow: 1.35,
      particleSize: 1.2,
      params: { reach: 2.1, syllableCount: 4, reelSpeed: 0.9, ribbonCurl: 2.4, ringWidth: 0.78, glyphNotches: 14, motes: 44, sparks: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
