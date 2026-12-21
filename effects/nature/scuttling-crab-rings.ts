import { TAU, defineEffect, fade, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { crabRing, glowCrab } from '../../shapes/scuttling-crab-rings.ts';

type Params = 'count' | 'span' | 'size' | 'steps' | 'ring' | 'ringWidth' | 'beads' | 'sand' | 'motes';

/** Whole loop in seconds: 40 drawings at 15 fps and 32 at 12 fps, and every particle life divides it. */
const DURATION = 8 / 3;
/** Quad half-size of a crab at size 1, in effect units. */
const CRAB = 0.736;
/** Quad half-size of a ring at ring 1, in effect units (the drawn ring is 0.64 of it). */
const RING = 0.975;

/** Sideways darting wave: quick darts with brief pauses, repeating every 2π. */
const wave = (theta: number): number =>
  Math.sin(theta) + 0.22 * Math.sin(2 * theta + 0.7) + 0.08 * Math.sin(3 * theta - 0.4);

interface Walker {
  base: number;
  amp: number;
  phase: number;
  size: number;
  ring: number;
  gaitPhase: number;
  ringPhase: number;
}

/** Shared builder for the full play and the reduced-motion one, so the two never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(2, Math.min(4, Math.round(p.count)));
  const steps = Math.max(1, Math.min(6, Math.round(p.steps)));
  const beads = Math.max(3, Math.min(16, Math.round(p.beads)));
  const span = p.span;
  const ringWidth = 0.07 * p.ringWidth;
  const calmAmp = calm ? 0.32 : 1;
  const walkers: Walker[] = [];
  for (let i = 0; i < n; i += 1) {
    const lane = n > 1 ? (i / (n - 1) - 0.5) * 2 : 0;
    walkers.push({
      base: (lane * span * 0.85 + fx.rand.range(-0.08, 0.08) * span) * k,
      amp: span * fx.rand.range(0.20, 0.32) * (i % 2 === 0 ? 1 : -1) * calmAmp * k,
      phase: fx.rand.angle(),
      size: CRAB * p.size * fx.rand.range(0.86, 1.14) * k,
      ring: RING * p.ring * fx.rand.range(0.9, 1.08) * k,
      gaitPhase: fx.rand.angle(),
      ringPhase: fx.rand.angle(),
    });
  }
  const xAt = (w: Walker, u: number): number => w.base + w.amp * wave(TAU * u + w.phase);
  const shut = {
    size: (u: number): number => Math.max(0, 1 - u * 2.4) ** 2,
    alpha: (u: number): number => Math.max(0, 1 - u * 1.8),
  };

  // 1. Contact shadows on the floor under each crab. 2. The luminous ring that tracks it as it scuttles.
  for (const w of walkers) {
    fx.shape(disc, {
      name: 'shadows', space: 'ground',
      pos: (u) => [xAt(w, u), 0],
      size: [(u) => w.size * 0.94 * (0.92 + 0.05 * Math.sin(TAU * 2 * u + w.ringPhase)), w.size * 0.32],
      color: 'dark', color2: 'dark', glow: 0, alpha: 0.42,
      p: { radius: 0.92, hole: -0.1, bloom: 0 },
      close: shut,
    });
    fx.shape(crabRing, {
      name: 'rings', space: 'ground',
      pos: (u) => [xAt(w, u), 0],
      size: (u) => w.ring * (0.94 + 0.06 * Math.sin(TAU * 2 * u + w.ringPhase)),
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.62,
      p: {
        radius: 0.64, width: ringWidth, beads,
        phase: (u) => w.ringPhase + TAU * u,
        pulse: (u) => 0.5 + 0.5 * Math.sin(TAU * 2 * u + w.gaitPhase),
      },
      close: shut,
    });
  }

  // 3. The drawn crabs themselves: upright above the floor, planted on their rings, scuttling sideways.
  for (const w of walkers) {
    fx.shape(glowCrab, {
      name: 'crabs',
      pos: (u) => [xAt(w, u), w.size * 0.672],
      size: w.size,
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.55,
      p: { shell: 0.8, gait: (u) => w.gaitPhase + TAU * steps * u, pinch: 1 },
      close: shut,
    });
  }

  // 4. Sand kicked up by the scuttling legs, spread through the sand in three dimensions.
  fx.field({
    name: 'sand', sprite: 'mote', rate: p.sand * fx.intensity,
    life: [DURATION / 8, DURATION / 4],
    from3d: { shape: 'box', at: [0, 0.1 * k, 0], w: (span * 1.7 + 0.5) * k, h: 0.08 * k, d: 0.52 * k },
    dir: Math.PI / 2, spread: 1.55, tilt: 0.28,
    speed: [0.35 * (calm ? 0.6 : 1), 1.15 * (calm ? 0.6 : 1)],
    gravity: 3.0, gravityZ: -0.35, drag: 1.6,
    size: [0.03 * k, 0.062 * k], aspect: [1, 2.2], rot: 'velocity', spin: [-5, 5],
    sizeOver: fall(0.45), alphaOver: fade(0.08, 0.45),
    color: ['core', 'primary', 'accent'], glow: 0.35,
    close: { size: (u) => Math.max(0, 1 - u * 2.2), alpha: (u) => Math.max(0, 1 - u * 1.8) },
  });

  // 5. Glowing plankton motes drifting around the crabs, in front and behind them.
  fx.field({
    name: 'motes', sprite: 'mote', rate: p.motes * fx.intensity,
    life: [DURATION / 4, DURATION / 2],
    from3d: { shape: 'box', at: [0, 0.85 * k, 0], w: (span * 1.5 + 1.1) * k, h: 1.35 * k, d: 1.0 * k },
    speed: [0.05, 0.22], gravity: -0.18, drag: 0.35,
    flow: { strength: calm ? 0.06 : 0.18, scale: 0.9, scroll: 0.5, z: 0.12 },
    size: [0.045 * k, 0.1 * k], spin: [-1.2, 1.2],
    sizeOver: keys([0, 0.55], [0.22, 1], [0.8, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 1], [0.76, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.82,
    close: { size: (u) => Math.max(0, 1 - u * 2.2), alpha: (u) => Math.max(0, 1 - u * 1.8) },
  });

  // Soft underwater hush and the faint shimmer of the glowing rings.
  fx.sound('bubble', { loop: true, volume: 0.16, pitch: 1.08 });
  fx.sound('shimmer', { loop: true, volume: 0.11, pitch: 1.22 });
}

export default defineEffect({
  id: 'nature.scuttling-crab-rings',
  title: 'Scuttling crabs with glowing rings',
  category: 'nature',
  use: 'Play around a patch of sand or seabed when a group of glowing crabs scuttles side to side with a luminous ring tracking each one.',
  find: {
    en: [
      'scuttling crabs with glowing rings',
      'glowing crabs scuttling with tracking rings',
      'crabs trailing luminous rings',
      'bioluminescent crabs with light rings',
      'sideways crabs with glowing ring path',
      'crab scuttle glow rings',
    ],
    zh: ['横行的螃蟹带着发光圆环', '发光螃蟹与追踪光环', '螃蟹横行留下光环', '发光蟹群与地面光环', '螃蟹爬行发光圆环'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: DURATION,
  release: 0.5,
  extent: 2.62,
  extentMax: 3.55,
  kind: 'flock',
  objects: ['crabs'],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of glowing crabs scuttling side by side, rounded to a whole number.' },
    span: { default: 1.25, min: 0.75, max: 1.6, about: 'Half-width of the stretch of sand the crabs scuttle across.' },
    size: { default: 1, min: 0.7, max: 1.35, about: 'Size of each drawn crab relative to the usual.' },
    steps: { default: 3, min: 1, max: 6, about: 'Leg beats per scuttle cycle, rounded to a whole number.' },
    ring: { default: 1, min: 0.7, max: 1.5, about: 'Radius of the glowing ring that tracks each crab.' },
    ringWidth: { default: 1, min: 0.65, max: 1.6, about: 'Thickness of the luminous ring and its chasing beads.' },
    beads: { default: 9, min: 4, max: 14, about: 'Number of bright beads chasing around each ring, rounded to a whole number.' },
    sand: { default: 18, min: 6, max: 34, about: 'Sand grains kicked up per second by the scuttling legs.' },
    motes: { default: 12, min: 4, max: 24, about: 'Glowing plankton motes drifting per second around the crabs.' },
  },
  variants: {
    hatchlings: {
      about: 'Four tiny young crabs skitter quickly inside small bright rings, kicking up a thick spray of sand.',
      colors: ['#8fe9ff', '#e9fbff', '#2f8cff'],
      speed: 1.25,
      params: { count: 4, span: 1.15, size: 0.72, steps: 6, ring: 0.76, ringWidth: 0.8, beads: 12, sand: 30, motes: 10 },
    },
    lunar: {
      about: 'Two large pale crabs plod slowly inside wide calm rings under moonlight, with fewer motes of plankton.',
      colors: ['#b9d7ff', '#ffffff', '#5c6cff'],
      speed: 0.82,
      params: { count: 2, span: 1.05, size: 1.3, steps: 2, ring: 1.42, ringWidth: 1.3, beads: 6, sand: 10, motes: 18 },
    },
    rave: {
      about: 'Fast neon rings flash with many bright beads while the crabs dart through thick glowing plankton.',
      colors: ['#ff2d95', '#fff36b', '#7a00ff'],
      speed: 1.15,
      params: { count: 4, span: 1.45, size: 0.95, steps: 5, ring: 1.05, ringWidth: 1.45, beads: 14, sand: 16, motes: 24 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
