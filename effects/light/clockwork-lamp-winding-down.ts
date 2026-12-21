import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import {
  clockworkDrum,
  lampCore,
  lampFrame,
  lampGlass,
  lampHalo,
  lampPool,
  lampRays,
  tickRing,
} from '../../shapes/clockwork-lamp-winding-down.ts';

type Param =
  | 'lampSize'
  | 'ticks'
  | 'slowdown'
  | 'halo'
  | 'pool'
  | 'teeth'
  | 'globe'
  | 'keyTurns'
  | 'rays'
  | 'embers'
  | 'flicker';

/** Four seconds: a whole number of held drawings in toon (15 fps) and pixel (12 fps). */
const DURATION = 4;
/** Tick 0 and the last tick as fractions of the play; the lamp gutters out after the last one. */
const FIRST_TICK = 0.055;
const LAST_TICK = 0.835;
const GUTTER_END = 0.95;
/** The brass fixture collapses to nothing cleanly before the last frame. */
const CLOSE_START = 0.86;
const CLOSE_END = 0.965;
const OPEN_TIME = 0.065;

/** Tick times in seconds: intervals grow linearly from the first gap to the last, so the beat audibly winds down. */
function tickTimes(count: number, slowdown: number, shift: number): number[] {
  const n = Math.max(2, Math.round(count));
  const m = n - 1;
  const s = clamp01(slowdown);
  const weights: number[] = [];
  let sum = 0;
  for (let i = 0; i < m; i += 1) {
    const w = 1 + 4 * s * (m > 1 ? i / (m - 1) : 0);
    weights.push(w);
    sum += w;
  }
  const start = FIRST_TICK * DURATION + shift;
  const span = (LAST_TICK - FIRST_TICK) * DURATION;
  const times: number[] = [start];
  let acc = 0;
  for (let i = 0; i < m; i += 1) {
    acc += weights[i] ?? 1;
    times.push(start + span * (acc / sum));
  }
  return times;
}

interface TickState {
  index: number;
  age: number;
}

/** The most recent tick at time t, with how long ago it fired. */
function tickAt(t: number, times: number[]): TickState {
  let index = -1;
  for (let i = 0; i < times.length; i += 1) {
    if (t >= (times[i] ?? Infinity)) index = i;
  }
  return { index, age: index >= 0 ? t - (times[index] ?? 0) : Infinity };
}

/** A sharp tick pulse that decays fast enough to clear before even the quickest next tick. */
function tickBeat(t: number, times: number[], calm: boolean): number {
  const { age } = tickAt(t, times);
  if (!Number.isFinite(age) || age < 0) return 0;
  const rise = Math.min(1, age / (calm ? 0.045 : 0.018));
  return rise * Math.exp(-age * (calm ? 5.5 : 8.5));
}

/** The expanding tick ring: a quick outward ease from the globe, slower and gentler in reduced motion. */
function tickRingRadius(t: number, times: number[], calm: boolean): number {
  const { age } = tickAt(t, times);
  if (!Number.isFinite(age)) return 0.30;
  const span = calm ? 0.80 : 0.46;
  return 0.30 + 0.58 * ease.outCubic(clamp01(age / span));
}

/** The large gear's angle: it snaps forward one tooth at each tick (with a small recoil) and holds between ticks. */
function crankAt(t: number, times: number[], total: number, phase: number, calm: boolean): number {
  const n = times.length;
  if (n < 2) return phase;
  const first = times[0] ?? 0;
  const last = times[n - 1] ?? 0;
  if (t <= first) return phase;
  if (t >= last) return phase + total;
  let k = 0;
  for (let i = 0; i < n - 1; i += 1) {
    if (t >= (times[i] ?? Infinity)) k = i;
  }
  const a = times[k] ?? first;
  const b = times[k + 1] ?? last;
  const per = total / (n - 1);
  const snap = calm ? Math.max(0.14, 0.45 * (b - a)) : Math.max(0.07, Math.min(0.15, 0.34 * (b - a)));
  const p = clamp01((t - a) / Math.max(1e-4, Math.min(snap, b - a)));
  const advance = calm ? ease.smooth(p) : ease.outBack(p);
  return phase + per * (k + advance);
}

