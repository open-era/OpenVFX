import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { slopeCarveGrid } from '../../shapes/snowboard-carve-grid.ts';

const DURATION = 2.9;
const S = 2.0; // half-size of the ground grid quad in effect units
const P0: readonly [number, number] = [-0.93, -0.56];
const P1: readonly [number, number] = [0.93, 0.56];
const STATIONS = 4;
const CLOD_STATIONS = 3;

type Controls = 'amplitude' | 'shear' | 'band' | 'cells' | 'line' | 'turn' | 'groove' | 'carveTime' | 'spray' | 'clods';

interface Arc { cx: number; cy: number; rad: number; mid: number; span: number; }

// A circular arc through P0 and P1 bowed toward the upper-left by `turn` units of sagitta. All arc geometry is in
// the grid quad's uv coordinates, so the shape, the ribbons and the spray share one carve path.
function arcOf(turn: number): Arc {
  const dx = P1[0] - P0[0];
  const dy = P1[1] - P0[1];
  const chord = Math.hypot(dx, dy);
  const sag = turn / S;
  const rad = sag / 2 + (chord * chord) / (8 * sag);
  let px = -dy / chord;
  let py = dx / chord;
  if (py < 0) { px = -px; py = -py; }
  return {
    cx: -(px * (rad - sag)),
    cy: -(py * (rad - sag)),
    rad,
    mid: Math.atan2(py, px),
    span: Math.asin(Math.min(1, chord / (2 * rad))),
  };
}

function arcAngle(a: Arc, s: number): number {
  return a.mid + a.span - 2 * a.span * s;
}

function arcPoint(a: Arc, s: number, off = 0): [number, number] {
  const ang = arcAngle(a, s);
  const r = a.rad + off / S;
  return [(a.cx + r * Math.cos(ang)) * S, (a.cy + r * Math.sin(ang)) * S];
}

// Inverse of ease.smooth, so a spray station starts when the carving head reaches its place on the arc.
function invSmooth(s: number): number {
  const x = Math.max(-1, Math.min(1, 1 - 2 * s));
  return 0.5 - Math.sin(Math.asin(x) / 3);
}

