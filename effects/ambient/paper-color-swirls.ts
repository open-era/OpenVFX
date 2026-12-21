import { clamp01, defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { colorSwirls, paperSheet, swirlEdge } from '../../shapes/paper-color-swirls.ts';

type Params =
  | 'sheet'
  | 'spread'
  | 'drops'
  | 'bands'
  | 'twist'
  | 'wobble'
  | 'twirl'
  | 'fine'
  | 'droplets'
  | 'pop';

const DURATION = 2.6;

/** Whole artwork eases in, holds while the ink creeps, then draws away to nothing. */
const ENVELOPE = keys([0, 0.72], [0.055, 1], [0.83, 1], [0.9, 0.82], [0.955, 0.34], [0.985, 0], [1, 0]);

/** Eased radial growth of a drop's ink front, starting at a pinpoint. */
const grow = (u: number, start: number, span: number): number =>
  0.03 + 0.97 * ease.out(clamp01((u - start) / span));

function buildSwirls(fx: Fx<Params>, calm: boolean): void {
  const P = fx.p;
  const k = Math.sqrt(fx.intensity);
  const quad = (P.sheet * k) / 0.87;
  const salt = fx.rand.range(0.6, 8.4);
  const dir = fx.rand.sign();
  const rot = fx.rand.range(-0.05, 0.05);
  const spinTotal = P.twirl * dir * (calm ? 0.26 : 1);
  const spread = P.spread * (calm ? 0.92 : 1);
  const size = (u: number): number => quad * ENVELOPE(u);
  const common = { space: 'ground' as const, dur: DURATION, rot, glow: 0 };

  const reach = (u: number, start: number, span: number): number => spread * grow(u, start, span);
  const spinAt = (u: number): number => spinTotal * ease.out(clamp01((u - 0.04) / 0.84));
  const spinCurl = (u: number): number => spinTotal * 0.9 * ease.out(clamp01((u - 0.10) / 0.8));
  const rimWidth = keys([0, 0], [0.09, 0], [0.16, 1], [0.62, 1], [0.72, 0.5], [0.8, 0], [1, 0]);

  // 1. Sheet of laid paper the colour spreads over (object part: off cleanly with objects: false).
  fx.shape(paperSheet, {
    ...common,
    name: 'paper',
    size,
    color: 'core',
    color2: 'secondary',
    color3: 'accent',
    p: { grain: 1, salt },
  });

  // 2. Main marbled swirls: three inks banding into spirals that creep outward from each drop.
  fx.shape(colorSwirls, {
    ...common,
    name: 'swirls',
    size,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    p: {
      reach: (u: number) => reach(u, 0.05, 0.64),
      seeds: P.drops,
      bands: P.bands,
      twist: P.twist,
      wobble: P.wobble,
      spin: spinAt,
      salt,
      seedShift: 0,
    },
  });

  // 3. Finer curling pass laid over the main swirls: narrower, brighter reverse curls with their own drops.
  fx.shape(colorSwirls, {
    ...common,
    name: 'curls',
    size,
    color: 'core',
    color2: 'secondary',
    color3: 'accent',
    p: {
      reach: (u: number) => reach(u, 0.11, 0.64) * (0.2 + 0.6 * P.fine),
      seeds: P.drops,
      bands: Math.max(2, P.bands * 0.85),
      twist: P.twist * 1.5,
      wobble: P.wobble * 0.7 + 0.1,
      spin: spinCurl,
      salt,
      seedShift: 2.35,
    },
  });

  // 4. The wet bright rim riding the advancing front of each drop, thinned away once the spread settles.
  fx.shape(swirlEdge, {
    ...common,
    name: 'wetEdge',
    size,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    p: {
      reach: (u: number) => reach(u, 0.05, 0.64),
      seeds: P.drops,
      wobble: P.wobble,
      width: (u: number) => 0.028 * rimWidth(u),
      salt,
      seedShift: 0,
    },
  });

  // 5. Ink droplets flung in the air above the sheet (3D emission), arcing up and falling back.
  fx.field({
    name: 'droplets',
    sprite: 'mote',
    at: 0.05,
    emit: 0.36,
    count: Math.round(P.droplets * fx.intensity),
    life: [0.3, 0.55],
    from3d: { shape: 'sphere', at: [0, 0.07, 0], r: 0.12 },
    dir: Math.PI / 2,
    spread: 1.75,
    tilt: 0.5,
    speed: [0.5 * P.pop, P.pop],
    gravity: 6,
    drag: 1.5,
    size: [0.03 + 0.018 * P.pop, 0.055 + 0.022 * P.pop],
    sizeOver: fall(0.2, ease.in),
    alphaOver: fade(0.05, 0.4),
    color: ['core', 'accent', 'primary'],
    glow: 0.55,
  });

  fx.sound('whoosh', { at: 0.03, volume: 0.42, pitch: 1.08 });
  fx.sound('drip', { at: 0.22, volume: 0.2, pitch: 1.35 });
}

export default defineEffect({
  id: 'ambient.paper-color-swirls',
  category: 'ambient',
  title: 'Color swirls spreading across paper',
  use: 'Play over a page, card or tabletop where drops of colour swirl and spread across a sheet of paper.',
  find: {
    en: [
      'color swirls spreading across paper',
      'marbling ink curls on paper',
      'colour drops swirling across a sheet',
      'spreading swirls of paint on a page',
      'paper marbling swirl',
    ],
    zh: ['纸上扩散的彩色漩涡', '纸面彩墨旋纹', '颜料在纸上晕开成卷涡'],
  },
  events: ['ui.confirm', 'spawn', 'item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 2,
  extentMax: 2.6,
  kind: 'creep',
  objects: ['paper'],
  params: {
    sheet: { default: 1.8, min: 1.3, max: 2.3, about: 'Half-width of the paper sheet in world units.' },
    spread: { default: 1, min: 0.55, max: 1.15, about: 'How far the colour reaches out across the sheet.' },
    drops: { default: 3, min: 1, max: 5, about: 'Number of colour drops that seed the swirls.' },
    bands: { default: 5, min: 2, max: 9, about: 'Colour bands wound into each swirl.' },
    twist: { default: 1.1, min: 0.25, max: 2.4, about: 'How tightly the bands curl into a spiral.' },
    wobble: { default: 0.55, min: 0, max: 1, about: 'How wavy the bands and fronts flow; 0 for smooth even spirals.' },
    twirl: { default: 0.6, min: 0, max: 1.8, about: 'How far the swirls turn as they spread, in radians.' },
    fine: { default: 0.65, min: 0.25, max: 1, about: 'How far the finer top curls spread out from their drops.' },
    droplets: { default: 18, min: 4, max: 36, about: 'Ink droplets flung into the air over the sheet.' },
    pop: { default: 1.7, min: 0.9, max: 2.4, about: 'Launch speed and size of the flung droplets.' },
  },
  variants: {
    rosette: {
      about: 'Five drops wind tight many-banded spirals of coral, gold and teal across a cream sheet.',
      colors: ['#e8503a', '#f2b134', '#1fa8a0', '#fff4dc'],
      params: { drops: 5, bands: 8, twist: 1.9, wobble: 0.3, twirl: 1.1, fine: 0.85 },
    },
    nightInk: {
      about: 'Two slow pale swirls of mint and violet spread over a deep midnight sheet.',
      colors: ['#7ef0d2', '#4c7dff', '#b388ff', '#131a33'],
      speed: 0.85,
      params: { drops: 2, bands: 4, twist: 1.3, wobble: 0.75, droplets: 10 },
    },
    quickSplash: {
      about: 'A quick, broad fan of four bright swirls throws many droplets across the sheet.',
      speed: 1.55,
      params: { spread: 1.1, drops: 4, bands: 3, twist: 0.45, wobble: 0.95, twirl: 1.2, droplets: 34, pop: 2.2 },
    },
    tightVortex: {
      about: 'A single dense drop winds one tight, smooth spiral with only a few droplets.',
      params: { drops: 1, bands: 9, twist: 2.4, wobble: 0.12, twirl: 1.8, fine: 1, droplets: 4, pop: 0.9 },
    },
    boldBands: {
      about: 'Broad bold bands of rose, gold and indigo on bare paper with no fine curls or flung droplets.',
      colors: ['#ff5a6e', '#ffd166', '#3b2a5a'],
      parts: { curls: { off: true }, droplets: { off: true } },
      params: { drops: 2, bands: 4, twist: 1.6, wobble: 0.4 },
    },
  },
  build(fx) {
    buildSwirls(fx, false);
  },
  reduced(fx) {
    buildSwirls(fx, true);
  },
});
