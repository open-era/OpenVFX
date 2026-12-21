import { defineEffect, type Fx } from '../../core/index.ts';
import { theaterBenchRow, theaterFloorWave } from '../../shapes/theater-bench-wave.ts';

type Params =
  | 'rows' | 'perRow' | 'size' | 'spacing' | 'lift' | 'tilt' | 'tempo' | 'spread' | 'cascade' | 'glints' | 'glow';

/** One loop: a whole number of drawings in toon (15 fps) and pixel (12 fps), and every glint life divides it. */
const DURATION = 8 / 3;
const RELEASE = 0.55;
/** Near-to-far shrink of each bench row. */
const ROW_SHRINK = 0.17;
/** Vertical step between rows, as a share of the previous row's bench height. */
const ROW_STEP = 0.86;
/** Bench local units: a bench is 2 wide and 1.26 high. */
const BENCH_TOP = 1.26;

/** Shared builder for the full play and the calm reduced-motion one. */
function build(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const rows = Math.max(2, Math.round(p.rows));
  const perRow = Math.max(3, Math.round(p.perRow));
  const k = Math.sqrt(fx.intensity);
  const W = p.size * k;
  const pitch = p.spacing;
  const lift = p.lift * k * (calm ? 0.34 : 1);
  const tilt = p.tilt * (calm ? 0.2 : 1);
  const tempo = Math.max(1, Math.round(p.tempo));
  const spread = p.spread;
  const cascade = p.cascade;
  const phase0 = fx.rand.range(0, 1);
  const scaleOf = (r: number): number => Math.max(0.32, 1 - ROW_SHRINK * r);
  const bankHalfW = (((perRow - 1) / 2) * pitch + 1.28) * W;
  const denom = Math.max(1, perRow - 1 + cascade * (rows - 1));
  const lagStep = spread / denom;
  const rowLag = spread * cascade / denom;
  const close = { size: (u: number): number => Math.max(0, 1 - u * u) };

  // Row floors, front to back.
  const floorY: number[] = [];
  let y = 0;
  for (let r = 0; r < rows; r += 1) {
    floorY.push(y);
    y += ROW_STEP * BENCH_TOP * W * scaleOf(r);
  }

  // ---- Benches, back row first so nearer rows stand in front.
  for (let r = rows - 1; r >= 0; r -= 1) {
    const s = scaleOf(r);
    const S = W * s;
    const base = floorY[r] as number;
    const rowHalfW = (((perRow - 1) / 2) * pitch + 1.28) * S;
    const rowTop = base + BENCH_TOP * S + lift + 0.12 * S;
    const rowBottom = base - 0.22 * S;
    const midY = (rowTop + rowBottom) / 2;
    const halfH = (rowTop - rowBottom) / 2;
    fx.shape(theaterBenchRow, {
      name: 'benches',
      pos: [0, midY],
      size: [rowHalfW, halfH],
      color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0.32,
      close,
      p: {
        count: perRow, pitch, sy: halfH / S, yMid: (midY - base) / S,
        lift: lift / S, tilt, tempo,
        lag0: rowLag * r,
        lagStep, phase0,
        shade: rows > 1 ? r / (rows - 1) : 0, sheen: 1,
      },
    });
  }

  // ---- Floor ripple rings and travelling crest, lying on the ground plane.
  if (p.glow > 0.001) {
    const fw = bankHalfW * (0.65 + 0.35 * p.glow) + 0.15;
    fx.shape(theaterFloorWave, {
      name: 'floorWave',
      space: 'ground',
      pos: [0, 0.02],
      size: [fw, 0.4],
      color: 'accent', color2: 'core',
      glow: 0.5,
      close,
      p: { tempo, phase0, spread, strength: p.glow, headW: 0.34, wake: 0.42 },
    });
  }

  // ---- Glints of dust and light lifted off the benches in a volume in front of the bank.
  if (p.glints > 0.5) {
    fx.field({
      name: 'glints', sprite: 'mote',
      count: Math.round(p.glints * fx.intensity),
      emit: DURATION,
      life: [1 / 3, 2 / 3],
      from3d: {
        shape: 'box', at: [0, (0.55 + 0.28 * rows) * k, 0],
        w: bankHalfW * 1.72, h: 0.85 * k, d: 1.1 * k,
      },
      dir: Math.PI / 2, spread: 1.1, tilt: 0.4,
      speed: [0.35 * k, 1.25 * k], drag: 2.1, gravity: -0.5 * k,
      dragZ: 1.2, size: [0.06 * k, 0.105 * k], sizeOver: (u: number): number => Math.sin(Math.PI * u),
      color: ['core', 'accent', 'primary'], glow: 0.7,
    });
  }

  fx.sound('sweep', { loop: true, volume: 0.22, pitch: 0.86 });
}

