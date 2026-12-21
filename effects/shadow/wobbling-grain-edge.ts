import { defineEffect, keys, TAU } from '../../core/index.ts';
import { grainShadow } from '../../shapes/wobbling-grain-edge.ts';

export default defineEffect({
  id: 'shadow.wobbling-grain-edge', category: 'shadow', title: 'Wobbling grainy shadow edge',
  use: 'Place on the ground under a cursed object to make its shadow wobble and break into flecks at the edges.',
  find: {
    en: ['wobbling grainy shadow edge', 'shaky stippled cast shadow', 'quivering shadow with a speckled fringe', 'noisy penumbra'],
    zh: ['晃动的颗粒状阴影边缘', '斑驳抖动的投影', '颤动的半影', '噪点阴影'],
  },
  events: ['debuff.curse'], timing: 'loop', duration: 3, release: 0.52,
  extent: 2.14, extentMax: 2.92, kind: 'shadow', objects: [], elemental: true,
  params: {
    radius: { default: 1.24, min: 0.78, max: 1.69, about: 'Half length of the solid shadow in ground units.' },
    depth: { default: 0.62, min: 0.38, max: 0.93, about: 'Depth of the shadow as a fraction of its length.' },
    wobble: { default: 0.115, min: 0.035, max: 0.16, about: 'How far the free edge bends under the moving light.' },
    cycles: { default: 2, min: 1, max: 4, about: 'Whole sways in each three second loop.' },
    feather: { default: 0.16, min: 0.08, max: 0.2, about: 'Width of the transition from solid shadow to loose grit.' },
    grain: { default: 0.034, min: 0.018, max: 0.067, about: 'Size of the stipple cells along the border.' },
    density: { default: 0.97, min: 0.4, max: 1.45, about: 'Amount of scattered grain retained outside the solid edge.' },
  },
  variants: {
    charcoal: { about: 'A broad dry charcoal smudge with large scattered crumbs.', params: { grain: 0.062, depth: 0.85, feather: 0.2, density: 1.32 }, saturation: 0.18 },
    dusk: { about: 'A long thin shadow that sways slowly in grazing light.', params: { radius: 1.65, depth: 0.4, wobble: 0.05, cycles: 1, grain: 0.021 } },
    restless: { about: 'A small nervous shadow that pulls sharply from side to side.', params: { radius: 0.86, cycles: 4, wobble: 0.16, feather: 0.12 }, hue: 72 },
  },
  build(fx) {
    const { radius, depth, wobble, cycles, feather, grain, density } = fx.p as Record<
      'radius' | 'depth' | 'wobble' | 'cycles' | 'feather' | 'grain' | 'density', number>;
    const start = TAU * fx.rand.next();
    const turns = fx.reduced ? 1 : Math.round(cycles);
    const phase = (u: number) => start + TAU * turns * u;
    const length = radius * Math.sqrt(fx.intensity) * 1.12 / 0.65;
    const size: [number, number] = [length, length * depth];
    const close = { size: keys([0, 1], [0.14, 0.96], [0.56, 0.26], [0.82, 0]) };
    const common = { size, close, space: 'ground' as const, glow: 0 };
    const edge = { phase, swing: wobble * (fx.reduced ? 0.18 : 1), feather, pitch: grain, density };

    fx.shape(grainShadow, {
      ...common, name: 'penumbra', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...edge, band: 1, tone: fx.recoloured('penumbra') ? 0.85 : 0.38 },
    });
    fx.shape(grainShadow, {
      ...common, name: 'umbra', color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...edge, band: 0, tone: fx.recoloured('umbra') ? 0.84 : 0.225 },
    });
    fx.shape(grainShadow, {
      ...common, name: 'grain', color: 'accent', color2: 'secondary',
      p: { ...edge, band: 2, tone: fx.recoloured('grain') ? 1 : 0.58 },
    });
    fx.sound('whoosh', { volume: 0.13, pitch: 0.58 });
  },
});
