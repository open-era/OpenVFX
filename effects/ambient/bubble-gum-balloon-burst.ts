import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { bubbleGumWad, gumSheenRing } from '../../shapes/ambient-bubble-gum-balloon-burst.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param =
  | 'wadWarmth'
  | 'glowTint'
  | 'chewTempo'
  | 'wadSize'
  | 'biteSquash'
  | 'sheenReach'
  | 'sugarSpecks'
  | 'glossGlints';

// 2 s is an exact integer number of frames in toon (30 at 15 fps) and pixel (24 at 12 fps).
const PERIOD = 2;
const OPEN = 0.35;
const RELEASE = 0.55;
const UP = Math.PI / 2;

/** Builds a curved elastic gloss-strand arc hugging the chewing gum wad. */
function makeGlossArc(
  baseRadius: number,
  startAng: number,
  spanRad: number,
  beats: number,
  squash: number,
): (s: number, u: number) => [number, number, number] {
  return (s: number, u: number) => {
    const ph = (u * beats) % 1;
    const bite = Math.max(0, Math.sin(ph * Math.PI)) ** 2;
    const sq = 0.1 * squash * bite;
    const ang = startAng + u * 0.45 + s * spanRad;
    return [Math.cos(ang) * baseRadius * (1 + sq), Math.sin(ang) * baseRadius / (1 + sq * 1.1),
      baseRadius * (0.24 * Math.sin(ang) + 0.16 * Math.sin(s * Math.PI)) * (1 + sq)];
  };
}

/** Balloon-stretch-then-pop close curve: swells taut over the first 22% of release, then snaps cleanly to 0 by 44%. */
function makePopClose(flat: boolean): (e: number) => number {
  return (e: number): number => {
    if (e < 0.22) return 1 + 0.16 * ease.out(e / 0.22);
    if (e >= 0.44) return 0;
    const t = (e - 0.22) / 0.22;
    const val = 1.16 * (1 - ease.in(t));
    if (flat && val < 0.18) return 0;
    return val;
  };
}

