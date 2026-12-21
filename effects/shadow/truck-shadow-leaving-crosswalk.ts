import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { crosswalkPaint, truckCastShadow } from '../../shapes/truck-shadow-leaving-crosswalk.ts';

type Controls = 'length' | 'width' | 'stripes' | 'wear' | 'slide' | 'stretch' | 'softness' | 'dust';

const DURATION = 1.9;
// Fraction of the play by which the shadow has slid fully off the crossing and begins to fade.
const CLEAR = 0.86;
const START_X = -0.6;
const CROSS_HALF_X = 1.65;
const CROSS_HALF_Y = 1.25;

function project(fx: Fx<Controls>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0 ? 1 : 0;
  const seed = fx.rand.range(0.05, 0.95);
  const lane = fx.rand.range(-0.1, 0.1);
  const startOff = fx.rand.range(-0.12, 0.12);
  const dustOff = fx.rand.range(-0.2, 0.2);

  // The truck silhouette spans 1.80 x 1.135 uv inside its quad, so size the quad from the visual length and height.
  const sizeX = p.length * k / 1.80;
  const sizeY = p.width * k / 1.135;
  const slide = calm ? p.slide * 0.22 : p.slide;
  const stretch = calm ? p.stretch * 0.3 : p.stretch;
  const go = (u: number): number => ease.smooth(clamp01(u / CLEAR));
  const xAt = (u: number): number => START_X + startOff + slide * go(u);
  const stretchAt = (u: number): number => 1 + stretch * go(u);
  const fadeOut = keys([0, 1], [0.78, 1], [0.9, 0.5], [0.97, 0], [1, 0]);

  // ---- 1. The zebra crossing itself: painted bars lying flat on the road (object, switched off with objects: false).
  fx.shape(crosswalkPaint, {
    name: 'crosswalk',
    space: 'ground',
    pos: [0, 0, 0.002],
    size: [CROSS_HALF_X, CROSS_HALF_Y],
    color: 'core',
    color2: 'secondary',
    color3: 'primary',
    glow: 0,
    alpha: keys([0, 1], [0.82, 1], [0.94, 0], [1, 0]),
    p: { stripes: p.stripes, wear: p.wear, seed, span: 0.9, length: 0.8, bevel: 0.6 },
  });

  // ---- 2. The truck's cast shadow: a ground-plane silhouette that slides off the stripes and stretches as it leaves.
  fx.shape(truckCastShadow, {
    name: 'shadow',
    space: 'ground',
    pos: (u): [number, number, number] => [xAt(u), lane, 0.008],
    size: [(u): number => sizeX * stretchAt(u), (u): number => sizeY * Math.max(0.78, 1 - 0.1 * stretch * go(u))],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0 : 0.04,
    alpha: fadeOut,
    p: { soft: p.softness, solid: flat, wheel: 1, rim: 0.9 },
  });

  // ---- 3. Dust kicked up off the road behind the wheels: a 3D cloud lifted in height off the ground plane.
  const dustN = p.dust * fx.intensity * (calm ? 0.4 : 1);
  const midX = xAt(0.55) + dustOff;
  const pauseAt = calm ? 0.42 : 0.28;
  const dustWindow = calm ? 0.5 : 0.62;
  fx.field({
    name: 'dust',
    sprite: 'mote',
    at: pauseAt,
    emit: dustWindow,
    count: Math.max(10, Math.round(280 * dustN)),
    life: [0.38, 0.78],
    size: [0.05 * k, 0.12 * k],
    sizeOver: keys([0, 0.45], [0.55, 1], [1, 0.3]),
    alphaOver: keys([0, 0], [0.14, 1], [0.55, 0.8], [1, 0]),
    from: { shape: 'box', at: [midX - 0.85, lane], w: 1.7, h: 0.68 },
    from3d: { shape: 'box', at: [midX - 0.85, lane, 0.06], w: 1.7, h: 0.68, d: 0.06 },
    dir: Math.PI,
    spread: 1.9,
    tilt: 1.0,
    speed: [0.3, 1.05],
    gravity: 0,
    gravityZ: -1.9,
    drag: 1.5,
    dragZ: 1.2,
    color: ['core', 'accent', 'primary'],
    glow: 0.45,
  });
  fx.field({
    name: 'dust',
    sprite: 'puff',
    at: pauseAt + 0.04,
    emit: dustWindow - 0.06,
    count: Math.max(5, Math.round(56 * dustN)),
    life: [0.5, 0.85],
    size: [0.15 * k, 0.34 * k],
    sizeOver: keys([0, 0.4], [0.45, 1], [1, 0.65]),
    alphaOver: keys([0, 0], [0.16, 0.9], [0.55, 0.65], [1, 0]),
    from: { shape: 'box', at: [midX - 0.9, lane], w: 1.75, h: 0.6 },
    from3d: { shape: 'box', at: [midX - 0.9, lane, 0.12], w: 1.75, h: 0.6, d: 0.2 },
    dir: Math.PI,
    spread: 2.2,
    tilt: 1.05,
    speed: [0.25, 0.75],
    gravity: 0,
    gravityZ: -1.2,
    drag: 1.8,
    dragZ: 1.1,
    color: ['core', 'accent', 'primary'],
    glow: flat ? 0 : 0.25,
  });

  // ---- 4. Loose grit flung out by the tyres: small solid chunks that hop and tumble off the road in 3D.
  fx.mesh({
    name: 'grit',
    geometry: 'chunks',
    at: calm ? 0.5 : 0.24,
    dur: 0.9,
    count: Math.max(2, Math.round(13 * p.dust * fx.intensity * (calm ? 0.5 : 1))),
    pos: [midX - 0.6, lane, 0.05],
    radius: 0.7,
    size: (u): number => 0.095 * k * (1 - 0.35 * u),
    speed: 0.5,
    lift: 2.3,
    gravity: 5.8,
    drag: 0.9,
    spin: 6,
    variation: 0.45,
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    rim: 0.5,
    emissive: 0.08,
    alpha: keys([0, 1], [0.7, 1], [1, 0]),
    fallback: {
      shape: disc,
      spec: {
        at: calm ? 0.5 : 0.24,
        dur: 0.9,
        pos: [midX - 0.6, lane],
        size: (u): number => 0.095 * k * (1 - 0.35 * u),
        color: 'accent',
        color2: 'primary',
        alpha: keys([0, 1], [0.7, 1], [1, 0]),
        p: { radius: 0.7, hole: -0.1 },
      },
    },
  });

  fx.sound('whoosh', { at: 0.04, volume: calm ? 0.22 : 0.32, pitch: 0.72 });
  fx.sound('hiss', { at: 0.18, volume: 0.1, pitch: 0.85 });
}

