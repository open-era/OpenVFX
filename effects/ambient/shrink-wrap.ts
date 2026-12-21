import { defineEffect, ease } from '../../core/index.ts';
import { clamp01 } from '../../core/curve.ts';
import { packCans, shrinkFilm } from '../../shapes/shrink-wrap.ts';

const duration = 1.9;
const smooth = (t: number) => ease.smooth(clamp01(t));

export default defineEffect({
  id: 'ambient.shrink-wrap',
  title: 'Clear shrink wrap',
  category: 'ambient',
  use: 'Center on a bundle at a packing station as clear film shrinks tight around the cans.',
  find: {
    en: ['clear plastic tightening around bundle', 'shrink wrap', 'heat shrink packaging', 'cling film pulling tight', 'plastic sleeve sealing a multipack'],
    zh: ['透明塑料膜收紧包裹', '热缩包装', '塑封饮料罐', '保鲜膜裹紧', '成组包装封膜'],
  },
  events: ['pickup.item'],
  timing: 'once', duration, center: [0, 1.1], extent: 2, extentMax: 2.6,
  kind: 'sweep', objects: ['cans'],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of cans in the pack.' },
    height: { default: 0.38, min: 0.26, max: 0.5, about: 'Half height of each can below its lid.' },
    slack: { default: 0.24, min: 0.1, max: 0.31, about: 'Air gap around the loose sleeve before heating.' },
    sealTime: { default: 0.59, min: 0.4, max: 0.72, about: 'Fraction of the play until the last corners pull tight.' },
    folds: { default: 4, min: 2, max: 7, about: 'Wrinkles gathered along each sealed edge.' },
    gloss: { default: 1, min: 0.45, max: 1.55, about: 'Breadth of the reflections sliding across the plastic.' },
    breadth: { default: 0.55, min: 0.44, max: 0.59, about: 'Half width of the compressed pack.' },
  },
  variants: {
    twin: { about: 'A pair of tall cans in a narrow fitted sleeve.', params: { count: 2, height: 0.48, breadth: 0.44, slack: 0.14 } },
    familyPack: { about: 'Four short cans pull together under heavily crinkled film.', params: { count: 4, height: 0.29, folds: 7, breadth: 0.59 } },
    quickSeal: { about: 'A loose glossy bag snaps shut in a short heat cycle.', speed: 1.32, params: { gloss: 1.5, sealTime: 0.41, slack: 0.3, folds: 2 } },
  },
  build(fx) {
    const { count, height, slack, sealTime, folds, gloss, breadth } = fx.p as Record<
      'count' | 'height' | 'slack' | 'sealTime' | 'folds' | 'gloss' | 'breadth', number>;
    const calm = fx.reduced;
    const phase = fx.rand.range(0, 6.28);
    const squeeze = (u: number) => smooth((u - 0.1) / (sealTime - 0.1));
    const air = (u: number) => slack * (calm ? 0.28 : 1) * (1 - squeeze(u));
    const size = (u: number) => 2 * Math.sqrt(fx.intensity) * smooth(u / 0.12) * (1 - smooth((u - 0.79) / 0.19));
    const pack = { n: Math.round(count), h: height, span: breadth, air };
    const r = breadth / pack.n;
    const lift = height + 0.04 + 0.76 * slack * (calm ? 0.28 : 1);
    const packHeight = (u: number) => lift * size(u);
    const filmPos = (u: number) => [0, packHeight(u), 0] as const;
    const body = {
      kind: 'lathe', segments: 12,
      profile: [
        [0.9 * r, lift - height], [0.87 * r, lift - height + 0.018], [0.973 * r, lift - height + 0.06],
        [0.973 * r, lift + height - 0.06], [0.86 * r, lift + height - 0.016], [0.9 * r, lift + height],
      ],
    } as const;
    for (let i = 0; i < pack.n; i++) {
      const lane = i - (pack.n - 1) / 2;
      const x = (u: number) => lane * (2 * r + 0.36 * air(u) / (pack.n - 1)) * size(u);
      fx.mesh({ name: 'cans', size, geometry: body, radius: x, variation: 0,
        color: 'primary', color2: 'secondary', color3: 'accent', emissive: 0, fallback: 'none' });
      // The printed band, rolled rims and pull tab travel with this can, not the film.
      fx.shape(packCans, { name: 'cans', size: u => 0.7 * size(u), pos: u => [x(u), packHeight(u), 0],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { n: 1, h: height, span: r, air: 0 } });
    }
    const sheet = {
      ...pack, phase, folds: Math.round(folds), gloss,
      travel: (u: number) => calm ? 0.63 : smooth((u - 0.12) / (sealTime + 0.08)),
    };
    fx.shape(shrinkFilm, { pos: filmPos, name: 'sleeve', size, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { ...sheet, pass: 0 } });
    fx.shape(shrinkFilm, { pos: filmPos, name: 'pleats', size, color: 'core', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...sheet, pass: 1 } });
    fx.shape(shrinkFilm, { pos: filmPos, name: 'sheen', size, color: 'core', color2: 'primary', color3: 'accent', glow: 0.12,
      p: { ...sheet, pass: 2 } });
    fx.sound('whoosh', { at: 0.17, volume: 0.28, pitch: 1.6 });
    fx.sound('hit', { at: duration * sealTime, volume: 0.15, pitch: 1.85 });
  },
});
