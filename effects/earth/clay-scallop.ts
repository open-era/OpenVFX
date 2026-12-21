import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { crimpedDish, potterThumb } from '../../shapes/clay-scallop.ts';

const smooth = (x: number) => ease.smooth(clamp01(x));

export default defineEffect({
  id: 'earth.clay-scallop', category: 'earth', title: 'Thumb-scalloped clay rim',
  use: 'Play at the centre of a pottery wheel as a thumb presses a wavy edge into a soft clay dish.',
  find: {
    en: ['thumb shapes wavy clay edge', 'scallop a pottery rim', 'thumb pressed fluted dish', 'crimp a clay bowl lip', 'potter pinches a rippled edge'],
    zh: ['拇指压出波浪陶边', '陶盘捏花边', '陶泥碗口压痕', '陶轮压出扇贝纹'],
  },
  kind: 'trace', objects: ['well', 'thumb'], events: ['level.complete'],
  timing: 'once', duration: 3.6, extent: 2.21, extentMax: 2.96,
  params: {
    radius: { default: 1.48, min: 1.08, max: 1.85, about: 'Scale of the wheel and the hand working on it.' },
    count: { default: 9, min: 5, max: 13, about: 'Number of thumb impressions around the rim.' },
    depth: { default: 0.18, min: 0.095, max: 0.245, about: 'Radial depth of the hollows between raised shoulders.' },
    breadth: { default: 0.235, min: 0.18, max: 0.33, about: 'Width of the rolled clay lip relative to the wheel.' },
    thumb: { default: 0.35, min: 0.28, max: 0.42, about: 'Size of the thumb pad relative to the dish.' },
    finish: { default: 0.76, min: 0.59, max: 0.82, about: 'Fraction of the play taken to finish the last press.' },
    crumbs: { default: 4, min: 1, max: 8, about: 'Small pieces of clay loosened with each press.' },
  },
  variants: {
    terracotta: { about: 'Five deep slow presses form a broad flower in red terracotta.',
      colors: ['#ce7043', '#6a2b21', '#ffb275', '#ffe4c5'], speed: 0.83,
      params: { count: 5, depth: 0.245, breadth: 0.31, thumb: 0.42, finish: 0.8 } },
    porcelain: { about: 'Many fine flutes decorate a narrow porcelain saucer.',
      colors: ['#bddae6', '#425f8d', '#eaeef4', '#fffbef'], params: { count: 13, depth: 0.105, breadth: 0.18, thumb: 0.28, crumbs: 1 } },
    crimp: { about: 'A quick firm crimp leaves a thick ridged border around a small well.',
      params: { count: 7, depth: 0.225, breadth: 0.33, finish: 0.59, crumbs: 7 }, scale: 0.78 },
  },
  build(fx) {
    const { radius, count, depth, breadth, thumb, finish, crumbs } = fx.p as Record<
      'radius' | 'count' | 'depth' | 'breadth' | 'thumb' | 'finish' | 'crumbs', number>;
    const n = Math.round(count);
    const reach = radius * Math.sqrt(fx.intensity);
    const bearing = fx.rand.range(0.54, 0.84);
    const phase = fx.rand.range(0, TAU);
    const x = Math.cos(bearing), y = Math.sin(bearing);
    const size = (u: number) => reach * smooth(u / 0.09) * smooth((0.985 - u) / 0.14);
    const tick = (u: number) => n * clamp01((u - 0.1) / (finish - 0.1));
    const turn = (u: number) => {
      const t = tick(u);
      return Math.floor(t) + smooth((t % 1 - 0.55) / 0.45);
    };
    const made = (u: number) => {
      const t = tick(u);
      return Math.floor(t) + smooth((t % 1 - 0.06) / 0.31);
    };
    const press = (u: number) => {
      const f = tick(u) % 1;
      return fx.reduced ? smooth((u - 0.1) / 0.3) * smooth((finish - u) / 0.2)
        : smooth(f / 0.34) * smooth((0.76 - f) / 0.24);
    };
    const p = { count: n, depth, breadth, bearing, phase, turn: fx.reduced ? n - 1 : turn,
      made: fx.reduced ? (u: number) => n - 1 + smooth((u - 0.1) / 0.3) : made };
    fx.shape(crimpedDish, { name: 'well', space: 'ground', size, color: 'primary', color2: 'secondary', color3: 'accent', p });
    fx.shape(crimpedDish, { name: 'rim', space: 'ground', size, color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, rim: 1 } });
    const hand = (u: number) => size(u) * thumb * smooth((u - 0.045) / 0.065) * smooth((finish + 0.045 - u) / 0.085);
    for (let i = 0; i < n; i++) {
      const at = fx.duration * (0.1 + (i + 0.32) * (finish - 0.1) / n);
      fx.sound('hit', { at, volume: 0.065, pitch: fx.rand.range(0.56, 0.73) });
      if (!fx.reduced || i === 0) {
        const r = reach * (0.8 - 0.44 * depth);
        const offset = (i % 2 ? 1 : -1) * 0.43 * thumb * reach;
        fx.field({ name: 'crumbs', space: 'ground', sprite: 'mote', at, count: crumbs * fx.intensity,
          from3d: { shape: 'sphere', at: [r * x - offset * y, r * y + offset * x, 0.02 * reach], r: 0.055 * reach },
          speed: [0.74 * reach, 1.5 * reach], gravityZ: -4 * reach, drag: 2.2, life: [0.14, 0.29],
          size: [0.024 * reach, 0.047 * reach], sizeOver: u => 1 - u * u, color: ['accent', 'primary', 'secondary'] });
      }
    }
    fx.shape(potterThumb, { name: 'thumb', space: 'ground', size: hand, rot: bearing,
      color: 'accent', color2: 'secondary', color3: 'core', p: { press },
      pos: u => {
        const r = size(u) * (0.76 - (0.08 + 0.75 * depth) * press(u)) + 0.86 * hand(u);
        return [r * x, r * y];
      },
    });
  },
});
