import { clamp01, defineEffect, ease, keys, type Fx, type Vec2 } from '../../core/index.ts';
import { inkDot, letterSheet, penNib } from '../../shapes/handwritten-name.ts';

type Params = 'page' | 'inkWeight' | 'slant' | 'writeTime' | 'flourish' | 'bleed' | 'flecks' | 'tilt';

const DURATION = 2.9;
const ENTER = 0.32;
const NIB_IN = 0.30;
const NAME_START = 0.48;
const SWASH_GAP = 0.06;
const SWASH_DUR = 0.32;
const BASE_L = 0.44;
const BASELINE_Y = -0.25;
const NAME_CENTER = 1.94;
const SHEET_HALF: readonly [number, number] = [1.45, 1.23];
const NAME_MARK_SEG = 10;
const SWASH_BASE_Y = -0.406;

type Cubic = readonly [number, number, number, number, number, number, number, number];
type Ease = (u: number) => number;

// "Mia" written as one continuous cursive line, in letter units: baseline 0, x-height 1, capital top 1.72.
const NAME_CURVE: readonly Cubic[] = [
  [0.00, 0.00, 0.02, 0.55, 0.20, 1.26, 0.32, 1.70],
  [0.32, 1.70, 0.43, 1.74, 0.57, 1.26, 0.70, 0.00],
  [0.70, 0.00, 0.78, 0.56, 0.94, 1.28, 1.08, 1.70],
  [1.08, 1.70, 1.19, 1.74, 1.35, 1.26, 1.50, 0.00],
  [1.50, 0.00, 1.58, 0.56, 1.74, 1.28, 1.88, 1.70],
  [1.88, 1.70, 1.99, 1.74, 2.15, 1.26, 2.30, 0.00],
  [2.30, 0.00, 2.38, 0.28, 2.46, 0.64, 2.60, 0.92],
  [2.60, 0.92, 2.65, 0.99, 2.70, 1.02, 2.76, 1.02],
  [2.76, 1.02, 2.77, 0.70, 2.79, 0.30, 2.82, 0.00],
  [2.82, 0.00, 2.92, 0.18, 3.02, 0.32, 3.12, 0.46],
  [3.12, 0.46, 3.18, 0.68, 3.24, 0.92, 3.30, 1.00],
  [3.30, 1.00, 3.06, 1.01, 2.97, 0.78, 3.01, 0.52],
  [3.01, 0.52, 3.03, 0.20, 3.14, 0.00, 3.28, 0.00],
  [3.28, 0.00, 3.46, 0.00, 3.57, 0.22, 3.57, 0.50],
  [3.57, 0.50, 3.57, 0.70, 3.54, 0.84, 3.50, 0.92],
  [3.50, 0.92, 3.51, 0.64, 3.55, 0.26, 3.59, 0.00],
  [3.59, 0.00, 3.67, 0.14, 3.78, 0.26, 3.88, 0.36],
];

function swashCurve(flourish: number): Cubic[] {
  const b = SWASH_BASE_Y;
  const bow = 0.030 * flourish;
  const lift = 0.055 * flourish;
  return [
    [-1.13, b + 0.040 - 0.006 * flourish, -0.84, b + 0.032 - 0.010 * flourish, -0.58, b - 0.004 - 0.9 * bow, -0.32, b - 0.006 - bow],
    [-0.32, b - 0.006 - bow, -0.06, b - 0.012 - bow, 0.16, b - 0.010 - bow, 0.40, b - 0.002 - bow],
    [0.40, b - 0.002 - bow, 0.66, b + 0.006 - bow, 0.86, b + 0.026 - 0.55 * bow, 1.02, b + 0.046 - 0.006 * flourish],
    [1.02, b + 0.046 - 0.006 * flourish, 1.095, b + 0.047, 1.145, b + 0.014 + 0.5 * lift, 1.155, b + 0.042 + lift],
  ];
}

const HEAD_NAME = keys([0, 0], [0.07, 0.03], [0.92, 0.97], [1, 1]);
const HEAD_SWASH = keys([0, 0], [0.18, 0.12], [0.82, 0.93], [1, 1]);

