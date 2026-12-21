import { defineEffect, ease, keys } from '../../core/index.ts';
import { pulledPavers, runningTread } from '../../shapes/pulled-pavers.ts';

export default defineEffect({
  id: 'footstep.tile-pull',
  title: 'Floor tiles pull in around running feet',
  category: 'footstep',
  use: 'Place at a runner’s feet and follow the runner along +x for a pair of steps that pull the floor inward.',
  find: {
    en: ['tiled ground contracts around runner', 'floor grid pulls inward under running feet', 'sprinting on shrinking tiles', 'paving squeezes around each footstep'],
    zh: ['奔跑时地砖向脚下收缩', '地面网格向内聚拢', '跑步脚印', '脚步吸引地砖'],
  },
  events: ['footstep'],
  timing: 'once', duration: 1.3, extent: 2.6, extentMax: 3.5,
  kind: 'wave', objects: [],
  params: {
    radius: { default: 2.6, min: 1.8, max: 3.5, about: 'Half-width of the resting floor in units.' },
    rows: { default: 3, min: 2, max: 5, about: 'Rows on each side of the middle tile.' },
    pull: { default: 0.95, min: 0.45, max: 1.5, about: 'Strength of the squeeze at each landing.' },
    gap: { default: 0.14, min: 0.07, max: 0.35, about: 'Share of each tile pitch left as a joint.' },
    cut: { default: 0.23, min: 0.08, max: 0.68, about: 'How far to cut back each corner of a slab.' },
    stride: { default: 0.22, min: 0.11, max: 0.34, about: 'Forward reach of each foot as a fraction of floor radius.' },
    sole: { default: 0.22, min: 0.15, max: 0.28, about: 'Length of each tread relative to the width of the paving.' },
    beat: { default: 0.54, min: 0.45, max: 0.65, about: 'Time of the second heel strike as a fraction of the sequence.' },
  },
  variants: {
    dash: { about: 'A fast dash across fine, close-set electric tiles.', speed: 1.5, params: { rows: 5, gap: 0.09, pull: 1.35, stride: 0.32 }, colors: ['#25e9db', '#204798', '#c0ff48'] },
    cobbles: { about: 'Large, clipped flagstones give way slowly beneath heavy boots.', speed: 0.76, params: { rows: 2, cut: 0.6, sole: 0.23, pull: 0.65 }, parts: { inlay: { off: true } }, colors: ['#eea04b', '#794758', '#ffdb85'] },
    trap: { about: 'Widely spaced red pads snap sharply into a closing trap.', params: { gap: 0.32, pull: 1.5, beat: 0.46, rows: 4 }, colors: ['#ff4832', '#761947', '#ffbc51'] },
  },
  build(fx) {
    const { radius, rows, pull, gap, cut, stride, sole, beat } = fx.p as Record<'radius' | 'rows' | 'pull' | 'gap' | 'cut' | 'stride' | 'sole' | 'beat', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const salt = fx.rand.range(0, 12);
    const side = fx.rand.sign();
    const track = side * fx.rand.range(0.075, 0.115);
    const swing = stride * (fx.reduced ? 0.4 : 1);
    const shift = keys([0, 0], [beat - 0.1, 0], [beat, 1]);
    const planted = (u: number, start: number) => swing * (0.8 - 3.6 * (u - start));
    const x = (u: number) => planted(u, 0.12 + (beat - 0.12) * ease.smooth(shift(u)));
    const y = (u: number) => track * (1 - 2 * ease.smooth(shift(u)));
    const squeeze = keys([0, 0], [0.12, 0], [0.26, 0.9], [beat - 0.05, 0.04], [beat, 0.04], [beat + 0.14, 1], [0.99, 0.12]);
    const front = keys([0, 1.3], [0.28, 0], [beat - 0.13, -0.3], [beat - 0.12, 1.3], [beat + 0.15, 0], [1, -0.3]);
    const close = keys([0, 1], [fx.reduced ? 0.9 : 0.8, 1], [0.95, 0]);
    const floorSize = (u: number) => size * ease.smooth(close(u));
    const calm = fx.reduced;
    const p = {
      x: calm ? 0 : x, y: calm ? 0 : y, gap, cut, rows: Math.round(rows), salt,
      pull: (u: number) => pull * (calm ? 0.24 : ease.smooth(squeeze(u))),
      open: keys([0, 0], [calm ? 0.24 : 0.12, 1], [0.73, 1], [0.92, 0]),
      front: calm ? -0.4 : front,
    };
    fx.shape(pulledPavers, { name: 'tiles', space: 'ground', size: floorSize, color: 'primary', color2: 'secondary', color3: calm ? 'primary' : 'accent', glow: calm ? 0 : 0.08, p });
    fx.shape(pulledPavers, { name: 'inlay', space: 'ground', size: floorSize, color: calm ? 'primary' : 'accent', color2: 'core', glow: calm ? 0 : 0.32, p: { ...p, inlay: 1 } });

    for (const landing of [0.12, beat]) {
      const foot = landing === beat ? -side : side;
      const life = landing === beat ? 0.93 - beat : beat - 0.12;
      const stamp = keys([0, 0], [0.2, 1], [0.58, 0.93], [1, 0]);
      fx.shape(runningTread, {
        name: 'treads', space: 'ground', at: landing * fx.duration, dur: life * fx.duration,
        pos: u => [size * planted(landing + u * life, landing), size * track * foot * side],
        size: u => size * sole * stamp(u), rot: foot * 0.14,
        color: 'secondary', color2: calm ? 'accent' : 'core', color3: calm ? 'primary' : 'accent', p: { side: foot },
      });
      fx.sound('hit', { at: landing * fx.duration, pitch: 0.79 + foot * 0.05, volume: 0.33 });
    }
  },
});
