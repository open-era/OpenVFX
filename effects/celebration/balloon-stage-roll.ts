import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

/** Seconds the whole crossing takes. */
const DURATION = 3.8;
/** The balloons shrink away together at the end of the crossing. */
const EXIT_START = DURATION - 0.52;
const EXIT_SPAN = 0.32;
/** Seconds for a balloon to inflate as it enters at the left. */
const GROW = 0.15;
/**
 * Flat 2D hosts draw a ground mesh on a floor tilted 30 degrees: depth (away) maps to half its length and
 * height to 0.866, while a floor mark keeps full ground units. A floor mark under a rolling solid therefore sits
 * at a compromise depth that reads well in both the floor view and the 2D projection.
 */
const FLOOR_AWAY = 0.75;
/** Progress fractions of the two little hops: the balloon leaves and lands at each pair. */
const HOP1_A = 0.1;
const HOP1_B = 0.34;
const HOP2_A = 0.54;
const HOP2_B = 0.7;

/** Lathe profile of a party balloon: a small knot at the bottom and a fuller teardrop bulb above, inside a unit ball. */
const BALLOON_PROFILE: readonly Vec2[] = [
  [0, -1], [0.115, -0.95], [0.07, -0.9], [0.28, -0.85], [0.52, -0.7], [0.72, -0.48],
  [0.86, -0.2], [0.94, 0.12], [0.9, 0.4], [0.74, 0.68], [0.44, 0.88], [0, 1],
];
const BALLOON = { kind: 'lathe' as const, profile: BALLOON_PROFILE, segments: 12 };
const BALLOON_ROLES: readonly Role[] = ['primary', 'secondary', 'accent'];
const STRING_ROLES: readonly Role[] = ['secondary', 'accent', 'primary'];
const DUST_ROLES: readonly Role[] = ['core', 'accent', 'primary'];

const clamp = clamp01;
const bump = (d: number): number => Math.exp(-d * d);
const frac = (v: number): number => v - Math.floor(v);

type Knob = 'count' | 'radius' | 'travel' | 'spread' | 'rollTime' | 'bounce' | 'wobble' | 'strings' | 'dust';

interface Roller {
  R: number;
  x0: number;
  y0: number;
  dx: number;
  dy: number;
  weave: number;
  t0: number;
  T: number;
  phase: number;
  wob: number;
  wobPhase: number;
  hopAmp: number;
  turn: number;
  stringLen: number;
  drift: number;
  wave: number;
  color: Role;
  color2: Role;
}

const growAt = (r: Roller, t: number): number => ease.outCubic(clamp((t - r.t0) / GROW));
const exitAt = (t: number): number => 1 - ease.in(clamp((t - EXIT_START) / EXIT_SPAN));
const scaleAt = (r: Roller, t: number): number => growAt(r, t) * exitAt(t);

function progressAt(r: Roller, t: number, calm: boolean): number {
  const x = clamp((t - r.t0) / r.T);
  return calm ? ease.smooth(x) : ease.inOut(x);
}

function airAt(r: Roller, p: number): number {
  if (r.hopAmp <= 0) return 0;
  let h = 0;
  if (p > HOP1_A && p < HOP1_B) h += Math.sin(Math.PI * (p - HOP1_A) / (HOP1_B - HOP1_A));
  if (p > HOP2_A && p < HOP2_B) h += 0.55 * Math.sin(Math.PI * (p - HOP2_A) / (HOP2_B - HOP2_A));
  return r.hopAmp * h;
}

function squishAt(r: Roller, p: number): number {
  if (r.hopAmp <= 0) return 1;
  return 1 - 0.07 * bump((p - HOP1_B) / 0.05) - 0.045 * bump((p - HOP2_B) / 0.045);
}

function sizeAt(r: Roller, t: number, calm: boolean): number {
  const p = progressAt(r, t, calm);
  return r.R * scaleAt(r, t) * squishAt(r, p);
}

function heightAt(r: Roller, t: number, calm: boolean): number {
  const p = progressAt(r, t, calm);
  return (r.R + airAt(r, p)) * scaleAt(r, t) * squishAt(r, p);
}

function shadowAt(r: Roller, t: number, calm: boolean): number {
  const p = progressAt(r, t, calm);
  const air = airAt(r, p);
  const up = r.hopAmp > 0.001 ? clamp(air / r.hopAmp) : 0;
  return scaleAt(r, t) * squishAt(r, p) * (1 - 0.22 * up);
}

const xAt = (r: Roller, p: number): number => r.x0 + r.dx * p;
const yAt = (r: Roller, p: number): number => r.y0 + r.dy * p + r.weave * Math.sin(TAU * p);
const yawAt = (r: Roller, p: number): number => Math.atan2(r.dy + r.weave * TAU * Math.cos(TAU * p), r.dx);

function tiltAt(r: Roller, t: number, calm: boolean): number {
  const p = progressAt(r, t, calm);
  const tau = t - (r.t0 + r.T);
  const rock = tau > 0 ? r.wob * Math.exp(-2.6 * tau) * Math.sin(TAU * 1.5 * tau + r.wobPhase) : 0;
  return r.phase + r.turn * p + rock;
}

