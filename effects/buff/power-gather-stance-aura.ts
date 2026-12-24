import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { ankleSheath, sandalSeep } from '../../shapes/buff-power-gather-stance-aura.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'heelDepth'
  | 'glowWarmth'
  | 'dustCount'
  | 'ringRadius'
  | 'ankleHeight'
  | 'moteCount'
  | 'ribbonWidth';

const DURATION = 1.4;
const UP = Math.PI / 2;
const ROOM = 1.18;

/** Shared builder for normal and reduced-motion plays. `calm` stills swirl, pulse and dust kick while preserving the warm grounded rise. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.ringRadius;
  const H = fx.p.ankleHeight;
  const depth = fx.p.heelDepth;
  const warmth = fx.p.glowWarmth;
  const dustN = fx.p.dustCount;
  const moteN = fx.p.moteCount;
  const rWidth = fx.p.ribbonWidth;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Heel press settle curve: plants firmly, holds steady through the stance, then closes cleanly by u = 0.92.
  const seepReveal = (u: number): number => {
    if (u < 0.14) return 0.25 + 0.75 * ease.outCubic(u / 0.14);
    if (u < 0.74) return 1;
    if (u >= 0.92) return 0;
    return 1 - ease.in((u - 0.74) / 0.18);
  };

  // Ground seep ring slips outward from tightly around the sandal sole across the packed earth, then holds steady.
  const seepRingR = (u: number): number => {
    const spread = 0.38 + 0.36 * ease.outCubic(Math.min(1, u / 0.3));
    const settlePulse = calm ? 0 : 0.015 * Math.sin(u * TAU * 2) * (u > 0.3 && u < 0.74 ? 1 : 0);
    return spread + settlePulse;
  };

  // Ring width stays bold enough for clean toon colour fill and solid pixel edges, thinning cleanly to 0 before exit.
  const baseRingW = Math.max((0.078 + 0.028 * warmth) * Math.sqrt(chunk), pix ? 0.115 / (R * ROOM) : 0);
  const seepRingW = (u: number): number => {
    if (u < 0.1) return baseRingW * (0.5 + 0.5 * ease.out(u / 0.1));
    if (u < 0.72) return baseRingW * (1 - 0.08 * Math.min(1, (u - 0.1) / 0.3));
    if (u >= 0.89) return 0;
    return baseRingW * 0.92 * (1 - ease.in((u - 0.72) / 0.17));
  };

  // 1. Pressed rear-heel sandal imprint & thin seeping ground ring (space: 'ground').
  fx.shape(sandalSeep, {
    name: 'heelPrint',
    at: 0,
    dur: 1.26,
    space: 'ground',
    size: R * ROOM * k,
    rot: (fx.rand.next() - 0.5) * 0.24,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: 0.75,
    alpha: flat ? 1 : keys([0, 0.22], [0.1, 1], [0.74, 0.95], [0.92, 0]),
    p: {
      ringR: seepRingR,
      ringW: seepRingW,
      heelR: 0.27 + 0.06 * depth,
      depth,
      warmth,
      reveal: seepReveal,
      bloom: soft ? 0.8 + 0.32 * warmth : 0,
    },
  });

  // Soft warm seepage pool beneath the heel on soft-light themes only.
  if (soft) {
    fx.shape(glow, {
      name: 'heelPrint',
      at: 0.02,
      dur: 1.18,
      space: 'ground',
      size: R * (0.85 + 0.16 * warmth) * k,
      color: 'primary',
      color2: 'core',
      glow: 0.9,
      alpha: keys([0, 0], [0.14, 0.32 + 0.16 * warmth], [0.7, 0.26 + 0.12 * warmth], [0.95, 0]),
      p: { radius: 0.95, power: 1.9 },
    });
  }

  // 2. Thin outer seep wave slipping across the packed earth right as the heel plants.
  if (flat) {
    fx.shape(solidRing, {
      name: 'seepWave',
      at: 0.05,
      dur: 0.54,
      space: 'ground',
      size: R * 1.28 * k,
      color: 'secondary',
      color2: 'accent',
      glow: 0,
      p: {
        radius: ramp(0.32, 0.92, ease.outCubic),
        width: keys([0, 0.075 * chunk], [0.22, 0.085 * chunk * (0.75 + 0.25 * depth)], [0.9, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'seepWave',
      at: 0.05,
      dur: 0.56,
      space: 'ground',
      size: R * 1.32 * k,
      color: 'secondary',
      color2: 'accent',
      glow: 0.7,
      alpha: keys([0, 0], [0.14, 0.85], [0.95, 0]),
      p: {
        radius: ramp(0.32 / ROOM, 0.92 / ROOM, ease.outCubic),
        width: ramp((0.085 / ROOM) * (0.8 + 0.25 * depth), 0.018 / ROOM, ease.out),
        bloom: 0.75,
      },
    });
  }

  // 3. Warm light sheath climbing gently from the pressed sandal sole up to the ankle, then holding steady.
  const sheathHalfH = H * 0.6 * k;
  const sheathHalfW = (0.52 + 0.28 * R) * k;
  const climbCurve = (u: number): number => {
    if (u < 0.4) return ease.outCubic(u / 0.4);
    const holdBreath = calm ? 0 : 0.022 * Math.sin(((u - 0.4) / 0.6) * TAU * 1.5);
    return Math.min(1, 0.96 + holdBreath);
  };
  const exitCurve = (u: number): number => {
    if (u < 0.72) return 0;
    if (u >= 0.92) return 1;
    return ease.in((u - 0.72) / 0.2);
  };

  fx.shape(ankleSheath, {
    name: 'ankleGlow',
    at: 0.08,
    dur: 1.18,
    pos: [0, sheathHalfH * 0.88],
    size: [sheathHalfW, sheathHalfH],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: 0.8,
    alpha: flat ? 1 : keys([0, 0], [0.14, 0.95], [0.74, 0.9], [0.94, 0]),
    p: {
      climb: climbCurve,
      exit: exitCurve,
      warmth,
      depth,
      scroll: calm ? 0 : ramp(0, 1.3),
      cuffW: (0.1 + 0.04 * warmth) * Math.sqrt(chunk),
      bloom: soft ? 0.85 + 0.28 * warmth : 0,
    },
  });

  // 4. Three curling light ribbons climbing gently from the sandal seam up around the ankle and holding poised.
  const ribbonCount = calm ? 2 : 3;
  const ribbonColors: readonly (readonly ('core' | 'primary' | 'secondary' | 'accent')[])[] = [
    ['core', 'accent', 'primary'],
    ['secondary', 'accent', 'core'],
    ['primary', 'secondary', 'accent'],
  ];
  const baseRibbonW = (0.068 + 0.026 * chunk) * rWidth * k;
  const phaseSeed = fx.rand.next() * TAU;

  for (let i = 0; i < ribbonCount; i += 1) {
    const startAngle = calm ? i * Math.PI : phaseSeed + (i * TAU) / ribbonCount;
    const dirSign = i === 1 ? -1 : 1;
    const twist = calm ? 0.12 : 1.95;
    const heightScale = (0.86 + 0.14 * (i / Math.max(1, ribbonCount - 1))) * H * k;
    const baseRadius = (0.38 + 0.26 * R) * k;
    const topRadius = (0.18 + 0.14 * R) * k;

    fx.ribbon({
      name: 'climbStreams',
      at: 0.1 + i * 0.035,
      dur: 1.12 - i * 0.03,
      segments: 20,
      color: ribbonColors[i]!,
      glow: 0.85,
      alpha: flat ? 1 : keys([0, 0], [0.16, 0.92], [0.72, 0.86], [0.93, 0]),
      head: (u) => ease.outCubic(Math.min(1, u / 0.46)),
      tail: (u) => {
        if (u < 0.58) return 0.06 * ease.out(u / 0.58);
        if (u >= 0.92) return 1;
        return 0.06 + 0.94 * ease.in((u - 0.58) / 0.34);
      },
      width: (u) => {
        if (u < 0.14) return baseRibbonW * ease.out(u / 0.14);
        if (u < 0.7) return baseRibbonW * (1 - 0.1 * ((u - 0.14) / 0.56));
        if (u >= 0.91) return 0;
        return baseRibbonW * 0.9 * (1 - ease.in((u - 0.7) / 0.21));
      },
      taper: (s) => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.55 * (0.45 + 0.55 * s),
      path: (s, u) => {
        const spinOffset = calm ? 0 : dirSign * u * 1.2;
        const a = startAngle + dirSign * s * twist + spinOffset;
        const rad = baseRadius + (topRadius - baseRadius) * ease.smooth(s);
        const y = 0.04 + heightScale * s;
        return [Math.cos(a) * rad, y + Math.sin(a) * rad * 0.18];
      },
    });
  }

  // 5. Packed-earth dust puffs and grit specks kicked out around the sinking heel, falling back under real gravity.
  if (dustN > 0) {
    const kickScale = (0.72 + 0.38 * depth) * (0.8 + 0.2 * R) * (calm ? 0.55 : 1);
    const puffCount = Math.max(1, Math.round(dustN * 0.65 * fx.intensity));
    const gritCount = Math.max(1, Math.round(dustN * 0.35 * fx.intensity));
    const dustSizeOver = pix
      ? keys([0, 0.45], [0.16, 1], [0.68, 0.82], [1, 0])
      : keys([0, 0.35], [0.2, 1], [0.76, 0.88], [1, 0.12]);

    fx.sprites({
      name: 'dust',
      at: 0.03,
      sprite: 'puff',
      count: puffCount,
      emit: 0.12,
      life: [0.36, 0.62],
      from: { shape: 'box', w: R * 1.15, h: 0.14, at: [0, 0.12] },
      dir: UP,
      spread: 2.35,
      speed: [1.2 * kickScale, 2.4 * kickScale],
      drag: 2.4,
      gravity: 4.8,
      size: [0.08 * k, 0.16 * k],
      sizeOver: dustSizeOver,
      alphaOver: pix ? undefined : fade(0.08, 0.42),
      rot: [-0.8, 0.8],
      spin: calm ? 0 : [-1.8, 1.8],
      color: ['secondary', 'primary'],
      glow: 0.18,
    });

    fx.sprites({
      name: 'dust',
      at: 0.02,
      sprite: 'shard',
      count: gritCount,
      emit: 0.08,
      life: [0.28, 0.54],
      from: { shape: 'ring', r: R * 0.52, at: [0, 0.1] },
      dir: UP,
      spread: 2.2,
      speed: [1.55 * kickScale, 2.95 * kickScale],
      drag: 2.0,
      gravity: 6.4,
      size: [0.045 * k, 0.075 * k],
      aspect: [1.3, 2.1],
      sizeOver: pix ? keys([0, 0.6], [0.15, 1], [0.72, 0.78], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fade(0.05, 0.35),
      rot: 'velocity',
      color: ['accent', 'secondary'],
      glow: 0.45,
    });
  }

  // 6. Warm light motes seeping up from the sandal seam and drifting gently to the ankle with real buoyancy.
  if (moteN > 0) {
    const riseScale = (H / 1.45) * (calm ? 0.72 : 1);
    const moteSizeOver = pix
      ? keys([0, 0.45], [0.16, 1], [0.68, 0.82], [1, 0])
      : keys([0, 0.25], [0.18, 1], [0.74, 0.8], [1, 0.12]);

    fx.sprites({
      name: 'motes',
      at: 0.1,
      sprite: 'mote',
      count: Math.max(1, Math.round(moteN * fx.intensity)),
      emit: 0.34,
      life: [0.42, 0.6],
      from: { shape: 'ring', r: R * 0.46, at: [0, 0.06] },
      dir: UP,
      spread: calm ? 0.12 : 0.38,
      speed: [0.45 * riseScale, 0.95 * riseScale],
      drag: 0.65,
      gravity: -2.1 * riseScale,
      size: [0.052 * (0.82 + 0.22 * warmth) * k, 0.095 * (0.82 + 0.22 * warmth) * k],
      sizeOver: moteSizeOver,
      alphaOver: pix ? undefined : fade(0.12, 0.38),
      wobble: calm ? undefined : { amp: 0.08, freq: 1.5 },
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
    });
  }

  // 7. Grounded warm light illuminating the sandal and ankle area.
  fx.light({
    name: 'light',
    at: 0.02,
    dur: 1.24,
    pos: [0, 0.35 * H],
    color: 'primary',
    intensity: keys([0, 0], [0.14, 1.05 * (0.65 + 0.45 * warmth)], [0.72, 0.88 * (0.65 + 0.45 * warmth)], [0.94, 0]),
    radius: (2.2 + 1.4 * R) * k,
  });

  // Grounded stance feel & timed audio cues.
  if (!calm) {
    fx.feel({ at: 0.03, shake: 0.14 * (0.6 + 0.45 * depth), zoom: 0.022 * (0.6 + 0.45 * depth) });
  }
  fx.sound('heavy', { at: 0.02, volume: 0.52 * (0.75 + 0.25 * depth), pitch: 0.85 });
  fx.sound('rise', { at: 0.14, volume: 0.46, pitch: 0.9 + 0.18 * warmth });
  fx.sound('charge', { at: 0.44, volume: 0.38, pitch: 1.0 });
}

export default defineEffect({
  id: 'buff.power-gather-stance-aura',
  title: 'Power Gather Stance Aura',
  category: 'buff',
  kind: 'glow',
  objects: ['heelPrint'],
  use: 'A fighter presses their rear heel into packed earth to root a power-gathering stance, seeping warm light from beneath the sandal up to the ankle. Play it at the fighter\'s rear foot.',
  find: {
    en: [
      'power gather stance',
      'stance aura',
      'heel sink glow',
      'martial arts stance',
      'rooted stance',
      'sandal glow',
      'ankle aura',
      'charge stance',
      'chi gather',
    ],
    zh: ['聚力架势', '扎马步光环', '脚跟沉力', '武术蓄力', '足底光晕', '聚气起势'],
  },
  events: ['footstep', 'land', 'pickup.powerup'],
  source: 'power-gather-stance-aura/heel-sink-sandal-glow',
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  // At ringRadius 1.75, ankleHeight 2.3 and heelDepth 1.8, the seep wave reaches 2.31 below origin
  // (2.76 from center [0, 0.45]) and rising motes + dust reach up to ~3.0 from center.
  extentMax: 3.15,
  center: [0, 0.45],
  elemental: true,
  params: {
    heelDepth: {
      default: 1,
      min: 0.4,
      max: 1.8,
      about: 'How deeply the rear heel presses into packed earth, strengthening the sole imprint, pressure seams and dust kick.',
    },
    glowWarmth: {
      default: 1,
      min: 0.3,
      max: 1.8,
      about: 'Radiance of the warm light seeping from under the sandal and crowning the ankle cuff.',
    },
    dustCount: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Packed-earth dust puffs and grit specks kicked out around the sinking heel; 0 for none.',
    },
    ringRadius: {
      default: 1.05,
      min: 0.6,
      max: 1.75,
      about: 'Radius of the seeping ground ring and sandal imprint in units.',
    },
    ankleHeight: {
      default: 1.45,
      min: 0.75,
      max: 2.3,
      about: 'How high the warm aura sheath, ribbons and motes climb from the heel toward the ankle, in units.',
    },
    moteCount: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Warm rising light motes drifting up from the sandal seam; 0 for none.',
    },
    ribbonWidth: {
      default: 1,
      min: 0.45,
      max: 1.85,
      about: 'Thickness of the curling light ribbons climbing from the sandal to the ankle.',
    },
  },
  variants: {
    amberRoot: {
      about: 'Deep earthen stance in warm amber and gold: a heavy heel press with thick dust and a broad golden ankle glow.',
      colors: ['#ff9e2c', '#b84b14', '#ffe27a'],
      params: { heelDepth: 1.6, glowWarmth: 1.5, dustCount: 30, ringRadius: 1.45, ribbonWidth: 1.4 },
      shake: 1.5,
    },
    jadeBreath: {
      about: 'Quiet jade stance: slender ribbons and floating motes climbing high with no kicked dust.',
      colors: ['#2ee6a6', '#0e7c6b', '#b8ffe6'],
      params: { heelDepth: 0.6, glowWarmth: 1.15, dustCount: 0, ankleHeight: 2.05, moteCount: 28, ribbonWidth: 0.7 },
      parts: { dust: { off: true } },
      sounds: { heavy: 'whoosh' },
    },
    ironStance: {
      about: 'Heavy crimson-iron footing: low, compact, intense ground pressure with fast settle and bold ribbons.',
      colors: ['#ff4242', '#7a1929', '#ffb84d'],
      speed: 1.3,
      params: { heelDepth: 1.75, ringRadius: 1.55, ankleHeight: 0.95, dustCount: 28, ribbonWidth: 1.65, moteCount: 8 },
      shake: 1.8,
    },
    quietStep: {
      about: 'Subtle poised footing: compact radius, soft glow, slow climb and minimal dust for calm focus.',
      colors: ['#6bb8ff', '#2c5da8', '#d9f2ff'],
      speed: 0.75,
      params: { heelDepth: 0.5, glowWarmth: 0.65, dustCount: 6, ringRadius: 0.75, ankleHeight: 1.1, moteCount: 8, ribbonWidth: 0.6 },
      parts: { seepWave: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
