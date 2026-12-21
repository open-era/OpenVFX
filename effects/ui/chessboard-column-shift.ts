import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { chessBoard, chessTile } from '../../shapes/chessboard-column-shift.ts';

/** Seconds the whole play runs. */
const DURATION = 2;
const COLS = 8;
const ROWS = 8;
/** 0-based file the sliding column starts on. */
const SRC_FILE = 2;
/** Seconds before the column lifts and starts sliding. */
const T0 = 0.3;
/** Share of a tile's cutout height in the flat 0.75-elevated view. */
const FLAT_UP = 0.866;
/** A solid cube tile: one square of the column, standing upright on the board. */
const TILE = { kind: 'extrude', outline: [[-1, 0], [1, 0], [1, 2], [-1, 2]], depth: 2 } as const;

type Params = 'square' | 'shift' | 'slideTime' | 'lean' | 'motes' | 'ripple' | 'border';

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => {
  const k = clamp01((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/** Shared builder for full and reduced motion. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { square, shift, slideTime, lean, motes, ripple, border } = fx.p as Record<Params, number>;
  const cell = square;
  const frame = border;
  const boardHalf = cell * (4 + frame);
  const x0 = (SRC_FILE - 3.5) * cell;
  const dist = shift * cell;
  const x1 = x0 + dist;
  const mid = (x0 + x1) / 2;
  const t1 = T0 + slideTime;
  const tileHalf = cell * 0.47;
  const T = (u: number) => u * DURATION;
  const stepIn = (u: number) => smooth(0, 0.16, T(u));
  const stepOut = (u: number) => 1 - smooth(1.68, 1.94, T(u));
  const lifeAlpha = (u: number) => stepIn(u) * stepOut(u);
  const slide = (u: number) => (calm ? 1 : clamp01((T(u) - T0) / slideTime));
  const slideE = (u: number) => ease.inOut(slide(u));
  const bell = (u: number) => (calm ? 0 : 4 * slide(u) * (1 - slide(u)));
  const xAt = (u: number) => (calm ? x1 : x0 + dist * slideE(u));

  // The checked board on the floor: the source file hollows as the column leaves, the destination lights as it lands.
  const markAt = (u: number) =>
    smooth(T0 - 0.02, T0 + Math.min(0.26, slideTime * 0.45), T(u)) * stepOut(u);
  const landAt = (u: number) =>
    smooth(t1 - 0.04, t1 + 0.1, T(u)) * (1 - smooth(t1 + 0.22, t1 + 0.72, T(u))) * stepOut(u);
  fx.shape(chessBoard, {
    name: 'board', space: 'ground', size: boardHalf, color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: lifeAlpha, glow: 0.1,
    p: {
      cols: COLS, border: frame, srcCol: SRC_FILE + 0.5, dstCol: SRC_FILE + 0.5 + shift,
      mark: markAt, land: landAt,
    },
  });

  // The column: eight solid square blocks stacked on the board, alternating light and dark, sheared back as they slide.
  for (let r = 0; r < ROWS; r++) {
    const rowZ = r * cell;
    const light = r % 2 === 0;
    const xCurve = (u: number) => xAt(u) - lean * rowZ * bell(u);
    fx.mesh({
      name: 'column', geometry: TILE, size: tileHalf,
      pos: [0, 0, 0.004 + rowZ], rot: 0, radius: xCurve,
      color: light ? 'primary' : 'secondary', color2: light ? 'secondary' : 'primary', color3: 'accent',
      rim: 0.5, emissive: 0.3, alpha: lifeAlpha,
      fallback: {
        shape: chessTile,
        spec: {
          name: 'column', space: 'ground',
          pos: (u) => [xAt(u) - lean * rowZ * bell(u), FLAT_UP * (rowZ + tileHalf)],
          size: tileHalf,
          color: light ? 'primary' : 'secondary', color2: light ? 'secondary' : 'primary', color3: 'accent',
          alpha: lifeAlpha, glow: 0.08,
        },
      },
    });
  }

  // The glowing swept file the column drags across the board: one cell wide, eight cells long, growing behind it.
  const trailEnv = (u: number) => smooth(T0 - 0.04, T0 + 0.1, T(u)) * (1 - smooth(t1 + 0.02, t1 + 0.44, T(u)));
  fx.ribbon({
    name: 'trail', space: 'ground',
    path: (s) => [x0 + s * dist, 0, 0.025],
    head: calm ? 1 : (u) => Math.max(0.001, slideE(u)),
    tail: calm ? 0 : (u) => smooth(t1 + 0.04, t1 + 0.44, T(u)),
    taper: () => 1,
    width: (u) => 8 * cell * trailEnv(u),
    color: ['secondary', 'primary', 'accent'], glow: 0.8,
  });

  // The landing ripple spreading on the floor from the destination file.
  fx.shape(ring, {
    name: 'landing', space: 'ground', at: calm ? 0.24 : t1, dur: 0.52, pos: [x1, 0],
    size: boardHalf * ripple, color: 'accent', color2: 'core',
    alpha: keys([0, 0], [0.14, 1], [0.68, 0.8], [1, 0]), glow: 0.85,
    p: { radius: ramp(0.16, 0.94, ease.outCubic), width: ramp(0.18, 0.025, ease.out), bloom: 0.8 },
  });

  // Dust motes lifting off the board around the passing column, fanned through the board's depth.
  fx.sprites({
    name: 'motes', sprite: 'mote', at: T0, dur: DURATION - T0,
    count: Math.round(motes * fx.intensity),
    emit: calm ? 0.3 : slideTime, life: [0.35, 0.7],
    from: { shape: 'box', w: calm ? cell : dist + cell, h: 0.06, at: [calm ? x1 : mid, 0.08] },
    dir: Math.PI / 2, spread: 1.1, speed: [0.04, 0.3], gravity: -0.8, drag: 1.6,
    size: [0.04, 0.09], sizeOver: (u) => 1 - 0.65 * u,
    alphaOver: keys([0, 0], [0.12, 1], [0.6, 0.85], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 0.85,
    depthOffset: (p) => (p.r[3] - 0.5) * cell * 2.6,
  });

  fx.sound('whoosh', { at: calm ? 0 : T0, volume: 0.55, pitch: 1.15 });
  fx.sound('click', { at: calm ? 0.24 : t1, volume: 0.7, pitch: 0.9 });
}

export default defineEffect({
  id: 'ui.chessboard-column-shift',
  title: 'Chessboard column shift',
  category: 'ui',
  use: 'Play on a chessboard or flat board when one whole checked column of its squares lifts and slides sideways to the next file.',
  find: {
    en: ['chessboard column shifts sideways', 'whole file of squares sliding sideways', 'chess board column slide', 'sliding checked column', 'chessboard column move'],
    zh: ['国际象棋棋盘整列横移', '棋盘竖列滑动', '棋子格整列移开', '棋盘一列挪动'],
  },
  events: ['ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 2,
  extentMax: 2.85,
  center: [0, 0.4],
  kind: 'wave',
  objects: ['board'],
  params: {
    square: { default: 0.3, min: 0.22, max: 0.4, about: 'Width of one board square; the whole board and column grow with it.' },
    shift: { default: 1, min: 1, max: 3, about: 'How many files the column slides sideways.' },
    slideTime: { default: 0.62, min: 0.35, max: 0.9, about: 'Seconds the column takes to slide across.' },
    lean: { default: 0.16, min: 0.05, max: 0.3, about: 'How far the column shears back while sliding, in radians at its top.' },
    motes: { default: 26, min: 8, max: 64, about: 'How many dust motes lift off the board as the column passes.' },
    ripple: { default: 0.6, min: 0.4, max: 0.8, about: 'Reach of the landing ripple relative to the board half-width.' },
    border: { default: 0.38, min: 0.2, max: 0.6, about: 'Width of the board frame in square widths.' },
  },
  variants: {
    doubleStep: { about: 'A brisk two-file slide with a deeper lean and a thick cloud of dust.', speed: 1.12, params: { shift: 2, slideTime: 0.46, lean: 0.24, motes: 44, ripple: 0.72 } },
    gentle: { about: 'A slow, soft slide with a slight lean, a quiet ripple and only a few motes.', speed: 0.85, params: { slideTime: 0.86, lean: 0.07, motes: 10, ripple: 0.5, border: 0.52 } },
    bare: { about: 'Only the sliding column, its trail and the landing ripple for a board the game already draws.', parts: { board: { off: true } }, params: { shift: 2, square: 0.34 } },
    grand: { about: 'A big wide-framed board with a long three-file slide and a broad landing ripple.', scale: 1.2, params: { square: 0.36, border: 0.56, shift: 3, slideTime: 0.78, ripple: 0.76, motes: 48 } },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
