import { clamp01, defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { clapBenchTiers, clapPalmFlash, clapShockRing } from '../../shapes/energy-clap-ring-crowd-shockwave.ts';

type Params =
  | 'clapForce'
  | 'glowTint'
  | 'sparkCount'
  | 'ringReach'
  | 'tierCount'
  | 'echoRings'
  | 'afterglowHold'
  | 'confetti';

const DURATION = 0.96;
const UP = Math.PI / 2;

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const force = fx.p.clapForce;
  const glow = fx.p.glowTint;
  const reach = fx.p.ringReach;
  const tiers = Math.round(fx.p.tierCount);
  const echoes = Math.round(fx.p.echoRings);
  const hold = fx.p.afterglowHold;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Unified square quad centred at [0, 0] with generous margin so shockwave & bench glow never clip a border.
  const quadR = reach + 0.62;

  // Lay the amphitheatre tiers, shockwave ring, contact flash and shimmer arc across the floor at stepped heights.
  fx.shape(clapBenchTiers, {
    name: 'benchAfterglow',
    at: 0.04,
    dur: hold,
    space: 'ground',
    pos: [0, 0, 0.02],
    size: quadR,
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: 0.42,
    p: {
      hr: quadR,
      reach,
      tiers,
      glow,
      force,
      solid: flat ? 1 : 0,
      calm: calm ? 1 : 0,
      width: keys([0, 0.08 * Math.sqrt(chunk)], [0.72, 0.075 * Math.sqrt(chunk)], [0.95, 0]),
    },
  });

  // ---- 2. Expanding acoustic clap shockwave ring with bright leading edge and trailing harmonic crests.
  fx.shape(clapShockRing, {
    name: 'clapRing',
    at: 0.02,
    dur: 0.68,
    space: 'ground',
    pos: [0, 0, 0.08],
    size: quadR,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: 0.9,
    p: {
      hr: quadR,
      reach,
      force,
      glow,
      echoes,
      solid: flat ? 1 : 0,
      calm: calm ? 1 : 0,
      width: keys([0, 0.08 * Math.sqrt(chunk)], [0.68, 0.07 * Math.sqrt(chunk)], [0.95, 0]),
    },
  });

  // ---- 3. Razor-thin palm-strike white contact flash & rebounding palm shock arcs at the stage centre.
  fx.shape(clapPalmFlash, {
    name: 'palmFlash',
    at: 0,
    dur: 0.34,
    space: 'ground',
    pos: [0, 0, 0.14],
    size: quadR,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 1,
    p: {
      hr: quadR,
      force,
      glow,
      solid: flat ? 1 : 0,
      calm: calm ? 1 : 0,
      width: keys([0, 0.08 * Math.sqrt(chunk)], [0.65, 0.06 * Math.sqrt(chunk)], [0.94, 0]),
    },
  });

  // ---- 4. Acoustic shimmer ribbon skimming swiftly along the expanding amphitheatre bench rim.
  const arcBaseW = (0.068 + 0.036 * Math.min(force, 1.8)) * Math.sqrt(chunk);
  fx.ribbon({
    name: 'echoArc',
    at: 0.05,
    dur: 0.62,
    space: 'ground',
    path: (s, u): readonly [number, number, number] => {
      const expand = 1 - Math.pow(1 - u, 2.2);
      const r = reach * (0.28 + 0.66 * expand);
      const halfArc = 1.65 * (0.65 + 0.35 * expand);
      const ang = Math.PI / 2 + (s - 0.5) * 2 * halfArc;
      return [Math.cos(ang) * r, (Math.sin(ang) * r) / 1.16, 0.18 + 0.22 * Math.sin(s * Math.PI)];
    },
    width: (u) => {
      const env = Math.sin(Math.min(1, u / 0.9) * Math.PI);
      const cut = flat && u > 0.86 ? 0 : 1;
      return arcBaseW * env * cut * clamp01(0.45 + 0.45 * glow);
    },
    taper: (s) => Math.sin(s * Math.PI),
    color: ['accent', 'core', 'primary'],
    alpha: flat ? keys([0, 1], [0.85, 1], [0.9, 0]) : keys([0, 0], [0.15, 0.92], [0.7, 0.55], [0.92, 0]),
    glow: 0.92,
    segments: 24,
  });

  // ---- 5. Crisp sparks spraying radially from the palm-strike contact point and arcing down under gravity.
  const nSparks = Math.round(fx.p.sparkCount * k);
  if (nSparks > 0) {
    fx.sprites({
      name: 'clapSparks',
      at: 0.02,
      sprite: 'spark',
      count: nSparks,
      emit: 0.07,
      life: [0.3, 0.54],
      from: { shape: 'ring', r: 0.14 },
      depthOffset: (p) => (p.r[3] - 0.5) * (0.45 + 1.6 * p.u) * reach * 0.5,
      spread: Math.PI * 2,
      speed: calm ? [0.65, 1.3] : [1.45 * force, 2.75 * force],
      gravity: calm ? 1.2 : 3.4,
      drag: 2.2,
      size: [0.082, 0.145],
      aspect: [1.5, 2.6],
      sizeOver: pix ? keys([0, 0.5], [0.15, 1], [0.78, 0.75], [1, 0]) : keys([0, 0.45], [0.14, 1], [1, 0.12]),
      alphaOver: pix ? undefined : fade(0.05, 0.35),
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
    });
  }

  // ---- 6. Festive paper bits & stone dust kicked upward off the nearest amphitheatre benches by the clap wave.
  const nConfetti = Math.round(fx.p.confetti * k);
  if (nConfetti > 0) {
    fx.sprites({
      name: 'confettiBits',
      at: 0.06,
      sprite: 'shard',
      count: nConfetti,
      emit: 0.14,
      life: [0.42, 0.68],
      from: { shape: 'ring', r: reach * 0.48 },
      depthOffset: (p) => (p.r[3] - 0.5) * (0.6 + 1.5 * p.u) * reach * 0.55,
      dir: UP,
      spread: 2.2,
      speed: calm ? [0.5, 1.05] : [1.05 + 0.55 * force, 2.0 + 0.85 * force],
      gravity: calm ? 1.0 : 2.5,
      drag: 1.8,
      spin: calm ? undefined : [-4, 4],
      size: [0.075, 0.13],
      aspect: [1.1, 1.8],
      sizeOver: pix ? keys([0, 0.4], [0.16, 1], [0.78, 0.8], [1, 0]) : keys([0, 0.35], [0.16, 1], [1, 0.18]),
      alphaOver: pix ? undefined : fade(0.08, 0.32),
      color: ['primary', 'accent', 'secondary'],
      glow: 0.72,
    });
  }

  // ---- 7. Sharp palm-clap flash light decaying smoothly into a warm amphitheatre afterimage.
  fx.light({
    name: 'clapLight',
    at: 0,
    dur: Math.min(0.84, hold),
    pos: [0, 0],
    color: 'accent',
    intensity: (u) => {
      const snap = Math.exp(-u * 6.5) * 1.45;
      const warm = Math.sin(Math.min(1, u / 0.95) * Math.PI) * 0.55;
      return (snap + warm) * Math.min(1.6, 0.55 + 0.55 * glow);
    },
    radius: reach * 1.9 + 1.2,
  });

  // ---- Tactile palm-clap punch & amphitheatre acoustic resonance audio.
  fx.feel({ at: 0.01, shake: 0.12 * Math.min(force, 1.6), zoom: 0.035, hitstop: 0.025 });
  fx.sound('hit', { at: 0, volume: 0.68, pitch: 1.32 });
  fx.sound('sparkle', { at: 0.05, volume: 0.34, pitch: 1.05 });
  fx.sound('whoosh', { at: 0.1, volume: 0.28, pitch: 0.74 });
}

