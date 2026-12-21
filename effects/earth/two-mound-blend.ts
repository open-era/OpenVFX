import { clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { moundBlend, moundPad, moundSide } from '../../shapes/mound-blend.ts';

type Params = 'spread' | 'height' | 'blend' | 'swirl' | 'grains' | 'dust' | 'lean' | 'pad';

// Play length in seconds: two piles of coloured powder rise out of the ground, lean and flow together into one
// marbled mound, then melt back into the ground. Times below are seconds into the play.
const DUR = 2.8;
const RISE_END = 1.0;
const LEAN_START = 0.7;
const LEAN_END = 1.45;
const MERGE_AT = 1.18;
const BLEND_OPEN = 0.72;
const BLEND_FULL = 1.6;
const MELT_START = 1.95;
const MELT_END = 2.62;

function paint(fx: Fx<Params>): void {
  const { spread: spreadIn, height: heightIn, blend: blendIn, swirl, grains, dust, lean, pad } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const R = heightIn * k;
  const spread = spreadIn * k;
  const phase = fx.rand.range(0, 1);

  const tOf = (u: number): number => u * DUR;
  const seg = (t: number, a: number, b: number): number => clamp01((t - a) / Math.max(1e-3, b - a));

  // Radius of each mound: rises out of the ground, swells a little, sinks into the melt.
  const moundSize = (u: number): number => {
    const t = tOf(u);
    const rise = ease.outCubic(seg(t, 0, RISE_END));
    const swell = 1 + 0.06 * ease.out(seg(t, 0.85, 1.6));
    const sink = 1 - 0.78 * ease.in(seg(t, MELT_START, MELT_END));
    return R * rise * swell * sink;
  };
  // Distance of each mound centre from the middle: starts apart, leans together to blend, settles in the melt.
  const moundDist = (u: number): number => {
    const t = tOf(u);
    const leanT = ease.inOut(seg(t, LEAN_START, LEAN_END));
    const parked = spread + (lean * R - spread) * leanT;
    return parked * (1 - 0.12 * ease.in(seg(t, MELT_START, MELT_END)));
  };
  // How far each dome has dissolved by erosion.
  const erode = (u: number): number => ease.in(seg(tOf(u), MELT_START, MELT_END - 0.06));
  // Growth and dissolve of the marbled lobe at the seam.
  const blendReach = (u: number): number => {
    const t = tOf(u);
    const open = ease.outCubic(seg(t, BLEND_OPEN, BLEND_FULL));
    return open * (1 - ease.in(seg(t, 2.15, 2.5)));
  };
  // How strongly the two colours mingle once the mounds meet.
  const blendAmount = (u: number): number => blendIn * (0.35 + 0.65 * ease.inOut(seg(tOf(u), BLEND_OPEN, BLEND_FULL + 0.25)));

  // Ground pad under the pair: its quad holds both footprints at any pad value; the lobes slide with the centres.
  const padQuad = (spread + R * 1.32 * 1.05) * 1.09;
  const padGrow = (u: number): number => {
    const t = tOf(u);
    return ease.outCubic(seg(t, 0.05, 0.95)) * (1 - 0.85 * ease.in(seg(t, MELT_START + 0.05, MELT_END)));
  };
  const padRipple = (u: number): number => seg(tOf(u), 0.85, 1.95);

  // 1. Blended pad on the ground: two coloured footprints that slide together and stir where they overlap.
  fx.shape(moundPad, {
    name: 'groundPad',
    space: 'ground',
    dur: DUR,
    size: padQuad,
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    alpha: keys([0, 0], [0.05, 1], [0.66, 1], [0.9, 0], [1, 0]),
    glow: soft ? 0.12 : 0.03,
    p: {
      sep: (u: number): number => moundDist(u) / padQuad,
      rad: (u: number): number => (R * 1.32 * pad * padGrow(u)) / padQuad,
      flow: 0.35 + 0.65 * blendIn,
      ripple: padRipple,
      phase,
    },
  });

  // 2. Coloured powder dust rolling up behind each pile, lifting gently.
  const dustCount = Math.max(1, Math.round(dust * fx.intensity));
  for (const side of [-1, 1] as const) {
    const left = side < 0;
    fx.field({
      name: 'dust',
      sprite: 'puff',
      at: 0.45,
      emit: 1.0,
      count: dustCount,
      life: [0.55, 0.85],
      from3d: { shape: 'box', w: spread * 1.1, h: 0.3 * R, d: 0.5 * R, at: [side * spread * 0.85, 0.22 * R, 0] },
      dir: Math.PI / 2,
      spread: 1.9,
      speed: [0.15, 0.55],
      gravity: -0.14,
      drag: 1.0,
      alpha: 0.65,
      size: [0.28 * k, 0.48 * k],
      sizeOver: keys([0, 0.45], [0.3, 1.0], [0.7, 0.92], [1, 0]),
      color: left ? ['secondary', 'primary'] : ['secondary', 'accent'],
      glow: soft ? 0.12 : 0.02,
    });
  }

  // 3. A ground ripple from where the two piles meet, drawn before the piles so their feet stand in front of it.
  fx.shape(ring, {
    name: 'mergeRing',
    space: 'ground',
    at: MERGE_AT,
    dur: 0.62,
    size: (R * 1.5 + spread * 0.55) * 1.04,
    color: 'primary',
    color2: 'core',
    alpha: keys([0, 0.9], [0.45, 0.8], [0.82, 0.4], [1, 0]),
    glow: soft ? 0.5 : 0.12,
    p: { radius: ramp(0.16, 0.86, ease.outCubic), width: ramp(0.13, 0.025, ease.out), bloom: 1 },
  });

  // 4. The two mounds, built in 3D as ground dome meshes with side-view heap shapes as their flat fallback.
  const moundAlpha = keys([0, 0], [0.06, 1], [0.66, 1], [0.93, 0], [1, 0]);
  for (const side of [-1, 1] as const) {
    const left = side < 0;
    const body: Role = left ? 'primary' : 'accent';
    // The right pile is shaded with its own accent hue so its shade never muddies against the primary palette;
    // the left pile shades into the secondary role.
    const shade: Role = left ? 'secondary' : 'accent';
    const shine: Role = 'core';
    fx.mesh({
      name: left ? 'moundLeft' : 'moundRight',
      geometry: 'dome',
      size: moundSize,
      radius: moundDist,
      rot: left ? Math.PI : 0,
      variation: 0.04,
      color: body,
      color2: shade,
      color3: shine,
      rim: 0.8,
      emissive: 0.3,
      erode,
      fallback: {
        shape: moundSide,
        spec: {
          dur: DUR,
          pos: (u: number): [number, number] => [side * moundDist(u), 0.5 * moundSize(u)],
          size: [(u: number): number => 1.04 * moundSize(u), (u: number): number => 0.52 * moundSize(u)],
          color: body,
          color2: shade,
          color3: shine,
          alpha: moundAlpha,
          glow: soft ? 0.1 : 0.02,
          p: { phase: phase + (left ? 0 : 0.37), lit: 1 },
        },
      },
    });
  }

  // 5. The blended seam: a rounded marbled lobe that swells between the mounds as their colours mingle.
  fx.shape(moundBlend, {
    name: 'blend',
    dur: DUR,
    pos: [0, 0.6 * R],
    size: [1.5 * R, 0.68 * R],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    alpha: keys([0, 0], [0.25, 0], [0.33, 1], [0.84, 1], [0.91, 0], [1, 0]),
    glow: soft ? 0.18 : 0.04,
    p: {
      reach: blendReach,
      blend: blendAmount,
      swirl,
      phase,
    },
  });

  // 6. Powder grains thrown up from both mounds in 3D and falling back under gravity.
  const grainCount = Math.max(2, Math.round(grains * fx.intensity));
  const grainSize = [0.04 * k, 0.085 * k] as const;
  for (const side of [-1, 1] as const) {
    const left = side < 0;
    fx.field({
      name: 'grains',
      sprite: 'mote',
      at: 0.2,
      emit: 1.25,
      count: grainCount,
      life: [0.45, 0.8],
      from3d: { shape: 'sphere', r: 0.42 * R, at: [side * spread * 0.8, 0.42 * R, 0] },
      dir: Math.PI / 2,
      spread: 1.15,
      speed: [0.45, 1.45],
      gravity: 2.2,
      drag: 0.6,
      size: grainSize,
      sizeOver: fall(0.25, ease.out),
      alphaOver: fade(0.08, 0.45),
      color: left ? ['core', 'primary', 'secondary'] : ['core', 'accent', 'secondary'],
      glow: soft ? 0.45 : 0.12,
    });
  }

  fx.sound('rise', { volume: 0.55 });
  fx.sound('pop', { at: MERGE_AT, volume: 0.5 });
  fx.feel({ at: MERGE_AT, shake: 0.08, zoom: 0.03 });
}

export default defineEffect({
  id: 'earth.two-mound-blend',
  title: 'Two colored mounds blending',
  category: 'earth',
  use: 'Play on open ground when two piles of coloured powder rise and flow together into one marbled mound.',
  find: {
    en: ['two colored mounds blending', 'two colored mounds', 'colored mounds merge', 'two-tone powder piles', 'mound blend'],
    zh: ['彩色土堆融合', '双色土丘融合', '两堆彩沙融合', '双色沙丘交融'],
  },
  events: ['spawn', 'spell.cast'],
  timing: 'once',
  duration: DUR,
  extent: 2.7,
  extentMax: 4.4,
  center: [0, 0.75],
  kind: 'grains',
  objects: [],
  elemental: true,
  params: {
    spread: { default: 1.05, min: 0.65, max: 1.5, about: 'Half the distance between the two mound centres.' },
    height: { default: 1.0, min: 0.6, max: 1.3, about: 'Radius and height of each mound.' },
    blend: { default: 0.65, min: 0.1, max: 1, about: 'How strongly the two colours mingle where the mounds meet.' },
    swirl: { default: 1.0, min: 0.4, max: 2.0, about: 'Frequency of the marbled swirls inside the blend.' },
    grains: { default: 44, min: 12, max: 90, about: 'Powder grains thrown off each mound.' },
    dust: { default: 8, min: 4, max: 18, about: 'Soft powder clouds billowing up behind each pile.' },
    lean: { default: 0.62, min: 0.35, max: 0.85, about: 'How close the two mound centres come as they blend.' },
    pad: { default: 1.0, min: 0.7, max: 1.05, about: 'How far the coloured pad spreads on the ground under them.' },
  },
  variants: {
    pastel: {
      about: 'Soft pastel powders with broad, gentle marbling and a slower swell.',
      colors: ['#ffb3c7', '#8fd3ff', '#fff2a8'],
      params: { blend: 1, swirl: 1.5, height: 0.9 },
      speed: 0.85,
    },
    twinPeaks: {
      about: 'Tall, far-apart peaks that barely mix at their seam.',
      colors: ['#ff7a2a', '#5a2cff', '#ffd166'],
      params: { spread: 1.45, height: 1.25, lean: 0.72, blend: 0.25, swirl: 0.7 },
    },
    marbled: {
      about: 'Rich swirled marbling with a dense powder cloud around it.',
      colors: ['#ff2d95', '#1ec8ff', '#ffe36b'],
      params: { blend: 1, swirl: 2.0, grains: 90, dust: 18, pad: 1.05 },
    },
    mini: {
      about: 'A small, quick pair of mounds for tight spaces.',
      scale: 0.58,
      params: { height: 0.8, spread: 0.85, grains: 24, dust: 5 },
      speed: 1.2,
    },
  },
  build(fx) {
    paint(fx as Fx<Params>);
  },
});
