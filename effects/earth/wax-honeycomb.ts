import { defineEffect, ease } from '../../core/index.ts';
import { waxCell } from '../../shapes/wax-cell.ts';

// Axial coordinates of every sixth cell along the growth spiral.
const vents = [[0, 0], [1, -1], [-2, 1], [2, -1]] as const;

export default defineEffect({
  id: 'earth.wax-honeycomb', title: 'Wax honeycomb forming', category: 'earth',
  use: 'Play at the centre of a hive spell as beeswax cells knit together across the ground.',
  find: {
    en: ['wax six sided grid forming', 'beeswax honeycomb growing cell by cell', 'hexagonal honey grid', 'hive tiles spreading'],
    zh: ['蜂蜡六边形网格生成', '蜂巢逐格生长', '蜂房铺开', '六角蜂窝成形'],
  },
  events: ['spell.cast'], kind: 'growth', objects: [], elemental: true,
  timing: 'once', duration: 2.5, extent: 2.45, extentMax: 3.1,
  params: {
    count: { default: 19, min: 7, max: 19, about: 'Number of cells in the growing spiral.' },
    radius: { default: 0.44, min: 0.31, max: 0.55, about: 'Distance from the centre of each cup to its wall.' },
    wall: { default: 0.19, min: 0.1, max: 0.31, about: 'Rolled lip thickness as a share of the cell radius.' },
    spread: { default: 1.24, min: 0.62, max: 1.46, about: 'Seconds between the first and last cell starting to grow.' },
    depth: { default: 0.74, min: 0.3, max: 1, about: 'Depth of the shadow inside each wax cup.' },
    honey: { default: 0.82, min: 0.35, max: 0.94, about: 'Share of the opening filled by a bead of honey.' },
    turn: { default: 0.06, min: -0.51, max: 0.51, about: 'Orientation of the grid in radians.' },
  },
  variants: {
    royalJelly: { about: 'Large golden cups brimming with honey for a hive reward.', colors: ['#ffb32a', '#a7480e', '#ffec91'], params: { honey: 0.94, radius: 0.52, wall: 0.15 } },
    waxBud: { about: 'Seven thick little wax cells open quickly around a new queen.', params: { count: 7, spread: 0.65, wall: 0.3, depth: 0.48 }, speed: 1.25 },
    frostHive: { about: 'Pale, thin-walled cells spread slowly over frozen ground.', colors: ['#83cdff', '#3449ab', '#c8ffff'], params: { turn: -0.48, wall: 0.11, spread: 1.46, honey: 0.37 }, speed: 0.82 },
  },
  build(fx) {
    const { count, radius, wall, spread, depth, honey, turn } = fx.p as Record<'count' | 'radius' | 'wall' | 'spread' | 'depth' | 'honey' | 'turn', number>;
    const n = Math.round(count);
    const r = radius * Math.sqrt(fx.intensity);
    const angle = turn + (fx.rand.next() - 0.5) * 0.14;
    const start = Math.floor(fx.rand.next() * 6);
    const bearing = angle + start * Math.PI / 3;
    const ca = Math.cos(bearing), sa = Math.sin(bearing);
    const p = { count: n, grain: fx.rand.next(), spread, wall, depth, bearing };
    const base = {
      space: 'ground' as const, dur: 2.42,
      size: (u: number) => 5.36 * r * ease.smooth(Math.min(1, (1 - u) * 2.42 / 0.25)),
    };
    fx.shape(waxCell, { ...base, name: 'wax', color: 'gold', color2: 'secondary', color3: 'accent', p });
    fx.shape(waxCell, { ...base, name: 'honey', color: 'gold', color2: 'accent', color3: 'core', p: { ...p, honey } });
    for (let i = 0; i < n; i += 6) {
      const [a, b] = vents[i / 6]!;
      const right = (2 * a + b) * r, away = Math.sqrt(3) * b * r;
      const x = right * ca - away * sa, y = right * sa + away * ca;
      const at = spread * i / (n - 1);
      const lip = bearing + i * Math.PI / 9;
      fx.field({
        name: 'beads', space: 'ground', at: at + 0.09, sprite: 'mote', count: 6 * fx.intensity,
        from3d: { shape: 'sphere', at: [x + r * Math.cos(lip), y + r * Math.sin(lip), 0.24 * r], r: 0.14 * r },
        life: [0.22, 0.38], speed: [1.1 * r, 2.7 * r], drag: 1.3, gravityZ: -2.6 * r,
        size: [0.1 * r, 0.19 * r], sizeOver: u => 1 - u * u, color: ['core', 'gold', 'primary'],
      });
    }
    fx.sound('rise', { pitch: 1.24, volume: 0.32 });
    fx.sound('shimmer', { at: spread + 0.15, pitch: 1.08, volume: 0.28 });
  },
});
