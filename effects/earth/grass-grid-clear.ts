import { defineEffect, keys } from '../../core/index.ts';
import { grassSquare } from '../../shapes/grass-square.ts';

export default defineEffect({
  id: 'earth.grass-grid-clear',
  title: 'Grass cleared in a grid',
  category: 'earth',
  use: 'Centre on a patch of tall grass when a mower or harvesting tool clears the plot one square at a time.',
  find: {
    en: ['grass clearing in grid pattern', 'mow grass in rows', 'clear turf tiles', 'square grass patches disappearing', 'lawn cutting', 'harvest field grid', 'flying grass clippings'],
    zh: ['网格清除草地', '逐格割草', '成排除草', '草坪修剪', '方格草地消失', '草屑飞散'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.68, extent: 2.55, extentMax: 3.45,
  kind: 'sweep', objects: ['turf'],
  params: {
    columns: { default: 4, min: 3, max: 5, about: 'Number of squares across each pass.' },
    rows: { default: 3, min: 2, max: 4, about: 'Number of passes from back to front.' },
    pitch: { default: 1.05, min: 0.76, max: 1.22, about: 'Distance between neighbouring grass squares in units.' },
    height: { default: 1, min: 0.55, max: 1.18, about: 'Blade height relative to a full tuft.' },
    sweep: { default: 0.94, min: 0.54, max: 1.02, about: 'Seconds from the first square to the last.' },
    clippings: { default: 6, min: 3, max: 12, about: 'Loose pieces of grass ejected per cut.' },
    toss: { default: 2.6, min: 1.4, max: 3.8, about: 'Launch speed of the longest cuttings in units per second.' },
  },
  variants: {
    meadow: { about: 'Three broad clumps of lush meadow grass per row throw long sprays of leaves.',
      colors: ['#64bd38', '#236634', '#d7f569', '#fff9ae'], params: { columns: 3, pitch: 1.2, height: 1.16, toss: 3.6, clippings: 11 } },
    fairway: { about: 'A close trim passes quickly over a narrow strip of short grass.',
      params: { rows: 2, columns: 5, height: 0.65, sweep: 0.56, clippings: 3, toss: 1.5 }, speed: 1.18 },
    harvest: { about: 'A dense four-row field of dry golden blades falls in a slow harvest.',
      colors: ['#edb83d', '#894229', '#ffed8c', '#fff6cf'], params: { rows: 4, columns: 5, pitch: 0.86, sweep: 1.02, clippings: 8 }, speed: 0.8 },
  },
  build(fx) {
    const { columns, rows, pitch, height, sweep, clippings, toss } = fx.p as Record<
      'columns' | 'rows' | 'pitch' | 'height' | 'sweep' | 'clippings' | 'toss', number>;
    const nx = Math.round(columns), ny = Math.round(rows);
    const spacing = pitch * Math.sqrt(fx.intensity);
    const span = spacing * 0.53;
    const flight = toss * (fx.reduced ? 0.42 : 1);
    const step = sweep / (nx * ny - 1);
    const shear = 0.16;
    const tiles: [number, number, number][] = [];
    for (let row = 0; row < ny; row++) {
      const y = ((ny - 1) * 0.5 - row) * spacing * 0.91;
      const start = 0.13 + row * nx * step;
      const end = start + (nx - 1) * step + shear + 0.28;
      fx.sound('hit', { at: start, volume: 0.18, pitch: 1.12 + row * 0.08 });
      fx.shape(grassSquare, {
        name: 'turf', space: 'ground', pos: [0, y], dur: end,
        size: [spacing * (nx * 0.5 + 0.18), spacing * 0.62],
        color: fx.recoloured('turf') ? 'primary' : 'good', color2: 'secondary', color3: 'accent', glow: 0,
        p: { height, phase: fx.rand.range(1, 24), lean: fx.rand.range(-0.13, 0.14),
          columns: nx, stepTime: step, shear, clock: u => u * end - start },
      });
      for (let col = 0; col < nx; col++) {
        tiles.push([(col - (nx - 1) * 0.5) * spacing, y, start + col * step]);
      }
    }
    // Group the blades and the clippings separately so adjacent cuts batch together.
    for (const [x, y, at] of tiles) {
      fx.ribbon({
        name: 'cutEdge', space: 'ground', at, dur: shear, segments: 5,
        path: (s, u) => [x + span * (2 * u - 1 + 0.18 * s * (1 - s)), y + span * (1.45 * s - 0.82)],
        width: u => span * 0.19 * Math.sin(Math.PI * u), taper: s => 4 * s * (1 - s),
        color: ['accent', 'core', 'primary'], glow: 0.32,
      });
    }
    for (const [x, y, at] of tiles) {
      fx.sprites({
        name: 'clippings', space: 'ground', at: at + 0.035, emit: 0.085, sprite: 'shard',
        count: clippings * fx.intensity, from: { shape: 'box', at: [x, y], w: span * 1.34, h: span * 0.72 },
        life: [0.22, 0.37], dir: 1.33, spread: 2.15, speed: [flight * 0.5, flight], gravity: 9, drag: 1.9,
        spin: [-10, 10], size: [span * 0.105, span * 0.16], aspect: [1.6, 2.45],
        sizeOver: keys([0, 0.6], [0.18, 1], [0.5, 0.84], [1, 0]),
        color: ['accent', fx.recoloured('clippings') ? 'primary' : 'good', 'secondary'], glow: 0.08,
      });
    }
    fx.signal('cleared', 0.13 + sweep + shear);
  },
});
