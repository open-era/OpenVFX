import { clamp01, defineEffect, keys } from '../../core/index.ts';
import { agingComb } from '../../shapes/honeycomb-browning.ts';

type Controls = 'radius' | 'rows' | 'wall' | 'brownTime' | 'depth' | 'blotches' | 'gloss';

export default defineEffect({
  id: 'nature.honeycomb-browning',
  title: 'Honeycomb slowly turning brown',
  category: 'nature',
  use: 'Centre on a piece of honeycomb to show its golden cells and wax rims darkening as the comb ages.',
  find: {
    en: ['honeycomb slowly turning brown', 'wax cells darkening', 'honey aging from gold to brown',
      'hexagonal beeswax changing colour', 'old brood comb'],
    zh: ['蜂巢慢慢变成棕色', '蜂蜡逐渐变褐', '蜂蜜颜色加深', '六角巢房老化', '陈旧蜂脾'],
  },
  events: ['pickup.item'],
  timing: 'once', duration: 5, extent: 1.65, extentMax: 2.15,
  kind: 'creep', objects: ['wax'],
  params: {
    radius: { default: 1.55, min: 0.9, max: 2.05, about: 'Half-width of the patch including its cut edges.' },
    rows: { default: 7, min: 5, max: 10, about: 'Approximate number of cells across the comb.' },
    wall: { default: 0.19, min: 0.12, max: 0.32, about: 'Fraction of each cell across the raised wax rim.' },
    brownTime: { default: 3.7, min: 2, max: 3.95, about: 'Seconds for the stain to cross the whole comb.' },
    depth: { default: 0.93, min: 0.45, max: 1, about: 'How deeply the honey and wax darken.' },
    blotches: { default: 0.65, min: 0.1, max: 1, about: 'Variation in when neighbouring cells turn brown.' },
    gloss: { default: 1, min: 0.68, max: 1.65, about: 'Width of the reflected crescents in the honey.' },
  },
  variants: {
    wildComb: { about: 'Large uneven pockets darken in scattered patches between thick wax walls.',
      params: { rows: 5, blotches: 1, wall: 0.29, gloss: 0.75 } },
    clover: { about: 'A delicate comb of small bright cells stops at a light amber tint.',
      params: { rows: 10, depth: 0.5, wall: 0.13, gloss: 1.5 }, scale: 0.86 },
    buckwheat: { about: 'Rich dark honey quickly takes on a deep chestnut sheen.',
      colors: ['#eb912d', '#792f18', '#ffda8b'], params: { brownTime: 2.25, depth: 1, gloss: 1.35 } },
  },
  build(fx) {
    const { radius, rows, wall, brownTime, depth, blotches, gloss } = fx.p as Record<Controls, number>;
    const seed = fx.rand.next() * 16;
    const rot = (fx.rand.next() - 0.5) * 0.24;
    const open = keys([0, 0.28], [0.035, 0.89], [0.07, 1], [0.865, 1], [0.91, 0.73], [0.95, 0.12], [0.965, 0]);
    const size = (u: number) => radius * Math.sqrt(fx.intensity) * open(u);
    const progress = (u: number) => clamp01((fx.duration * u - 0.3) / brownTime);
    const common = { size, rot, dur: fx.duration, glow: 0, facing: 'upright' as const };
    const cells = { seed, rows, wall, depth, blotches, gloss, progress };
    const wax = fx.recoloured('wax');
    const honey = fx.recoloured('honey');
    const reflections = fx.recoloured('reflections');
    // Stack beeswax slices back-to-front so the cut comb has real 3D slab depth and raised cell rims around recessed honey.
    const waxDepths = [-0.14, -0.095, -0.05, -0.005, 0.04];
    for (const z of waxDepths) {
      fx.shape(agingComb, { ...common, name: 'wax', pos: (u) => [0, 0, z * size(u)],
        color: wax ? 'secondary' : 'gold', color2: wax ? 'primary' : 'bad', color3: wax ? 'accent' : 'light', p: { ...cells, layer: 0 } });
    }
    fx.shape(agingComb, { ...common, name: 'honey', pos: (u) => [0, 0, 0.015 * size(u)],
      color: honey ? 'primary' : 'gold', color2: honey ? 'secondary' : 'bad', color3: honey ? 'accent' : 'gold', p: { ...cells, layer: 1 } });
    fx.shape(agingComb, { ...common, name: 'reflections', pos: (u) => [0, 0, 0.048 * size(u)],
      color: reflections ? 'accent' : 'light', color2: 'secondary', color3: reflections ? 'primary' : 'gold', p: { ...cells, layer: 2 } });
    fx.sound('rise', { at: 0.3, pitch: 0.62, volume: 0.09 });
    fx.sound('pop', { at: 0.3 + brownTime, pitch: 0.75, volume: 0.12 });
  },
});
