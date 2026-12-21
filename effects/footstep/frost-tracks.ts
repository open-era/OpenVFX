import { defineEffect, keys } from '../../core/index.ts';
import { frostFringe, frostSole, frostStar } from '../../shapes/frost-tracks.ts';

export default defineEffect({
  id: 'footstep.frost-tracks',
  title: 'Sparkling frost footsteps',
  category: 'footstep',
  use: 'Place between two steps on frozen ground to leave glittering heel and toe impressions that thaw behind the walker.',
  find: {
    en: ['sparkling footsteps in frost', 'glittering ice footprints', 'snowy boot tracks', 'frozen footstep trail', 'sparkling frost prints'],
    zh: ['霜地上闪闪发光的脚印', '冰雪足迹', '冰晶脚印', '雪地靴印'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: 1.55,
  extent: 1.21,
  extentMax: 1.65,
  elemental: true,
  kind: 'creep',
  objects: [],
  params: {
    stride: { default: 0.82, min: 0.54, max: 1.14, about: 'Forward distance between the two footfalls.' },
    spacing: { default: 0.69, min: 0.58, max: 0.95, about: 'Sideways distance between boot centres.' },
    length: { default: 0.74, min: 0.55, max: 0.91, about: 'Half-length of the frost patch beneath each boot.' },
    width: { default: 1, min: 0.78, max: 1.16, about: 'Breadth of the tread relative to its length.' },
    crust: { default: 0.06, min: 0.022, max: 0.1, about: 'Depth of the uneven rim of packed frost.' },
    cadence: { default: 0.29, min: 0.16, max: 0.41, about: 'Seconds between the heel strikes.' },
    count: { default: 7, min: 4, max: 11, about: 'Number of glints that travel up each print.' },
    sparkle: { default: 0.25, min: 0.14, max: 0.32, about: 'Reach of each glint across the frost.' },
    scatter: { default: 1, min: 0.5, max: 1.45, about: 'Length of the little frost branches around each heel.' },
  },
  variants: {
    powder: { about: 'Broad, pale tracks scatter loose frost in deep powder.', colors: ['#b4eaff', '#4275ab', '#edffff'], params: { width: 1.15, crust: 0.1, scatter: 1.45, spacing: 0.87, count: 4 } },
    moonwalk: { about: 'Slow violet steps leave oversized glints in moonlit snow.', colors: ['#a29aff', '#4b48ac', '#84fff9'], params: { cadence: 0.41, sparkle: 0.31, stride: 0.59, count: 9 }, parts: { crystals: { off: true } } },
    sprint: { about: 'Quick narrow tracks with a long stride mark a run across thin ice.', speed: 1.35, params: { cadence: 0.16, stride: 1.14, width: 0.8, crust: 0.025, length: 0.62, scatter: 1.35 } },
    snowShadows: { about: 'Broad white snow prints sit in deep blue shadowed grooves and rims, with no glints.', colors: ['#f2f8ff', '#2c56b0', '#16357a', '#bcd6ff'], speed: 0.8, glow: 0.25, params: { width: 1.14, length: 0.9, spacing: 0.82, stride: 0.88, crust: 0.1, cadence: 0.36, scatter: 1.45 }, parts: { glints: { off: true } } },
  },
  build(fx) {
    const p = fx.p;
    const k = Math.sqrt(fx.intensity);
    const size = p.length * k;
    for (const side of [-1, 1]) {
      const start = side < 0 ? 0 : p.cadence;
      const x = side * p.spacing * k / 2;
      const y = side * p.stride * k / 2;
      fx.shape(frostSole, {
        name: 'tread', space: 'ground', at: start, dur: 1.04, pos: [x, y], size,
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { side, width: p.width, crust: p.crust,
          roll: keys([0, -0.54], [0.14, 1.04], [1, 1.04]),
          melt: keys([0, 0], [0.52, 0], [0.94, 2.18], [1, 2.18]) },
      });
      fx.shape(frostFringe, {
        name: 'crystals', space: 'ground', at: start + 0.03, dur: 0.54,
        pos: [x + 0.07 * side * size, y - 0.50 * size], size: 0.76 * size,
        p: { reach: p.scatter, growth: keys([0, 0], [0.34, 1], [0.62, 1], [1, 0]) },
        color: 'primary', color2: 'core', glow: 0.26,
        alpha: keys([0, 0], [0.12, 1], [0.82, 1], [1, 0]),
      });
      const n = Math.max(2, Math.round(p.count * k));
      for (let j = 0; j < n; ++j) {
        const along = j / (n - 1);
        const flank = j % 2 ? 1 : -1;
        const dx = flank * (0.35 + 0.09 * Math.cos(4 * j + side)) * p.width;
        const dy = -0.66 + 1.34 * along + 0.05 * Math.sin(3 * j + side);
        const radius = p.sparkle * k * (0.95 + 0.28 * Math.cos(j * 2.4 + side));
        fx.shape(frostStar, {
          name: 'glints', space: 'ground', at: start + 0.05 + along * 0.59, dur: 0.31,
          pos: [x + dx * size, y + dy * size], size: keys([0, 0], [0.33, radius], [1, 0]),
          rot: side * 0.17, color: 'accent', color2: 'core', glow: 0.65,
        });
      }
      fx.sound('step' as Parameters<typeof fx.sound>[0], { at: start });
    }
  },
});
