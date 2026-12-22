import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { tickerDesk } from '../../shapes/ticker-desk.ts';

type Param = 'turns' | 'coilRadius' | 'stripWidth' | 'pace' | 'curl' | 'printDensity' | 'rollSize' | 'specks';

// Whole play, in seconds. The tape feeds until FEED_END / pace, holds a beat, then clears before the end so the
// stepped themes have nothing left on their last drawing.
const DUR = 2.6;
const FEED_START = 0.03;
const FEED_SPAN = 0.58;
const CLOSE_START = 0.82;
const CLOSE_END = 0.95;

// Desk top: a ground shape in plan, so paper, shadows and machine share the same x (right) and y (away) axes.
const DESK_W = 1.04;
const DESK_D = 0.74;
const REST_Z = 0.022;

// Ticker machine: a solid box with a tape spool on top, standing on the desk at the back left.
const M_HALF_W = 0.28;
const M_HALF_D = 0.17;
const M_H = 0.33;
const SLOT_Z = 0.225;

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
const fract = (x: number): number => x - Math.floor(x);

function buildLayers(fx: Fx<Param>, calm: boolean): void {
  const { turns, coilRadius, stripWidth, pace, curl, printDensity, rollSize, specks } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;

  // Seeded placement: a little wobble on the machine and the coil keeps every play slightly different.
  const mx = -0.52 + fx.rand.range(-0.045, 0.045);
  const my = 0.42 + fx.rand.range(-0.03, 0.03);
  const cx = 0.12 + fx.rand.range(-0.045, 0.045);
  const cy = -0.06 + fx.rand.range(-0.03, 0.03);
  const spinDir = fx.rand.sign();
  const phase = fx.rand.range(0, TAU);

  // Coil geometry: the loops are spaced at least a strip width apart so they never overlap in space.
  const R0 = coilRadius;
  const pitch = stripWidth * 1.13;
  const effTurns = Math.max(1.2, Math.min(turns, (R0 - 0.075) / pitch));
  const Rend = Math.max(0.075, R0 - effTurns * pitch);
  const totalAngle = effTurns * TAU * spinDir;

  const slot: readonly [number, number, number] = [mx, my - M_HALF_D - 0.06, SLOT_Z];
  const theta0 = Math.atan2(slot[1] - cy, slot[0] - cx) + fx.rand.range(-0.14, 0.14);
  const coilStart: readonly [number, number] = [cx + R0 * Math.cos(theta0), cy + R0 * Math.sin(theta0)];
  const ctrl: readonly [number, number] = [slot[0] + (coilStart[0] - slot[0]) * 0.12, slot[1] - 0.34];
  const radiusAt = (t: number): number => R0 + (Rend - R0) * t;

  // Arc-length table for the spiral so `s` is distributed by distance along the strip: printed bars stay even.
  const SAMPLES = 160;
  const arc: number[] = [0];
  let prevX = coilStart[0];
  let prevY = coilStart[1];
  for (let i = 1; i <= SAMPLES; i += 1) {
    const t = i / SAMPLES;
    const th = theta0 + totalAngle * t;
    const r = radiusAt(t);
    const x = cx + r * Math.cos(th);
    const y = cy + r * Math.sin(th);
    arc.push((arc[i - 1] ?? 0) + Math.hypot(x - prevX, y - prevY));
    prevX = x;
    prevY = y;
  }
  const spiralLen = arc[SAMPLES] ?? 0;
  const tOfArc = (f: number): number => {
    const target = clamp01(f) * spiralLen;
    let lo = 0;
    let hi = SAMPLES;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if ((arc[mid] ?? 0) < target) lo = mid;
      else hi = mid;
    }
    const a0 = arc[lo] ?? 0;
    const a1 = arc[hi] ?? 0;
    return (lo + (a1 > a0 ? (target - a0) / (a1 - a0) : 0)) / SAMPLES;
  };

  // Arch from the slot to the first coil point, with its own arc length.
  let archLen = 0;
  let ax = slot[0];
  let ay = slot[1];
  let az = slot[2];
  for (let i = 1; i <= 24; i += 1) {
    const t = i / 24;
    const u = 1 - t;
    const x = u * u * slot[0] + 2 * u * t * ctrl[0] + t * t * coilStart[0];
    const y = u * u * slot[1] + 2 * u * t * ctrl[1] + t * t * coilStart[1];
    const z = REST_Z + (slot[2] - REST_Z) * (1 - t * t);
    archLen += Math.hypot(x - ax, y - ay, z - az);
    ax = x;
    ay = y;
    az = z;
  }
  const A = archLen / (archLen + spiralLen);

  const rawPoint = (s: number): readonly [number, number, number] => {
    if (s <= A) {
      const t = A > 0 ? s / A : 1;
      const u = 1 - t;
      return [
        u * u * slot[0] + 2 * u * t * ctrl[0] + t * t * coilStart[0],
        u * u * slot[1] + 2 * u * t * ctrl[1] + t * t * coilStart[1],
        REST_Z + (slot[2] - REST_Z) * (1 - t * t),
      ];
    }
    const t = tOfArc((s - A) / (1 - A));
    const th = theta0 + totalAngle * t;
    const r = radiusAt(t);
    return [cx + r * Math.cos(th), cy + r * Math.sin(th), REST_Z + 0.06 * t];
  };

  // Feed curve: paper pours out steadily and slows as the coil settles; a slight stepper stutter sells the machine.
  const feedSpan = FEED_SPAN / pace;
  const headAt = (u: number): number => {
    const raw = clamp01((u - FEED_START) / feedSpan);
    const e = ease.smooth(raw);
    const stutter = calm ? 0 : 0.008 * Math.sin(raw * TAU * 6) * Math.min(1, raw * 10) * Math.min(1, (1 - raw) * 10);
    return clamp01(e + stutter);
  };

  // The tape's free leading end lifts and hooks inward as it curls onto the desk.
  const pointAt = (s: number, u: number): readonly [number, number, number] => {
    const p = rawPoint(s);
    const h = headAt(u);
    const len = 0.085;
    const j = clamp01((s - (h - len)) / len);
    let x = p[0];
    let y = p[1];
    let z = p[2];
    if (s > A && j > 0) {
      const sc = 1 - 0.22 * curl * j * j;
      x = cx + (x - cx) * sc;
      y = cy + (y - cy) * sc;
    }
    z += curl * 0.2 * j * j * (1 - 0.3 * j);
    if (!calm) z += 0.004 * Math.sin(s * 42 + phase) * smooth((u - FEED_START) / 0.08);
    const k = keep(u);
    return [x * k, y * k, z * k];
  };

  const sidePoint = (s: number, u: number, frac: number): readonly [number, number, number] => {
    const p = pointAt(s, u);
    const e = 0.0025;
    const a = pointAt(Math.max(0, s - e), u);
    const b = pointAt(Math.min(1, s + e), u);
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const len = Math.hypot(tx, ty);
    if (len < 1e-6) return p;
    const off = frac * stripWidth;
    return [p[0] - (ty / len) * off, p[1] + (tx / len) * off, p[2]];
  };

  const close = (u: number): number => smooth((u - CLOSE_START) / (CLOSE_END - CLOSE_START));
  const keep = (u: number): number => 1 - close(u);
  const grow = (u: number): number => 0.25 + 0.75 * ease.smooth(clamp01((u - FEED_START) / feedSpan));

  // ---- Desk top: the receiving surface, drawn in plan on the ground.
  fx.shape(tickerDesk, {
    name: 'desk',
    space: 'ground',
    pos: [0, 0, 0.006],
    size: [(u): number => (DESK_W + 0.02) * keep(u), (u): number => (DESK_D + 0.02) * keep(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.05 : 0,
    p: { corner: 0.16, rim: 0.07, grain: 0.34 },
  });

  // ---- Ticker machine: a solid housing, a paper spool on top and a slotted chute on the front face.
  const chamfer = (hx: number, hy: number, c: number): [number, number][] => [
    [-hx + c, -hy], [hx - c, -hy], [hx, -hy + c], [hx, hy - c],
    [hx - c, hy], [-hx + c, hy], [-hx, hy - c], [-hx, -hy + c],
  ];
  fx.mesh({
    name: 'ticker',
    geometry: { kind: 'extrude', outline: chamfer(M_HALF_W, M_HALF_D, 0.055), depth: M_H, bevel: 0.02 },
    size: keep, count: 1, variation: 0,
    pos: (u): [number, number, number] => [mx * keep(u), my * keep(u), (M_H / 2) * keep(u)],
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.35, emissive: soft ? 0.1 : 0.05,
    fallback: 'none',
  });
  fx.mesh({
    name: 'ticker',
    geometry: {
      kind: 'lathe',
      profile: [[0, 0], [0.13, 0], [0.138, 0.026], [0.138, 0.2], [0.072, 0.238], [0.072, 0.27], [0, 0.27]],
      segments: 14,
    },
    size: (u) => rollSize * keep(u), count: 1, variation: 0,
    pos: (u): [number, number, number] => [(mx + 0.02) * keep(u), (my + 0.025) * keep(u), M_H * keep(u)],
    color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.3, emissive: soft ? 0.14 : 0.06,
    fallback: 'none',
  });
  fx.mesh({
    name: 'ticker',
    geometry: { kind: 'extrude', outline: chamfer(0.185, 0.036, 0.012), depth: 0.05, bevel: 0.01 },
    size: keep, count: 1, variation: 0,
    pos: (u): [number, number, number] => [mx * keep(u), (my - M_HALF_D - 0.012) * keep(u), SLOT_Z * keep(u)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.3, emissive: soft ? 0.16 : 0.07,
    fallback: 'none',
  });

  // ---- Contact shadows on the desk, in plan: one under the coil and one under the machine.
  fx.shape(disc, {
    name: 'shadow',
    space: 'ground',
    pos: (u): [number, number, number] => [cx * keep(u), cy * keep(u), 0.012],
    color: 'dark', color2: 'dark', alpha: 0.24, glow: 0,
    p: { radius: 0.84, bloom: 0, hole: -0.1 },
    size: [(u): number => (R0 * 1.12 + 0.06) * grow(u) * keep(u), (u): number => (R0 * 1.12 + 0.06) * grow(u) * keep(u)],
  });
  fx.shape(disc, {
    name: 'shadow',
    space: 'ground',
    pos: (u): [number, number, number] => [mx * keep(u), my * keep(u), 0.01],
    color: 'dark', color2: 'dark', alpha: 0.26, glow: 0,
    p: { radius: 0.84, bloom: 0, hole: -0.1 },
    size: [(u): number => 0.4 * keep(u), (u): number => 0.31 * keep(u)],
  });

  // ---- The ticker strip: a narrow band feeding out of the slot, arching down and coiling on the desk.
  fx.ribbon({
    name: 'paper',
    space: 'ground',
    segments: 140,
    path: (s, u) => pointAt(s, u),
    head: headAt,
    tail: 0,
    width: (u) => stripWidth * keep(u),
    taper: () => 1,
    color: ['primary', 'core'],
    alpha: keep,
    glow: soft ? 0.2 : 0.03,
  });

  // ---- Printed ticker readout: two rows of dashes that follow the strip and vanish with it.
  const bar = (count: number, offset: number) => (s: number): number => {
    const f = fract(s * count + offset);
    return smooth((f - 0.16) / 0.05) * (1 - smooth((f - 0.68) / 0.05));
  };
  const bars = Math.max(4, Math.round(printDensity));
  fx.ribbon({
    name: 'print',
    space: 'ground',
    segments: 140,
    path: (s, u) => sidePoint(s, u, -0.23),
    head: headAt,
    tail: 0,
    width: (u) => stripWidth * 0.36 * keep(u),
    taper: bar(bars, 0.04),
    color: 'accent',
    alpha: keep,
    glow: 0,
  });
  fx.ribbon({
    name: 'print',
    space: 'ground',
    segments: 120,
    path: (s, u) => sidePoint(s, u, 0.24),
    head: headAt,
    tail: 0,
    width: (u) => stripWidth * 0.36 * keep(u),
    taper: bar(Math.max(3, Math.round(bars * 0.74)), 0.36),
    color: 'secondary',
    alpha: keep,
    glow: 0,
  });

  // ---- Paper dust and static specks lifting gently off the tape as it feeds.
  if (specks > 0) {
    fx.sprites({
      name: 'specks',
      sprite: 'mote',
      count: Math.max(1, Math.round(specks * k * (calm ? 0.5 : 1))),
      at: FEED_START * DUR,
      emit: Math.min(feedSpan * DUR * 0.92, 1.22),
      life: [0.34, 0.66],
      from: { shape: 'box', w: R0 * 1.5, h: R0 * 1.3, at: [cx, cy] },
      flight: { from3d: { shape: 'sphere', at: [cx, 0.3, -cy], r: Math.min(0.34, R0 * 0.6) }, tilt: 0.1, dragZ: 1.4 },
      dir: Math.PI / 2,
      spread: 1.5,
      speed: [0.03, 0.16],
      gravity: -0.5,
      drag: 1.4,
      size: [0.034, 0.058],
      sizeOver: keys([0, 0.35], [0.22, 1], [0.8, 0.65], [1, 0]),
      alphaOver: keys([0, 0], [0.14, 1], [0.68, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.75 : 0.12,
    });
  }

  // ---- Sound: a stepper tick per step, a soft whoosh as the tape lands and a click when the feed stops.
  const steps = 9;
  for (let i = 0; i < steps; i += 1) {
    fx.sound('tick', {
      at: (FEED_START + feedSpan * (i / steps)) * DUR,
      volume: 0.2 - i * 0.007,
      pitch: 1.06 + (i % 3) * 0.07,
    });
  }
  const land = (FEED_START + feedSpan * A) * DUR;
  fx.sound('whoosh', { at: land, volume: 0.2, pitch: 1.45 });
  fx.sound('click', { at: (FEED_START + feedSpan) * DUR, volume: 0.3, pitch: 0.92 });
}

export default defineEffect({
  id: 'ambient.ticker-tape-curl',
  title: 'Ticker tape curling onto desk',
  category: 'ambient',
  use: 'Place on a desk when a stock ticker feeds a narrow printed tape out of its slot and it curls into a coil on the desktop.',
  find: {
    en: ['ticker paper curling onto desk', 'ticker tape feed', 'printed paper strip coiling on desk', 'ticker machine beside desk', 'curling receipt strip on table'],
    zh: ['电报纸带在桌上卷曲', '行情纸带吐出', '打印纸条盘卷在桌面', '办公桌面上的纸带'],
  },
  events: ['level.start', 'ui.confirm'],
  timing: 'once',
  duration: DUR,
  extent: 1.2,
  center: [0, 0.02],
  kind: 'peel',
  objects: ['desk', 'ticker'],
  params: {
    turns: { default: 2.4, min: 1.6, max: 2.8, about: 'Number of windings the strip makes as it coils on the desk.' },
    coilRadius: { default: 0.56, min: 0.46, max: 0.62, about: 'Outside radius of the paper coil on the desk.' },
    stripWidth: { default: 0.15, min: 0.12, max: 0.17, about: 'Width of the narrow ticker strip.' },
    pace: { default: 1, min: 0.8, max: 1.4, about: 'How fast the machine feeds the strip out; higher finishes the coil sooner.' },
    curl: { default: 1, min: 0.3, max: 1.8, about: 'How high and how tightly the free end curls as it lands.' },
    printDensity: { default: 16, min: 9, max: 26, about: 'Number of printed ticker bars along the strip.' },
    rollSize: { default: 1, min: 0.65, max: 1.35, about: 'Size of the paper spool standing on the ticker machine.' },
    specks: { default: 10, min: 0, max: 22, about: 'Paper dust specks lifting off the tape; 0 for none.' },
  },
  variants: {
    longTape: {
      about: 'A long narrow tape winds a tight coil in many turns at a slow steady feed.',
      params: { turns: 2.7, coilRadius: 0.58, stripWidth: 0.14, printDensity: 22, pace: 0.82, curl: 1.1 },
    },
    quickTicker: {
      about: 'A short quick burst of tape snaps out and settles in a loose coil with a flock of dust specks.',
      params: { turns: 1.7, coilRadius: 0.48, stripWidth: 0.125, pace: 1.35, printDensity: 12, specks: 20, curl: 0.7 },
    },
    broadLedger: {
      about: 'A wide strip curls boldly onto the desk from a larger spool with raised free end.',
      params: { stripWidth: 0.17, coilRadius: 0.61, turns: 2.2, printDensity: 14, curl: 1.5, rollSize: 1.18 },
    },
    amberOffice: {
      about: 'A warm sepia brass-and-amber office ticker feeds a slow, densely printed tape.',
      colors: ['#f2c46d', '#7a4a2a', '#ff9a3c', '#fff3d6'],
      params: { turns: 2.6, pace: 0.85, printDensity: 20 },
    },
  },
  build(fx) {
    buildLayers(fx, false);
  },
  reduced(fx) {
    buildLayers(fx, true);
  },
});