function invHeadName(s: number): number {
  const v = clamp01(s);
  if (v <= 0.03) return v * (0.07 / 0.03);
  if (v <= 0.97) return 0.07 + (v - 0.03) * (0.85 / 0.94);
  return 0.92 + (v - 0.97) * (0.08 / 0.03);
}

interface PathTable { at: (s: number) => Vec2; mark: number }

/** Dense cubic polyline, resampled to even arc length so a pen travels at steady speed along it. */
function samplePath(curves: readonly Cubic[], xf: (x: number, y: number) => Vec2, steps: number, markSeg: number): PathTable {
  const xs: number[] = [];
  const ys: number[] = [];
  const push = (x: number, y: number): void => {
    const p = xf(x, y);
    xs.push(p[0]);
    ys.push(p[1]);
  };
  const first = curves[0];
  if (!first) return { at: () => [0, 0], mark: 0 };
  push(first[0], first[1]);
  for (const c of curves) {
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      const u = 1 - t;
      const x = u * u * u * c[0] + 3 * u * u * t * c[2] + 3 * u * t * t * c[4] + t * t * t * c[6];
      const y = u * u * u * c[1] + 3 * u * u * t * c[3] + 3 * u * t * t * c[5] + t * t * t * c[7];
      push(x, y);
    }
  }
  const n = xs.length;
  const cum = new Float64Array(n);
  let total = 0;
  for (let i = 1; i < n; i += 1) {
    total += Math.hypot(xs[i]! - xs[i - 1]!, ys[i]! - ys[i - 1]!);
    cum[i] = total;
  }
  const mark = total > 0 ? cum[Math.min(n - 1, markSeg * steps)]! / total : 0;
  const N = 512;
  const tx = new Float64Array(N + 1);
  const ty = new Float64Array(N + 1);
  let j = 0;
  for (let k = 0; k <= N; k += 1) {
    const target = (total * k) / N;
    while (j < n - 2 && cum[j + 1]! < target) j += 1;
    const l0 = cum[j]!;
    const l1 = cum[j + 1]!;
    const f = l1 > l0 ? clamp01((target - l0) / (l1 - l0)) : 0;
    tx[k] = xs[j]! + (xs[j + 1]! - xs[j]!) * f;
    ty[k] = ys[j]! + (ys[j + 1]! - ys[j]!) * f;
  }
  const at = (s: number): Vec2 => {
    const f = clamp01(s) * N;
    const i = Math.min(N - 1, Math.floor(f));
    const t = f - i;
    return [tx[i]! + (tx[i + 1]! - tx[i]!) * t, ty[i]! + (ty[i + 1]! - ty[i]!) * t];
  };
  return { at, mark };
}

/** A pen stroke with soft, rounded ends; the interior keeps its full weight. */
const roundEnds: (q: number) => number = (q) => {
  const a = ease.smooth(clamp01(q / 0.045));
  const b = ease.smooth(clamp01((1 - q) / 0.04));
  return 0.55 + 0.45 * Math.min(a, b);
};

/** A swash that starts as a point, runs broad through the middle and thins to the lifting tip. */
const swashTaper: (q: number) => number = (q) => {
  const a = ease.smooth(clamp01(q / 0.09));
  const b = ease.smooth(clamp01((1 - q) / 0.11));
  return 0.14 + 0.86 * Math.min(a, b);
};

