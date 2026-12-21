import { clamp01, defineEffect, ease, fade, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { rainStairs, stairClimber } from '../../shapes/luminous-stair-climb.ts';

type Param = 'steps' | 'run' | 'rise' | 'rate' | 'updraft' | 'dropSize' | 'hop' | 'drift';

const D = 3.3;
// The climber shape works in q = uv * 1.25, leaving room for its soft halo inside the quad.
const FIG_W = 0.45;
const FIG_H = 0.75;
/** Feet sit at uv.y = -0.688 inside the climber's quad (q.y = -0.86 in the shape). */
const FIG_FOOT = 0.688;
/** Depth of the solid staircase block in effect units; its front face sits at +DEPTH/2 toward the viewer. */
const DEPTH = 0.62;
const FRONT = DEPTH / 2;
/** Small chamfer on the solid block's edges, in effect units. */
const BEVEL = 0.014;

type StairSolid = { kind: 'extrude'; outline: readonly (readonly [number, number])[]; depth: number; bevel: number };
const solids = new Map<string, StairSolid>();

/** Closed staircase outline in effect units (right, up): floor corners up the treads and risers to the top step. */
function stairOutline(n: number, runK: number, riseK: number): readonly (readonly [number, number])[] {
  const W = n * runK, H = n * riseK;
  const pts: [number, number][] = [[-W / 2, 0], [W / 2, 0], [W / 2, H]];
  for (let i = n - 1; i >= 1; i--) {
    pts.push([-W / 2 + i * runK, (i + 1) * riseK]);
    pts.push([-W / 2 + i * runK, i * riseK]);
  }
  pts.push([-W / 2, riseK]);
  return pts;
}

function smooth(x: number): number {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

/** Full and reduced-motion builds of the same climb, so the two cannot drift apart. */
function climb(fx: Fx<Param>, calm: boolean): void {
  const { steps, run, rise, rate, updraft, dropSize, hop, drift } = fx.p as Record<Param, number>;
  const n = Math.max(2, Math.round(steps));
  const k = Math.sqrt(fx.intensity);
  const runK = run * k;
  const riseK = rise * k;
  const W = n * runK;
  const H = n * riseK;
  // The climber reaches the top step at CLIMB, then the rain lifts it off the step and it fades into the light.
  const CLIMB = D * 0.72;
  const gap = CLIMB / (n - 1);
  const hopFrac = 0.62;
  const liftH = (0.4 + 0.4 * hop) * k;
  const xStep = (i: number): number => -W / 2 + (i + 0.5) * runK;
  const yStep = (i: number): number => (i + 1) * riseK;
  const xTop = xStep(n - 1);
  const yTop = yStep(n - 1);
  // The solid staircase stands on the floor with the drawn face on its front; it exists while the drawn face is
  // fully built and before the erase front starts, so its silhouette is never seen past the face in a 2D view.
  const key = `${n}|${runK.toFixed(5)}|${riseK.toFixed(5)}`;
  let solid = solids.get(key);
  if (!solid) {
    solid = { kind: 'extrude', outline: stairOutline(n, runK, riseK), depth: DEPTH, bevel: BEVEL };
    solids.set(key, solid);
  }
  const tBuilt = 0.42 * (1 - Math.cbrt(1 - (n - 0.04) / (n + 0.6)));
  const tErase = CLIMB + 0.1;

  // Climb pose at layer time u: where the figure stands, how its legs stride and how high it reaches.
  const pose = (u: number) => {
    const t = u * D;
    const p = Math.min(n - 1, Math.max(0, (t / CLIMB) * (n - 1)));
    let i = Math.min(n - 2, Math.floor(p));
    let f = p - i;
    if (p >= n - 1) { i = n - 2; f = 1; }
    const hopWindow = calm ? 1 : hopFrac;
    const raw = clamp01((f - (1 - hopWindow)) / hopWindow);
    const e = smooth(raw);
    const arc = calm ? 0 : Math.sin(Math.PI * raw);
    let x = xStep(i) + (xStep(i + 1) - xStep(i)) * e;
    let y = yStep(i) + (yStep(i + 1) - yStep(i)) * e + (calm ? 0 : hop * k * arc);
    let stride = calm ? 0.22 * Math.sin(Math.PI * e) : arc;
    let reach = calm ? 0.42 + 0.14 * Math.sin(Math.PI * e) : 0.24 + 0.62 * arc;
    if (t > CLIMB) {
      const a = clamp01((t - CLIMB) / (D - CLIMB));
      const lift = smooth(a);
      x = xTop;
      y = yTop + liftH * lift;
      reach = 0.84 + 0.16 * lift;
      stride = 0.2 * (1 - lift);
    }
    return { x, y, stride, reach };
  };
  const figAlpha = (u: number): number => {
    const t = u * D;
    const inn = smooth(clamp01(t / 0.14));
    const out = 1 - smooth(clamp01((t - (CLIMB + 0.22)) / (D - CLIMB - 0.3)));
    return inn * out;
  };
  const figCape = (u: number): number => clamp01(0.42 + 0.36 * Math.sin(u * 18));

  // The solid staircase block: extruded steps standing on the floor, with its front face carrying the drawn flight.
  fx.mesh({
    name: 'stairs', geometry: solid, pos: [0, 0, 0], size: 1, count: 1, variation: 0,
    rot: 0, tilt: 0, spin: 0, speed: 0, lift: 0, gravity: 0, drag: 0, dur: D,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.18,
    alpha: u => {
      const t = u * D;
      return smooth(clamp01((t - tBuilt) / 0.03)) * (1 - smooth(clamp01((t - (tErase - 0.09)) / 0.08)));
    },
    fallback: 'none',
  });

  // The staircase face: one quad over the whole flight, stood on the solid's front face; built in from the foot
  // and erased behind the climber.
  const pad = 0.14 + 0.42 * fx.look.edge;
  fx.shape(rainStairs, {
    name: 'stairs', dur: D,
    pos: [0, H / 2, FRONT + 0.012], facing: 'upright',
    size: [W / 2 + pad, H / 2 + pad],
    color: 'secondary', color2: 'primary', color3: 'accent',
    // The shader erases the stairs by the time erase ends; this only clears the layer's own alpha after that.
    alpha: u => 1 - smooth(clamp01((u * D - (D - 0.17)) / 0.15)), glow: 0,
    p: {
      steps: n, run: runK, rise: riseK,
      lit: u => Math.min(n, 1 + clamp01((u * D) / CLIMB) * (n - 1)),
      built: u => ease.outCubic(clamp01((u * D) / 0.42)),
      erased: u => smooth(clamp01((u * D - (CLIMB + 0.1)) / (D - CLIMB - 0.28))),
    },
  });

  // The climber.
  fx.shape(stairClimber, {
    name: 'climber', dur: D,
    pos: u => { const p = pose(u); return [p.x, p.y + FIG_FOOT * FIG_H * k, FRONT + 0.07] as const; },
    facing: 'upright',
    size: [FIG_W * k, FIG_H * k],
    color: 'primary', color2: 'core', color3: 'accent',
    alpha: figAlpha, glow: 0.55,
    p: { stride: u => pose(u).stride, reach: u => pose(u).reach, cape: figCape },
  });

  // Glowing rings opening flat on each tread as the climber arrives.
  const ringAt = (i: number, at: number, r: number, dur: number): void => {
    fx.shape(ring, {
      name: 'stepRings', at, dur,
      pos: [xStep(i), yStep(i) + 0.04 * k, 0], facing: 'floor',
      size: [r * k, r * k * 0.42],
      color: 'accent', color2: 'core', glow: 0.55,
      alpha: u => 1 - smooth(u),
      p: { radius: ramp(0.16, 0.86, ease.outCubic), width: ramp(0.36, 0.07, ease.out), bloom: 0 },
    });
  };
  ringAt(0, 0.07, 0.3, 0.4);
  for (let i = 1; i < n - 1; i++) ringAt(i, i * gap, 0.34, 0.44);

  // Luminous rain falling over the flight; drops vanish where they meet the steps or the ground.
  const dropK = dropSize * k;
  const rainTop = H + 1.05 * k;
  const rainSpan = W + 0.8 * k;
  const rainLife = [0.44, 0.64] as const;
  const rainEmit = Math.max(0.25, D - 0.12 - rainLife[1]);
  const stepTop = (x: number): number => {
    const j = Math.floor((x + W / 2) / runK);
    if (j < 0 || j >= n) return 0;
    return (j + 1) * riseK;
  };
  fx.sprites({
    name: 'rainfall', sprite: 'spark', rate: rate * fx.intensity, at: 0.02, dur: rainEmit,
    life: rainLife,
    from: { shape: 'box', w: rainSpan, h: 0.3 * k, at: [0, rainTop] },
    dir: -Math.PI / 2, spread: 0.1, speed: [0.8 * k, 2.6 * k],
    gravity: 13 * k,
    size: [dropK * 0.55, dropK], aspect: [2.4, 4.4], rot: 'velocity',
    color: ['core', 'primary', 'secondary'],
    alphaOver: fade(0.08, 0.22), glow: 0.8,
    depthOffset: p => (p.r[3] - 0.5) * DEPTH,
    each: p => { if (p.y <= stepTop(p.x) + 0.02) p.alpha = 0; },
  });

  // Buoyant glowing motes rising out of the steps around the climber: the rain lifting it upward.
  const liftLife = [0.55, 0.88] as const;
  const liftEmit = Math.max(0.25, D - 0.15 - liftLife[1]);
  fx.sprites({
    name: 'lift', sprite: 'mote', rate: updraft * fx.intensity, at: 0.05, dur: liftEmit,
    life: liftLife,
    from: { shape: 'box', w: W * 0.94, h: Math.max(0.3 * k, H * 0.86), at: [0, Math.max(0.25 * k, H * 0.45)] },
    dir: Math.PI / 2, spread: 0.4, speed: [0.4 * k, 1.1 * k],
    gravity: -2.0 * k, drag: 0.15,
    wobble: { amp: 0.1 * drift * k, freq: 2.2 },
    pull: { to: [0, H * 0.55], over: u => 0.05 * drift * u },
    size: [dropK * 0.5, dropK * 0.95], aspect: [1.3, 2.2], rot: 'velocity',
    color: ['primary', 'accent', 'core'],
    alphaOver: fade(0.14, 0.34), glow: 0.85,
    depthOffset: p => (p.r[3] - 0.5) * DEPTH,
  });

  // The finishing burst: the rain surges upward off the top step as the climber is lifted away.
  fx.sprites({
    name: 'lift', sprite: 'mote', count: Math.round(14 * fx.intensity), at: CLIMB, emit: 0.08,
    life: [0.42, 0.58],
    from: { shape: 'box', w: runK * 0.9, h: 0.2 * k, at: [xTop, yTop + 0.2 * k] },
    dir: Math.PI / 2, spread: 0.9, speed: [0.9 * k, 2.0 * k],
    gravity: -1.6 * k, drag: 0.45,
    wobble: { amp: 0.09 * drift * k, freq: 2.6 },
    size: [dropK * 0.5, dropK], aspect: [1.4, 2.6], rot: 'velocity',
    color: ['core', 'accent', 'primary'],
    alphaOver: fade(0.06, 0.4), glow: 0.9,
    depthOffset: p => (p.r[3] - 0.5) * DEPTH,
  });

  // The top ring follows the sprite batches so the rain and lift layers keep the same layer indices (and seeded
  // particle streams) as before the solid layer was added.
  ringAt(n - 1, CLIMB, 0.64, 0.64);

  fx.light({
    name: 'climber', color: 'core', at: CLIMB, dur: 0.72,
    pos: [xTop, yTop + 0.6 * k], radius: 2.4 * k,
    intensity: u => (1 - u) * (1 - u) * 1.8,
  });

  fx.feel({ at: CLIMB, shake: 0.1 });

  fx.sound('rain', { at: 0, volume: 0.3, pitch: 0.95 });
  fx.sound('rise', { at: 0.08, volume: 0.26, pitch: 0.92 });
  for (let i = 1; i < n; i++) fx.sound('step', { at: i * gap, volume: 0.18, pitch: 0.82 + 0.1 * i });
  fx.sound('shimmer', { at: CLIMB, volume: 0.3, pitch: 1.08 });
  fx.sound('sweep', { at: CLIMB, volume: 0.22, pitch: 0.95 });
}

export default defineEffect({
  id: 'weather.luminous-stair-climb',
  title: 'Glowing rain stair climb',
  category: 'weather',
  use: 'Play at the foot of a short flight of steps when luminous rain lifts a small climber up them, step by step, ending in a burst of light.',
  find: {
    en: ['glowing rain lifting a stair climber', 'luminous rain carries a figure up stairs', 'rain lifts someone up a stairway', 'magic glowing downpour stair ascent', 'shining rain climbing steps'],
    zh: ['发光的雨托起登楼梯的人', '光雨将攀登者一级级托上台阶', '发光的雨托着人上楼', '雨光托起登阶者'],
  },
  events: ['spell.cast', 'jump', 'levelup'],
  timing: 'once',
  duration: D,
  extent: 1.8,
  extentMax: 2.75,
  center: [0, 1.63],
  kind: 'drops',
  objects: ['stairs', 'climber'],
  params: {
    steps: { default: 5, min: 4, max: 6, about: 'Number of steps in the flight, rounded to a whole number.' },
    run: { default: 0.5, min: 0.42, max: 0.6, about: 'Tread depth of each step to the right, in units.' },
    rise: { default: 0.34, min: 0.28, max: 0.42, about: 'Height of each step, in units.' },
    rate: { default: 36, min: 14, max: 110, about: 'Glowing raindrops falling per second.' },
    updraft: { default: 30, min: 14, max: 80, about: 'Buoyant glowing motes lifting per second.' },
    dropSize: { default: 0.065, min: 0.05, max: 0.12, about: 'Half-width of each raindrop and rising mote, in units.' },
    hop: { default: 0.26, min: 0.1, max: 0.5, about: 'Height of the arc between one step and the next, in units.' },
    drift: { default: 0.9, min: 0.2, max: 2.2, about: 'How far the rising motes sway sideways and lean toward the stairs.' },
  },
  variants: {
    drizzle: {
      about: 'A light blue drizzle and a slow, low climb with only a few rising motes.',
      speed: 0.82, colors: ['#8fe8ff', '#2c6f9e', '#d6fff4'],
      params: { rate: 24, updraft: 20, dropSize: 0.055, hop: 0.15 },
    },
    monsoon: {
      about: 'A thick cyan downpour with fat glowing drops and a fast, high climb.',
      speed: 1.15, colors: ['#7ff2ff', '#1567c9', '#f0ffff'], glow: 1.15,
      params: { rate: 104, updraft: 72, dropSize: 0.108, hop: 0.36 },
    },
    ascension: {
      about: 'Six tall amber steps climbed in long leaping strides by golden light.',
      colors: ['#ffd06a', '#c05a22', '#fff3c4'],
      params: { steps: 6, run: 0.56, rise: 0.4, hop: 0.46, rate: 40 },
    },
    updraftOnly: {
      about: 'The rain thins to a few drops while violet motes lift the climber without step rings.',
      colors: ['#c79bff', '#5a34b8', '#f2e6ff'], parts: { stepRings: { off: true } },
      params: { rate: 16, updraft: 78, hop: 0.12, dropSize: 0.06 },
    },
  },
  build(fx) {
    climb(fx, false);
  },
  reduced(fx) {
    climb(fx, true);
  },
});