function lay(fx: Fx<Controls>, calm: boolean): void {
  const { amplitude, shear, band, cells, line, turn, groove, carveTime, spray, clods } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const a = arcOf(turn);
  const grooveW = groove * k;
  const phase = fx.rand.range(0, TAU);
  const lumpPhase = fx.rand.range(0, TAU);

  const head = calm
    ? (): number => 1
    : (u: number): number => ease.smooth(clamp01((u * DURATION - 0.07) / carveTime));
  const bendAmt = calm ? (): number => 1 : keys([0, 0], [0.05, 1], [0.68, 1], [0.96, 0], [1, 0]);
  const grooveEnv = keys([0, 0], [0.03, 1], [0.80, 1], [0.96, 0], [1, 0]);
  const rimEnv = keys([0, 0], [0.04, 1], [0.78, 1], [0.95, 0], [1, 0]);
  const carveFade = keys([0, 1], [0.80, 1], [0.96, 0], [1, 0]);

  // The grid on the slope: square wires bent and dragged along the carve arc.
  fx.shape(slopeCarveGrid, {
    name: 'grid', space: 'ground', dur: DURATION,
    pos: [0, 0], size: S,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: keys([0, 0], [0.04, 1], [0.82, 1], [0.96, 0], [1, 0]),
    glow: soft ? 0.35 : 0,
    p: {
      cells: Math.round(cells),
      width: (line * k) / S,
      pinch: amplitude,
      shear: (shear * k) / S,
      band: Math.max(0.08, band * k) / S,
      head,
      amt: bendAmt,
      cx: a.cx, cy: a.cy, rad: a.rad, mid: a.mid, span: a.span,
      bright: 0.9,
    },
  });

  // The carved groove the board leaves in the snow, written from the start of the arc to the board's edge.
  fx.ribbon({
    name: 'groove', space: 'ground', dur: DURATION, segments: 56,
    head, tail: (): number => 0,
    path: (s) => arcPoint(a, s),
    width: (u) => grooveW * grooveEnv(u),
    taper: (q) => (0.45 + 0.55 * ease.smooth(clamp01(q / 0.10)))
      * (0.35 + 0.65 * ease.smooth(clamp01((1 - q) / 0.12)))
      * (0.86 + 0.14 * Math.sin(q * 21 + phase)),
    color: ['secondary', 'primary', 'accent'],
    alpha: carveFade,
    glow: soft ? 0.18 : 0,
  });

  // The pushed-up snow lip on the outside of the turn, riding beside the groove.
  fx.ribbon({
    name: 'rim', space: 'ground', dur: DURATION, segments: 48,
    head, tail: (): number => 0,
    path: (s) => arcPoint(a, s, grooveW * 0.62),
    width: (u) => grooveW * 0.38 * rimEnv(u),
    taper: (q) => ease.smooth(clamp01(q / 0.09)) * ease.smooth(clamp01((1 - q) / 0.08))
      * (0.55 + 0.45 * (0.5 + 0.5 * Math.sin(q * TAU * 4.5 + lumpPhase))),
    color: ['accent', 'core', 'accent'],
    alpha: carveFade,
    glow: soft ? 0.3 : 0,
  });

  // Powder puffs kicked up along the carve at stations the board's edge passes.
  for (let i = 0; i < STATIONS; i += 1) {
    const s = (i + 0.5) / STATIONS;
    const ang = arcAngle(a, s);
    const nx = Math.cos(ang);
    const ny = Math.sin(ang);
    const [ax, ay] = arcPoint(a, s, grooveW * 0.42);
    const start = calm ? 0.2 + i * 0.06 : Math.max(0, 0.07 + carveTime * invSmooth(s) - 0.02);
    const n = Math.max(1, Math.round((spray * fx.intensity * (calm ? 0.45 : 1)) / STATIONS));
    const g = Math.max(1, Math.round((spray * 0.55 * fx.intensity * (calm ? 0.4 : 1)) / STATIONS));
    const sp = k * (calm ? 0.45 : 1);
    fx.sprites({
      name: 'spray', space: 'ground', sprite: 'puff', at: start, emit: calm ? 0.25 : 0.16,
      count: n, life: [0.42, 0.85],
      from: { shape: 'disc', at: [ax, ay], r: grooveW * 0.45 + 0.06 },
      flight: { from3d: { shape: 'sphere', at: [ax, ay, 0.07], r: grooveW * 0.5 + 0.08 }, tilt: 0.82, dragZ: 2.0 },
      dir: Math.atan2(ny, nx), spread: 1.35,
      speed: [0.35 * sp, 1.1 * sp],
      gravity: 0.62, drag: 2.3,
      size: [0.065 * k, 0.15 * k],
      sizeOver: keys([0, 0.45], [0.18, 1], [0.64, 0.82], [0.92, 0], [1, 0]),
      alpha: flat ? 0.88 : 0.7,
      alphaOver: keys([0, 0.18], [0.10, 1], [0.62, 0.85], [0.9, 0], [1, 0]),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: soft ? 0.16 : 0,
    });
    fx.sprites({
      name: 'spray', space: 'ground', sprite: 'mote', at: start + 0.02, emit: calm ? 0.25 : 0.18,
      count: g, life: [0.28, 0.6],
      from: { shape: 'disc', at: [ax, ay], r: grooveW * 0.5 + 0.08 },
      flight: { from3d: { shape: 'sphere', at: [ax, ay, 0.1], r: grooveW * 0.5 + 0.1 }, tilt: 0.78, dragZ: 2.4 },
      dir: Math.atan2(ny, nx), spread: TAU,
      speed: [0.3 * sp, 1.3 * sp],
      gravity: 0.5, drag: 2.6,
      size: [0.032 * k, 0.07 * k],
      sizeOver: keys([0, 1], [0.55, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.14, 1], [0.62, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.85 : 0,
    });
  }

  // Snow clods flung off the pushed edge as tumbling 3D chunks that settle back on the floor.
  for (let i = 0; i < CLOD_STATIONS; i += 1) {
    const s = (i + 0.42) / CLOD_STATIONS;
    const ang = arcAngle(a, s);
    const [cx, cy] = arcPoint(a, s, grooveW * 0.58);
    const start = calm ? 0.35 + i * 0.1 : Math.max(0, 0.07 + carveTime * invSmooth(s) - 0.01);
    const n = Math.max(1, Math.round((clods * fx.intensity * (calm ? 0.5 : 1)) / CLOD_STATIONS));
    const clodR = 0.075 + 0.03 * k;
    fx.mesh({
      name: 'clods', geometry: 'chunks', at: start, dur: 0.85,
      count: n, pos: [cx, cy, 0.05],
      radius: grooveW * 0.32,
      size: (u) => clodR * (0.62 + 0.38 * (1 - u)),
      speed: 1.0 * k * (calm ? 0.4 : 1), lift: 2.6 * (calm ? 0.5 : 1), gravity: 6.5, drag: 1.15,
      spin: 8, variation: 0.35,
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.6, emissive: 0.22,
      erode: keys([0, 0], [0.6, 0], [0.95, 1], [1, 1]),
      alpha: 1,
      fallback: {
        shape: disc,
        spec: {
          at: start, dur: 0.85, pos: [cx, cy],
          size: (u: number) => clodR * 1.6 * (0.7 + 0.3 * (1 - u)),
          color: 'primary', color2: 'secondary',
          alpha: keys([0, 0], [0.1, 1], [0.6, 0.85], [0.95, 0], [1, 0]),
          p: { radius: 0.7, hole: -0.1, bloom: 0 },
        },
      },
    });
  }

  fx.sound('whoosh', { volume: 0.34, pitch: 0.84 });
  fx.sound('hiss', { at: 0.12, volume: 0.24, pitch: 0.92 });
}

export default defineEffect({
  id: 'ambient.snowboard-carve-grid',
  title: 'Snowboard carve warping a slope grid',
  category: 'ambient',
  use: 'Place flat on a snow slope where a snowboard carves a turn, so the wire grid on the snow bends, drags and springs back along the board edge.',
  find: {
    en: ['snowboard carve grid', 'warped slope grid', 'snowboard turn bends grid', 'snow slope lattice warp', 'carve through wire grid', 'board drags snow grid'],
    zh: ['单板滑雪转弯扭曲网格', '雪坡网格弯曲', '滑雪板刻滑雪面网格', '雪地被滑板带弯的格线'],
  },
  events: ['dash', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 2.55,
  kind: 'deform',
  objects: [],
  elemental: true,
  params: {
    amplitude: { default: 1.15, min: 0.4, max: 1.7, about: 'How strongly the grid wires pinch into the carve trough.' },
    shear: { default: 0.38, min: 0.12, max: 0.7, about: 'How far the grid is dragged along the carve direction, in units.' },
    band: { default: 0.72, min: 0.35, max: 1.3, about: 'Width of the bent zone around the carve, in units.' },
    cells: { default: 8, min: 5, max: 12, about: 'Grid cells across the patch on the slope.' },
    line: { default: 0.055, min: 0.036, max: 0.09, about: 'Wire thickness of the grid, in units.' },
    turn: { default: 0.72, min: 0.25, max: 1.3, about: 'How sharply the carve arc bows across the grid, in units.' },
    groove: { default: 0.22, min: 0.1, max: 0.36, about: 'Width of the carved groove in the snow, in units.' },
    carveTime: { default: 1.35, min: 0.75, max: 1.9, about: 'Seconds the board takes to carve across the grid.' },
    spray: { default: 48, min: 14, max: 90, about: 'Number of snow puffs and glints kicked up along the carve.' },
    clods: { default: 14, min: 3, max: 24, about: 'Number of snow clods flung off the carve.' },
  },
  variants: {
    deepPowder: {
      about: 'A slow deep-powder turn throwing a wide cloud of snow over a strongly bent grid.',
      colors: ['#e8f6ff', '#4b7ab5', '#b9e8ff', '#ffffff'],
      speed: 0.85,
      params: { amplitude: 1.35, shear: 0.55, band: 1.0, groove: 0.3, carveTime: 1.6, spray: 84, clods: 18 },
    },
    quickSlalom: {
      about: 'A sharp quick slalom turn that snaps the grid with only a few snow clods.',
      colors: ['#ffe2b0', '#c0672a', '#fff0c4', '#ffffff'],
      speed: 1.3,
      params: { turn: 0.32, band: 0.42, carveTime: 0.78, amplitude: 1.3, shear: 0.5, spray: 26, clods: 5 },
    },
    blueprint: {
      about: 'Fine pale drafting wires bent hard around one clean carve with almost no snow.',
      colors: ['#8fe6ff', '#2a55a8', '#ffffff', '#d7f6ff'],
      params: { cells: 11, line: 0.038, amplitude: 1.5, band: 0.5, shear: 0.26, spray: 16, clods: 3 },
    },
    heavyBank: {
      about: 'A fat slow carve that pushes a broad snow lip and many tumbling clods.',
      colors: ['#fff1d6', '#8a5a33', '#ffd27a', '#ffffff'],
      params: { groove: 0.34, clods: 24, shear: 0.6, band: 0.95, amplitude: 1.25, carveTime: 1.55 },
    },
  },
  build(fx) {
    lay(fx, false);
  },
  reduced(fx) {
    lay(fx, true);
  },
});
