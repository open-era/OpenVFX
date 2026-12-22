import { defineEffect, ease } from '../../core/index.ts';
import { autumnBoughs, autumnCrown } from '../../shapes/autumn-grove.ts';

const duration = 3.2;
const unit = (v: number) => Math.min(1, Math.max(0, v));

export default defineEffect({
  id: 'nature.autumn-grove', category: 'nature', title: 'Autumn gold spreading across trees',
  use: 'Place at ground level in the middle of a grove as the season turns from summer to autumn.',
  find: {
    en: ['autumn gold spreading across trees', 'green trees turning gold in sequence', 'fall colors sweeping through a forest', 'changing seasons', 'foliage turning yellow'],
    zh: ['秋色染遍树林', '树叶依次变黄', '秋季金色树冠', '森林换季', '层林尽染'],
  },
  events: ['spawn'], timing: 'once', duration, center: [0, 1.98], extent: 3.9, extentMax: 4.9,
  kind: 'sweep', objects: ['boughs', 'crowns'],
  params: {
    count: { default: 5, min: 3, max: 6, about: 'Number of standing trees in the grove.' },
    span: { default: 5.55, min: 4.2, max: 6.4, about: 'Distance from the first trunk to the last.' },
    height: { default: 3.95, min: 3, max: 4.65, about: 'Height of the tallest trees above the ground.' },
    crown: { default: 1, min: 0.76, max: 1.24, about: 'Width of the foliage relative to the trunk spacing.' },
    girth: { default: 1.22, min: 0.85, max: 1.8, about: 'Thickness of the trunks and their forks.' },
    sweep: { default: 1.43, min: 0.65, max: 1.66, about: 'Seconds for the first hint of gold to cross the grove.' },
    shine: { default: 0.6, min: 0.15, max: 1, about: 'Strength of the sunlit edge where the leaves turn.' },
    leaves: { default: 5, min: 1, max: 10, about: 'Loose leaves shed by each tree as it turns gold.' },
  },
  variants: {
    orchard: { about: 'Three broad fruit trees turn slowly in a sheltered orchard.', params: { count: 3, crown: 1.2, span: 4.6, height: 3.25, sweep: 1.66, leaves: 2 } },
    scarlet: { about: 'A tall stand of maples flushes crimson in a gust.', params: { count: 6, height: 4.6, sweep: 0.8, leaves: 9 }, colors: ['#ed4824', '#395937', '#ffd369'] },
    birches: { about: 'A widely spaced avenue of thin birches catches the first light of autumn.', params: { count: 4, span: 6.35, crown: 0.8, girth: 0.88, height: 4.5, shine: 1 }, parts: { boughs: { colors: ['#f3deb1', '#967b58'] } } },
  },
  build(fx) {
    const { count, span, height, crown, girth, sweep, shine, leaves } = fx.p as Record<
      'count' | 'span' | 'height' | 'crown' | 'girth' | 'sweep' | 'shine' | 'leaves', number>;
    const trees = Math.round(count);
    const recolour = fx.recoloured('crowns');
    const k = Math.sqrt(fx.intensity);
    const spacing = span / (trees - 1);
    const stand = Array.from({ length: trees }, (_, i) => {
      const along = i / (trees - 1);
      const x = (along - 0.5) * span + fx.rand.range(-0.075, 0.075);
      const h = height * (i % 2 ? 0.84 : 1) * fx.rand.range(0.91, 1.07);
      const w = Math.min(1.18, 0.44 + 0.39 * spacing) * crown * fx.rand.range(0.93, 1.06);
      const foot = (i % 2 ? 0 : 0.15) + fx.rand.range(-0.08, 0.08);
      const z = (i % 2 ? 0.22 : -0.26) + 0.72 * (along - 0.5);
      const lean = fx.rand.range(-0.16, 0.16);
      const phase = fx.rand.range(0, 17);
      const start = 0.2 + along * sweep;
      const size = (u: number) => k * ease.outCubic(unit(u / 0.105)) * ease.smooth(unit((0.93 + 0.026 * along - u) / 0.15));
      return { x, z, h, w, foot, lean, phase, start, size };
    });
    // Tall crowns are behind the shorter row; the colour front still travels in ground order.
    for (const { x, z, h, w, foot, lean, phase, start, size } of stand.sort((a, b) => b.foot - a.foot)) {
      fx.shape(autumnBoughs, {
        name: 'boughs', dur: duration, facing: 'upright', color: 'secondary', color2: fx.recoloured('boughs') ? 'accent' : 'gold', glow: 0,
        pos: u => [x * k, foot * k + 0.363 * h * size(u), z * k],
        size: [u => w * 0.82 * size(u), u => h * 0.385 * size(u)], p: { lean, girth },
      });
      fx.shape(autumnCrown, {
        name: 'crowns', dur: duration, facing: 'upright', color: recolour ? 'secondary' : 'good', color2: recolour ? 'primary' : 'gold',
        color3: recolour ? 'accent' : 'core', glow: 0,
        pos: u => [x * k + lean * w * 0.58 * size(u), foot * k + 0.675 * h * size(u), (z + 0.035) * k],
        size: [u => w * size(u), u => h * 0.343 * size(u)],
        p: { phase, turn: u => unit((u * duration - start) / 0.66), shine },
      });
      fx.sprites({
        name: 'leaves', at: start + 0.24, emit: 0.22, count: leaves * fx.intensity,
        from: { shape: 'line', from: [(x - 0.59 * w) * k, (foot + h * 0.45) * k], to: [(x + 0.55 * w) * k, (foot + h * 0.41) * k] },
        depthOffset: (pt) => z * k + (((pt.i * 0.61803398875) % 1) * 2 - 1) * 0.34 * w * k,
        sprite: 'shard', life: [0.61, 0.81], gravity: 5.8 * k, dir: 0, spread: 1.35, speed: [0.14 * k, 0.65 * k],
        rot: [-1.4, 1.4], spin: [-6, 6], size: [0.055 * k, 0.084 * k], aspect: [1.35, 1.95],
        sizeOver: u => Math.sin(Math.PI * Math.pow(u, 0.8)), color: ['core', 'gold', 'accent'], glow: 0.12,
      });
    }
    fx.sound('whoosh', { at: 0.2, volume: 0.24, pitch: 0.78 });
    fx.sound('whoosh', { at: 0.22 + sweep * 0.68, volume: 0.14, pitch: 1.18 });
  },
});
