import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { zipperSeam, zipperPull } from '../../shapes/zipper-close.ts';

type Controls = 'size' | 'span' | 'gap' | 'folds' | 'gather' | 'count' | 'pull' | 'travel';

function smooth(x: number) {
  return ease.smooth(Math.max(0, Math.min(1, x)));
}

function zipper(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { size, span, gap, folds, gather, count, pull, travel } = fx.p as Record<Controls, number>;
    const phase = fx.rand.range(0, Math.PI * 2);
    const lean = fx.rand.range(-0.22, 0.22);
    const scale = size * Math.sqrt(fx.intensity);
    const lift = 0.865 * scale;
    const t = (u: number) => fx.duration * u;
    const radius = (u: number) => scale * smooth(t(u) / 0.23) * (1 - smooth((t(u) - 1.33) / 0.44));
    const progress = (u: number) => smooth((t(u) - 0.23) / travel);
    const slide = (u: number) => 0.75 - (calm ? 0.88 : 1.35 - Math.max(0, pull - 0.255)) * (1 - progress(u));
    const seam = { slide, span, gap, folds, gather: gather * (calm ? 0.54 : 1), count: Math.round(count), phase };
    for (const zf of [-0.05, -0.018]) {
      fx.shape(zipperSeam, {
        name: 'cloth', facing: 'upright', pos: u => [0, lift, zf * radius(u)],
        size: radius, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { ...seam, layer: 0 },
      });
    }
    fx.shape(zipperSeam, {
      name: 'tape', facing: 'upright', pos: u => [0, lift, 0.01 * radius(u)],
      size: radius, color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
      p: { ...seam, layer: 1 },
    });
    for (const zf of [0.032, 0.056, 0.08]) {
      fx.shape(zipperSeam, {
        name: 'teeth', facing: 'upright', pos: u => [0, lift, zf * radius(u)],
        size: radius, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
        p: { ...seam, layer: 2 },
      });
    }
    for (const zf of [0.105, 0.128, 0.152, 0.175]) {
      fx.shape(zipperPull, {
        name: 'slider', facing: 'upright',
        size: u => radius(u) * pull,
        pos: u => [0, lift + radius(u) * (slide(u) - 0.31 * pull), zf * radius(u)],
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
        p: {
          swing: u => calm ? lean : lean * (1 - progress(u)) + 0.32 * Math.sin(progress(u) * Math.PI * 2)
            - 0.26 * Math.sin(Math.PI * smooth((t(u) - travel - 0.18) / 0.24)),
          gleam: u => 1.32 * smooth((t(u) - travel - 0.1) / 0.34) - 0.17,
        },
      });
    }
    const edgeDur = 0.94;
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'tape',
        dur: fx.duration * edgeDur,
        segments: 20,
        color: 'accent',
        glow: 0.18,
        taper: () => 1,
        width: u => 0.036 * radius(u * edgeDur),
        alpha: u => 0.72 * smooth(t(u * edgeDur) / 0.23) * (1 - smooth((t(u * edgeDur) - 1.33) / 0.36)),
        path: (s, u) => {
          const eu = u * edgeDur;
          const r = radius(eu);
          const y = -0.84 + 1.68 * s;
          const sl = slide(eu);
          const ahead = y - sl;
          const open = smooth(ahead / 1.66) * (1 - smooth((sl - 0.57) / 0.18));
          const x = side * (gap * open + 0.09);
          const curl = 0.028 + (calm ? 0.06 : 0.14) * open * smooth(ahead / 0.45);
          return [x * r, lift + y * r, curl * r];
        },
      });
    }
    fx.sound('whoosh', { at: 0.23 + 0.27 * travel, volume: 0.18, pitch: 1.15 / travel });
    fx.sound('hit', { at: 0.23 + travel, volume: 0.09, pitch: 2.3 });
    fx.signal('closed', 0.23 + travel);
  };
}

export default defineEffect({
  id: 'ambient.zipper-close', title: 'Zip the fabric closed', category: 'ambient',
  use: 'Center on a jacket or bag seam as the pull slides up and smooths the fabric behind it.',
  find: {
    en: ['closing zipper smoothing fabric', 'zip up jacket', 'zipper teeth interlocking', 'fasten a bag', 'pull zip shut', 'cloth wrinkles flatten'],
    zh: ['拉上拉链抚平布料', '拉好外套拉链', '拉链齿咬合', '拉上背包', '布料褶皱变平'],
  },
  events: ['ui.confirm', 'pickup.item'], timing: 'once', duration: 1.84,
  extent: 1.95, extentMax: 2.65, center: [0, 1.64], kind: 'deform', objects: ['cloth'],
  params: {
    size: { default: 1.9, min: 1.35, max: 2.4, about: 'Half-size of the cloth and zipper together.' },
    span: { default: 0.74, min: 0.64, max: 0.82, about: 'Width of a flat panel relative to the half-size.' },
    gap: { default: 0.44, min: 0.22, max: 0.54, about: 'How far the open halves curl away from the seam.' },
    folds: { default: 4, min: 2, max: 6, about: 'Number of ripples across the loose cloth.' },
    gather: { default: 1, min: 0.4, max: 1.4, about: 'Depth of wrinkles and puckering ahead of the pull.' },
    count: { default: 15, min: 9, max: 21, about: 'Number of teeth on each tape.' },
    pull: { default: 0.32, min: 0.255, max: 0.39, about: 'Size of the sliding clasp and slotted tab.' },
    travel: { default: 0.83, min: 0.55, max: 1.02, about: 'Seconds for the slider to reach the top stop.' },
  },
  variants: {
    denim: { about: 'Heavy brass teeth fasten a wide panel of dark denim.', colors: ['#497bb7', '#182e51', '#e79a42', '#fff1bf'], params: { count: 10, span: 0.81, pull: 0.38, travel: 1 } },
    windbreaker: { about: 'Fine teeth close a crinkled coral shell in one quick tug.', colors: ['#fe765d', '#97224a', '#53d5c9', '#fff7dc'], params: { gap: 0.51, folds: 6, count: 20, travel: 0.57, pull: 0.26 }, speed: 1.2 },
    pencilCase: { about: 'A small silver zip closes a narrow mint pouch.', colors: ['#7de4be', '#27686f', '#bfdae1', '#ffffff'], params: { size: 1.5, span: 0.64, gap: 0.27, gather: 0.48 } },
  },
  build: zipper(false), reduced: zipper(true),
});