/** Fraction of the mainspring spent: each tick uses the same share, so the lamp dims quickly while ticks are fast. */
function springUsed(t: number, times: number[]): number {
  const n = times.length;
  const first = times[0] ?? 0;
  if (t <= first) return 0;
  let k = 0;
  for (let i = 0; i < n; i += 1) {
    if (t >= (times[i] ?? Infinity)) k = i;
  }
  const a = times[k] ?? first;
  const b = k + 1 < n ? (times[k + 1] ?? GUTTER_END * DURATION) : GUTTER_END * DURATION;
  const p = clamp01((t - a) / Math.max(1e-4, b - a));
  return clamp01((k + p) / n);
}

/** Lamp brightness: follows the spring down, with a small filament kick on each tick and a dying flutter at the end. */
function lampLevel(t: number, times: number[], calm: boolean, flicker: number, phase: number): number {
  const lastTick = LAST_TICK * DURATION;
  const gutter = GUTTER_END * DURATION;
  const used = springUsed(t, times);
  const tail = ease.smooth(clamp01((t - lastTick) / Math.max(1e-3, gutter - lastTick)));
  const beat = tickBeat(t, times, calm);
  let lvl = (1 - 0.84 * used) * (1 - tail) * (1 + 0.055 * beat);
  if (!calm) {
    const late = ease.smooth(clamp01((t - 0.58 * DURATION) / (0.22 * DURATION)));
    const flutter = flicker * 0.075 * Math.sin(t * 8.4 + phase) * late;
    lvl += flutter * (1 - tail) * (1 - 0.6 * used);
  }
  return clamp01(lvl);
}

