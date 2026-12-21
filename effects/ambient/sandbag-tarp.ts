import { defineEffect, keys } from '../../core/index.ts';
import { sandbagCourses, sandbagSheet } from '../../shapes/sandbag-tarp.ts';

export default defineEffect({
  id: 'ambient.sandbag-tarp',
  title: 'Tarp pulled over sandbags',
  category: 'ambient',
  use: 'Place at the centre of a flood barrier as a loose tarpaulin is hauled across the stacked sacks and pulled tight.',
  find: {
    en: ['blue tarp pulled over sandbags', 'sandbag wall cover', 'waterproof sheet unfurling', 'tarpaulin over a flood barrier'],
    zh: ['蓝色防水布盖住沙袋', '拉开篷布', '防洪沙袋墙', '沙袋堆遮雨布'],
  },
  events: [],
  timing: 'once',
  duration: 2.4,
  center: [0, 0.94],
  // Include the raised crown and its sheet at full span and height.
  extent: 2.95,
  extentMax: 4.4,
  kind: 'sweep',
  objects: ['sandbags', 'footing'],
  params: {
    span: { default: 2.2, min: 1.65, max: 2.65, about: 'Half span of the stack and its cover in world units.' },
    bags: { default: 4, min: 3, max: 6, about: 'Number of sandbags in the bottom course.' },
    height: { default: 1, min: 0.78, max: 1.35, about: 'Height of the filled sacks and the sheet resting on them.' },
    drop: { default: 0.39, min: 0.28, max: 0.54, about: 'How far the tarp hangs down the front of the wall.' },
    folds: { default: 5, min: 3, max: 8, about: 'Number of ripples across the stretched cloth.' },
    pull: { default: 0.54, min: 0.32, max: 0.73, about: 'Fraction of the play spent pulling the sheet across the sacks.' },
    billow: { default: 0.09, min: 0.025, max: 0.16, about: 'Height of the wind wave travelling through the loose hem.' },
  },
  variants: {
    floodWall: {
      about: 'A long blue rain cover with pale brass grommets over a high wall of burlap sandbags.',
      colors: ['#238dfe', '#123e99', '#d7ad6c', '#fff1c6'],
      params: { span: 2.55, bags: 6, height: 1.2, drop: 0.48 },
    },
    fieldCover: {
      about: 'A short olive sheet pulled slowly across a low three-bag field defence.',
      colors: ['#98ae52', '#294738', '#bd9057', '#f6e0a0'],
      params: { span: 1.8, bags: 3, height: 0.84, folds: 3, pull: 0.7 },
    },
    storm: {
      about: 'A fast tug on a deeply pleated safety orange cover caught by a gust.',
      colors: ['#ff8c32', '#ad321b', '#9c9589', '#ffefd2'],
      params: { billow: 0.16, folds: 7, drop: 0.51, pull: 0.36 },
      speed: 1.25,
    },
  },
  build(fx) { cover(fx, false); },
  reduced(fx) { cover(fx, true); },
});

function cover(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
    const { span, height, bags, folds, drop, pull, billow } = fx.p as Record<'span' | 'height' | 'bags' | 'folds' | 'drop' | 'pull' | 'billow', number>;
    const scale = span * Math.sqrt(fx.intensity);
    const size = keys([0, 0], [0.08, scale], [0.79, scale], [0.86, scale * 0.9], [0.97, 0]);
    const reach = (u: number) => {
      const t = Math.max(0, Math.min(1, (u - 0.08) / pull));
      return 1 - (calm ? 0.19 : 0.78) * (1 - t*t * (3 - 2*t));
    };
    const sheet = {
      height, drop, folds, reach,
      phase: (u: number) => (calm ? 2 : 13) * u,
      gust: (u: number) => billow * (calm ? 0.15 : 1.16 - 0.93 * reach(u)),
    };
    const flat = fx.look.solid > 0;
    const cool = flat && !fx.recoloured('tarp');
    const base = 0.445 * height;
    const count = Math.round(bags);
    const burlap = flat && !fx.recoloured('sandbags') ? 'primary' : 'accent';
    fx.ribbon({
      name: 'footing', dur: 2.28, color: 'secondary', glow: 0, space: 'ground',
      path: (s, u) => [(s - 0.5) * 1.84 * size(u * 0.95), 0, 0.008 * size(u * 0.95)],
      width: u => 0.085 * height * size(u * 0.95), taper: s => Math.sin(Math.PI * s) ** 0.4,
      alpha: keys([0, 1], [0.9, 1], [1, 0]),
    });
    // Each course narrows and recedes. Pinch the outline at the same joins as the stitching.
    for (let row = 0; row < 3; row++) {
      const n = count - row % 2;
      const pitch = (1.76 - 0.14 * row) / n;
      const y = base + (row * 0.235 - 0.30) * height;
      const z = (0.186 - row * 0.024) * height;
      const top: [number, number][] = [], bottom: [number, number][] = [];
      for (let i = 0; i < n; i++) {
        const x = (i - n / 2) * pitch;
        const fullness = fx.rand.range(0.118, 0.131) * height;
        top.push([x, y + 0.055 * height], [x + pitch * 0.18, y + fullness], [x + pitch * 0.82, y + fullness]);
        bottom.push([x, y - 0.057 * height], [x + pitch * 0.5, y - 0.132 * height]);
      }
      top.push([n * pitch / 2, y + 0.055 * height]);
      bottom.push([n * pitch / 2, y - 0.057 * height]);
      fx.mesh({ name: 'sandbags', size, dur: 2.4, color: burlap, color2: 'secondary', color3: 'core',
        fallback: 'none', emissive: 0,
        geometry: { kind: 'extrude', outline: [...top, ...bottom.reverse()], depth: 2 * z, bevel: 0.023 * height },
      });
      fx.shape(sandbagCourses, {
        name: 'sandbags', size, dur: 2.4, glow: 0, facing: 'upright',
        pos: u => [0, base * size(u), (z + 0.004) * size(u)],
        color: burlap, color2: 'core', color3: 'secondary',
        p: { height, bags: count, course: row },
      });
    }
    const fabric = { name: 'tarp', size, dur: 2.4, glow: 0,
      color: cool ? 'accent' : 'primary', color2: cool ? 'accent' : 'secondary', color3: 'core' } as const;
    fx.shape(sandbagSheet, {
      ...fabric, facing: [0, 1, 0.28], p: { ...sheet, crown: 1 },
      pos: u => [0, (base + 0.325 * height) * size(u), 0.042 * height * size(u)],
    });
    fx.shape(sandbagSheet, {
      ...fabric, facing: 'upright', p: sheet,
      pos: u => [0, base * size(u), 0.196 * height * size(u)],
    });
    fx.sound('whoosh', { at: 0.19, volume: 0.42 });
}
