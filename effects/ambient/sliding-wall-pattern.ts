import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { slidingWall } from '../../shapes/sliding-wall-pattern.ts';

type Controls = 'width' | 'height' | 'rows' | 'columns' | 'stagger' | 'band' | 'gem' | 'margin' | 'pace';

function wall(motion: number) {
  return function build(fx: Fx<Controls>) {
    const { width, height, rows, columns, stagger, band, gem, margin, pace } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const size: [number, number] = [width * k / 2, height * k / 2];
    const start = fx.rand.range(0, 1);
    const phase = fx.rand.range(0, Math.PI * 2);
    // An integer pitch per cycle keeps both ends aligned; pace changes the glide within the cycle.
    const shift = (u: number) => start + motion * (u + pace * Math.sin(2 * Math.PI * u + phase) / (2 * Math.PI));
    const close = { size: keys([0, 1], [0.2, 0.83], [0.52, 0.15], [0.68, 0]) };
    const p = { rows: Math.round(rows), columns, stagger, band, gem, margin };
    const h = height * k;
    // The stone face stands upright at the back; the folded lattice stands proud of it and the jewels prouder still.
    fx.shape(slidingWall, {
      name: 'masonry', size, close, glow: 0, color: 'secondary', color2: 'primary', color3: 'accent',
      facing: 'upright', pos: [0, 0, -0.05 * h],
      p: { ...p, layer: 0 },
    });
    fx.shape(slidingWall, {
      name: 'lattice', size, close, glow: 0, color: 'primary', color2: 'accent', color3: 'core',
      facing: 'upright', pos: [0, 0, 0.022 * h],
      p: { ...p, shift, layer: 1 },
    });
    fx.shape(slidingWall, {
      name: 'inlays', size, close, glow: 0, color: 'accent', color2: 'secondary', color3: 'core',
      facing: 'upright', pos: [0, 0, 0.045 * h],
      p: { ...p, shift, layer: 2 },
    });
    fx.sound('hit', { volume: 0.09, pitch: 0.55 });
  };
}

export default defineEffect({
  id: 'ambient.sliding-wall-pattern',
  title: 'Sliding wall pattern',
  category: 'ambient',
  use: 'Center this loop on a puzzle wall to slide rows of diamond inlays slowly across the stationary stonework.',
  find: {
    en: ['slowly sliding wall pattern', 'scrolling wallpaper', 'moving diamond frieze', 'drifting wall texture', 'sliding tile mural'],
    zh: ['缓慢滑动的墙面图案', '滚动墙纸', '移动的菱形花纹', '石墙浮雕', '横向滑动的壁画'],
  },
  events: ['spawn'],
  timing: 'loop', duration: 6, release: 0.55,
  extent: 2.8, extentMax: 3.6,
  kind: 'strips', objects: ['masonry'],
  params: {
    width: { default: 5.6, min: 3.8, max: 7.2, about: 'Width of the wall in game units.' },
    height: { default: 3.6, min: 3.1, max: 5.6, about: 'Height of the stone courses in total.' },
    rows: { default: 4, min: 2, max: 5, about: 'Number of horizontal courses of inlay.' },
    columns: { default: 5, min: 2.5, max: 7, about: 'Repeats across the wall, with partial repeats cut at the sides.' },
    stagger: { default: 0.5, min: 0, max: 0.75, about: 'Offset of alternate courses in tile widths; 0 aligns all rows.' },
    band: { default: 0.155, min: 0.105, max: 0.21, about: 'Thickness of the folded lattice strips.' },
    gem: { default: 0.22, min: 0.13, max: 0.29, about: 'Half width of each inset jewel as a share of one repeat.' },
    margin: { default: 0.066, min: 0.035, max: 0.12, about: 'Width of the stationary border around the sliding rows.' },
    pace: { default: 0.24, min: 0, max: 0.85, about: 'Amount of easing in each glide; 0 keeps a constant speed.' },
  },
  variants: {
    frieze: { about: 'A low double band of broad gold inlays for a doorway lintel.',
      colors: ['#e4b35c', '#442638', '#f78951'], params: { height: 3.1, rows: 2, columns: 4, band: 0.19 } },
    porcelain: { about: 'Fine blue porcelain diamonds drift across a tall tiled wall.',
      colors: ['#b9e6f5', '#254c83', '#6cdbcb'], params: { rows: 5, height: 5.4, columns: 6.5, stagger: 0, band: 0.11 } },
    vault: { about: 'Large inset stones move at half speed across a heavy vault door.',
      speed: 0.5, params: { width: 4.4, height: 4.6, columns: 3, rows: 3, gem: 0.29, margin: 0.115, pace: 0.7 } },
  },
  build: wall(1), reduced: wall(0),
});