/** Builds the whole lamp once for both the normal play and the calm reduced-motion play. */
function make(fx: Fx<Param>, calm: boolean): void {
  const {
    lampSize, ticks, slowdown, halo, pool, teeth, globe, keyTurns, rays, embers, flicker,
  } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const L = lampSize * k;
  const flat = fx.look.solid > 0;

  const n = Math.max(2, Math.round(ticks));
  const teethCount = Math.max(6, Math.round(teeth));
  const shift = fx.rand.range(-0.02, 0.02);
  const gearPhase = fx.rand.range(0, TAU);
  const keyPhase = fx.rand.range(0, TAU);
  const rayTilt = fx.rand.range(0, TAU);
  const flutterPhase = fx.rand.range(0, TAU);
  const times = tickTimes(n, slowdown, shift);
  // Each tick turns the large gear by one tooth, so the total travel follows the tick count and tooth count.
  const gearTotal = ((n - 1) / teethCount) * TAU;

  const fixturePos: Vec2 = [0, 0.94 * L];
  const fixtureSize = 0.94 * L;
  const globeY = 1.22 * L;

  const show = (u: number): number => {
    const open = ease.outCubic(clamp01(u / OPEN_TIME));
    const close = 1 - ease.in(clamp01((u - CLOSE_START) / (CLOSE_END - CLOSE_START)));
    return open * close;
  };
  const lvlAt = (u: number): number => lampLevel(u * DURATION, times, calm, flicker, flutterPhase);
  const beatAt = (u: number): number => tickBeat(u * DURATION, times, calm);
  const crankCurve = (u: number): number => crankAt(u * DURATION, times, gearTotal, gearPhase, calm);
  const keyCurve = (u: number): number =>
    keyPhase + keyTurns * TAU * (1 - Math.pow(1 - clamp01(u / 0.92), 2.2));
  const ringCurve = (u: number): number => tickRingRadius(u * DURATION, times, calm);

  // 1. Pool of lamplight on the floor around the base.
  fx.shape(lampPool, {
    name: 'pool',
    space: 'ground',
    pos: [0, 0],
    size: [(u: number) => 1.30 * pool * L * show(u), (u: number) => 0.36 * pool * L * show(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0 : 0.5,
    p: { level: lvlAt },
  });

  // 2. Warm halo around the glass globe.
  const haloQuad = 0.80 * halo * L;
  fx.shape(lampHalo, {
    name: 'glow',
    pos: [0, globeY],
    size: (u: number) => haloQuad * show(u),
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    glow: flat ? 0 : 0.75,
    p: { level: lvlAt, pulse: (u: number) => beatAt(u) * 0.8 },
  });

  // 3. The glass globe and its brass frame (both the lamp object).
  fx.shape(lampGlass, {
    name: 'lamp',
    pos: fixturePos,
    size: (u: number) => fixtureSize * show(u),
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    glow: flat ? 0 : 0.25,
    p: { level: lvlAt, globe },
  });
  fx.shape(lampFrame, {
    name: 'lamp',
    pos: fixturePos,
    size: (u: number) => fixtureSize * show(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0 : 0.12,
    p: { level: lvlAt },
  });

  // 4. The clockwork drum, gears and winding key (the clockwork object).
  fx.shape(clockworkDrum, {
    name: 'clockwork',
    pos: fixturePos,
    size: (u: number) => fixtureSize * show(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0 : 0.2,
    p: { crank: crankCurve, key: keyCurve, teeth: teethCount, level: lvlAt },
  });

  // 5. The hot filament heart inside the globe, and the rays it throws.
  const coreQuad = 0.56 * globe * L;
  fx.shape(lampCore, {
    name: 'glow',
    pos: [0, globeY],
    size: (u: number) => coreQuad * show(u),
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0 : 0.85,
    p: { level: lvlAt, pulse: (u: number) => beatAt(u) * 0.8 },
  });
  const rayQuad = 0.95 * halo * L;
  fx.shape(lampRays, {
    name: 'glow',
    pos: [0, globeY],
    size: (u: number) => rayQuad * show(u),
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0 : 0.7,
    p: { level: lvlAt, rays: Math.max(3, Math.round(rays)), tilt: rayTilt },
  });

  // 6. The tick ring around the globe and the spark at the gear mesh, both on the same clock.
  const ringQuad = 0.94 * globe * L;
  const ringWidth = calm ? 0.055 : 0.075;
  fx.shape(tickRing, {
    name: 'ticks',
    pos: [0, globeY],
    size: (u: number) => ringQuad * show(u),
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0 : 0.55,
    p: {
      beat: beatAt,
      radius: ringCurve,
      width: (u: number) => ringWidth * (0.35 + 0.65 * beatAt(u)),
    },
  });
  const sparkPos: Vec2 = [-0.09 * L, 0.25 * L];
  const sparkQuad = 0.24 * L;
  fx.shape(burst, {
    name: 'ticks',
    pos: sparkPos,
    size: (u: number) => {
      const b = beatAt(u);
      return b < 0.06 ? 0 : sparkQuad * (0.35 + 0.65 * b);
    },
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0 : 0.6,
    rot: rayTilt * 0.37,
    p: {
      radius: (u: number) => 0.94 * (0.32 + 0.68 * beatAt(u)),
      spikes: 4,
      sharp: 1.55,
      inner: 0.14,
      jitter: 0.25,
    },
  });

  // 7. Warm motes drifting up through the lamplight while it lasts. Three windows cover the lit span and all die
  //    before the lamp finishes closing. Each has real buoyant gravity, so the game's gravity and wind reach them.
  const moteLife = 0.85;
  const perWindow = Math.max(1, Math.round((embers * fx.intensity * moteLife) / 3));
  for (let w = 0; w < 3; w += 1) {
    fx.sprites({
      name: 'embers',
      sprite: 'mote',
      at: 0.25 + w * moteLife,
      count: perWindow,
      emit: moteLife,
      life: [0.45, moteLife],
      from: { shape: 'disc', r: 0.52 * globe * L, at: [0, globeY] },
      dir: Math.PI / 2,
      spread: 1.7,
      speed: [0.05, 0.16],
      gravity: -0.24,
      drag: 0.9,
      size: [0.045, 0.08],
      sizeOver: keys([0, 0.2], [0.25, 1], [0.78, 0.7], [1, 0]),
      alphaOver: fade(0.16, 0.42),
      wobble: { amp: calm ? 0.03 : 0.08, freq: 0.8 },
      color: ['core', 'primary', 'accent'],
      glow: flat ? 0 : 0.7,
    });
  }

  // 8. A small point light for hosts that light the scene.
  fx.light({
    name: 'glow',
    color: 'primary',
    pos: [0, globeY],
    intensity: (u: number) => lvlAt(u) * 1.5 * fx.intensity,
    radius: 2.2 * L * halo,
  });

  // 9. Audio: one tick per escapement release, slowing and lowering as the spring spends, and a soft final click.
  for (let i = 0; i < n; i += 1) {
    const f = n > 1 ? i / (n - 1) : 0;
    fx.sound('tick', {
      at: times[i] ?? 0,
      volume: 0.34 * (1 - 0.45 * f) * (calm ? 0.82 : 1),
      pitch: 1.22 - 0.5 * f,
    });
  }
  fx.sound('click', { at: GUTTER_END * DURATION - 0.12, volume: 0.12, pitch: 0.62 });
}

export default defineEffect({
  id: 'light.clockwork-lamp-winding-down',
  title: 'Clockwork lamp winding down',
  category: 'light',
  use: 'Place at a brass clockwork lamp as its spring runs down: the escapement ticks slower, the light dims and the filament gutters out.',
  find: {
    en: [
      'clockwork lamp winding down',
      'lamp slowly dimming',
      'clockwork light dying',
      'brass lamp going dark',
      'mechanical lamp slowing',
      'winding down light',
    ],
    zh: ['发条灯逐渐变暗', '黄铜台灯熄灭', '机械灯变暗', '时钟灯熄灭', '发条走完灯灭'],
  },
  events: ['level.complete'],
  timing: 'once',
  duration: DURATION,
  extent: 1.5,
  extentMax: 2.3,
  center: [0, 1.0],
  kind: 'glow',
  objects: ['lamp', 'clockwork'],
  params: {
    lampSize: { default: 1, min: 0.78, max: 1.28, about: 'Size of the brass lamp, its glass globe and its clockwork movement.' },
    ticks: { default: 8, min: 5, max: 12, about: 'Ticks the clockwork counts before it stops; rounded to a whole number.' },
    slowdown: { default: 0.55, min: 0, max: 1, about: 'How sharply the ticks slow: 0 keeps an even beat, 1 stretches the last gap to five times the first.' },
    halo: { default: 1, min: 0.72, max: 1.3, about: 'Reach of the lamp halo and its rays.' },
    pool: { default: 1, min: 0.55, max: 1.35, about: 'Width of the pool of light on the floor.' },
    teeth: { default: 12, min: 8, max: 18, about: 'Teeth on the large brass gear; rounded to a whole number.' },
    globe: { default: 1, min: 0.78, max: 1.3, about: 'Width of the glass globe and the light inside it.' },
    keyTurns: { default: 1.5, min: 0.5, max: 3, about: 'Turns the brass winding key makes as the spring unwinds.' },
    rays: { default: 6, min: 4, max: 10, about: 'Light rays shining from the glass globe; rounded to a whole number.' },
    embers: { default: 10, min: 4, max: 22, about: 'Warm motes drifting up through the lamplight.' },
    flicker: { default: 0.5, min: 0, max: 1, about: 'How much the dying filament flutters; 0 for a steady fade.' },
  },
  variants: {
    gaslight: {
      about: 'A warm amber gaslight with a broad halo and a slow, flickering last breath.',
      colors: ['#ffd27a', '#8a4b16', '#fff2c0'],
      params: { halo: 1.18, globe: 1.12, flicker: 0.85, pool: 1.2, rays: 8 },
    },
    pocketWatch: {
      about: 'A small, neat pocket lamp with a quick escapement and a tight pool of light.',
      colors: ['#9be7ff', '#243c6b', '#f2fbff'],
      params: { lampSize: 0.78, globe: 0.8, ticks: 12, slowdown: 0.35, teeth: 16, pool: 0.62, rays: 4, keyTurns: 2.4 },
    },
    watchmaker: {
      about: 'An oversized shop lamp with a heavy, lazy gear train and a long slow fade.',
      colors: ['#8fe6c8', '#12474a', '#f0fff7'],
      params: { lampSize: 1.26, ticks: 5, slowdown: 0.95, teeth: 18, pool: 1.25, halo: 1.2, globe: 1.08, keyTurns: 0.7 },
    },
    guttering: {
      about: 'A red-hot lamp that spits embers and gutters hard before it goes dark.',
      colors: ['#ff7247', '#5b1e1b', '#ffe1a6'],
      params: { flicker: 1, embers: 22, rays: 10, ticks: 10, slowdown: 0.78, globe: 0.94, pool: 0.88, halo: 0.9 },
      speed: 1.12,
    },
    spirit: {
      about: 'Only the glowing globe, its rays and drifting embers, with the brass housing hidden.',
      objects: false,
      params: { halo: 1.15, pool: 0.85, globe: 1.05, rays: 8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
