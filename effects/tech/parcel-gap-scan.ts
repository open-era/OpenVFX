import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Ease, Fx, Role, Vec2 } from '../../core/index.ts';
import { beltRail, gapMeasure, laserBar, parcelBox } from '../../shapes/parcel-gap-scan.ts';

type Params =
  | 'parcels'
  | 'spacing'
  | 'boxSize'
  | 'scanWidth'
  | 'tickHeight'
  | 'markThick'
  | 'sweepTime'
  | 'hold'
  | 'motes';

const DURATION = 1.95;
const SCENE_END = DURATION - 0.06;
const BELT_Y = -0.36;
const BELT_HALF = 0.085;
const BELT_TOP = BELT_Y + BELT_HALF;
const BEAM_Y = 0.12;
const BEAM_HALF = 0.78;
const BEAM_QUAD = BEAM_HALF + 0.5;

interface Box {
  x: number;
  w: number;
  h: number;
  seed: number;
}
interface Gap {
  x: number;
  half: number;
}
interface Layout {
  boxes: Box[];
  gaps: Gap[];
  rowHalf: number;
  width: number;
  height: number;
  seed: number;
}
interface Beat {
  gap: Gap;
  at: number;
  dur: number;
  open: Ease;
  lit: Ease;
}

/** Parcel boxes and the gaps between them, laid out from the params and this play's seed. */
function layout(fx: Fx<Params>): Layout {
  const n = Math.max(2, Math.round(fx.p.parcels));
  const size = fx.p.boxSize;
  const gapBase = fx.p.spacing;
  const all = fx.rand.next();
  const widths: number[] = [];
  const heights: number[] = [];
  const gapsW: number[] = [];
  const seeds: number[] = [];
  for (let i = 0; i < n; i += 1) {
    widths.push(size * (0.78 + 0.22 * fx.rand.next()));
    heights.push(size * (0.92 + 0.12 * fx.rand.next()));
    seeds.push(fx.rand.next());
  }
  for (let i = 0; i < n - 1; i += 1) gapsW.push(gapBase * (0.9 + 0.2 * fx.rand.next()));
  let total = 0;
  for (const w of widths) total += w;
  for (const g of gapsW) total += g;
  const boxes: Box[] = [];
  const gaps: Gap[] = [];
  let cursor = -total / 2;
  for (let i = 0; i < n; i += 1) {
    const w = widths[i] ?? 0.6;
    const h = heights[i] ?? size;
    boxes.push({ x: cursor + w / 2, w, h, seed: seeds[i] ?? 0 });
    cursor += w;
    if (i < n - 1) {
      const g = gapsW[i] ?? gapBase;
      gaps.push({ x: cursor + g / 2, half: g / 2 });
      cursor += g;
    }
  }
  let maxH = 0;
  for (const h of heights) maxH = Math.max(maxH, h);
  return { boxes, gaps, rowHalf: total / 2, width: total, height: maxH, seed: all };
}

/** Scene appear and retract: boxes and belt unfold at the start and fold away before the end. */
function appear(u: number): number {
  if (u < 0.1) return ease.outCubic(u / 0.1);
  if (u < 0.9) return 1;
  if (u < 0.985) return 1 - ease.inCubic((u - 0.9) / 0.085);
  return 0;
}

/** Each gap's bracket opens as the beam reaches that gap, holds, then retracts cleanly. */
function beatsOf(fx: Fx<Params>, lay: Layout, calm: boolean, sweepTime: number, xStart: number, xEnd: number): Beat[] {
  const hold = fx.p.hold;
  const openDur = calm ? 0.22 : 0.16;
  const retractDur = 0.18;
  return lay.gaps.map((gap, i) => {
    const frac = clamp01((gap.x - xStart) / Math.max(xEnd - xStart, 1e-4));
    const raw = calm ? 0.14 + 0.12 * i : frac * sweepTime;
    const at = Math.min(raw, DURATION - 0.6);
    const end = Math.min(at + openDur + hold + retractDur, DURATION - 0.10);
    const dur = Math.max(0.3, end - at);
    const uOpen = Math.min(openDur / dur, 0.3);
    const uRet = Math.min(retractDur / dur, 0.3);
    const uHold = 1 - uRet;
    const uFade = Math.min(uHold, uOpen + 0.18);
    const open = keys([0, 0], [uOpen, 1], [uHold, 1], [1, 0]);
    const lit = keys([0, 0], [uOpen, 1], [uFade, 0.74], [uHold, 0.9], [1, 0]);
    return { gap, at, dur, open, lit };
  });
}

