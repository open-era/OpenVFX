import { defineEffect, keys } from '../../core/index.ts';
import { concreteLight } from '../../shapes/concrete-caustics.ts';

/** Low-poly bevelled concrete slab (12 vertices, 20 triangles = 60 vertices) lying flat on the ground. */
function concreteSlab(height: number) {
  const w = 0.91;
  const d = 0.89 * height;
  const bw = w - 0.03;
  const bd = Math.max(0.1, d - 0.03);
  const mid = 0.038;
  const top = 0.052;
  return {
    kind: 'custom' as const,
    positions: [
      -w, -d, 0,   w, -d, 0,   w,  d, 0,  -w,  d, 0,
      -w, -d, mid, w, -d, mid, w,  d, mid,-w,  d, mid,
      -bw,-bd,top, bw,-bd,top, bw, bd,top,-bw, bd,top,
    ],
    indices: [
      0, 2, 1,  0, 3, 2,
      0, 1, 5,  0, 5, 4,
      1, 2, 6,  1, 6, 5,
      2, 3, 7,  2, 7, 6,
      3, 0, 4,  3, 4, 7,
      4, 5, 9,  4, 9, 8,
      5, 6, 10, 5, 10, 9,
      6, 7, 11, 6, 11, 10,
      7, 4, 8,  7, 8, 11,
      8, 9, 10, 8, 10, 11,
    ],
  };
}

function reflect(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { radius, height, ripples, curl, width, drift, grain, stretch } = fx.p as Record<
    'radius' | 'height' | 'ripples' | 'curl' | 'width' | 'drift' | 'grain' | 'stretch', number
  >;
  const size = radius * Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.18, 0.84], [0.42, 0.35], [0.65, 0], [1, 0]) };
  const p = { height, ripples, curl, width, drift: drift * (calm ? 0.09 : 1), grain, stretch };
  fx.mesh({
    name: 'concrete',
    geometry: concreteSlab(height),
    size,
    dur: 6,
    close,
    variation: 0,
    speed: 0,
    lift: 0,
    gravity: 0,
    spin: 0,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    emissive: 0.06,
    rim: 0.35,
    fallback: 'none',
  });
  fx.shape(concreteLight, {
    name: 'concrete', space: 'ground', pos: [0, 0, 0.054 * size], size, dur: 6, close, glow: 0,
    color: 'secondary', color2: 'primary', color3: 'core', p: { ...p, band: 0 },
  });
  fx.shape(concreteLight, {
    name: 'waterlight', space: 'ground', pos: [0, 0, 0.059 * size], size, dur: 6, close, glow: 0.12,
    color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, band: 1 },
  });
  fx.shape(concreteLight, {
    name: 'caustics', space: 'ground', pos: [0, 0, 0.064 * size], size, dur: 6, close, glow: 0.24,
    color: 'accent', color2: 'primary', color3: 'core', p: { ...p, band: 2 },
  });
  fx.shape(concreteLight, {
    name: 'concrete', space: 'ground', pos: [0, 0, 0.067 * size], size, dur: 6, close, glow: 0,
    color: 'secondary', color2: 'primary', color3: 'core', p: { ...p, band: 3 },
  });
  fx.sound('splash' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.12 });
}

export default defineEffect({
  id: 'light.concrete-caustics',
  title: 'Water reflections on concrete',
  category: 'light',
  use: 'Place on a quay or pool wall for rippling light from nearby water, with the concrete switched off for existing scenery.',
  find: {
    en: ['swirling water wobbling concrete reflection', 'pool wall caustics', 'reflected water light', 'rippling light on cement', 'quayside shimmer'],
    zh: ['混凝土墙面水波倒影', '泳池水光', '水波反射光斑', '码头波光'],
  },
  events: ['water.splash'],
  timing: 'loop', duration: 6, release: 0.65,
  extent: 2.6, extentMax: 3.6,
  kind: 'glow', objects: ['concrete'], elemental: true,
  params: {
    radius: { default: 2.6, min: 1.5, max: 3.6, about: 'Half-width of the illuminated wall section.' },
    height: { default: 0.64, min: 0.39, max: 0.86, about: 'Wall height relative to its width.' },
    ripples: { default: 4.2, min: 2.2, max: 6.5, about: 'Number of wave fronts crossing the wall.' },
    curl: { default: 1.1, min: 0.15, max: 1.8, about: 'How tightly the reflected lines turn around the eddy.' },
    width: { default: 1, min: 0.55, max: 1.65, about: 'Thickness of the focused light filaments.' },
    drift: { default: 1, min: 0.25, max: 1.55, about: 'Distance the light travels back and forth in each swell.' },
    grain: { default: 0.72, min: 0.2, max: 1.3, about: 'Contrast of the concrete pores and aggregate under the light.' },
    stretch: { default: 1, min: 0.7, max: 4, about: 'Horizontal stretch of each reflection into a long streak.' },
  },
  variants: {
    lightStreaks: {
      about: 'Long wavering bands of reflected sunlight sweep across a concrete embankment.',
      colors: ['#64b9c9', '#485668', '#ffe39e', '#fffbea'],
      params: { stretch: 4, curl: 0.18, ripples: 5.4, height: 0.52, width: 1.3 },
    },
    deepPool: {
      about: 'Large slow loops of turquoise light drift over a deep pool wall.',
      colors: ['#0485a3', '#102755', '#48efce', '#dafff5'], speed: 0.65,
      params: { ripples: 2.6, height: 0.81, width: 1.55, curl: 1.5 },
    },
    sunNet: {
      about: 'A fine golden net of reflected light plays directly on existing scenery.',
      parts: { concrete: { off: true } }, colors: ['#d48539', '#94552e', '#ffda72', '#fff7cc'],
      params: { ripples: 6, width: 0.78, curl: 0.65, drift: 0.68 },
    },
  },
  build(fx) { reflect(fx, false); },
  reduced(fx) { reflect(fx, true); },
});