export default defineEffect({
  id: 'energy.clap-ring-crowd-shockwave',
  title: 'Clap Ring Crowd Shockwave',
  category: 'energy',
  kind: 'rings',
  objects: [],
  source: 'clap-ring-crowd-shockwave/vesh-palm-strike-first-clap',
  use: 'A palm-strike clap ignites a crisp white flash and expanding shockwave ring that washes warm afterimage light across curved amphitheatre benches and kicks up sparks and confetti. Place at the strike point.',
  find: {
    en: [
      'clap shockwave',
      'palm strike',
      'crowd clap',
      'amphitheatre ring',
      'acoustic wave',
      'applause pulse',
      'clap flash',
      'confetti burst',
      'bardic clap',
    ],
    zh: ['掌击冲击波', '鼓掌光环', '剧场声波', '掌风闪光', '欢呼波纹', '碎纸冲击'],
  },
  events: ['charge.release'],
  timing: 'once',
  duration: DURATION,
  extent: 2.8,
  // At max params (ringReach 3.0, clapForce 1.8): quadR 3.62, damped radial sparks & confetti stay within 4.0.
  extentMax: 4.0,
  elemental: true,
  params: {
    clapForce: {
      default: 1,
      min: 0.45,
      max: 1.8,
      about: 'Force of the palm strike, scaling the contact flash, shockwave ring width, spark speed, and camera punch.',
    },
    glowTint: {
      default: 1,
      min: 0.35,
      max: 1.8,
      about: 'Warmth and luminous gain of the palm contact bloom, harmonic ring sheen, and bench afterimage.',
    },
    sparkCount: {
      default: 22,
      min: 0,
      max: 48,
      about: 'Number of bright sparks sprayed outward from the palm contact point; 0 for none.',
    },
    ringReach: {
      default: 2.15,
      min: 1.3,
      max: 3.0,
      about: 'Outer radius reached by the expanding acoustic shockwave and curved amphitheatre tiers, in units.',
    },
    tierCount: {
      default: 3,
      min: 2,
      max: 5,
      about: 'Number of concentric curved amphitheatre bench tiers catching the warm afterimage (rounded to a whole number).',
    },
    echoRings: {
      default: 2,
      min: 1,
      max: 3,
      about: 'Number of concentric harmonic shockwave crests radiating from the clap (rounded to a whole number).',
    },
    afterglowHold: {
      default: 0.84,
      min: 0.45,
      max: 0.9,
      about: 'Duration in seconds that the warm afterimage lingers over the stone amphitheatre benches before settling.',
    },
    confetti: {
      default: 18,
      min: 0,
      max: 40,
      about: 'Festive paper bits and stone flecks kicked upward off the nearest benches by the clap wave; 0 for none.',
    },
  },
  variants: {
    veshFirstClap: {
      about: 'Crisp torchlit stone amphitheatre palm strike with warm amber bench afterimage and bright sparks.',
      colors: ['#ffd06b', '#52445e', '#ff8c42'],
      params: { clapForce: 1.15, glowTint: 1.35, tierCount: 3 },
    },
    grandEncore: {
      about: 'Thunderous full-hall standing ovation with wide triple shockwaves, dense sparks, and festive confetti.',
      colors: ['#ff5c8a', '#35325c', '#ffe26a'],
      glow: 1.3,
      params: { clapForce: 1.7, ringReach: 2.9, echoRings: 3, sparkCount: 44, confetti: 38 },
    },
    hushedSolo: {
      about: 'A quiet, intimate clap in a dim stone chamber with gentle reach, low force, and no confetti.',
      speed: 0.85,
      params: { clapForce: 0.55, ringReach: 1.45, glowTint: 0.55, sparkCount: 8, confetti: 0 },
      parts: { confettiBits: { off: true } },
    },
    bardicResonance: {
      about: 'Sapphire-and-silver acoustic shockwave ringing out across five terraced tiers with triple harmonic crests.',
      colors: ['#4fd2ff', '#283354', '#b5f3ff'],
      params: { echoRings: 3, tierCount: 5, clapForce: 1.4, glowTint: 1.5 },
    },
    benchLightWave: {
      about: 'A faint wave of cool light moves across the curved rows of benches and fades.',
      colors: ['#d2f2f7', '#26354b', '#9ce5ed'],
      speed: 0.55,
      glow: 0.4,
      sounds: { hit: {}, sparkle: {}, whoosh: {} },
      params: {
        clapForce: 0.45,
        glowTint: 0.75,
        tierCount: 4,
        ringReach: 2.6,
        afterglowHold: 0.9,
        sparkCount: 0,
        confetti: 0,
      },
      parts: {
        clapRing: { off: true },
        palmFlash: { off: true },
        echoArc: { off: true },
        clapLight: { off: true },
      },
    },
    stageSnap: {
      about: 'Fast tight front-row palm crack with rapid bench afterimage decay and crisp minimal sparks.',
      speed: 1.35,
      params: { ringReach: 1.4, afterglowHold: 0.48, tierCount: 2, sparkCount: 14, confetti: 8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