function compose(fx: Fx<Params>, calm: boolean): void {
  const { page, inkWeight, slant, writeTime, flourish, bleed, flecks, tilt } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const S = page * k;
  const soft = fx.look.edge > 0.2;

  const nameEnd = NAME_START + writeTime;
  const swashStart = nameEnd + SWASH_GAP;
  const swashEnd = swashStart + SWASH_DUR;
  const fadeStart = Math.max(swashEnd + 0.10, DURATION - 0.72);
  const fadeDur = Math.min(0.60, DURATION - 0.05 - fadeStart);
  const fadeEnd = fadeStart + fadeDur;
  const nibEnd = swashEnd + 0.34;

  const appear = (t: number): number => ease.outCubic(clamp01(t / ENTER));
  const close = (t: number): number => 1 - ease.inCubic(clamp01((t - fadeStart) / fadeDur));
  const scaled = (p: Vec2, f: number): Vec2 => [p[0] * f, p[1] * f];

  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const toWorld = (x: number, y: number): Vec2 => {
    const wx = x * S;
    const wy = y * S;
    return [wx * cosT - wy * sinT, wx * sinT + wy * cosT];
  };
  const nameXf = (lx: number, ly: number): Vec2 => {
    const y = BASELINE_Y + ly * BASE_L;
    const x = (lx - NAME_CENTER) * BASE_L + slant * (ly - 0.60) * BASE_L;
    return toWorld(x, y);
  };
  const swashXf = (x: number, y: number): Vec2 => toWorld(x, y);
  const namePath = samplePath(NAME_CURVE, nameXf, 28, NAME_MARK_SEG);
  const swashPath = samplePath(swashCurve(flourish), swashXf, 28, 0);

  const headName: Ease = calm ? (p) => clamp01(p) : HEAD_NAME;
  const headSwash: Ease = calm ? (p) => clamp01(p) : HEAD_SWASH;
  const nameProgress = (t: number): number => headName(clamp01((t - NAME_START) / writeTime));
  const swashProgress = (t: number): number => headSwash(clamp01((t - swashStart) / SWASH_DUR));

  const inkW = 0.078 * inkWeight * S;
  const swashW = 0.080 * (0.55 + 0.45 * flourish) * inkWeight * S;

  // 1. The sheet of paper, growing in and closing away at the end.
  const sheetSide = (half: number) => (u: number): number => {
    const t = u * DURATION;
    return half * S * appear(t) * close(t);
  };
  fx.shape(letterSheet, {
    name: 'paper', dur: DURATION, rot: tilt,
    size: [sheetSide(SHEET_HALF[0]), sheetSide(SHEET_HALF[1])],
    color: 'core', color2: 'secondary', color3: 'accent', glow: 0,
    p: { header: 0.455, footer: 0.455, grain: fx.rand.range(0.55, 0.95) },
  });

  // 2. Wet ink feathering under the name stroke (soft styles only).
  const nameDur = fadeEnd - NAME_START;
  const nameTime = (u: number): number => NAME_START + u * nameDur;
  if (soft && bleed > 0.001) {
    fx.ribbon({
      name: 'ink', at: NAME_START, dur: nameDur, segments: 72,
      path: (s, u) => scaled(namePath.at(s), close(nameTime(u))),
      head: (u) => nameProgress(nameTime(u)),
      tail: 0,
      width: () => inkW * (1.55 + 2.3 * bleed),
      taper: (q) => 0.45 + 0.55 * Math.sin(Math.PI * q) ** 0.45,
      color: 'secondary',
      alpha: 0.26 * bleed,
      glow: 0.1,
    });
  }

  // 3. The name itself, written by the nib.
  fx.ribbon({
    name: 'ink', at: NAME_START, dur: nameDur, segments: 88,
    path: (s, u) => scaled(namePath.at(s), close(nameTime(u))),
    head: (u) => nameProgress(nameTime(u)),
    tail: 0,
    width: inkW,
    taper: roundEnds,
    color: ['secondary', 'primary'],
    glow: soft ? 0.22 : 0,
  });

  // 4. The dot over the i, dabbed as the nib passes it.
  const dotBase = nameXf(2.72, 1.58);
  const dotAt = NAME_START + (calm ? namePath.mark : invHeadName(namePath.mark)) * writeTime;
  const dotDur = Math.max(0.05, fadeEnd - dotAt);
  const dotTime = (u: number): number => dotAt + u * dotDur;
  fx.shape(inkDot, {
    name: 'ink', at: dotAt, dur: dotDur, pos: (u) => scaled(dotBase, close(dotTime(u))), rot: tilt, glow: 0,
    size: (u) => {
      const t = dotTime(u);
      const pop = ease.outBack(clamp01((t - dotAt) / 0.13));
      return 0.090 * S * pop * close(t);
    },
    color: 'primary', color2: 'secondary', color3: 'secondary',
    p: { wobble: fx.rand.range(0.5, 0.95), grain: fx.rand.range(0.3, 0.8) },
  });

  // 5. The trailing underline flourish.
  const swashDurLayer = fadeEnd - swashStart;
  const swashTime = (u: number): number => swashStart + u * swashDurLayer;
  fx.ribbon({
    name: 'swash', at: swashStart, dur: swashDurLayer, segments: 48,
    path: (s, u) => scaled(swashPath.at(s), close(swashTime(u))),
    head: (u) => swashProgress(swashTime(u)),
    tail: 0,
    width: swashW,
    taper: swashTaper,
    color: ['primary', 'secondary'],
    glow: soft ? 0.22 : 0,
  });

  // 6. Glossy wet ink riding just behind the nib and drying as it lags (soft styles only).
  if (soft) {
    const lag = 0.055;
    fx.ribbon({
      name: 'sheen', at: NAME_START, dur: nameDur, segments: 64,
      path: (s, u) => scaled(namePath.at(s), close(nameTime(u))),
      head: (u) => nameProgress(nameTime(u)),
      tail: (u) => nameProgress(Math.max(0, nameTime(u) - lag)),
      width: () => inkW * 0.40,
      taper: (q) => Math.sin(Math.PI * q) ** 0.7,
      color: ['accent', 'core'],
      alpha: 0.85,
      glow: 0.9,
    });
    const swashSheenDur = SWASH_DUR + 0.16;
    const swashSheenTime = (u: number): number => swashStart + u * swashSheenDur;
    fx.ribbon({
      name: 'sheen', at: swashStart, dur: swashSheenDur, segments: 40,
      path: (s, u) => scaled(swashPath.at(s), close(swashSheenTime(u))),
      head: (u) => swashProgress(swashSheenTime(u)),
      tail: (u) => swashProgress(Math.max(0, swashSheenTime(u) - 0.05)),
      width: () => swashW * 0.40,
      taper: (q) => Math.sin(Math.PI * q) ** 0.7,
      color: ['accent', 'core'],
      alpha: 0.85,
      glow: 0.9,
    });
  }

  // 7. The pen nib that writes it, riding the stroke head.
  const penRot = -0.62 + tilt;
  const uyX = -Math.sin(penRot);
  const uyY = Math.cos(penRot);
  const hw = 0.17 * S;
  const hh = 0.42 * S;
  const nibTip = (t: number): Vec2 => {
    const startPt = namePath.at(0);
    if (t <= NAME_START) {
      const f = ease.outCubic(clamp01((t - NIB_IN) / (NAME_START - NIB_IN)));
      const from: Vec2 = calm ? [startPt[0], startPt[1] + 0.10 * S] : [startPt[0] - 0.26 * S, startPt[1] + 0.34 * S];
      return [from[0] + (startPt[0] - from[0]) * f, from[1] + (startPt[1] - from[1]) * f];
    }
    if (t <= nameEnd) return namePath.at(nameProgress(t));
    if (t <= swashStart) {
      const p0 = namePath.at(1);
      const p1 = swashPath.at(0);
      const f = ease.inOut(clamp01((t - nameEnd) / (swashStart - nameEnd)));
      const lift = calm ? 0 : 0.06 * S * Math.sin(Math.PI * f);
      return [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f + lift];
    }
    if (t <= swashEnd) return swashPath.at(swashProgress(t));
    const p0 = swashPath.at(1);
    const f = calm ? 0 : ease.outCubic(clamp01((t - swashEnd) / 0.34));
    return [p0[0] + 0.16 * S * f, p0[1] + 0.55 * S * f];
  };
  const nibPos = (u: number): Vec2 => {
    const t = NIB_IN + u * (nibEnd - NIB_IN);
    const tip = nibTip(t);
    return scaled([tip[0] + uyX * hh * 0.886, tip[1] + uyY * hh * 0.886], close(t));
  };
  const nibGrow = (u: number): number => ease.outCubic(clamp01((NIB_IN + u * (nibEnd - NIB_IN) - NIB_IN) / 0.16));
  const nibClose = (u: number): number => 1 - ease.in(clamp01((NIB_IN + u * (nibEnd - NIB_IN) - (swashEnd + 0.02)) / 0.32));
  fx.shape(penNib, {
    name: 'nib', at: NIB_IN, dur: nibEnd - NIB_IN, rot: penRot, pos: nibPos, glow: soft ? 0.12 : 0,
    size: [
      (u) => hw * nibGrow(u) * nibClose(u) * close(NIB_IN + u * (nibEnd - NIB_IN)),
      (u) => hh * nibGrow(u) * nibClose(u) * close(NIB_IN + u * (nibEnd - NIB_IN)),
    ],
    alpha: (u) => clamp01((NIB_IN + u * (nibEnd - NIB_IN) - NIB_IN) / 0.05),
    color: 'accent', color2: 'core', color3: 'secondary',
    p: { bead: bleed, grain: fx.rand.range(0.3, 0.8) },
  });

  // 8. A few ink droplets flicked off as the pen lifts at the end of the flourish.
  const endPt = swashPath.at(1);
  fx.sprites({
    name: 'flecks', sprite: 'mote', at: swashEnd - 0.02, count: flecks * fx.intensity,
    from: { shape: 'point', at: endPt },
    dir: Math.atan2(0.55, 0.16) + tilt, spread: 0.95,
    speed: [1.4 * S, 3.9 * S], gravity: 5.2, drag: 2.1,
    life: [0.28, 0.50], size: [0.024 * S, 0.055 * S],
    sizeOver: keys([0, 1], [0.55, 0.9], [1, 0]),
    color: ['primary', 'secondary'], glow: soft ? 0.35 : 0,
  });

  fx.sound('sweep', { at: NAME_START, volume: 0.22, pitch: 1.25 });
  fx.sound('tick', { at: dotAt, volume: 0.14, pitch: 1.45 });
  fx.sound('pop', { at: swashEnd, volume: 0.18, pitch: 1.3 });
}

