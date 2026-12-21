import { clamp01, defineEffect, ease, fade, fall, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { seatShadows } from '../../shapes/spectator-seats.ts';

type Controls = 'seats' | 'spread' | 'size' | 'amplitude' | 'rocks' | 'recline' | 'back' | 'dust';
type Pt = readonly [number, number];

const DURATION = 2;
/** Radius of the curved rocker runner under each seat; its centre is the mesh pivot. */
const ROCKER_R = 0.6;
const SHELL_W = 0.78;
const PAD_W = 0.64;
const FRAME_W = 0.62;
const ARC = [0.48, 0.32, 0.16, 0, -0.16, -0.32, -0.48];
const ARC_IN = 0.545;

/** Side profile of the moulded seat shell: seat pan and backrest as one bucket, in local depth and height. */
function shellProfile(back: number): Pt[] {
  const top = -0.05 + 0.56 * back;
  return [
    [0.385, -0.180], [-0.260, -0.190], [-0.330, -0.160], [-0.440, 0.020],
    [-0.430, top - 0.045], [-0.370, top + 0.010], [-0.300, top - 0.010],
    [-0.310, top - 0.095], [-0.280, 0.020], [-0.235, -0.030],
    [0.060, -0.035], [0.340, -0.055], [0.390, -0.090], [0.405, -0.130],
  ];
}

/** Side profile of the seat and back cushion resting inside the shell. */
function padProfile(back: number): Pt[] {
  const top = -0.03 + 0.50 * back;
  return [
    [0.340, -0.075], [-0.270, -0.085], [-0.315, -0.010], [-0.320, 0.020],
    [-0.310, top - 0.030], [-0.280, top + 0.005], [-0.225, top - 0.005],
    [-0.215, top - 0.070], [-0.235, 0.060], [-0.195, 0.025],
    [0.040, 0.012], [0.290, -0.005], [0.335, -0.030], [0.355, -0.050],
  ];
}

/** Side profile of the rocker runner and its mounting pedestal under the seat. */
function frameProfile(): Pt[] {
  const pts: Pt[] = [];
  for (const a of ARC) pts.push([ROCKER_R * Math.sin(a), -ROCKER_R * Math.cos(a)]);
  pts.push(
    [ARC_IN * Math.sin(-0.48), -ARC_IN * Math.cos(-0.48)],
    [ARC_IN * Math.sin(-0.34), -ARC_IN * Math.cos(-0.34)],
    [ARC_IN * Math.sin(-0.22), -ARC_IN * Math.cos(-0.22)],
    [-0.105, -0.360], [-0.080, -0.260], [-0.130, -0.215], [-0.130, -0.170],
    [0.110, -0.170], [0.110, -0.215], [0.060, -0.260], [0.085, -0.360],
    [ARC_IN * Math.sin(0.14), -ARC_IN * Math.cos(0.14)],
    [ARC_IN * Math.sin(0.32), -ARC_IN * Math.cos(0.32)],
    [ARC_IN * Math.sin(0.48), -ARC_IN * Math.cos(0.48)],
  );
  return pts;
}

function make(fx: Fx<Controls>): void {
  const { seats, spread, size, amplitude, rocks, recline, back, dust } = fx.p as Record<Controls, number>;
  const calm = fx.reduced === true;
  const flat = fx.look.solid > 0;
  const s = size * Math.sqrt(fx.intensity);
  const n = Math.max(2, Math.round(seats));
  const step = spread * s;
  const cycles = Math.max(1, Math.round(rocks));
  const amp = amplitude * (calm ? 0.4 : 1) * (1 + fx.rand.range(-0.015, 0.015));
  const lean = recline * (calm ? 0.6 : 1);
  const backJit = back * (1 + fx.rand.range(-0.02, 0.02));
  const pivotY = ROCKER_R * s;
  const rowHalf = ((n - 1) / 2) * step;
  // One shared angle curve, so every seat in the row rocks together in exact unison.
  const tiltAt = (u: number): number => -(lean + amp * Math.sin(TAU * cycles * u));
  const close = { size: (u: number) => Math.pow(1 - clamp01(u), 2) };

  const shell: MeshSpec['geometry'] = { kind: 'extrude', outline: shellProfile(backJit), depth: SHELL_W, bevel: 0.02 };
  const pad: MeshSpec['geometry'] = { kind: 'extrude', outline: padProfile(backJit), depth: PAD_W, bevel: 0.02 };
  const frame: MeshSpec['geometry'] = { kind: 'extrude', outline: frameProfile(), depth: FRAME_W, bevel: 0.018 };

  // Contact shadows for the whole row lie on the floor in front of the layers, so the solid seats stand over them.
  const halfW = rowHalf + 0.56 * s;
  const halfD = 0.4 * s;
  const shadowColor = fx.recoloured('shadows', true) ? 'primary' : 'dark';
  fx.shape(seatShadows, {
    name: 'shadows', space: 'ground', pos: [0, 0], size: [halfW, halfD],
    color: shadowColor, color2: shadowColor, alpha: flat ? 1 : 0.5, glow: 0, close,
    p: {
      count: n,
      spacing: step / halfW,
      rx: (0.36 * s) / halfW,
      ry: ((0.17 + 0.07 * backJit) * s) / halfD,
      shift: (u: number) => (0.22 * s * Math.sin(tiltAt(u))) / halfD,
    },
  });

  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * step;
    const pos: [number, number, number] = [x, 0, pivotY];
    const sz = s * (1 + fx.rand.range(-0.022, 0.022));
    fx.mesh({
      name: 'seats', geometry: shell, pos, size: sz, rot: Math.PI / 2, tilt: tiltAt,
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.7, emissive: flat ? 0.05 : 0.14, close, fallback: 'none',
    });
    fx.mesh({
      name: 'cushions', geometry: pad, pos, size: sz, rot: Math.PI / 2, tilt: tiltAt,
      color: 'accent', color2: 'primary', color3: 'core',
      rim: 0.6, emissive: flat ? 0.05 : 0.12, close, fallback: 'none',
    });
    fx.mesh({
      name: 'frames', geometry: frame, pos, size: sz, rot: Math.PI / 2, tilt: tiltAt,
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.55, emissive: flat ? 0.04 : 0.1, close, fallback: 'none',
    });
  }

  // Dust motes shaken from under the rockers, spread along the row in space and settling under gravity.
  const motes = Math.round(dust * fx.intensity * (calm ? 0.55 : 1));
  if (motes > 0) {
    const span = Math.max(0.5 * s, 2 * rowHalf + 0.3 * s);
    fx.field({
      name: 'motes', sprite: 'mote', rate: motes / DURATION, life: [0.4, 0.5],
      from3d: { shape: 'box', at: [0, 0.10 * s, 0], w: span, h: 0.14 * s, d: 0.44 * s },
      from: { shape: 'box', at: [0, 0.12 * s], w: span, h: 0.18 * s },
      speed: [0.3 * s, 1.0 * s], dir: Math.PI / 2, spread: 0.85, tilt: 0.25,
      gravity: 0.75 * s, drag: 1.4, size: [0.05 * s, 0.095 * s],
      sizeOver: fall(0.35), alphaOver: fade(0.15, 0.35),
      color: ['core', 'primary', 'secondary'], glow: flat ? 0 : 0.6, close,
    });
  }

  // A wooden creak as the row turns at each end of its swing.
  const turnGap = DURATION / (2 * cycles);
  const creak = 0.04 + 0.07 * (amp / 0.24);
  for (let k = 0; k < 2 * cycles; k++) {
    fx.sound('click', { at: turnGap * (0.5 + k), volume: creak, pitch: 0.34 + 0.07 * (k % 2) });
  }
}

