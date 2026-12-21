import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { clayCourse, clayRidge } from '../../shapes/clay-roof-scales.ts';
import { clayRoofGround } from '../../shapes/ambient-clay-roof-scales-depth.ts';

// Courses slope away from the scalloped eave. The flat projection retains the original tile spacing.
const RUN = 0.64;
const RISE = Math.sqrt(1 - RUN * RUN);
const FLOOR = 0.68 * RISE * 2.4;

type Controls = 'span' | 'rows' | 'tiles' | 'roundness' | 'taper' | 'cap' | 'layTime' | 'shine';

export default defineEffect({
  id: 'ambient.clay-roof-scales',
  title: 'Overlapping clay roof scales',
  category: 'ambient',
  use: 'Play at the center of a newly roofed building as staggered shingles settle from eave to ridge and catch the sun.',
  find: {
    en: ['overlapping clay roof scales', 'staggered terracotta shingles', 'scalloped roof tiles', 'curved clay roof', 'sunlit tiled eaves', 'roof construction'],
    zh: ['鱼鳞瓦屋顶', '交错叠瓦', '陶瓦屋面', '红瓦屋檐', '铺瓦', '阳光掠过屋瓦'],
  },
  events: ['spawn'],
  timing: 'once', duration: 2.4, extent: 2.5, extentMax: 3.25, center: [0, FLOOR],
  kind: 'growth', objects: [],
  params: {
    span: { default: 2.4, min: 1.55, max: 3.15, about: 'Half-width of the roof including its working margin.' },
    rows: { default: 5, min: 3, max: 7, about: 'Number of courses from gutter to ridge.' },
    tiles: { default: 8, min: 5, max: 11, about: 'Number of whole tiles across the eave.' },
    roundness: { default: 0.55, min: 0.24, max: 0.76, about: 'Depth of each scalloped toe in course heights.' },
    taper: { default: 0.24, min: 0.08, max: 0.38, about: 'How much narrower the ridge looks than the eave.' },
    cap: { default: 0.093, min: 0.06, max: 0.16, about: 'Radius of the ceramic ridge roll relative to the roof span.' },
    layTime: { default: 0.74, min: 0.42, max: 1.1, about: 'Seconds to lay the tiles and fit the ridge.' },
    shine: { default: 1, min: 0.68, max: 1.22, about: 'Breadth of the sunlight reflected on the curved faces.' },
  },
  variants: {
    terracotta: { about: 'Deep red fired tiles with honey edges for a sun-warmed village.', colors: ['#dc6037', '#682720', '#ffb660', '#fff3cc'], params: { tiles: 9, roundness: 0.64, rows: 6 } },
    glazed: { about: 'Broad jade glazed tiles with a heavy ridge for a pavilion.', colors: ['#2ca296', '#103d57', '#99efd0'], params: { cap: 0.15, tiles: 6, rows: 4, shine: 1.2 } },
    slate: { about: 'Closely packed shallow blue scales for a steep slate roof.', colors: ['#718da9', '#273550', '#c6d6de'], params: { roundness: 0.25, rows: 7, tiles: 11, taper: 0.12 } },
  },
  build(fx) {
    const { span, rows, tiles, roundness, taper, cap, layTime, shine } = fx.p as Record<Controls, number>;
    const courses = Math.round(rows);
    const count = Math.round(tiles);
    const salt = fx.rand.range(1, 37);
    const radius = span * Math.sqrt(fx.intensity);
    const calm = fx.reduced === true;
    const size = (u: number) => radius * (1 - ease.inOut(clamp01((u - 0.77) / 0.195)));
    const beam = (u: number) => fx.reduced ? -0.14 : -1.35 + 2.7 * clamp01((u * fx.duration - layTime * 0.68) / 1.28);
    // Pitch around the eave; each overlapping course sits one tile thickness higher.
    const lift = 0.68 * RISE * radius + 0.01;
    const facing = [0, RUN, RISE] as const;
    const lap = 0.135 / courses;
    const roof = (row: number, seat: (u: number) => number, offset: number) => ({
      facing,
      pos: (u: number) => [0, lift, size(u) * (-0.68 * RUN + row * lap + offset
        + (calm ? 0 : 0.095 * (1 - seat(u))))] as const,
    });
    const grow = (u: number) => ease.outCubic(clamp01(u / 0.1)) * ease.smooth(clamp01((0.965 - u) / 0.2));
    // The floor under the eave: a grain-pressed contact shade that follows the tile rhythm, and the sun's pool
    // sliding across the floor with the beam, all in one ground layer.
    fx.shape(clayRoofGround, { name: 'sunlight', space: 'ground', pos: [0, 0],
      size: [u => radius * 0.94 * grow(u), u => radius * 0.42 * grow(u)],
      color: 'core', color2: 'accent', color3: 'secondary', glow: 0.22,
      p: { tiles: count, roundness, taper, salt, shine, shift: u => Math.max(-1, Math.min(1, beam(u) / 1.1)) } });
    for (let row = 0; row < courses; row++) {
      const start = fx.reduced ? 0 : row * layTime * 0.78 / courses;
      const seat = (u: number) => ease.outCubic(clamp01((u * fx.duration - start) / (layTime * 0.29)));
      const p = { row, rows: courses, count, roundness, taper, salt, seat };
      fx.shape(clayCourse, { name: 'shingles', ...roof(row, seat, 0), size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p });
      fx.shape(clayCourse, { name: 'sunlight', ...roof(row, seat, 0.003), size, color: 'core', color2: 'accent', glow: 0.18 * fx.look.glow,
        p: { ...p, sun: 1, beam, shine } });
    }
    const laid = (u: number) => ease.outCubic(clamp01((u * fx.duration / layTime - (fx.reduced ? 0 : 0.78)) / 0.22));
    const roll = cap * Math.min(1, 5 / courses);
    fx.shape(clayRidge, { name: 'ridge', ...roof(courses, laid, roll * 0.3), size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { count: Math.round(count * 0.65), taper, cap: roll, laid } });
    // The sun lights the roof and its floor spill while the beam sweeps and the ridge seats.
    fx.light({
      name: 'sunlight', pos: [0, lift - 0.05 * radius], color: 'accent', radius: radius * 2.4,
      intensity: (u: number) => 1.05 * (calm ? 0.4 : 0.5 + 0.5 * ease.smooth(clamp01((u * fx.duration - layTime * 0.5) / (layTime * 0.5))))
        * ease.smooth(clamp01((0.965 - u) / 0.18)),
    });
    fx.sound('hit', { at: layTime * 0.1, volume: 0.17, pitch: 1.32 });
    fx.sound('hit', { at: layTime * 0.96, volume: 0.23, pitch: 0.92 });
  },
});