export default defineEffect({
  id: 'ambient.theater-bench-wave',
  title: 'Theater bench wave',
  category: 'ambient',
  use: 'Place over an auditorium seating bank while the show runs so rows of theater benches rise and fall in a travelling wave until stopped.',
  find: {
    en: ['theater benches bob in waves', 'rows of seats bobbing in a wave', 'auditorium benches rising and falling',
      'bench wave through theater seating', 'pews bobbing in sequence'],
    zh: ['剧院长椅随波浪起伏', '成排座椅依次上下', '礼堂长椅波浪摇摆', '长椅人浪', '观众席长椅起伏'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 2.6,
  extentMax: 6.25,
  center: [0, 0.98],
  kind: 'wave',
  objects: ['benches'],
  params: {
    rows: { default: 3, min: 2, max: 5, about: 'Rows of benches from the front to the back, rounded to a whole row.' },
    perRow: { default: 3, min: 3, max: 6, about: 'Benches across each row, rounded to a whole bench.' },
    size: { default: 0.72, min: 0.5, max: 0.78, about: 'Half-width of a front bench in units.' },
    spacing: { default: 2.25, min: 2.05, max: 2.55, about: 'Distance between bench centres in bench half-widths.' },
    lift: { default: 0.34, min: 0.08, max: 0.42, about: 'Height a bench rises at the crest of the wave in units.' },
    tilt: { default: 0.13, min: 0, max: 0.2, about: 'Sideways lean in radians as a bench lifts and settles; 0 keeps it upright.' },
    tempo: { default: 2, min: 1, max: 3, about: 'Waves that cross the bank in one loop, rounded to a whole number.' },
    spread: { default: 0.6, min: 0, max: 0.95, about: 'Delay across the whole bank in wave cycles; 0 lifts every bench together.' },
    cascade: { default: 0.45, min: 0, max: 0.9, about: 'Extra delay from the front row to the back row against the delay across a row.' },
    glints: { default: 24, min: 0, max: 40, about: 'Glints lifted off the benches by the wave; 0 for none.' },
    glow: { default: 0.55, min: 0, max: 1, about: 'Size and brightness of the light band sweeping the floor; 0 for none.' },
  },
  variants: {
    stadium: {
      about: 'A big hall doing the wave: five rows, a steep roll from the front to the back and tall bobbing.',
      colors: ['#ffb547', '#8a3b22', '#fff2bd'],
      params: { rows: 5, perRow: 5, size: 0.66, spacing: 2.4, lift: 0.38, tilt: 0.16, tempo: 2, spread: 0.85, cascade: 0.8, glints: 26, glow: 0.85 },
    },
    matinee: {
      about: 'A small quiet matinee: two short rows bobbing gently with a faint floor glow and few glints.',
      colors: ['#8fd3ff', '#2b4d8a', '#eaf7ff'],
      params: { rows: 2, perRow: 3, size: 0.56, spacing: 2.2, lift: 0.15, tilt: 0.04, tempo: 1, spread: 0.35, cascade: 0.25, glints: 7, glow: 0.35 },
    },
    unison: {
      about: 'Every bench lifts and settles together in a single slow swell, like a hall bouncing in unison.',
      colors: ['#b96bff', '#3c2466', '#ffe6ff'],
      params: { rows: 3, perRow: 4, lift: 0.3, tilt: 0.02, tempo: 1, spread: 0, cascade: 0, glints: 10, glow: 0.55 },
    },
    finale: {
      about: 'A packed finale: six benches across five wide rows, fast waves with bright glints and floor light.',
      colors: ['#ffd36b', '#7a2c48', '#fff9e0'],
      params: { rows: 5, perRow: 6, size: 0.68, spacing: 2.35, lift: 0.34, tilt: 0.14, tempo: 3, spread: 0.7, cascade: 0.6, glints: 32, glow: 1 },
    },
  },
  build(fx) {
    build(fx, false);
  },
  reduced(fx) {
    build(fx, true);
  },
});

