import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { sunBoard, sunLit, sunbeam } from '../../shapes/sunclimb-grid.ts';

type Params =
  | 'columns' | 'rows' | 'size' | 'tilt' | 'gap'
  | 'climb' | 'ripple' | 'front' | 'glow' | 'motes' | 'moteRise';

/** Total play length in seconds (once). */
const DURATION = 2.5;
/** Quiet lead before the sun front starts climbing. */
const START = 0.1;
/** Seconds the board takes to draw shut at the end of the play. */
const COLLAPSE = 0.32;
/** Short empty tail so the last stepped frame lands on nothing. */
const TAIL = 0.03;
/** How much the far rows are foreshortened in the shape: squashed by 1 - GRID_SQUASH * tilt. */
const GRID_SQUASH = 0.55;

function make(fx: Fx<Params>): void {
  const calm = fx.reduced === true;
  const { columns, rows, size, tilt, gap, climb, ripple, front, glow, motes, moteRise } = fx.p as Record<Params, number>;
  const cols = Math.round(columns);
  const rowCount = Math.round(rows);
  const k = Math.sqrt(fx.intensity);
  const s = size * k;
  const soft = fx.look.edge > 0.2;
  const endT = DURATION - COLLAPSE - TAIL;
  const tAll = START + climb;

  // The board draws shut smoothly once the solved grid has held its glow.
  const endScale = (u: number): number => {
    const t = u * DURATION;
    if (t <= endT) return 1;
    const x = Math.min(1, (t - endT) / COLLAPSE);
    return 1 - x * x * (3 - 2 * x);
  };
  const endFade = (u: number): number => {
    const t = u * DURATION;
    if (t <= endT) return 1;
    return Math.max(0, 1 - (t - endT) / COLLAPSE);
  };
  const sizeCurve = (u: number): number => s * endScale(u);
  const alphaCurve = (u: number): number => (soft ? endFade(u) : 1);

  // ---- 1. Board object: the unsolved tiles on the floor (space: 'ground' lies the quad flat in 3D). ----
  fx.shape(sunBoard, {
    name: 'board',
    space: 'ground',
    dur: DURATION,
    size: sizeCurve,
    alpha: alphaCurve,
    glow: 0.12,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    p: { cols, rows: rowCount, tilt, gap },
  });

  // ---- 2. Solved cells: each tile ignites when the rising sun reaches its row, then holds lit. ----
  fx.shape(sunLit, {
    name: 'cells',
    space: 'ground',
    dur: DURATION,
    size: sizeCurve,
    alpha: alphaCurve,
    glow: 0.48,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    p: { cols, rows: rowCount, tilt, gap, start: START, climb, ripple, glow, pop: calm ? 0.3 : 1 },
  });

  // ---- 3. Sunlight: the rising band + side streaks, then the sun crown behind the far edge. ----
  fx.shape(sunbeam, {
    name: 'sunlight',
    space: 'ground',
    dur: DURATION,
    size: sizeCurve,
    alpha: alphaCurve,
    glow: 0.85,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    p: { cols, rows: rowCount, tilt, start: START, climb, ripple, front, glow },
  });

  // ---- 4. Sunlit dust motes: 3D field lifting off the board and drifting up/away with the sun. ----
  const emit = climb + 0.2;
  const maxLife = Math.max(0.24, Math.min(0.95, DURATION - 0.06 - START - emit));
  const minLife = maxLife * (calm ? 0.72 : 0.5);
  const gs = s / 2.3;
  const rise = (calm ? 0.5 : 1) * (moteRise / 0.55);
  const motesCount = Math.round(motes * fx.intensity);
  if (motesCount > 0) {
    fx.field({
      name: 'motes',
      space: 'ground',
      at: START,
      count: motesCount,
      emit,
      life: [minLife, maxLife],
      sprite: 'mote',
      from3d: {
        shape: 'box',
        at: [0, -0.1 * s, 0.03 * gs],
        w: 1.3 * s,
        h: 1.08 * s * (1 - GRID_SQUASH * tilt),
        d: 0.1 * gs,
      },
      dir: Math.PI / 2,
      spread: 0.9,
      speed: [0.14 * gs * Math.sqrt(rise), 0.42 * gs * Math.sqrt(rise)],
      tilt: 1.02,
      gravity: -0.34 * gs * rise,
      gravityZ: 0.38 * gs * rise,
      drag: 0.9,
      dragZ: 0.8,
      size: [0.06 * gs, 0.13 * gs],
      sizeOver: (u) => (0.35 + 0.65 * ease.out(Math.min(1, u / 0.3))) * (1 - 0.55 * u * u),
      alphaOver: (u) => Math.min(1, u / 0.18) * Math.min(1, (1 - u) / 0.35),
      color: ['accent', 'core', 'accent'],
      glow: 1,
    });
  }

  fx.sound('rise', { at: 0.02, volume: 0.28 });
  fx.sound('chime', { at: tAll, volume: 0.3 });
  fx.sound('sparkle', { at: Math.min(DURATION - 0.2, tAll + 0.08), volume: calm ? 0.12 : 0.18 });
}

