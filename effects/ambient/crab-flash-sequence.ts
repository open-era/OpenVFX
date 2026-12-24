import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { shoreCrab, shorePool, wetSand } from '../../shapes/shore-crab-flash.ts';

type Params = 'count' | 'spacing' | 'size' | 'sweep' | 'flash' | 'glow' | 'claw' | 'hop' | 'motes';
type V3 = [number, number, number];

/** Whole loop in seconds: 45 drawings at 15 fps and 36 at 12 fps. */
const DURATION = 3;
/** Quad half-size in effect units for a crab of size 1. */
const CRAB_HALF = 0.6;
/** Vertical position of the feet inside the crab shape's uv, so the feet stand on the floor. */
const FOOT = 0.82;
/** How much a crab swells at the peak of its flash (its feet stay planted). */
const SWELL = 0.045;
/** Pool quad half-width and half-depth in effect units per unit of glow. */
const POOL_W = 0.8;
const POOL_D = 0.56;
/** How far the row recedes toward the viewer per unit of x, so the row crosses the floor diagonally. */
const DEPTH_SLOPE = 0.24;
const CRAB_JIT = { lo: 0.9, hi: 1.08 };
const POOL_JIT = { lo: 0.94, hi: 1.06 };

/** Bright onset, fast decay, all inside one flash window. The calm envelope is gentler and lower. */
const envHot = keys([0, 0], [0.08, 1], [0.28, 0.82], [0.6, 0.36], [0.86, 0.12], [1, 0]);
const envCalm = keys([0, 0], [0.18, 0.6], [0.55, 0.42], [0.85, 0.14], [1, 0]);
/** Wrap a time difference into one period, so every per-crab curve is seamless across the loop boundary. */
const wrap = (x: number, period: number): number => ((x % period) + period) % period;

interface Crab {
  x: number;
  z: number;
  size: number;
  yaw: number;
  pitch: number;
  phase: number;
  claw: number;
  t: number;
  pool: number;
}