export default defineEffect({
  id: 'shadow.truck-shadow-leaving-crosswalk',
  title: 'Truck shadow leaving crosswalk',
  category: 'shadow',
  kind: 'shadow',
  objects: ['crosswalk'],
  use: 'Place on a road crossing when a box truck passes and its cast shadow slides off the zebra stripes.',
  find: {
    en: [
      'truck shadow leaving crosswalk',
      'truck silhouette sliding off crossing',
      'zebra crossing truck shadow',
      'vehicle shadow passing crosswalk',
      'box truck cast shadow on road',
    ],
    zh: ['卡车阴影离开人行横道', '卡车影子滑过斑马线', '斑马线上的货车投影', '卡车剪影驶离路口'],
  },
  events: ['checkpoint'],
  timing: 'once',
  duration: DURATION,
  center: [1.4, 0],
  extent: 3.8,
  extentMax: 5.75,
  params: {
    length: { default: 2.9, min: 2.3, max: 3.6, about: 'Length of the truck shadow in units.' },
    width: { default: 1.55, min: 1.2, max: 2.0, about: 'Height of the shadow across the road in units.' },
    stripes: { default: 6, min: 3, max: 9, about: 'Number of painted crossing bars.' },
    wear: { default: 0.4, min: 0.1, max: 0.9, about: 'Scuffing and worn edges on the crossing paint.' },
    slide: { default: 3.7, min: 2.6, max: 4.6, about: 'Distance the shadow slides along the road as it leaves.' },
    stretch: { default: 0.18, min: 0, max: 0.42, about: 'Extra length the shadow gains as it leaves, 0 keeps its starting length.' },
    softness: { default: 0.55, min: 0, max: 1, about: 'Softness of the shadow edge, 0 for a crisp edge.' },
    dust: { default: 0.85, min: 0.25, max: 1.5, about: 'Amount of dust and grit kicked up behind the shadow.' },
  },
  variants: {
    lowSun: {
      about: 'A long stretched shadow drags slowly off the crossing in low warm light.',
      colors: ['#e39b4a', '#5b331d', '#ffd28a', '#fff3d6'],
      speed: 0.82,
      params: { length: 3.3, width: 1.72, stretch: 0.4, softness: 0.35, slide: 3.2, dust: 0.55, stripes: 6, wear: 0.48 },
    },
    fastLane: {
      about: 'A short quick shadow zips clear of the crossing with a burst of dust.',
      colors: ['#7fd8ff', '#1c3b6e', '#d6f2ff', '#ffffff'],
      speed: 1.35,
      params: { length: 2.35, width: 1.3, slide: 4.4, stretch: 0.08, softness: 0.85, dust: 1.35, stripes: 8, wear: 0.3 },
    },
    cleanCrossing: {
      about: 'Only the hard-edged shadow crosses bare worn stripes, with no dust or grit in the air.',
      params: { length: 2.7, width: 1.45, slide: 3.6, stretch: 0.12, softness: 0.12, dust: 0.6, stripes: 6, wear: 0.18 },
      parts: { dust: { off: true }, grit: { off: true } },
    },
  },
  build: fx => project(fx, false),
  reduced: fx => project(fx, true),
});