/** The rolled fraction at which a roll curve reaches progress q. */
function solveX(q: number, calm: boolean): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i += 1) {
    const mid = (lo + hi) / 2;
    if ((calm ? ease.smooth(mid) : ease.inOut(mid)) < q) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

function make(fx: Fx<Knob>, calm: boolean): void {
  const { count, radius, travel, spread, rollTime, bounce, wobble, strings, dust } = fx.p as Record<Knob, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(3, Math.min(6, Math.round(count)));
  const hopAmpK = bounce * k * (calm ? 0.3 : 1);
  const rollers: Roller[] = [];
  for (let i = 0; i < n; i += 1) {
    const lane = n > 1 ? spread * (1 - (2 * i) / (n - 1)) : 0;
    const R = radius * k * fx.rand.range(0.86, 1.16);
    const x0 = -travel / 2 + 0.22 * frac(i * 0.618 + 0.13) + fx.rand.range(0, 0.06);
    const endX = travel / 2 - 0.12 - travel * 0.55 * (i / Math.max(1, n - 1)) + fx.rand.range(-0.06, 0.06);
    const dx = endX - x0;
    const dy = fx.rand.range(-0.3, 0.3) * spread;
    const y0 = lane + fx.rand.range(-0.07, 0.07);
    const weave = fx.rand.range(-1, 1) * 0.06;
    const t0 = i * 0.12 + 0.04 * ((i * 2) % 3);
    const T = rollTime * (0.86 + 0.12 * frac(i * 0.618));
    const phase = fx.rand.range(0, TAU);
    const length = Math.hypot(dx, dy);
    rollers.push({
      R,
      x0,
      y0,
      dx,
      dy,
      weave,
      t0,
      T,
      phase,
      wob: wobble * fx.rand.range(0.75, 1.15) * (calm ? 0.35 : 1),
      wobPhase: fx.rand.range(0, TAU),
      hopAmp: hopAmpK * fx.rand.range(0.85, 1.1),
      turn: length / R,
      stringLen: strings * fx.rand.range(0.85, 1),
      drift: fx.rand.range(-1, 1) * 0.1,
      wave: fx.rand.range(0, TAU),
      color: BALLOON_ROLES[i % 3]!,
      color2: BALLOON_ROLES[(i + 1) % 3]!,
    });
  }

  for (const r of rollers) {
    // The solid balloon: a lathe solid rolling right across the stage, its spin matched to the distance rolled.
    fx.mesh({
      name: 'balloons', geometry: BALLOON, variation: 0, spin: 0,
      size: (u) => sizeAt(r, u * DURATION, calm),
      pos: (u) => {
        const t = u * DURATION;
        const p = progressAt(r, t, calm);
        return [xAt(r, p), yAt(r, p), heightAt(r, t, calm)];
      },
      rot: (u) => yawAt(r, progressAt(r, u * DURATION, calm)),
      tilt: (u) => tiltAt(r, u * DURATION, calm),
      color: r.color, color2: r.color2, color3: 'core',
      rim: 0.72, emissive: 0.18, fallback: 'none',
    });
    // Contact mark on the floor under the balloon, following its lane and shrinking as it hops.
    fx.shape(disc, {
      name: 'shadows', space: 'ground', at: 0, dur: DURATION,
      pos: (u) => {
        const p = progressAt(r, u * DURATION, calm);
        return [xAt(r, p), FLOOR_AWAY * yAt(r, p)];
      },
      size: [
        (u) => r.R * 1.06 * shadowAt(r, u * DURATION, calm),
        (u) => r.R * 0.52 * shadowAt(r, u * DURATION, calm),
      ],
      color: 'secondary', color2: 'secondary', alpha: 0.42, glow: 0,
      p: { radius: 0.86, hole: -0.1, bloom: 0 },
    });
  }

  // One band for all the trailing strings: each balloon owns a slot along the band, and the gaps between
  // them taper to zero width.
  const slotOf = (s: number): [number, number] => {
    const x = Math.min(n - 1e-9, Math.max(0, s)) * n;
    const i = Math.min(n - 1, Math.floor(x));
    return [i, x - i];
  };
  const stringPath = (s: number, u: number): [number, number, number] => {
    const t = u * DURATION;
    const [i, q] = slotOf(s);
    const r = rollers[i]!;
    const sc = scaleAt(r, t);
    const p = progressAt(r, t, calm);
    const rootX = xAt(r, p) - 0.24 * r.R * sc;
    const rootY = FLOOR_AWAY * yAt(r, p);
    const qs = clamp((q - 0.06) / 0.88);
    const len = r.stringLen * sc;
    const tailX = rootX - len;
    const tailY = rootY + r.drift * sc;
    const x = tailX + len * qs;
    const wave = Math.sin(qs * 3.4 - t * 2.2 + r.wave) * 0.07 * len * Math.sin(Math.PI * qs);
    const y = tailY + (rootY - tailY) * qs + wave;
    const lift = 0.035 + 0.22 * r.R * sc * qs ** 4 + 0.02 * Math.sin(Math.PI * qs);
    return [x, y, lift];
  };
  const stringTaper = (s: number): number => {
    const [, q] = slotOf(s);
    return clamp((q - 0.06) / 0.1) * clamp((0.94 - q) / 0.1) * (0.55 + 0.45 * q);
  };
  fx.ribbon({
    name: 'strings', space: 'ground', at: 0, dur: DURATION, segments: n * 10,
    width: 0.07 * k * (calm ? 0.9 : 1),
    alpha: (u) => exitAt(u * DURATION),
    taper: stringTaper, path: stringPath,
    color: ['secondary', 'accent', 'primary'], glow: 0.12,
  });

  // Dust motes kicked up along the floor as the balloons roll across the stage.
  const dustCount = Math.max(0, Math.round(dust * fx.intensity * (calm ? 0.5 : 1)));
  const emitWin = Math.max(0.3, Math.min(rollTime + 0.2, DURATION - 1.05));
  fx.field({
    name: 'dust', at: 0, dur: DURATION, count: dustCount, emit: emitWin, life: [0.45, 0.85],
    sprite: 'mote',
    from3d: { shape: 'box', at: [0, 0.07, 0], w: travel * 0.9, h: 0.06, d: spread * 2 + 0.5 },
    dir: Math.PI / 2, spread: 2.5, speed: [0.35, 0.95], gravity: 0.95, drag: 1.7,
    size: [0.05, 0.11], sizeOver: keys([0, 0.6], [0.15, 1], [1, 0.55]),
    alphaOver: keys([0, 0], [0.1, 1], [0.65, 0.85], [1, 0]),
    color: DUST_ROLES as Role[], glow: 0.6,
  });

  fx.sound('sweep', { at: 0.03, volume: 0.32, pitch: 0.9 });
  if (bounce > 0.02) {
    const land = solveX(HOP1_B, calm);
    for (const [i, r] of rollers.entries()) {
      fx.sound('bubble', { at: r.t0 + r.T * land, volume: 0.16, pitch: 0.9 + 0.12 * (i % 3) });
    }
  }
  fx.sound('sparkle', { at: EXIT_START, volume: 0.3 });
}

export default defineEffect({
  id: 'celebration.balloon-stage-roll',
  title: 'Balloons rolling across a stage',
  category: 'celebration',
  use: 'Play on a stage floor when a line of party balloons rolls across it from left to right, bouncing and trailing strings.',
  find: {
    en: ['balloons rolling across stage', 'balloons roll across the floor', 'rolling party balloons', 'balloons tumbling across a stage', 'balloons bounce and roll'],
    zh: ['气球滚过舞台', '气球在地板上滚动', '气球滚过舞台地面', '气球弹跳滚动'],
  },
  events: ['level.complete', 'victory'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.42],
  extent: 3.0,
  extentMax: 4.2,
  kind: 'debris',
  objects: [],
  params: {
    count: { default: 4, min: 3, max: 6, about: 'Balloons rolling across the stage.' },
    radius: { default: 0.44, min: 0.28, max: 0.58, about: 'Radius of each balloon before natural variation.' },
    travel: { default: 3.8, min: 3.0, max: 5.0, about: 'Distance in units each balloon rolls from left to right.' },
    spread: { default: 0.42, min: 0.15, max: 0.7, about: 'Half-width of the lanes across the stage depth.' },
    rollTime: { default: 1.85, min: 1.2, max: 2.2, about: 'Seconds the slowest balloon takes to roll to a stop.' },
    bounce: { default: 0.14, min: 0, max: 0.35, about: 'Height in units of the two little hops on the floor; 0 for no hops.' },
    wobble: { default: 0.14, min: 0, max: 0.32, about: 'Radians the balloons rock in place after stopping; 0 for a still rest.' },
    strings: { default: 0.85, min: 0.5, max: 1.3, about: 'Length in units of the string trailing on the floor behind each balloon.' },
    dust: { default: 38, min: 0, max: 70, about: 'Dust motes kicked up along the floor; 0 for none.' },
  },
  variants: {
    parade: {
      about: 'Six balloons packed in close lanes roll fast with high bounces.',
      speed: 1.12,
      params: { count: 6, spread: 0.2, bounce: 0.27, rollTime: 1.5, strings: 0.65 },
    },
    floaty: {
      about: 'Three big pastel balloons coast slowly with long strings and a gentle rock.',
      colors: ['#ff9ec4', '#b78cff', '#ffd36e'],
      speed: 0.8,
      params: { count: 3, radius: 0.56, spread: 0.45, rollTime: 2.15, strings: 1.25, bounce: 0.06, wobble: 0.22, dust: 12 },
    },
    sprint: {
      about: 'A quick dash across the stage kicks up a thick cloud of dust.',
      speed: 1.42,
      params: { count: 5, travel: 4.2, rollTime: 1.35, bounce: 0.07, dust: 46, strings: 0.55 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