export default defineEffect({
  id: 'light.sunclimb-grid',
  title: 'Sunlight climbing a solved grid',
  category: 'light',
  use: 'Place over a solved puzzle board, wall panel or floor grid so a band of sunlight climbs it and lights every cell row by row.',
  find: {
    en: [
      'sunlight climbs solved grid',
      'sunlit solved puzzle cells',
      'rising sun lights puzzle rows',
      'solved grid lights row by row',
      'sunlight sweeps a puzzle board',
    ],
    zh: ['阳光攀爬解谜网格', '阳光逐行点亮解谜格子', '解谜棋盘逐行亮起', '暖阳扫过已解谜格子'],
  },
  events: ['level.complete', 'victory'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  extentMax: 3.35,
  kind: 'lamprow',
  objects: ['board'],
  elemental: true,
  params: {
    columns: { default: 5, min: 3, max: 6, about: 'Number of puzzle cells across the board.' },
    rows: { default: 4, min: 2, max: 5, about: 'Number of rows of cells the sunlight climbs through.' },
    size: { default: 2.3, min: 1.6, max: 3.0, about: 'Half-size of the board in game units.' },
    tilt: { default: 0.16, min: 0, max: 0.28, about: 'Foreshortening of the far rows; 0 looks straight down on the board.' },
    gap: { default: 0.14, min: 0.05, max: 0.26, about: 'Space between neighbouring cells as a share of their pitch.' },
    climb: { default: 1.05, min: 0.6, max: 1.6, about: 'Seconds the sunlight takes to climb from the near row to the far row.' },
    ripple: { default: 0.4, min: 0, max: 1, about: 'Stagger across a row as a share of a row time; 0 lights a whole row at once.' },
    front: { default: 0.95, min: 0.35, max: 1.8, about: 'Depth of the sun band behind its bright leading edge, in rows.' },
    glow: { default: 0.85, min: 0.3, max: 1.4, about: 'Reach of the warm halo around lit cells and the sun, in cell widths.' },
    motes: { default: 22, min: 4, max: 36, about: 'Number of sunlit dust motes drifting up from the board.' },
    moteRise: { default: 0.55, min: 0.15, max: 1.1, about: 'How fast the sunlit motes lift and drift upward.' },
  },
  variants: {
    smallKeypad: {
      about: 'A tiny three-by-two board that solves quickly under a narrow fast sun band.',
      colors: ['#ffd166', '#8d5cff', '#fff3c4', '#6ff2ff'],
      params: { columns: 3, rows: 2, size: 1.65, tilt: 0.08, gap: 0.12, climb: 0.6, ripple: 0, front: 0.5, glow: 0.65, motes: 8, moteRise: 0.4 },
    },
    grandBoard: {
      about: 'A big dense six-by-five board climbed slowly by a deep sun band and a swirl of motes.',
      params: { columns: 6, rows: 5, size: 2.95, tilt: 0.24, gap: 0.1, climb: 1.55, ripple: 0.85, front: 1.7, glow: 1.05, motes: 34, moteRise: 0.8 },
    },
    pureLight: {
      about: 'A spare four-by-four board with no motes, a thin crisp sun front and a wide halo.',
      colors: ['#fff2b8', '#4b6bff', '#ffffff', '#ffb347'],
      parts: { motes: { off: true } },
      params: { columns: 4, rows: 4, size: 2.2, tilt: 0.12, climb: 0.9, ripple: 0, front: 0.38, glow: 1.35 },
    },
    amberDusk: {
      about: 'A slow amber-and-rose climb over a five-row board with a broad warm band and heavy ripple.',
      colors: ['#ff7a3d', '#7b2a5e', '#ffd36b', '#ff2e88'],
      speed: 0.8,
      params: { columns: 5, rows: 5, tilt: 0.2, gap: 0.16, climb: 1.45, ripple: 0.7, front: 1.35, glow: 1.15, motes: 26, moteRise: 0.35 },
    },
  },
  build(fx) {
    make(fx);
  },
});