/** Shared builder for standard and reduced-motion playback. */
function buildGum(fx: Fx<Param>, calm: boolean): void {
  const { wadSize: R, wadWarmth: warmth, glowTint: tint, chewTempo, biteSquash, sheenReach, sugarSpecks, glossGlints } = fx.p as Record<Param, number>;
  const beats = calm ? 1 : Math.max(1, Math.round(chewTempo));
  const squash = biteSquash * (calm ? 0.35 : 1);
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const phase = fx.rand.next();

  // Wad quad sized with generous margin around radius 0.56 so chew squash & pop swell never clip the quad.
  const wadQuad = R / 0.56;
  // Tight organic sheen halo hugging right around the chewing wad (expands softly with sheenReach).
  const haloQuad = (R * (1.06 + 0.14 * sheenReach)) / 0.62;
  const popClose = makePopClose(flat);
  const introAlpha = flat ? 1 : fade(0.14, 0);
  const handoffAlpha = (u: number): number =>
    u < 1 ? (typeof introAlpha === 'function' ? introAlpha(u) : introAlpha) : 0;
  const shrinkSprites = { size: keys([0, 1], [0.3, 0]) };

  const wadParams = {
    radius: 0.56,
    beats,
    squash,
    warmth,
    tint,
    phase,
    solid: flat ? 1 : 0,
  };
  const haloParams = {
    radius: 0.62,
    width: (0.032 + 0.018 * sheenReach) * Math.sqrt(chunk),
    beats,
    squash,
    warmth,
    tint,
    phase,
    solid: flat ? 1 : 0,
  };

  // ---- Opening (0..OPEN): gum wad puffs cleanly open and hands off invisibly to the standing chew loop.
  const inflate = (u: number) => 0.28 + 0.72 * ease.outBack(u);
  const cheeks = [-1, 0, 1] as const;
  for (const cheek of cheeks) {
    fx.shape(bubbleGumWad, {
      name: 'gumWad', facing: 'upright',
      pos: u => [0, 0, cheek * 0.29 * R * inflate(u)],
      loop: false,
      dur: OPEN,
      size: u => wadQuad * inflate(u),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: flat || cheek !== 0 ? 0 : 0.28,
      alpha: handoffAlpha,
      p: { ...wadParams, cheek, active: 0 },
    });
  }

  fx.shape(gumSheenRing, {
    name: 'sheenHalo', facing: 'upright', pos: [0, 0, 0],
    loop: false,
    dur: OPEN,
    size: (u: number): number => haloQuad * (0.35 + 0.65 * ease.outCubic(u)),
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: flat ? 0 : 0.72,
    alpha: handoffAlpha,
    p: { ...haloParams, active: 0 },
  });

  // ---- Standing loop (from OPEN onward, exact 2 s period)
  // 1. Plump chewed pink gum wad warming and squashing rhythmically on every jaw beat.
  for (const cheek of cheeks) {
    fx.shape(bubbleGumWad, {
      name: 'gumWad', facing: 'upright',
      pos: u => [0, 0, cheek * R * (0.29 + 0.055 * squash * Math.sin(u * beats * Math.PI) ** 2)],
      at: OPEN,
      size: wadQuad,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: flat || cheek !== 0 ? 0 : 0.28,
      p: { ...wadParams, cheek, active: 1 },
      close: { size: popClose },
    });
  }

  // 2. Breathing glossy warmth halo framing the wad and brightening on each chew beat.
  fx.shape(gumSheenRing, {
    name: 'sheenHalo', facing: 'upright', pos: [0, 0, 0],
    at: OPEN,
    size: haloQuad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: flat ? 0 : 0.75,
    p: { ...haloParams, active: 1 },
    close: { size: popClose },
  });

  // 3. Rhythmic chew pulse ring expanding gently across the warming surface (1 s period divides 2 s cleanly).
  const pulseQuad = R * (0.98 + 0.24 * sheenReach);
  const pulseW = (0.048 + 0.025 * sheenReach) * Math.sqrt(chunk);
  if (flat) {
    fx.shape(solidRing, {
      name: 'chewPulses', facing: 'upright',
      pos: u => [0, 0, R * 0.38 * (1 - u * u)],
      at: OPEN,
      dur: PERIOD / 2,
      size: pulseQuad,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.28, 0.88, ease.out),
        width: keys([0, 0], [0.14, pulseW * 1.15], [0.75, pulseW * 0.4], [0.92, 0], [1, 0]),
      },
      close: { size: popClose },
    });
  } else {
    fx.shape(ring, {
      name: 'chewPulses', facing: 'upright',
      pos: u => [0, 0, R * 0.38 * (1 - u * u)],
      at: OPEN,
      dur: PERIOD / 2,
      size: pulseQuad * 1.14,
      color: 'accent',
      color2: 'core',
      glow: 0.78,
      alpha: keys([0, 0], [0.16, 0.45 + 0.25 * Math.min(warmth, 1.5)], [0.88, 0], [1, 0]),
      p: {
        radius: ramp(0.26 / 1.14, 0.86 / 1.14, ease.out),
        width: ramp(pulseW / 1.14, (pulseW * 0.25) / 1.14),
        bloom: 0.65,
      },
      close: { size: popClose },
    });
  }

  // 4. Two elastic glossy gum-sheen ribbons hugging opposite sides of the chewing wad.
  const arcW = (0.055 + 0.03 * warmth) * Math.sqrt(R * 0.85) * (flat ? 1.15 : 1);
  const arcCount = calm ? 1 : 2;
  for (let i = 0; i < arcCount; i++) {
    const startAng = phase * TAU + i * Math.PI + 0.35;
    fx.ribbon({
      name: 'gumStrands',
      at: OPEN,
      dur: PERIOD,
      path: makeGlossArc(R * 1.04, startAng, 1.05, beats, squash),
      head: keys([0, 0.05], [0.5, 1], [1, 1]),
      tail: keys([0, 0], [0.46, 0], [0.96, 0.96], [1, 1]),
      width: keys([0, 0], [0.16, arcW], [0.84, arcW * 0.9], [1, 0]),
      taper: (s: number): number => Math.sin(clamp01(s) * Math.PI) ** 0.55,
      color: ['accent', 'core', 'primary'],
      alpha: 1,
      glow: flat ? 0 : 0.82,
      segments: 14,
      close: { size: keys([0, 1], [0.34, 0]), alpha: keys([0, 1], [0.28, 1], [0.34, 0]) },
    });
  }

  // 5. Sweet sugar specks & pink gum flecks shaking loose on each chew beat and falling under real gravity.
  if (sugarSpecks > 0) {
    fx.sprites({
      name: 'sugarSpecks',
      depthOffset: p => (p.r[3]! - 0.5) * R * (0.6 + 1.3 * p.u),
      sprite: 'shard',
      at: 0.14,
      rate: sugarSpecks * n,
      life: [0.32, 0.5],
      from: { shape: 'ring', r: R * 0.98 },
      dir: UP,
      spread: 2.4,
      speed: calm ? [0.45, 0.9] : [0.75, 1.65],
      gravity: 3.4,
      drag: 1.6,
      size: [0.068, 0.12],
      aspect: [1.2, 1.85],
      rot: [0, TAU],
      spin: calm ? [-2, 2] : [-6, 6],
      sizeOver: pix
        ? keys([0, 0.4], [0.16, 1], [0.74, 0.85], [1, 0])
        : keys([0, 0.3], [0.18, 1], [0.8, 0.72], [1, 0.15]),
      alphaOver: flat ? undefined : fade(0.08, 0.34),
      color: ['core', 'primary', 'accent'],
      glow: flat ? 0 : 0.65,
      close: shrinkSprites,
    });
  }

  // 6. Wet glossy lamplight glints twinkling across the warming gum film (0.5 s max life divides 2 s cleanly).
  if (glossGlints > 0) {
    fx.sprites({
      name: 'glossGlints',
      depthOffset: p => 0.4 * Math.sqrt(Math.max(0, R * R - p.x * p.x - p.y * p.y)),
      sprite: 'flare',
      at: 0.16,
      rate: glossGlints * n,
      life: [0.26, 0.5],
      from: { shape: 'disc', r: R * 0.88 },
      dir: UP,
      spread: 0.9,
      speed: calm ? [0.12, 0.28] : [0.22, 0.52],
      gravity: -0.5,
      drag: 1.9,
      size: [0.088, 0.16],
      rot: [0, TAU],
      spin: calm ? [-0.6, 0.6] : [-2.1, 2.1],
      sizeOver: keys([0, 0], [0.24, 1], [0.72, 0.65], [1, 0]),
      alphaOver: flat ? undefined : fade(0.1, 0.34),
      color: ['core', 'accent'],
      glow: flat ? 0 : 0.95,
      close: shrinkSprites,
    });
  }

  // Rosy warm light pulsing with the chew rhythm.
  fx.light({
    name: 'gumWad',
    at: OPEN,
    color: 'accent',
    intensity: (u: number): number => (0.55 + 0.45 * Math.max(0, Math.sin(((u * beats) % 1) * Math.PI))) * Math.min(warmth, 1.5),
    radius: R * 2.8,
    close: { alpha: keys([0, 1], [0.42, 0], [1, 0]) },
  });

  // ---- Closing POP! on stop(): crisp balloon snap ring + celebratory gum & sugar scatter finishing before RELEASE.
  const popAt = RELEASE * 0.22;
  const popDur = RELEASE * 0.62;
  if (flat) {
    fx.shape(solidRing, {
      name: 'chewPulses', facing: 'upright',
      pos: u => [0, 0, R * 0.38 * (1 - u * u)],
      when: 'stop',
      at: popAt,
      dur: popDur,
      size: R * 1.55,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.35, 0.92, ease.outCubic),
        width: keys([0, 0.14 * Math.sqrt(chunk)], [0.55, 0.06 * Math.sqrt(chunk)], [0.9, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'chewPulses', facing: 'upright',
      pos: u => [0, 0, R * 0.38 * (1 - u * u)],
      when: 'stop',
      at: popAt,
      dur: popDur,
      size: R * 1.68,
      color: 'accent',
      color2: 'core',
      glow: 0.9,
      alpha: keys([0, 0.9], [0.85, 0], [1, 0]),
      p: {
        radius: ramp(0.32 / 1.1, 0.92 / 1.1, ease.outCubic),
        width: ramp(0.15 / 1.1, 0.02 / 1.1),
        bloom: 0.75,
      },
    });
  }

  if (sugarSpecks > 0) {
    fx.sprites({
      name: 'sugarSpecks',
      depthOffset: p => (p.r[3]! - 0.5) * R * (0.6 + 1.3 * p.u),
      when: 'stop',
      sprite: 'shard',
      at: popAt,
      count: Math.max(6, Math.round(sugarSpecks * 0.75 * k)),
      emit: 0.03,
      life: [0.14, 0.24],
      from: { shape: 'ring', r: R * 0.9 },
      speed: calm ? [1.2, 2.2] : [2.0, 3.6],
      gravity: 3.8,
      drag: 2.2,
      size: [0.075, 0.13],
      aspect: [1.3, 2.1],
      rot: [0, TAU],
      spin: [-7, 7],
      sizeOver: keys([0, 0.45], [0.18, 1], [0.65, 0.65], [0.82, 0], [1, 0]),
      alphaOver: flat ? undefined : fade(0.06, 0.32),
      color: ['core', 'primary', 'accent'],
      glow: flat ? 0 : 0.75,
    });
  }

  fx.sound('rise', { volume: 0.38, pitch: 1.14 });
  fx.sound('charge', { loop: true, volume: 0.2, pitch: 1.06 });
  fx.sound('pop', { when: 'stop', at: popAt, volume: 0.76, pitch: 1.24 });
}