export default defineEffect({
  id: 'ambient.spectator-seats-rock-sync',
  title: 'Spectator seats rocking in sync',
  category: 'ambient',
  use: 'Place on the floor under a row of stadium or bleacher seats when the whole row rocks back and forth together as part of an idle or lively venue.',
  find: {
    en: ['spectator chairs rocking in sync', 'row of stadium seats rocking together', 'bleacher seats sway in unison', 'empty theatre seats rocking together', 'row of rocking seats in sync'],
    zh: ['观众席座椅同步摇晃', '一排看台座椅一起摇晃', '看台椅子同步摇摆', '体育馆座椅齐摇', '空座一排同步晃动'],
  },
  events: ['ambient.dust', 'world.quake'],
  timing: 'loop',
  duration: DURATION,
  release: 0.5,
  extent: 1.5,
  extentMax: 3.0,
  center: [0, 0.56],
  kind: 'jolt',
  objects: ['seats', 'cushions', 'frames'],
  params: {
    seats: { default: 3, min: 2, max: 4, about: 'How many spectator seats sit side by side in the row.' },
    spread: { default: 1.04, min: 0.88, max: 1.24, about: 'Distance from one seat centre to the next in chair widths.' },
    size: { default: 1, min: 0.78, max: 1.25, about: 'Overall size of the seats and their curved rockers.' },
    amplitude: { default: 0.15, min: 0.06, max: 0.24, about: 'Peak rocking lean in radians on either side of the resting pose.' },
    rocks: { default: 2, min: 1, max: 4, about: 'Back-and-forth rock cycles in each loop.' },
    recline: { default: 0.05, min: 0, max: 0.2, about: 'Resting backward lean in radians before the swing begins; 0 for an upright seat.' },
    back: { default: 1, min: 0.72, max: 1.32, about: 'Height of the seat backrest, 1 for a standard back.' },
    dust: { default: 12, min: 0, max: 28, about: 'Dust motes shaken from under the rockers each second; 0 for none.' },
  },
  variants: {
    bleacher: {
      about: 'Four small bleacher seats packed tight, rocking quick shallow swings with plenty of dust.',
      params: { seats: 4, spread: 0.9, size: 0.84, amplitude: 0.1, rocks: 3, recline: 0, back: 0.86, dust: 20 },
    },
    opera: {
      about: 'A stately dark red row of three tall, deeply reclined seats swaying slowly in one wide arc.',
      colors: ['#8f2c3c', '#431520', '#e8c27a'],
      params: { seats: 3, spread: 1.18, size: 1.1, amplitude: 0.22, rocks: 1, recline: 0.16, back: 1.28, dust: 6 },
    },
    bareRow: {
      about: 'Two bare seats stripped of cushions, spaced wide apart with deep rockers and a thick dust cloud.',
      params: { seats: 2, spread: 1.22, size: 1, amplitude: 0.18, rocks: 2, recline: 0.02, back: 1, dust: 28 },
      parts: { cushions: { off: true } },
    },
    brassRow: {
      about: 'A wider shining brass row of four seats rocking steadily at moderate depth.',
      colors: ['#d9b14e', '#7a5218', '#fff1b8'],
      params: { seats: 4, spread: 1.06, size: 0.92, amplitude: 0.14, rocks: 2, recline: 0.08, back: 1.14, dust: 14 },
    },
  },
  build(fx) {
    make(fx);
  },
  reduced(fx) {
    make(fx);
  },
});