function make(fx: Fx<Params>, calm: boolean): void {
  const soft = fx.look.edge > 0.2;
  const lay = layout(fx);
  const sweepTime = fx.p.sweepTime;
  const xStart = -(lay.rowHalf + 0.55);
  const xEnd = lay.rowHalf + 0.55;
  const scanHalf = fx.p.scanWidth * 0.5;
  const tickHeight = fx.p.tickHeight;
  const markThick = fx.p.markThick;
  const beats = beatsOf(fx, lay, calm, sweepTime, xStart, xEnd);
  const bracketY = BELT_TOP + fx.p.boxSize * 0.5 + 0.06;

  // Unrecoloured, the scanner parts read red ('bad') with a hot core; a play or part recolour maps them to painted
  // roles so a list of colours lands on primary, secondary and accent across the beam, brackets and glints.
  const scanRole = (part: string, role: Role): Role => (fx.recoloured(part) ? role : 'bad');
  const beamX = (t: number): number => (calm ? 0 : xStart + (xEnd - xStart) * clamp01(t / sweepTime));

  // ---- 1. Conveyor belt strip running under the whole row.
  fx.shape(beltRail, {
    name: 'belt',
    dur: SCENE_END,
    pos: [0, BELT_Y],
    size: lay.rowHalf + 0.36,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.45 : 0,
    p: { half: lay.rowHalf, open: appear, seed: lay.seed },
  });

  // ---- 2. Parcel boxes sitting on the belt, each brightening where the beam crosses its face.
  for (const box of lay.boxes) {
    const halfW = box.w * 0.5;
    const halfH = box.h * 0.5;
    fx.shape(parcelBox, {
      name: 'parcels',
      dur: SCENE_END,
      pos: [box.x, BELT_TOP + halfH],
      size: Math.max(halfW, halfH) + 0.1,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.3 : 0,
      p: {
        w: halfW,
        h: halfH,
        open: appear,
        seed: box.seed,
        scanW: scanHalf + 0.025,
        scan: (u): number => beamX(u * (calm ? DURATION : SCENE_END)) - box.x,
      },
    });
  }

  // ---- 3. Red laser scan bar sweeping the row (or holding still, centred, in reduced motion).
  const gainCurve = calm
    ? keys([0, 0], [0.12, 0.85], [0.5, 1], [0.86, 0.85], [1, 0])
    : keys([0, 0], [0.06, 1], [0.86, 1], [1, 0]);
  fx.shape(laserBar, {
    name: 'scanLine',
    dur: calm ? DURATION : sweepTime,
    pos: calm ? [0, BEAM_Y] : (u): Vec2 => [xStart + (xEnd - xStart) * u, BEAM_Y],
    size: BEAM_QUAD,
    color: scanRole('scanLine', 'core'),
    color2: scanRole('scanLine', 'primary'),
    color3: scanRole('scanLine', 'secondary'),
    glow: soft ? 0.75 : 0,
    p: {
      width: scanHalf,
      height: BEAM_HALF,
      trail: 0.55,
      gain: gainCurve,
      bloom: 1,
    },
  });

  // ---- 4. Interval brackets opening in each gap between successive parcels as the beam passes.
  for (const beat of beats) {
    const size = Math.max(beat.gap.half + markThick * 0.5, tickHeight + markThick * 0.5) + Math.max(markThick * 2.6, 0.13) + 0.05;
    fx.shape(gapMeasure, {
      name: 'gapMarks',
      at: beat.at,
      dur: beat.dur,
      pos: [beat.gap.x, bracketY],
      size,
      color: scanRole('gapMarks', 'primary'),
      color2: scanRole('gapMarks', 'accent'),
      color3: scanRole('gapMarks', 'secondary'),
      glow: soft ? 0.55 : 0,
      p: {
        gap: beat.gap.half,
        tick: tickHeight,
        thick: markThick,
        open: beat.open,
        lit: beat.lit,
        bloom: 1,
      },
    });
  }

  // ---- 5. Red glints lifting off the parcel tops while the beam sweeps the row.
  const motes = Math.round(fx.p.motes);
  if (motes > 0) {
    const glintPaint: Role[] = fx.recoloured('glints') ? ['core', 'primary', 'accent'] : ['bad', 'bad'];
    fx.sprites({
      name: 'glints',
      sprite: 'spark',
      at: calm ? 0.15 : 0.02,
      count: motes * fx.intensity * (calm ? 0.5 : 1),
      emit: calm ? 0.35 : sweepTime * 0.95,
      life: calm ? [0.22, 0.3] : [0.22, 0.36],
      from: { shape: 'box', w: lay.width * 0.86, h: lay.height * 0.7, at: [0, BELT_TOP + lay.height * 0.5] },
      dir: Math.PI / 2,
      spread: 1.05,
      speed: calm ? [0.25, 0.7] : [0.5, 1.4],
      gravity: 1.3,
      drag: 1.1,
      size: [0.045, 0.08],
      aspect: [1.3, 2.1],
      rot: 'velocity',
      sizeOver: keys([0, 1], [0.55, 0.8], [1, 0]),
      color: glintPaint,
      glow: soft ? 0.75 : 0.12,
    });
  }

  // ---- 6. Sounds: the sweep, one tick per gap as its bracket snaps open, and a closing click.
  fx.sound('sweep', { at: 0, pitch: calm ? 0.95 : 1.08, volume: calm ? 0.4 : 0.55 });
  for (let i = 0; i < beats.length; i += 1) {
    const beat = beats[i];
    if (beat) fx.sound('tick', { at: beat.at, pitch: 1.2 + 0.07 * i, volume: 0.4 });
  }
  fx.sound('click', { at: DURATION - 0.12, pitch: 0.9, volume: 0.28 });
}

