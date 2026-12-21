import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';

/** Seconds the gust takes to carve the ripples and the hail settles. */
const DURATION = 3;
/** Half the distance between the outermost ridge crests, along the wind. */
const HALF_SPAN = 1.68;
/** The wind streamers sweep between these x bounds, over a visible comet length. */
const X_MIN = -1.25;
const X_MAX = 1.25;
const COMET = 1.9;
const LANE_Y = 0.18;
const LANE_AMP = 0.2;
/** When the gust first arrives, and how long its front takes to cross the ridges at windSpeed 1. */
const T0 = 0.12;
const SWEEP = 1.2;
/** Seconds a ridge takes to pile up once the gust reaches it, and the shared dissolve at the end. */
const GROW = 0.26;
const T_OUT = 0.46;
/** Downward pull on bouncing hailstones (units/s²) and the height of a default saltation hop. */
const GRAV = 9;
const HOP = 0.62;

type Params = 'bands' | 'windSpeed' | 'ridgeLength' | 'bend' | 'grainSize' | 'stones' | 'hops' | 'spray' | 'saltation';

/** Full and reduced-motion builders share this; `calm` softens the gust, the hops and the spin. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { bands, windSpeed, ridgeLength, bend, grainSize, stones, hops, spray, saltation } = fx.p;
  const B = Math.max(2, Math.round(bands));
  const L = ridgeLength;
  const halfL = L / 2;
  const ws = windSpeed * (calm ? 0.75 : 1);
  const sweep = SWEEP / ws;
  const phase = fx.rand.range(0, TAU);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  const tAt = (k: number): number => T0 + (B > 1 ? (k * sweep) / (B - 1) : 0);
  const closeAt = (t: number): number => 1 - ease.smooth(clamp01((t - (DURATION - T_OUT)) / (T_OUT - 0.08)));

  // Each ridge is an arc on the ground, bowed downwind (+x) by `bend`, so the crests read as wind ripples.
  const xs: number[] = [];
  const rad: number[] = [];
  const a0s: number[] = [];
  const a1s: number[] = [];
  const cxs: number[] = [];
  for (let k = 0; k < B; k++) {
    const xk = B > 1 ? -HALF_SPAN + (k * 2 * HALF_SPAN) / (B - 1) : 0;
    const bow = bend * (0.84 + 0.16 * Math.cos(k * 1.9 + phase));
    const b = Math.max(0.02, Math.abs(bow));
    const R = (halfL * halfL + b * b) / (2 * b);
    const a1 = Math.asin(Math.min(0.995, halfL / R));
    const cx = xk - Math.sign(bow) * R * Math.cos(a1);
    xs.push(xk);
    rad.push(R);
    cxs.push(cx);
    a0s.push(bow > 0 ? -a1 : Math.PI - a1);
    a1s.push(bow > 0 ? a1 : Math.PI + a1);
  }

  // ---- 1. The sculpted ridges: beaded piles of settled hailstones lying on the ground, one per arc.
  const M = Math.max(8, Math.round((stones * L) / 17));
  for (let k = 0; k < B; k++) {
    const tk = tAt(k);
    const dur = DURATION - tk;
    const time = (u: number): number => tk + u * dur;
    const paint: Role[] = [];
    for (let i = 0; i < M; i++) {
      paint.push('secondary');
      const f = Math.abs((i + 0.5) / M - 0.5);
      paint.push(f < 0.13 ? 'core' : f < 0.3 ? 'accent' : 'primary');
    }
    paint.push('secondary');
    fx.ribbon({
      name: 'ridges', space: 'ground', at: tk, dur, segments: M * 3,
      path: (s) => {
        const a = (a0s[k] ?? 0) + s * ((a1s[k] ?? 0) - (a0s[k] ?? 0));
        const R = rad[k] ?? 1;
        return [(cxs[k] ?? 0) + R * Math.cos(a), R * Math.sin(a)];
      },
      head: (u) => (closeAt(time(u)) <= 0.0001 ? 0 : 1),
      tail: () => 0,
      width: (u) => {
        const t = time(u);
        const rise = ease.outCubic(clamp01((t - tk) / 0.34));
        return 0.36 * rise * closeAt(t) * (0.94 + 0.06 * Math.sin(t * 5 + k));
      },
      taper: (s) => {
        const bump = 0.36 + 0.64 * Math.pow(Math.abs(Math.sin(Math.PI * M * s)), 0.75);
        const round = Math.pow(Math.sin(Math.PI * s), 0.35);
        return bump * round * (0.86 + 0.14 * Math.sin(s * 9 + k * 2.3 + phase));
      },
      color: paint, alpha: flat ? 1 : 0.9, glow: soft ? 0.2 : 0.1,
    });
  }

  // ---- 2. Larger hailstones that bounce up off each crest as the gust strikes, then fall back into the pile.
  const hopPeak = HOP * saltation * (calm ? 0.55 : 1);
  const lift = Math.sqrt(2 * GRAV * hopPeak);
  const hopDur = (2 * lift) / GRAV;
  const per = Math.max(2, Math.floor(hops / B));
  const hopCount = Math.max(1, Math.round(per * fx.intensity));
  for (let k = 0; k < B; k++) {
    fx.mesh({
      name: 'skips', geometry: 'chunks', at: tAt(k) + 0.04, dur: hopDur, count: hopCount,
      pos: [xs[k] ?? 0, 0, 0.06], radius: 0.26,
      size: (u) => grainSize * 1.25 * ease.outCubic(clamp01(u / 0.1)) * (1 - ease.smooth(clamp01((u - 0.86) / 0.14))),
      speed: 0.14, lift, gravity: GRAV, drag: 0.8, spin: calm ? 2.5 : 6.5,
      variation: 0.55,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.14,
      fallback: 'none',
    });
  }

  // ---- 3. Fine hail chips the wind skips across the whole field (3D box volume, hopping and falling back to ground).
  const emit = Math.min(1.5, sweep + 0.3);
  fx.field({
    name: 'spray', sprite: 'shard', space: 'ground', at: 0.12, emit,
    count: Math.max(4, Math.round(spray * fx.intensity)), life: [0.28, 0.5],
    from: { shape: 'box', w: 2.4, h: L * 0.82, at: [0, 0] },
    from3d: { shape: 'box', w: 2.4, h: L * 0.82, d: 0.1, at: [0, 0, 0.06] },
    dir: 0.12, spread: 0.5, speed: [0.8, 1.9], drag: 1.2, tilt: 0.7, gravityZ: -6.5, dragZ: 1.4,
    size: [grainSize * 0.55, grainSize * 1.05],
    sizeOver: keys([0, 0.35], [0.16, 1], [0.7, 0.92], [1, 0.4]),
    aspect: [0.8, 1.2], rot: [0, TAU], spin: [-3, 3],
    color: ['primary', 'accent', 'secondary'],
    alphaOver: fade(0.06, 0.5), glow: soft ? 0.4 : 0.15,
    flow: { strength: 0.22, scale: 0.55, scroll: 1.4, z: 0.12 },
  });

  // ---- 4. The gust itself: three sinuous comets sweeping across the field together ahead of the ridges.
  const gustPaint: Role[] = ['secondary', 'primary', 'core', 'accent', 'core', 'primary', 'secondary'];
  const gStart = 0.04;
  const gSpan = 1.35 / ws;
  const gEnv = (t: number): number =>
    ease.smooth(clamp01((t - gStart + 0.03) / 0.14)) * (1 - ease.smooth(clamp01((t - (gStart + gSpan)) / 0.22)));
  fx.ribbon({
    name: 'gust', space: 'ground', dur: DURATION, segments: 60,
    path: (s, u) => {
      const fi = Math.min(3 - 1e-6, Math.max(0, s * 3));
      const lane = Math.floor(fi);
      const sc = fi - lane;
      const tau = ease.smooth(clamp01((u * DURATION - gStart) / gSpan));
      const xc = X_MIN + (X_MAX - X_MIN) * tau;
      const x = xc + (sc - 0.5) * COMET;
      const y = (lane - 1) * LANE_Y * L + LANE_AMP * L * Math.sin(x * 2.0 + lane * 2.1 + phase) +
        0.3 * LANE_AMP * L * Math.sin(x * 3.7 - phase * 1.3 + lane);
      return [x, y];
    },
    head: (u) => (gEnv(u * DURATION) <= 0.0001 ? 0 : 1),
    tail: () => 0,
    width: (u) => {
      const t = u * DURATION;
      return 0.17 * gEnv(t) * (0.74 + 0.26 * Math.sin(t * 5.1 + phase));
    },
    taper: (s) => {
      const fi = Math.min(3 - 1e-6, Math.max(0, s * 3));
      const lane = Math.floor(fi);
      const sc = fi - lane;
      const win = ease.smooth(clamp01((sc - 0.05) / 0.1)) * ease.smooth(clamp01((0.95 - sc) / 0.1));
      return win * Math.pow(Math.sin(Math.PI * sc), 0.55);
    },
    color: gustPaint, alpha: flat ? 1 : 0.85, glow: 0.35,
  });

  fx.sound('wind', { volume: 0.42, pitch: calm ? 0.82 : 0.92 });
  fx.sound('hiss', { at: 0.35, volume: 0.2, pitch: 1.15 });
}

export default defineEffect({
  id: 'weather.wind-hail-ripples',
  title: 'Wind-sculpted hail ripples',
  category: 'weather',
  use: 'Place on open hail-covered ground when a gust sweeps across and sculpts settled hailstones into rippled ridges.',
  find: {
    en: [
      'wind sculpted ripples in hail',
      'gust forming rippled ridges of hailstones',
      'wind ripples in hail',
      'hailstone ripple marks',
      'wind carving hail drifts',
    ],
    zh: ['风在冰雹中刻出波纹', '冰雹波纹', '风扫冰雹成脊', '冰雹涟漪'],
  },
  events: ['spawn'],
  timing: 'once', duration: DURATION, extent: 2.35, extentMax: 2.45,
  kind: 'grains', objects: [], elemental: true,
  params: {
    bands: { default: 4, min: 3, max: 5, about: 'Number of ripple ridges carved across the ground.' },
    windSpeed: { default: 1, min: 0.7, max: 1.35, about: 'How fast the gust sweeps across the hail.' },
    ridgeLength: { default: 3, min: 2.2, max: 3.8, about: 'Length of each ridge across the wind.' },
    bend: { default: 0.2, min: 0.06, max: 0.32, about: 'How far each ridge bows along the wind.' },
    grainSize: { default: 0.085, min: 0.05, max: 0.115, about: 'Size of a typical hailstone.' },
    stones: { default: 100, min: 50, max: 110, about: 'How many settled hailstones are piled along each ridge.' },
    hops: { default: 24, min: 10, max: 30, about: 'Larger hailstones that bounce up as the gust strikes.' },
    spray: { default: 90, min: 30, max: 110, about: 'Fine hail chips kicked along the ground by the wind.' },
    saltation: { default: 1, min: 0.55, max: 1.45, about: 'Height of the bouncing hailstones.' },
  },
  variants: {
    squall: {
      about: 'A quick hard gust whips big hailstones into five tight narrow ridges.',
      colors: ['#d9f2ff', '#6fa8dc', '#ffffff', '#bde6ff'],
      params: { windSpeed: 1.3, bend: 0.1, grainSize: 0.105, ridgeLength: 2.5, saltation: 1.3, bands: 5 },
    },
    drift: {
      about: 'A gentle slow wind rolls fine hail into three broad low ripples.',
      params: { windSpeed: 0.78, bend: 0.3, grainSize: 0.055, bands: 3, stones: 70, saltation: 0.65 },
      speed: 0.9,
    },
    deepDrifts: {
      about: 'A deep bank of five ridges pounds down under heavy bouncing stones.',
      colors: ['#b8d8ff', '#4d6fb8', '#f4fbff', '#8fc7ff'],
      params: { bands: 5, stones: 110, grainSize: 0.1, saltation: 1.4, spray: 110 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
