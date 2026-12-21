import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { spider } from '../../shapes/ambient-arachnids.ts';

/** The whole play, in seconds. */
const DURATION = 2.8;
/** Where in the play the spider starts spinning, as a share of it. */
const START = 0.05;
/** The spider turns round to face its line once it has stuck, over this share of the play. */
const TURN = 0.05;
/** The walk along the stuck line takes this share of the play, and starts this long after the line sticks. */
const WALK = 0.25;
const WALK_WAIT = 0.04;
/** The spider and the line leave from this share of the play on. */
const LEAVE = 0.8;
/** Everything is gone from this share of the play on. */
const END = 0.92;
/** The spider is a quad this many units from the middle to an edge, at spiderSize 1. */
const BODY = 0.9;

export default defineEffect({
  id: 'ambient.arachnids',
  title: 'Spinning thread',
  category: 'ambient',
  kind: 'cord',
  objects: ['spider'],
  use: 'A spider spins a first line across a gap, the breeze carries it over, and the spider walks along the stuck line as it thickens into a web spoke. Place it at the spider\'s end of the gap.',
  find: {
    en: ['spider', 'spinning thread', 'spider silk', 'spider web', 'web spinning', 'arachnid', 'silk line', 'bridge thread', 'web spoke'],
    zh: ['蜘蛛', '蜘蛛丝', '结网', '蛛网', '吐丝'],
  },
  events: ['spawn.enemy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  extentMax: 4,
  params: {
    span: { default: 3, min: 1.8, max: 4.5, about: 'Width of the gap the line crosses, in units.' },
    rise: { default: 0.5, min: -1, max: 1.2, about: 'How much higher the far end is than the spider\'s end, in units; negative slopes down.' },
    drift: { default: 1, min: 0.2, max: 1.8, about: 'How hard the breeze carries and waves the loose line before it sticks.' },
    tension: { default: 0.65, min: 0, max: 1, about: 'How tight the line is once it sticks: 0 sags in a deep loop, 1 runs straight.' },
    thickness: { default: 0.12, min: 0.06, max: 0.26, about: 'Width of the spoke the line thickens into, in units.' },
    spin: { default: 0.3, min: 0.18, max: 0.38, about: 'Share of the play the line takes to drift across: low is a quick flick, high a patient spin.' },
    spiderSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the spider.' },
    stride: { default: 1, min: 0.4, max: 1.6, about: 'How fast the spider\'s legs step as it walks.' },
    specks: { default: 14, min: 0, max: 40, about: 'Specks of dust and fluff the breeze carries across the gap; 0 for none. Rounded to a whole number.' },
    glints: { default: 8, min: 0, max: 20, about: 'Glints of light the spoke catches as the spider passes; 0 for none. Rounded to a whole number.' },
  },
  variants: {
    garden: {
      about: 'A golden orb weaver on a heavy gold spoke, shedding many glints.',
      colors: ['#f2c230', '#8a4f12', '#fff1b0'], params: { thickness: 0.2, glints: 18, spiderSize: 1.3 },
    },
    frost: {
      about: 'A frosted pale-blue line stretched taut and still, with few specks and a small quick spider.',
      colors: ['#bfe9ff', '#4aa3e8', '#ffffff'], params: { tension: 1, drift: 0.3, specks: 4, spiderSize: 0.8, stride: 1.4, glints: 14 },
    },
    gale: {
      about: 'A windy gap: the line whips about, sags loosely and a storm of specks blows through.',
      params: { drift: 1.8, tension: 0.1, specks: 40, spin: 0.38 }, speed: 0.9,
    },
    mini: {
      about: 'A small pink spider on a short, fine thread, with no breeze specks.',
      colors: ['#e0467c', '#6b2fa0', '#ffd1e0'], params: { span: 2.2, thickness: 0.08, spiderSize: 1.2 }, parts: { breeze: { off: true } },
    },
    saggingStrand: {
      about: 'A pale strand stretching across a wide gap and sagging softly in the middle, with no spider or sparks.',
      colors: ['#efe2c6', '#b89b6e', '#fdf6e6'], scale: 1.3, glow: 0.25,
      params: { span: 3.6, rise: 0, drift: 0.4, tension: 0, thickness: 0.18, spin: 0.18, specks: 0, glints: 0 },
      parts: { spider: { off: true }, anchor: { off: true }, breeze: { off: true }, glints: { off: true }, thread: { stretch: [1, 1.4] } },
    },
    leafThreads: {
      about: 'A fine pale-green thread pulled nearly taut between two silk knots with no spider or breeze, to string between leaves.',
      colors: ['#c7ef8a', '#6fae3f', '#fbffe8'], glow: 0.6,
      params: { span: 3.4, rise: 0.1, drift: 0.2, tension: 0.84, thickness: 0.085, spin: 0.2, specks: 0, glints: 0 },
      parts: { spider: { off: true }, breeze: { off: true }, glints: { off: true } },
    },
  },
  source: 'arachnids/spinning-thread',
  build(fx) {
    buildThread(fx, false);
  },
  reduced(fx) {
    buildThread(fx, true);
  },
});

type ParamKey = 'span' | 'rise' | 'drift' | 'tension' | 'thickness' | 'spin' | 'spiderSize' | 'stride' | 'specks' | 'glints';

function buildThread(fx: Fx<ParamKey>, calm: boolean): void {
  const { span, rise, drift, tension, thickness, spin, spiderSize, stride } = fx.p;
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const sway = calm ? 0.25 : 1;

  // ---- timeline, as shares of the play
  const a = START;
  const b = a + spin; // the line sticks
  const w0 = b + WALK_WAIT; // the spider sets off along it
  const w1 = w0 + WALK;

  // ---- the geometry
  const A: Vec2 = [-span / 2, -rise / 2];
  const B: Vec2 = [span / 2, rise / 2];
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const ux = (B[0] - A[0]) / len;
  const uy = (B[1] - A[1]) / len;
  const baseAngle = Math.atan2(uy, ux);

  /** How far the line has reached across, 0 to 1: it eases out as its end drifts into the far side. */
  const reach = (u: number): number => (u <= a ? 0 : u >= b ? 1 : ease.outCubic((u - a) / (b - a)));
  /** How far the spider has walked, 0 to 1. */
  const walked = (u: number): number => (u <= w0 ? 0 : u >= w1 ? 1 : ease.smooth((u - w0) / (w1 - w0)));
  const settle = (u: number): number => ease.smooth(clamp01((u - b) / 0.08));
  const sag = (1 - tension) * 0.42 * (len / 3) + 0.03;

  /** The line at place s (0 at the spider, 1 at the far end) at play time u. */
  const line = (s: number, u: number): Vec2 => {
    const loose = drift * (1 - reach(u) ** 3) * s;
    // The loose end lifts on the breeze and waves like a flag; the wave dies away as the end comes in to the far side.
    const wave = sway * loose * (0.17 * Math.sin(6.5 * s - 15 * u) + 0.1 * Math.sin(11 * s - 26 * u + 1.3));
    const lift = 0.35 * sway * drift * (1 - reach(u) ** 3) * s * s;
    const hang = -sag * settle(u) * 4 * s * (1 - s);
    // Once stuck it hums for a moment.
    const hum = 0.045 * sway * Math.sin(34 * (u - b)) * Math.exp(-14 * Math.max(0, u - b)) * (u > b ? 1 : 0) * 4 * s * (1 - s);
    const off = wave + hum;
    return [A[0] + ux * len * s - uy * off, A[1] + uy * len * s + ux * off + lift + hang];
  };
  const angleAt = (s: number, u: number): number => {
    const p0 = line(Math.max(0, s - 0.02), u);
    const p1 = line(Math.min(1, s + 0.02), u);
    return Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
  };

  // The thin line leaves as the tail closes up on the head and the band thins.
  const tail = (u: number): number => (u < LEAVE ? 0 : ease.inOut(clamp01((u - LEAVE) / (END - LEAVE))));
  const thin = Math.max(0.075, 0.055 * Math.sqrt(chunk));
  const thick = thickness * Math.sqrt(Math.max(1, chunk * 0.8));
  const away = keys([0, 1], [LEAVE, 1], [END, 0], [1, 0]);
  const ribbonAlpha = flat ? (u: number): number => (u < END ? 1 : 0) : away;

  // The thin silk: drifting across and then holding straight (or sagging) between the two ends.
  fx.ribbon({
    name: 'thread', path: line, head: reach, tail, width: (u) => thin * away(u) * (u < a ? 0 : 1), taper: (s) => 0.5 + 0.5 * Math.min(1, s * 4),
    color: ['primary', 'accent'], alpha: ribbonAlpha, glow: 0.75, segments: 36,
  });
  // The spoke: the spider lays it as it walks, so its head is the spider.
  fx.ribbon({
    name: 'thread', path: line, head: (u) => 0.96 * walked(u), tail, width: (u) => thick * away(u), taper: (s) => 0.55 + 0.45 * Math.min(1, s * 4),
    color: ['primary', 'accent', 'secondary'], alpha: ribbonAlpha, glow: 0.6, segments: 36,
  });

  // The two ends of the line: a small knot of silk where it starts and where it sticks.
  const knot = Math.max(0.11, 0.1 * chunk);
  const knotSize = keys([0, 0], [0.08, 1], [0.82, 1], [1, 0]);
  fx.shape(disc, {
    name: 'anchor', at: 0.02 * DURATION, dur: (END - 0.02) * DURATION, pos: A, size: (u) => knot * knotSize(u), color: 'accent', color2: 'core',
    alpha: (u) => (u < 0.98 ? 1 : 0), glow: 0.6, p: { radius: 0.4, hole: -1, bloom: 0.2 },
  });
  fx.shape(disc, {
    name: 'anchor', at: b * DURATION, dur: (END - b) * DURATION, pos: () => line(1, b + 0.001), size: (u) => knot * 1.2 * knotSize(u), color: 'accent', color2: 'core',
    alpha: (u) => (u < 0.98 ? 1 : 0), glow: 0.6, p: { radius: 0.4, hole: -1, bloom: 0.2 },
  });
  // The snap as it sticks: a ring spreading over the far side (flat styles thin a solid band away instead).
  if (flat) {
    fx.shape(solidRing, {
      name: 'anchor', at: b * DURATION, dur: 0.4, pos: () => line(1, b + 0.001), size: 0.85, color: 'core', color2: 'accent', glow: 0,
      p: { radius: (u) => 0.2 + 0.72 * ease.outCubic(u), width: (u) => 0.24 * chunk * (1 - u) },
    });
  } else {
    fx.shape(ring, {
      name: 'anchor', at: b * DURATION, dur: 0.42, pos: () => line(1, b + 0.001), size: 0.85, color: 'core', color2: 'accent', glow: 0.8,
      alpha: (u) => (1 - u) * (1 - u), p: { radius: (u) => 0.15 + 0.78 * ease.outCubic(u), width: (u) => 0.13 * (1 - u) + 0.01 },
    });
  }
  fx.sprites({
    name: 'anchor', sprite: 'spark', at: b * DURATION, count: 9 * n, emit: 0.04, life: [0.24, 0.42], from: { shape: 'point', at: line(1, b + 0.001) },
    speed: [0.8, 2.2], drag: 4, size: [0.055, 0.085], aspect: [2, 3], sizeOver: (u) => 1 - u, color: ['core', 'accent', 'primary'], glow: 1,
  });

  // The breeze: dust and fluff carried across the gap in the same direction the line drifts.
  fx.sprites({
    name: 'breeze', sprite: 'mote', at: 0.02 * DURATION, count: Math.round(fx.p.specks) * n, emit: 0.36 * DURATION, life: [0.75, 1.25],
    from: { shape: 'box', w: span * 0.45, h: 0.85 + Math.abs(rise) * 0.35, at: [-span * 0.28, -0.05] }, dir: 0.05, spread: 0.45, speed: [0.55, 1.35], drag: 0.35,
    gravity: -0.65, size: [0.055, 0.095], sizeOver: keys([0, 0], [0.2, 1], [0.7, 1], [1, 0]), alphaOver: flat ? undefined : keys([0, 0], [0.2, 0.9], [0.7, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.7, wobble: { amp: calm ? 0.04 : 0.12, freq: 1.4 },
  });

  // The spider.
  const spinning = keys([0, 0], [a, 0], [a + 0.04, 1], [b, 1], [b + 0.04, 0], [1, 0]);
  const stepping = keys([0, 0], [w0 - 0.005, 0], [w0 + 0.01, 1], [w1 - 0.01, 1], [w1 + 0.01, 0], [1, 0]);
  const present = keys([0, 0], [0.04, 1], [LEAVE, 1], [END, 0], [1, 0]);
  const H = BODY * spiderSize;
  const where = (u: number): Vec2 => line(0.96 * walked(u), u);
  const face = (u: number): number => {
    if (u < b) return baseAngle + Math.PI;
    if (u < b + TURN) return baseAngle + Math.PI * (1 - ease.smooth((u - b) / TURN));
    return angleAt(0.96 * walked(u), u);
  };
  fx.shape(spider, {
    name: 'spider', pos: where, size: (u) => H * present(u), rot: face, color: 'secondary', color2: 'accent', alpha: (u) => (u < END ? 1 : 0), glow: 0.3,
    p: { walk: (u) => 2.5 * stride * walked(u), gait: (u) => (calm ? 0.4 : 1) * stepping(u), lift: spinning, leg: 0.05 },
  });

  // Glints the spoke catches as the spider passes: a few pieces along the line, each lit as the spider reaches it.
  const total = Math.round(fx.p.glints);
  const PIECES = 4;
  for (let i = 0; i < PIECES; i += 1) {
    const s0 = (i / PIECES) * 0.96;
    const s1 = ((i + 1) / PIECES) * 0.96;
    const mid = (s0 + s1) / 2;
    // The share of the play at which the spider reaches the middle of this piece.
    let lo = w0;
    let hi = w1;
    for (let k = 0; k < 14; k += 1) {
      const m = (lo + hi) / 2;
      if (0.96 * walked(m) < mid) lo = m;
      else hi = m;
    }
    const at = lo;
    const share = Math.round((total * (i + 1)) / PIECES) - Math.round((total * i) / PIECES);
    const pa = line(s0, at);
    const pb = line(s1, at);
    fx.sprites({
      name: 'glints', sprite: 'flare', at: at * DURATION, count: share * n, emit: 0.08, life: [0.32, 0.52], from: { shape: 'line', from: pa, to: pb },
      speed: [0.06, 0.28], size: [0.1, 0.17], sizeOver: keys([0, 0], [0.25, 1], [1, 0]), rot: [0, 6.28], color: ['core', 'accent', 'primary'], glow: 1,
    });
  }

  fx.sound('whoosh', { at: a * DURATION, volume: 0.3, pitch: 1.4 });
  fx.sound('pop', { at: b * DURATION, volume: 0.5, pitch: 1.5 });
  fx.sound('sparkle', { at: w1 * DURATION, volume: 0.4 });
}