/** Shared builder for the full play and the reduced-motion one, so the two never drift apart. */
function sequence(fx: Fx<Params>, calm: boolean): void {
  const { count, spacing, size, sweep, flash, glow, claw, hop, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(3, Math.min(6, Math.round(count)));
  const halfSpan = ((n - 1) / 2) * spacing * k;
  const env = calm ? envCalm : envHot;

  // The flash wave runs from the first crab to the last, one after another, once per period.
  const flashDur = Math.max(0.06 * DURATION, flash * DURATION);
  const sweepSpan = sweep * DURATION;
  const start = 0.055 * DURATION + fx.rand.range(0.01, 0.03) * DURATION;
  const step = sweepSpan / Math.max(1, n - 1);
  const waveStart = start - 0.02 * DURATION;
  const waveSpan = Math.max(0.2, sweepSpan + flashDur);

  // Each crab sits at its own place along the diagonal row in space, with its own size, turn, depth and beat.
  const crabs: Crab[] = [];
  for (let i = 0; i < n; i += 1) {
    const x = (i - (n - 1) / 2) * spacing * k + fx.rand.range(-0.04, 0.04) * k;
    crabs.push({
      x,
      z: -x * DEPTH_SLOPE + fx.rand.range(-0.05, 0.05) * k,
      size: size * k * fx.rand.range(CRAB_JIT.lo, CRAB_JIT.hi),
      yaw: 0.28 + fx.rand.range(-0.14, 0.14),
      pitch: 0.05 + fx.rand.range(-0.025, 0.025),
      phase: fx.rand.angle(),
      claw: fx.rand.range(0.86, 1.16),
      t: start + i * step,
      pool: fx.rand.range(POOL_JIT.lo, POOL_JIT.hi),
    });
  }

  // Periodic flash timing of one crab, as a curve over the layer time u (0..1 across the period).
  const pulseAt = (u: number, t: number): number => {
    const d = wrap(u * DURATION - t, DURATION);
    return d <= flashDur ? env(d / flashDur) : 0;
  };
  const rippleAt = (u: number, t: number): number => {
    const d = wrap(u * DURATION - t, DURATION);
    return d <= flashDur ? d / flashDur : 0;
  };

  // ---- 0. Wet-sand sheen lying on the floor under the whole row, catching the travelling flash as a reflection.
  const wetW = halfSpan + POOL_W * glow * size * k * POOL_JIT.hi + 0.04 * k;
  const wetD = 0.5 * glow * size * k;
  fx.shape(wetSand, {
    name: 'wetSand', space: 'ground', dur: DURATION,
    pos: [0, 0, 0.006],
    size: [wetW, wetD],
    color: 'secondary', color2: 'accent', color3: 'primary',
    glow: 0.24,
    p: {
      wave: (u: number): number => {
        const t = wrap(u * DURATION - waveStart, DURATION);
        return t <= waveSpan ? -1.02 + 2.04 * (t / waveSpan) : 1.04;
      },
      charge: (u: number): number => {
        const t = wrap(u * DURATION - waveStart, DURATION);
        return t <= waveSpan ? 0.3 + 0.7 * Math.sin(Math.PI * clamp01(t / waveSpan)) : 0;
      },
      shimmer: (u: number): number => TAU * u,
    },
    close: { size: (u: number): number => Math.max(0, 1 - u * 1.6) },
  });

  // ---- 1. The ground pools on the floor under each crab, swelling and rippling as that crab flashes.
  // They lie flat on the floor in space (a floor normal), while in 2D they project under the feet at the same x.
  for (const c of crabs) {
    const s = POOL_W * glow * size * k * c.pool;
    fx.shape(shorePool, {
      name: 'sandGlow', dur: DURATION,
      pos: (): V3 => [c.x, 0.014, c.z],
      facing: [0, 1, 0],
      size: [s, s * (POOL_D / POOL_W)],
      color: 'accent', color2: 'core', color3: 'secondary',
      glow: 0.55,
      p: {
        pulse: (u: number): number => pulseAt(u, c.t),
        ripple: (u: number): number => rippleAt(u, c.t),
      },
      close: { size: (u: number): number => Math.max(0, 1 - u * 3) },
    });
  }

  // ---- 2. The crabs themselves: upright cards anchored in world space, each at its own depth along the row,
  // turned slightly toward the next crab where the flash wave is heading.
  for (const c of crabs) {
    const face: V3 = [Math.sin(c.yaw), c.pitch, Math.cos(c.yaw)];
    const half = (u: number): number => CRAB_HALF * c.size * (1 + SWELL * pulseAt(u, c.t));
    fx.shape(shoreCrab, {
      name: 'crabs', dur: DURATION, facing: face,
      pos: (u: number): V3 => {
        const pu = pulseAt(u, c.t);
        return [c.x, FOOT * half(u) + hop * c.size * pu * (calm ? 0.35 : 1), c.z];
      },
      size: (u: number): number => half(u),
      color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0.34,
      p: {
        pulse: (u: number): number => pulseAt(u, c.t),
        claw: (u: number): number => claw * c.claw * (0.32 + 0.08 * Math.sin(TAU * u + c.phase) + (calm ? 0.3 : 0.62) * pulseAt(u, c.t)),
        beat: (u: number): number => TAU * u + c.phase,
      },
      close: { size: (u: number): number => Math.max(0, 1 - u * 3) },
    });
  }

  // ---- 3. A brief light at each crab, timed to its flash, brightening the wet floor and its neighbours.
  for (const c of crabs) {
    fx.light({
      name: 'flash', dur: DURATION,
      color: 'accent',
      pos: [c.x, 0.52 * c.size, c.z],
      radius: 1.05 * glow * c.size,
      intensity: (u: number): number => pulseAt(u, c.t) * (calm ? 0.55 : 1.25),
    });
  }

  // ---- 4. Bioluminescent motes drifting in the air across the row, in front of and behind the crabs.
  fx.field({
    name: 'motes', sprite: 'mote', dur: DURATION,
    rate: motes * fx.intensity,
    life: [0.3, 0.6],
    from3d: {
      shape: 'box', at: [0, 0.6 * k, 0],
      w: 2 * halfSpan + 0.8 * size * glow * k + 0.4 * k, h: 0.9 * k, d: 2 * halfSpan * DEPTH_SLOPE + 0.8 * size * glow * k + 0.4 * k,
    },
    speed: [0.02, 0.12], gravity: -0.35, gravityZ: 0.05, drag: 0.6,
    flow: { strength: calm ? 0.05 : 0.14, scale: 0.8, scroll: 0.5, z: 0.1 },
    size: [0.035 * k, 0.075 * k],
    sizeOver: keys([0, 0.45], [0.25, 1], [0.78, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.18, 1], [0.74, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.85,
    close: { size: (u: number): number => Math.max(0, 1 - u * 2.2), alpha: (u: number): number => Math.max(0, 1 - u * 1.8) },
  });

  // A soft tidal hush, and one small pop at each crab on the first pass of the wave.
  fx.sound('bubble', { loop: true, volume: 0.1, pitch: 1.06 });
  for (let i = 0; i < crabs.length; i += 1) {
    const c = crabs[i]!;
    fx.sound('pop', { at: c.t + 0.02, pitch: 0.8 * 2 ** (i / 7), volume: 0.3 });
  }
}

export default defineEffect({
  id: 'ambient.crab-flash-sequence',
  title: 'Crabs flashing one after another',
  category: 'ambient',
  use: 'Play along a row of bioluminescent shore crabs at dusk so each one flashes in turn as a signal runs down the line.',
  find: {
    en: ['crabs flashing one after another', 'crabs flashing in sequence', 'bioluminescent crabs signal wave', 'glowing shore crabs flashing in turn', 'crab row flash cascade'],
    zh: ['螃蟹依次闪光', '发光螃蟹一个接一个闪', '螃蟹信号波闪光', '岸边螃蟹轮流发光'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: DURATION,
  release: 0.6,
  center: [0, 0.35],
  extent: 2.8,
  extentMax: 4.2,
  kind: 'lamprow',
  objects: ['crabs'],
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of crabs in the row, rounded to a whole number.' },
    spacing: { default: 1.2, min: 0.95, max: 1.3, about: 'Distance between adjacent crabs along the row.' },
    size: { default: 1.05, min: 0.82, max: 1.2, about: 'Size of each crab and its pincers relative to the usual.' },
    sweep: { default: 0.54, min: 0.34, max: 0.62, about: 'Share of the period the flash takes to cross from the first crab to the last.' },
    flash: { default: 0.17, min: 0.09, max: 0.22, about: 'Share of the period one crab stays lit before it fades.' },
    glow: { default: 1, min: 0.6, max: 1.4, about: 'Reach of each flash halo, ground pool and ripple.' },
    claw: { default: 1, min: 0.4, max: 1.4, about: 'How high and wide each crab holds its pincers.' },
    hop: { default: 0.06, min: 0.02, max: 0.13, about: 'How far each crab lifts off the sand as its flash peaks.' },
    motes: { default: 26, min: 8, max: 50, about: 'Glowing motes drifting in the air around the row, per second.' },
  },
  variants: {
    duskReef: {
      about: 'Pale moonlit blue crabs flash slowly in a wide row across a phosphorescent reef.',
      colors: ['#a6d8ff', '#3a5f9e', '#ffe49a', '#ffffff'],
      speed: 0.85,
      params: { spacing: 1.26, glow: 1.2, sweep: 0.58, flash: 0.2 },
    },
    rapidSignal: {
      about: 'Many small amber crabs pass a fast signal along the shore in double time.',
      colors: ['#ffb347', '#c04a1c', '#fff0a0'],
      speed: 1.3,
      params: { count: 5, spacing: 0.95, size: 0.84, sweep: 0.36, flash: 0.1, glow: 0.8, claw: 0.7 },
    },
    tidalGiants: {
      about: 'Three huge blue-green crabs on a wet flat pulse with slow, broad halos.',
      colors: ['#5ff2c8', '#1c6f7a', '#ffdf6b'],
      speed: 0.8,
      params: { count: 3, spacing: 1.3, size: 1.2, sweep: 0.5, flash: 0.21, glow: 1.35, claw: 1.3, hop: 0.1 },
    },
    crimsonSignal: {
      about: 'A tight row of crimson shore crabs flickers a quick warning flash with tight bright glows.',
      colors: ['#ff5d5d', '#7d1d3f', '#ffd36e'],
      speed: 1.12,
      params: { spacing: 1.06, size: 0.96, sweep: 0.42, flash: 0.12, glow: 0.9, motes: 34 },
    },
  },
  build(fx) {
    sequence(fx, false);
  },
  reduced(fx) {
    sequence(fx, true);
  },
});
