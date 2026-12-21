import { defineEffect } from '../../core/index.ts';
import { squadBoard, squadMember } from '../../shapes/figure-grid.ts';

function smooth(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'ui.figure-grid',
  title: 'Figures forming a grid',
  category: 'ui',
  use: 'Play at the centre of a squad or roster when scattered people snap into formation.',
  find: {
    en: ['small figures merging into grid', 'people assembling in rows', 'squad formation', 'crowd filling a square grid', 'units snapping into cells'],
    zh: ['小人汇聚成网格', '人群列队', '方阵集结', '小人排成方格'],
  },
  events: ['ui.confirm', 'ui.ready'],
  timing: 'once', duration: 1.8, extent: 2.65, extentMax: 3.8,
  kind: 'figure', objects: ['figures'],
  params: {
    columns: { default: 3, min: 2, max: 4, about: 'Number of figures across the grid.' },
    rows: { default: 3, min: 2, max: 3, about: 'Number of ranks in the formation.' },
    radius: { default: 1.56, min: 1.2, max: 1.9, about: 'Half the longer dimension of the assembled grid.' },
    scatter: { default: 0.9, min: 0.32, max: 1.32, about: 'Extra distance the outer figures travel to reach their cells.' },
    stature: { default: 0.46, min: 0.34, max: 0.51, about: 'Size of each walker relative to the cell spacing.' },
    stagger: { default: 0.18, min: 0.04, max: 0.26, about: 'Fraction of the play between the first and last arrivals.' },
    weight: { default: 0.036, min: 0.022, max: 0.068, about: 'Width of the joining rails in cell widths.' },
    tile: { default: 0.409, min: 0.32, max: 0.45, about: 'Half width of the coloured socket in each cell.' },
  },
  variants: {
    quartet: { about: 'Four big figures slot into a compact party panel.', params: { columns: 2, rows: 2, radius: 1.24, stature: 0.51, scatter: 0.48 }, speed: 1.22 },
    battalion: { about: 'Twelve recruits march in from far apart in a slow diagonal wave.', params: { columns: 4, scatter: 1.28, radius: 1.86, stagger: 0.25 }, speed: 0.85 },
    blueprint: { about: 'A cyan wire grid takes shape almost all at once without the solid tiles.', colors: ['#00bde4', '#1970cc', '#73ffde'], parts: { tiles: { off: true } }, params: { weight: 0.06, stagger: 0.045 } },
  },
  build(fx) {
    const { columns, rows, radius, scatter, stature, stagger, weight, tile } = fx.p as Record<
      'columns' | 'rows' | 'radius' | 'scatter' | 'stature' | 'stagger' | 'weight' | 'tile', number>;
    const n = Math.round(columns);
    const m = Math.round(rows);
    const calm = fx.reduced;
    const span = radius * Math.sqrt(fx.intensity);
    const pitch = 2 * span / Math.max(n, m);
    const travel = scatter * Math.sqrt(fx.intensity) * (calm ? 0.14 : 1);
    const first = 0.415;
    const close = (u: number) => 1 - smooth((u - 0.735) / 0.2);
    const boardSize = [(u: number) => 0.56 * pitch * n * close(u), (u: number) => 0.56 * pitch * m * close(u)] as const;
    const join = (u: number) => smooth((u - 0.15) / (first + stagger - 0.15));
    fx.shape(squadBoard, {
      name: 'tiles', space: 'ground', size: boardSize, color: 'accent', color2: 'secondary', color3: 'primary',
      p: { side: n, rows: m, wave: u => u - first, delay: stagger, pad: tile },
    });
    fx.shape(squadBoard, {
      name: 'rails', space: 'ground', size: boardSize, color: 'primary', color2: 'accent', glow: 0.24,
      p: { side: n, rows: m, rail: 1, weight, join, wave: 0 }, alpha: u => smooth((u - 0.075) / 0.15),
    });
    for (let row = 0; row < m; row++) {
      for (let col = 0; col < n; col++) {
        const x = col - (n - 1) / 2;
        const y = (m - 1) / 2 - row;
        const phase = (row + col) / (n + m - 2);
        const arrival = first + phase * stagger;
        const start = fx.rand.range(0.025, 0.105) + phase * stagger * 0.52;
        const shift = fx.rand.range(0.53, 0.92) * 2 / (Math.max(n, m) - 1);
        const dx = travel * (x * shift + fx.rand.range(-0.43, 0.43));
        const dy = travel * (y * shift + fx.rand.range(-0.43, 0.43));
        const gait = fx.rand.range(0, 2 * Math.PI);
        const move = (u: number) => smooth((u - start) / (arrival - start));
        const step = (u: number) => calm ? 0 : Math.sin(gait + 34 * u) * (1 - move(u));
        const settle = (u: number) => calm ? 0 : Math.max(0, 1 - Math.abs(u - arrival) / 0.085);
        const figureSize = (u: number) => pitch * stature * smooth((u - start * 0.35) / 0.1) * (1 - 0.14 * settle(u)) * close(u);
        const hop = (u: number) => pitch * 0.052 * Math.abs(step(u));
        fx.shape(squadMember, {
          name: 'figures', space: 'ground', facing: 'upright', color: 'primary', color2: 'secondary', color3: 'core',
          size: figureSize,
          // The grid lies on the floor: each cell is a spot in x and depth, and its walker stands upright on it,
          // feet planted at floor height while the body lifts and settles. The 2D view projects the same x and y.
          pos: (u): [number, number, number] => [x * pitch * close(u) + dx * (1 - move(u)),
            y * pitch * close(u) + dy * (1 - move(u)) + hop(u),
            0.84 * figureSize(u) + hop(u)],
          rot: u => 0.12 * step(u), p: { stepSize: step, lock: u => smooth((u - arrival + 0.1) / 0.12) },
        });
      }
    }
    fx.sound('hit', { at: 1.8 * (first + stagger), volume: 0.28, pitch: 1.45 });
  },
});
