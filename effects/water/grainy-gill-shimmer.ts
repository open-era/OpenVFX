import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { gillShimmer } from '../../shapes/grainy-gill-shimmer.ts';

type Params = 'folds' | 'spread' | 'height' | 'bow' | 'grainRate' | 'grainSize' | 'sweeps' | 'twinkle' | 'glints' | 'bubbles';

/** Three seconds: a whole number of drawings at 15 fps (toon) and 12 fps (pixel), so the loop never stutters. */
const PERIOD = 3;
/** Seconds everything takes to shrink away after stop(). */
const RELEASE = 0.6;
const MAX_LIFE = 1.5;

/** Shared by the normal and reduced-motion builds so parts, colours and sounds never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(2, Math.round(p.folds));
  const H = p.height;
  const bowX = p.bow * H;
  const phase = fx.rand.next() * TAU;
  const seed = fx.rand.next() * 21;
  const flat = fx.look.solid > 0;
  const closing = { size: keys([0, 1], [0.5, 0.86], [0.72, 0.3], [0.82, 0]) };
  const closingRibbon = { size: closing.size, alpha: keys([0, 1], [0.45, 0.8], [0.7, 0.28], [0.82, 0]) };

  // ---- 1. Gill folds: curved vertical ribbons standing upright in space, fanned in depth.
  for (let i = 0; i < n; i += 1) {
    const t = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
    const x0 = t * p.spread;
    const z0 = p.bow * (0.62 - 1.24 * t * t);
    const jitter = 0.94 + 0.12 * fx.rand.next();
    const foldPhase = phase + i * 0.9;
    const open = (u: number) => (calm ? 0.55 : 0.5 + 0.5 * Math.sin(TAU * u + foldPhase));
    const breathe = (u: number) => (calm ? 0.92 : 0.82 + 0.18 * open(u));
    const arch = (s: number, u: number, side: number): [number, number, number] => {
      const bulge = Math.sin(Math.PI * s);
      const sway = 0.018 * (calm ? 0.3 : 1) * Math.sin(TAU * u + foldPhase);
      const x = x0 + bowX * jitter * (bulge - 0.5) + sway + side * 0.05 * bulge;
      const y = H * jitter * (2 * s - 1);
      const z = z0 + p.bow * 1.05 * bulge * (0.72 + 0.28 * open(u)) + side * 0.07 * bulge;
      return [x * k, y * k, z * k];
    };
    const taper = (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.62);
    const taperLip = (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.72);
    fx.ribbon({
      name: 'gills', segments: 20,
      path: (s, u) => arch(s, u, 0),
      width: (u) => 0.3 * k * jitter * breathe(u),
      taper,
      color: ['secondary', 'secondary', 'primary', 'accent', 'primary', 'secondary', 'secondary'],
      glow: 0.3,
      close: closingRibbon,
    });
    fx.ribbon({
      name: 'gills', segments: 20,
      path: (s, u) => arch(s, u, 1),
      width: (u) => 0.1 * k * jitter * breathe(u),
      taper: taperLip,
      color: ['primary', 'core', 'accent', 'core', 'primary'],
      glow: 0.62,
      close: closingRibbon,
    });
  }

  // ---- 2. Grainy shimmer: a veil of fine pin glints flaring along a sweeping band of refracted light.
  const W = (p.spread + 0.5 * bowX + 0.26) / 0.94;
  const Hq = (H + 0.24) / 0.86;
  const sweeps = Math.max(1, Math.round(p.sweeps));
  fx.shape(gillShimmer, {
    name: 'shimmer', pos: [0, 0.02 * k, 0.16 * k], facing: 'upright', size: [W * k, Hq * k],
    color: 'core', color2: 'secondary', color3: 'accent', glow: 0.35,
    p: {
      seed,
      density: 8 + (3.5 * (p.grainRate - 240)) / 680,
      sweep: (u: number) => (calm ? 0.06 : 0.86 * Math.cos(TAU * u * sweeps)),
      bandw: 0.65,
      twinkle: calm ? 1 : Math.round(p.twinkle),
      sparkle: 0.8 + 5.5 * p.grainSize,
      laneCycles: calm ? 0 : 2,
    },
    close: closing,
  });

  // ---- 3. Fine grains drifting through the gill volume in three dimensions.
  const gw = (p.spread + 0.5 * bowX + 0.1) * k;
  const gh = (H + 0.08) * k;
  fx.field({
    name: 'grains', sprite: 'mote',
    rate: p.grainRate * fx.intensity * (calm ? 0.7 : 1),
    life: [0.5, 1],
    from: { shape: 'box', w: 2 * gw, h: 2 * gh, at: [0, 0.04 * k] },
    from3d: { shape: 'box', w: 2 * gw, h: 2 * gh, d: 0.78 * k, at: [0, 0.04 * k, 0.08 * k] },
    speed: [0.02, 0.16 * k], gravity: -0.22 * k, drag: 0.9, dragZ: 1.1,
    flow: { strength: 0.2 * k, z: 0.17 * k, scale: 0.55, scroll: calm ? 0 : 1.4 },
    size: [0.6 * p.grainSize * k, p.grainSize * k],
    sizeOver: keys([0, 0.35], [0.22, 1], [0.7, 0.8], [1, 0.35]),
    color: ['core', 'secondary', 'accent'],
    alphaOver: keys([0, 0], [0.18, 1], [0.55, 0.72], [1, 0]),
    glow: 0.9,
    close: closing,
  });

  // ---- 4. Pinpoint glints twinkling over the folds, scattered through depth.
  if (p.glints > 0) {
    fx.sprites({
      name: 'glints', sprite: 'flare',
      rate: p.glints * fx.intensity * (calm ? 0.65 : 1),
      life: [0.5, 1],
      from: { shape: 'box', w: 2 * (p.spread + 0.5 * bowX) * k, h: 2 * H * k, at: [0, 0] },
      speed: 0, drag: 20,
      size: [0.075 * k, 0.18 * k],
      sizeOver: keys([0, 0], [0.26, 1], [0.62, 0.72], [1, 0]),
      alphaOver: keys([0, 0], [0.16, 1], [0.62, 0.8], [1, 0]),
      rot: [0, 0.65], color: ['core', 'accent', 'primary'], glow: 0.9,
      depthOffset: (q) => (q.r[3] - 0.5) * 0.95 * k,
      close: closing,
    });
  }

  // ---- 5. Small bubbles rising from the lower folds through the water.
  if (p.bubbles > 0) {
    fx.sprites({
      name: 'bubbles', sprite: 'mote',
      rate: p.bubbles * fx.intensity * (calm ? 0.7 : 1),
      life: [1, MAX_LIFE],
      from: { shape: 'box', w: 2 * (p.spread * 0.82 + 0.08) * k, h: 0.6 * H * k, at: [0, -0.46 * H * k] },
      speed: [0, 0.12 * k], gravity: -1.3 * k, drag: 1,
      wobble: { amp: 0.07 * k, freq: 6 },
      size: [0.042 * k, 0.095 * k],
      sizeOver: keys([0, 0.5], [0.16, 1], [0.82, 1], [1, 0.45]),
      alphaOver: keys([0, 0], [0.12, 1], [0.74, 0.86], [1, 0]),
      color: ['accent', 'core', 'primary'], glow: 0.85,
      depthOffset: (q) => (q.r[3] - 0.5) * 0.85 * k,
      close: closing,
    });
  }

  // ---- 6. Soft underwater light breath from the shimmering folds.
  fx.light({
    name: 'glow', pos: [0, 0.06 * k, 0.22 * k], color: 'primary', radius: 2.5 * k,
    intensity: (u: number) => 0.55 * k * (calm ? 1 : 0.82 + 0.18 * Math.sin(TAU * u + phase)),
    close: { alpha: keys([0, 1], [0.35, 0]) },
  });
  fx.sound('shimmer', { loop: true, volume: 0.2, pitch: 1.12 });
  fx.sound('water', { loop: true, volume: 0.12, pitch: 0.9 });
}

export default defineEffect({
  id: 'water.grainy-gill-shimmer',
  title: 'Grainy gill shimmer',
  category: 'water',
  use: 'Place on the gills of an underwater creature to make a fine field of grains sparkle and ripple across the folds in a slow sweeping band of light.',
  find: {
    en: ['grainy underwater gill shimmer', 'grainy gill shimmer', 'shimmering fish gills underwater', 'sparkling gill folds', 'underwater grainy shimmer on gills'],
    zh: ['水下鱼鳃颗粒闪烁', '鳃部细碎微光', '水下鱼鳃波光', '鱼鳃颗粒微光'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.9,
  extentMax: 2.35,
  kind: 'glints',
  objects: ['gills'],
  elemental: true,
  params: {
    folds: { default: 4, min: 3, max: 5, about: 'Number of curved gill folds standing in the shimmer.' },
    spread: { default: 1.12, min: 0.88, max: 1.45, about: 'Half-width across the fan of gill folds in units.' },
    height: { default: 1, min: 0.78, max: 1.25, about: 'Half-height of the gill folds in units.' },
    bow: { default: 0.34, min: 0.16, max: 0.55, about: 'How far each gill fold bows sideways and forward in depth.' },
    grainRate: { default: 560, min: 240, max: 920, about: 'How many fine shimmer grains are born per second.' },
    grainSize: { default: 0.07, min: 0.04, max: 0.11, about: 'Size of the largest shimmer grain in units.' },
    sweeps: { default: 1, min: 1, max: 3, about: 'How many bands of light sweep across the gills in one loop.' },
    twinkle: { default: 2, min: 1, max: 4, about: 'Twinkle cycles each grain makes in one loop.' },
    glints: { default: 8, min: 0, max: 16, about: 'Pinpoint glints twinkling per second; 0 for none.' },
    bubbles: { default: 7, min: 0, max: 14, about: 'Small bubbles rising per second; 0 for none.' },
  },
  variants: {
    deepTide: {
      about: 'Slow deep-water gill folds breathe beneath a wide dark-blue shimmer with only a few glints and bubbles.',
      colors: ['#2e8bff', '#123a9e', '#7fe6ff', '#e8fbff'],
      speed: 0.7,
      params: { folds: 3, spread: 1.05, height: 1.12, bow: 0.5, grainRate: 320, grainSize: 0.08, sweeps: 1, twinkle: 1, glints: 3, bubbles: 3 },
    },
    reefGlitter: {
      about: 'Bright turquoise gill folds flash fast with dense grains, many twinkles and a steady stream of bubbles.',
      colors: ['#38f5e0', '#0c8c9e', '#c7fff2', '#ffffff'],
      speed: 1.25,
      params: { folds: 5, spread: 1.28, height: 0.92, bow: 0.28, grainRate: 760, grainSize: 0.06, sweeps: 2, twinkle: 4, glints: 14, bubbles: 11 },
    },
    murkyShallows: {
      about: 'Warm green murk drifts over three thick folds with sparse slow grains and few bubbles.',
      colors: ['#b7d45a', '#3f6b2a', '#e8f59b', '#fbffe0'],
      speed: 0.85,
      params: { folds: 3, spread: 1, height: 0.86, bow: 0.18, grainRate: 260, grainSize: 0.1, sweeps: 1, twinkle: 1, glints: 4, bubbles: 2 },
    },
    bareShimmer: {
      about: 'Only the grainy underwater shimmer, over gill folds the game already draws.',
      colors: ['#5fd4ff', '#175ca8', '#e6f8ff', '#ffffff'],
      parts: { gills: { off: true } },
      params: { folds: 4, spread: 1.1, height: 0.98, bow: 0.3, grainRate: 620, grainSize: 0.07, sweeps: 2, twinkle: 3, glints: 12, bubbles: 8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