export default defineEffect({
  id: 'text.handwritten-name',
  title: 'Handwritten name on paper',
  category: 'text',
  use: 'Play centred on a letter or form as a handwritten name is signed in ink onto the sheet.',
  find: {
    en: ['handwritten name on paper', 'signature written in ink', 'cursive name appearing', 'signed letterhead sheet', 'autograph on stationery'],
    zh: ['纸上手写的名字', '纸上出现手写签名', '墨水手写姓名', '信纸落款', '手写名字显现'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 1.88,
  extentMax: 2.32,
  kind: 'glyph',
  objects: ['paper', 'nib'],
  params: {
    page: { default: 1, min: 0.78, max: 1.24, about: 'Overall size of the sheet and its writing.' },
    inkWeight: { default: 1, min: 0.62, max: 1.45, about: 'Thickness of the pen strokes and the flourish.' },
    slant: { default: 0.17, min: -0.10, max: 0.36, about: 'Forward italic lean of the handwriting in radians.' },
    writeTime: { default: 1.22, min: 0.90, max: 1.45, about: 'Seconds the pen takes to write the name.' },
    flourish: { default: 1, min: 0.35, max: 1.60, about: 'Sweep, bow and weight of the underline flourish.' },
    bleed: { default: 0.55, min: 0, max: 1, about: 'Softness of the wet ink feathering and tip bead; 0 for none.' },
    flecks: { default: 7, min: 2, max: 14, about: 'Number of ink droplets flicked off as the pen lifts.' },
    tilt: { default: 0.03, min: -0.12, max: 0.12, about: 'Tilt of the paper sheet in radians.' },
  },
  variants: {
    fountainBlue: {
      about: 'Blue-black fountain ink in a neat, slightly smaller hand on cream stationery.',
      colors: ['#2a4b8f', '#1b2f5c', '#c8963c', '#faf3dd'],
      params: { slant: 0.14, flourish: 0.85, inkWeight: 0.95, writeTime: 1.12, flecks: 5 },
    },
    scarletSeal: {
      about: 'Broad red ink with a sweeping flourish and a scatter of droplets for a bold signature.',
      colors: ['#a8232c', '#611520', '#e0af4c', '#fdf0d5'],
      params: { inkWeight: 1.35, flourish: 1.5, slant: 0.24, writeTime: 1.42, flecks: 11, bleed: 0.85 },
    },
    quickDash: {
      about: 'A small upright note jotted down fast with a fine pen and a short spare underline.',
      params: { page: 0.84, slant: 0.02, inkWeight: 0.72, writeTime: 0.94, flourish: 0.42, flecks: 3, tilt: -0.06 },
      speed: 1.1,
    },
    ornateSignature: {
      about: 'A large, slow, flowing signature with wide slanted loops, heavy ink and a long flourish.',
      params: { page: 1.2, slant: 0.34, inkWeight: 1.4, writeTime: 1.42, flourish: 1.56, flecks: 13, tilt: 0.08, bleed: 0.9 },
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
