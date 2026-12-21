import { clamp01, defineEffect, ease, fall, keys, type Vec2 } from '../../core/index.ts';
import { clayBed } from '../../shapes/clay-bed.ts';

export default defineEffect({
  id: 'earth.clay-hairline',
  title: 'Hairline crack in clay',
  category: 'earth',
  use: 'Place at the centre of a drying clay surface as the first fine split opens across it.',
  find: {
    en: ['fine crack opening in clay', 'dry mud hairline fracture', 'pottery splitting', 'branching fissure'],
    zh: ['陶土细裂纹', '干泥开裂', '黏土裂缝'],
  },
  events: ['break.stone'],
  timing: 'once',
  duration: 1.8,
  extent: 2.6,
  extentMax: 3.1,
  elemental: true,
  kind: 'branch',
  objects: ['clay'],
  params: {
    radius: { default: 2.4, min: 1.65, max: 2.9, about: 'Half span of the bed and its fracture in units.' },
    width: { default: 0.094, min: 0.06, max: 0.18, about: 'Width of the opening at its widest point.' },
    bend: { default: 1, min: 0.35, max: 1.45, about: 'How sharply the seam changes direction.' },
    forks: { default: 3, min: 1, max: 5, about: 'Number of hairlines diverging from the seam.' },
    travel: { default: 0.62, min: 0.32, max: 0.92, about: 'Seconds for the leading tip to cross the clay.' },
    grain: { default: 1, min: 0.15, max: 1.7, about: 'Contrast of the fine pores and clay streaks.' },
    crumbs: { default: 10, min: 0, max: 24, about: 'Number of loose fragments along the opening, 0 for none.' },
  },
  variants: {
    terracotta: {
      about: 'A slow, shallow hairline across smooth red pottery as it dries.',
      colors: { primary: '#d5784b', secondary: '#612f25', accent: '#ffbd79', core: '#ffe7cd' },
      params: { grain: 0.3, forks: 1, bend: 0.55, travel: 0.9, crumbs: 2 },
    },
    parchedMud: {
      about: 'A coarse sunbaked bed splits rapidly into many jagged seams.',
      colors: ['#ce995d', '#493125', '#f4d199'],
      params: { grain: 1.7, bend: 1.36, forks: 5, width: 0.15, crumbs: 23, travel: 0.36 },
    },
    iceSplit: {
      about: 'Pale blue fractures trace across an existing sheet of thin ice.',
      colors: ['#62b8db', '#23518c', '#d0f9ff'],
      parts: { clay: { off: true } },
      params: { forks: 4, width: 0.125, travel: 0.46 },
    },
    pearlFracture: {
      about: 'Magnified cracks open wide across a smooth iridescent pearl surface, with bright lips and soft violet seams.',
      colors: { primary: '#f3ebe2', secondary: '#9e8fb5', accent: '#6ad9cd', core: '#eafff9' },
      params: { radius: 2.85, width: 0.18, bend: 1.2, forks: 4, travel: 0.52, grain: 0.18, crumbs: 5 },
    },
  },
  build(fx) {
    const k = Math.sqrt(fx.intensity);
    const { radius, width, bend, forks, travel, grain, crumbs } = fx.p;
    const r = radius * k;
    const size = keys([0, 0], [0.08, 1], [0.72, 1], [0.85, 0.66], [0.97, 0]);
    fx.shape(clayBed, {
      name: 'clay', size: [u => r * size(u), u => 0.77 * r * size(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { grain },
    });

    // The same knots locate the broken lip, branch roots and crumbs.
    const knots = Array.from({ length: 17 }, (_, i): Vec2 => [
      (i - 8) * 0.091, (i - 8) * 0.016 + bend * fx.rand.range(-0.093, 0.093),
    ]);
    const seams: Array<() => void> = [];
    function split(points: Vec2[], start: number, span: number, weight: number) {
      const n = points.length - 1;
      const head = (u: number) => clamp01((1.8 * u - start) / span);
      const path = (s: number, u: number): Vec2 => {
        const i = Math.max(0, Math.min(n - 1, Math.floor(s * n)));
        const a = points[i]!, b = points[i + 1]!;
        const t = s * n - i;
        return [(a[0] + (b[0] - a[0]) * t) * r * size(u),
                (a[1] + (b[1] - a[1]) * t) * r * size(u)];
      };
      const profile = (s: number) => (weight < 1 ? 1 - s * s : Math.sin(Math.PI * s) ** 0.54)
        * (0.95 + 0.18 * Math.sin(24 * s));
      const opening = (u: number) => width * k * weight * size(u) * ease.outCubic(head(u));
      const tail = keys([0, 0], [0.77, 0], [0.89, 0.66], [0.92, 1]);
      const line = { path, head, tail, taper: profile, segments: n * 3, glow: 0 };
      fx.ribbon({ ...line, name: 'lip', width: u => 2.4 * opening(u), color: 'accent' });
      fx.ribbon({ ...line, name: 'seam', width: u => 1.85 * opening(u), color: 'secondary' });
      seams.push(() => fx.ribbon({ ...line, name: 'seam', width: u => 1.45 * opening(u), color: 'dark' }));
    }
    const start = 0.15;
    split(knots, start, travel, 1);
    const count = Math.round(forks);
    const side = fx.rand.sign();
    for (let i = 0; i < count; ++i) {
      const j = Math.round(2.5 + (i + 0.5) * 11 / count);
      // Even the outside forks begin between knots 3 and 13.
      const [x, y] = knots[j]!;
      const dy = side * (i % 2 ? -1 : 1) * fx.rand.range(0.23, 0.33);
      const endY = Math.max(-0.44, Math.min(0.44, y + dy));
      const branch = Array.from({ length: 6 }, (_, h): Vec2 => [
        x + h * 0.023 + (h ? fx.rand.range(-0.034, 0.034) * bend : 0), y + (endY - y) * h / 5,
      ]);
      const at = start + travel * j / 16;
      split(branch, at, 0.24, 0.66);
      fx.sprites({
        name: 'crumbs', sprite: 'shard', at, from: { shape: 'point', at: [x * r, y * r] },
        count: crumbs * fx.intensity / count, life: [0.15, 0.36], speed: [0.6, 1.9],
        size: [0.044 * k, 0.079 * k], sizeOver: fall(0.35), gravity: 5,
        color: ['core', 'accent', 'secondary'], glow: 0,
      });
    }
    for (const shade of seams) shade();
    fx.sound('hit', { at: start, volume: 0.34, pitch: 1.35 });
    fx.sound('pop', { at: start + travel * 0.6, volume: 0.17, pitch: 0.75 });
  },
});