export default defineEffect({
  id: 'tech.parcel-gap-scan',
  title: 'Parcel gap scan',
  category: 'tech',
  use: 'Mark the gaps between parcels on a conveyor: a red laser bar sweeps the line and brackets each interval between successive boxes. Play it centred along the row of parcels.',
  find: {
    en: ['red scanner marking parcel spacing', 'parcel gap scanner', 'conveyor parcel spacing scan', 'parcel interval marker', 'red laser scan gap marks', 'logistics parcel spacing scan', 'sorting line parcel interval'],
    zh: ['包裹间距扫描', '红色扫描线标记包裹间距', '传送带包裹间距', '包裹间隔扫描标记'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 3.3,
  extentMax: 5.5,
  kind: 'sweep',
  objects: ['parcels', 'belt'],
  params: {
    parcels: { default: 4, min: 3, max: 5, about: 'Number of parcels along the conveyor, rounded to whole parcels.' },
    spacing: { default: 0.42, min: 0.26, max: 0.68, about: 'Clear gap between successive parcels in units.' },
    boxSize: { default: 0.8, min: 0.58, max: 1.05, about: 'Mean height of each parcel box in units.' },
    scanWidth: { default: 0.16, min: 0.09, max: 0.28, about: 'Width of the red scan bar in units.' },
    tickHeight: { default: 0.46, min: 0.28, max: 0.64, about: 'Height of the bracket end ticks that mark each interval, in units.' },
    markThick: { default: 0.105, min: 0.065, max: 0.16, about: 'Thickness of the interval bracket lines in units.' },
    sweepTime: { default: 0.95, min: 0.55, max: 1.25, about: 'Seconds the scan bar takes to cross the parcel row.' },
    hold: { default: 0.5, min: 0.28, max: 0.8, about: 'Seconds each interval mark stays lit before retracting.' },
    motes: { default: 10, min: 0, max: 18, about: 'Glints lifted off the parcel faces as the beam passes; 0 for none.' },
  },
  variants: {
    wideBays: {
      about: 'Fewer, wider parcels leave big open gaps so each red bracket dominates the line.',
      params: { parcels: 3, spacing: 0.62, boxSize: 0.74, tickHeight: 0.42, markThick: 0.085, hold: 0.65, motes: 6, sweepTime: 0.85 },
    },
    expressLine: {
      about: 'A dense, fast sorting line of five tight parcels with compact quick bracket marks.',
      params: { parcels: 5, spacing: 0.28, boxSize: 0.74, sweepTime: 0.68, tickHeight: 0.28, markThick: 0.07, hold: 0.34, motes: 14 },
    },
    amberAlert: {
      about: 'An amber-orange scanner with slow glowing marks and fewer glints, for a warning pass.',
      colors: ['#ffb020', '#ff6a1a', '#fff1c2'],
      speed: 0.85,
      params: { sweepTime: 1.15, hold: 0.7, motes: 4, spacing: 0.5, tickHeight: 0.36 },
    },
    rewind: {
      about: 'The pass in reverse: the laser runs right to left and the interval marks retract one by one.',
      reverse: true,
      speed: 1.1,
      params: { parcels: 4, spacing: 0.46, tickHeight: 0.34, hold: 0.4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