export default defineEffect({
  id: 'ambient.bubble-gum-balloon-burst',
  title: 'Bubble gum warmup pop',
  category: 'ambient',
  kind: 'deform',
  source: 'bubble-gum-balloon-burst/pink-wad-jaw-warmup-glow',
  use: 'A soft pink wad of gum warms from pale to rosy with a glossy sheen that pulses on each jaw beat, then swells and pops when stopped. Play it on a chewing character or playful prop.',
  find: {
    en: [
      'bubble gum',
      'gum wad',
      'chewing gum',
      'balloon pop',
      'pink gum',
      'glossy sheen',
      'chew pulse',
      'gum burst',
    ],
    zh: ['泡泡糖', '口香糖', '嚼糖光晕', '气球爆破', '粉色光泽', '糖球膨胀'],
  },
  events: ['buff.regen', 'ambient.fireflies'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.2,
  // At wadSize 1.75 with sheenReach 1.65 and pop ring (1.75 * 1.68 = 2.94), everything stays cleanly inside 3.9.
  extentMax: 3.9,
  elemental: true,
  params: {
    wadWarmth: {
      default: 1,
      min: 0.2,
      max: 1.8,
      about: 'How deeply the chewed wad warms from pale to rosy and brightens its glossy sheen on each bite.',
    },
    glowTint: {
      default: 0.55,
      min: 0,
      max: 1,
      about: 'Colour balance of the warming glow: 0 stays close to the primary gum tone, 1 shifts strongly into the rosy accent halo.',
    },
    chewTempo: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Jaw chew beats per 2 s cycle; rounded to a whole number so the sustained loop stays seamless.',
    },
    wadSize: {
      default: 1.24,
      min: 0.65,
      max: 1.75,
      about: 'Radius of the plump chewed gum wad in units.',
    },
    biteSquash: {
      default: 1,
      min: 0.25,
      max: 1.8,
      about: 'How strongly the soft gum wad squashes and rebounds on each chew beat.',
    },
    sheenReach: {
      default: 1,
      min: 0.45,
      max: 1.65,
      about: 'Breadth of the breathing warmth halo and surface chew pulse rings.',
    },
    sugarSpecks: {
      default: 12,
      min: 0,
      max: 30,
      about: 'Sweet sugar specks and gum flecks shaken loose per second and on pop; 0 for none.',
    },
    glossGlints: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Wet lamplight gloss sparkles twinkling across the gum film per second; 0 for none.',
    },
  },
  variants: {
    classicPink: {
      about: 'Classic rosy bubblegum warming under shop lights with plump squash and sparkling sugar specks.',
      colors: ['#ff7eb6', '#a8296a', '#ffd1eb'],
      params: { wadWarmth: 1.35, glowTint: 0.72, sugarSpecks: 18 },
    },
    spearmint: {
      about: 'Cool fresh spearmint gum with brisk four-beat chewing, crisp mint gloss and a tight sheen halo.',
      colors: ['#45e8a8', '#156b58', '#c8ffea'],
      params: { chewTempo: 4, biteSquash: 1.35, sheenReach: 0.75 },
    },
    grapeBalloon: {
      about: 'An oversized juicy grape gum wad warming slowly with deep violet cheeks and a wide glowing halo.',
      colors: ['#b56bff', '#461a7a', '#ff8ae6'],
      params: { wadSize: 1.55, chewTempo: 1, sheenReach: 1.5, glossGlints: 20 },
    },
    cinnamonHot: {
      about: 'Fiery red-hot cinnamon gum pulsing fast with intense warmth glow and heavy sugar-crystal sparks.',
      colors: ['#ff4f38', '#781422', '#ffcf5c'],
      params: { wadWarmth: 1.75, glowTint: 0.9, chewTempo: 3, sugarSpecks: 28 },
    },
    sugarFree: {
      about: 'A calm pale stick with gentle single-beat chewing, soft sheen and no loose sugar specks.',
      params: { chewTempo: 1, biteSquash: 0.45, wadWarmth: 0.55, sugarSpecks: 0 },
      parts: { sugarSpecks: { off: true } },
    },
  },
  build(fx) {
    buildGum(fx, false);
  },
  reduced(fx) {
    buildGum(fx, true);
  },
});
