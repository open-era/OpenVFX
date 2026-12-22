import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';

type Knob = 'count' | 'markSize' | 'fan' | 'sparks' | 'sparkSize' | 'speed' | 'hover';

/** Extrude outline of a bold tick, in local right/up units. */
const TICK: readonly Vec2[] = [[-0.887, -0.072], [-0.221, -0.615], [0.867, 0.607], [0.613, 0.833], [-0.259, -0.145], [-0.673, 0.192]];
const CHECKMARK = { kind: 'extrude', outline: TICK, depth: 0.14, bevel: 0.025 } as const;
const HULL = { kind: 'lathe', segments: 18, profile: [[0.20, 0], [0.42, 0.08], [0.44, 0.19], [0.32, 0.31], [0.15, 0.39], [0, 0.43]] } as const;
const POD = { kind: 'lathe', segments: 10, profile: [[0.055, 0], [0.085, 0.045], [0.085, 0.13], [0.055, 0.17], [0, 0.19]] } as const;
const SENSOR = { kind: 'lathe', segments: 12, profile: [[0, 0], [0.06, 0.025], [0.085, 0.07], [0.06, 0.115], [0, 0.14]] } as const;

/** A box centred on its origin, local axes right (x), away (y), up (z). */
function box(hx: number, hy: number, hz: number): { kind: 'custom'; positions: number[]; indices: number[] } {
  const positions = [
    -hx, -hy, -hz, hx, -hy, -hz, hx, hy, -hz, -hx, hy, -hz,
    -hx, -hy, hz, hx, -hy, hz, hx, hy, hz, -hx, hy, hz,
  ];
  const indices = [
    0, 2, 1, 0, 3, 2,
    4, 5, 6, 4, 6, 7,
    0, 1, 5, 0, 5, 4,
    2, 3, 7, 2, 7, 6,
    1, 2, 6, 1, 6, 5,
    0, 4, 7, 0, 7, 3,
  ];
  return { kind: 'custom', positions, indices };
}

const ARM = box(0.28, 0.045, 0.032);
const BLADE = box(0.24, 0.055, 0.028);

/** Gravity that pulls the shed ticks down to the floor. */
const FALL_G = 6;
/** Initial upward hop as each tick leaves the drone belly. */
const HOP = 0.7;
/** Seconds the drone spends settling down into its hover. */
const ENTER = 0.52;
/** Seconds at which the drone starts climbing away again. */
const EXIT = 1.64;

/**
 * Shared builder for the full and the calm reduced-motion play. A small quadcopter hovers above the
 * floor, shedding waves of green checkmark ticks and a green spark shower; the ticks pop from its
 * belly, tumble down in 3D and land on the floor in expanding contact rings while the drone rises away.
 */
function assemble(fx: Fx<Knob>, calm: boolean): void {
  const { count, markSize: markSizeP, fan, sparks, sparkSize, speed, hover: H } = fx.p as Record<Knob, number>;
  const k = Math.sqrt(fx.intensity);
  const D = fx.duration;
  const soft = fx.look.edge > 0.2;
  const bobAmp = 0.042 * (calm ? 0.25 : 1);
  const bob = (t: number): number => bobAmp * Math.sin((TAU * t) / 0.9) * clamp01((t - 0.32) / 0.35);
  const hoverH = (t: number): number => {
    const enter = 0.45 * (1 - ease.outCubic(clamp01(t / ENTER)));
    const exit = 0.55 * ease.inCubic(clamp01((t - EXIT) / 0.34));
    return H + enter + exit + bob(t);
  };
  const droneSize = (t: number): number =>
    ease.outCubic(clamp01(t / 0.16)) * ease.outCubic(clamp01((D - t - 0.1) / 0.44));
  const tm = (u: number): number => u * D;
  const spinRate = 34 * (calm ? 0.35 : 1);
  const seedAng = fx.rand.angle();
  const seedJit = fx.rand.range(-0.3, 0.3);

  // ---- The drone: lathe hull, four arm bars, four motor pods, four spinning rotor blades and a green sensor dome.
  fx.mesh({
    name: 'drone', at: 0, dur: D, geometry: HULL,
    pos: (u: number) => [0, 0, hoverH(tm(u))], size: (u: number) => Math.max(0, droneSize(tm(u))),
    speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.6, emissive: 0.12, fallback: 'none',
  });
  fx.mesh({
    name: 'drone', at: 0, dur: D, geometry: ARM, count: 4, radius: 0.42,
    pos: (u: number) => [0, 0, hoverH(tm(u)) + 0.31], size: (u: number) => Math.max(0, droneSize(tm(u))),
    speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0, variation: 0,
    color: 'secondary', color2: 'primary', color3: 'core', rim: 0.5, emissive: 0.08, fallback: 'none',
  });
  fx.mesh({
    name: 'drone', at: 0, dur: D, geometry: POD, count: 4, radius: 0.68,
    pos: (u: number) => [0, 0, hoverH(tm(u)) + 0.22], size: (u: number) => Math.max(0, droneSize(tm(u))),
    speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0, variation: 0,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.55, emissive: 0.1, fallback: 'none',
  });
  // The blade stays flat: tilt cancels spin so each rotor turns in yaw around its own hub.
  fx.mesh({
    name: 'drone', at: 0, dur: D, geometry: BLADE, count: 4, radius: 0.68,
    pos: (u: number) => [0, 0, hoverH(tm(u)) + 0.42], size: (u: number) => Math.max(0, droneSize(tm(u))),
    speed: 0, lift: 0, gravity: 0, drag: 0, variation: 0,
    spin: spinRate, tilt: (u: number) => -spinRate * tm(u),
    color: 'primary', color2: 'accent', color3: 'core', rim: 0.5, emissive: 0.12, fallback: 'none',
  });
  fx.mesh({
    name: 'drone', at: 0, dur: D, geometry: SENSOR,
    pos: (u: number) => [0, 0, hoverH(tm(u)) - 0.13], size: (u: number) => Math.max(0, droneSize(tm(u))),
    speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0, variation: 0,
    color: 'good', color2: 'core', color3: 'core', rim: 0.75, emissive: 0.5, fallback: 'none',
  });

  // ---- Checkmarks shed from the drone belly in two waves, popping up slightly and tumbling down in 3D
  // to fan out over the floor around the drone. They shrink out just as they meet the floor.
  const zMark = H - 0.05;
  const tFall = (HOP + Math.sqrt(HOP * HOP + 2 * FALL_G * zMark)) / FALL_G;
  /** Normalized age at which a tick reaches the floor and has shrunk to nothing. */
  const LAND_U = 0.9;
  const markDur = tFall / LAND_U;
  const waveA = 0.34;
  const waveB = 0.68;
  const markCount = Math.max(1, Math.round(count * fx.intensity));
  const markSize = (u: number): number =>
    markSizeP * k * ease.outCubic(clamp01(u / 0.05)) * ease.outCubic(clamp01((LAND_U - u) / 0.12));
  const waves: readonly (readonly [number, number])[] = [[waveA, 0.22], [waveB, 1.35]];
  for (const [atT, rot] of waves) {
    fx.mesh({
      name: 'checkmarks', at: atT, dur: markDur, geometry: CHECKMARK, count: markCount, pos: [0, 0, zMark], radius: 0.14,
      size: markSize, speed: fan, lift: HOP, gravity: FALL_G, drag: 0, spin: 2.8 * (calm ? 0.2 : 1),
      tilt: 0.08, rot, variation: 0.24,
      color: 'good', color2: 'secondary', color3: 'core', rim: 0.85, emissive: 0.46, fallback: 'none',
    });
  }

  // ---- Green sparks shed from the drone belly into a 3D shower, falling and curling as they drop.
  fx.field({
    name: 'sparks', sprite: 'spark', at: 0.32, emit: 0.76, count: Math.round(sparks * fx.intensity), life: [0.48, 0.92],
    from3d: { shape: 'sphere', at: [0, H - 0.08, 0], r: 0.17 },
    speed: [0.45, speed], gravity: 3.2, drag: 0.95,
    flow: { strength: 0.28 * (calm ? 0.4 : 1), scale: 0.55, scroll: 2.2, z: 0.2 },
    size: [sparkSize * 0.62 * k, sparkSize * k], aspect: [2.1, 3.6],
    sizeOver: keys([0, 0.55], [0.25, 1], [1, 0.35]),
    alphaOver: keys([0, 0], [0.08, 1], [0.55, 0.95], [1, 0]),
    color: ['core', 'good', 'secondary', 'accent'], glow: 0.82,
  });
  // A glowing ring under the belly marks the shed point as the sparks and ticks leave.
  const glowAt = 0.28;
  const glowDur = 0.86;
  fx.shape(ring, {
    name: 'sparks', at: glowAt, dur: glowDur,
    pos: (u: number) => [0, hoverH(glowAt + u * glowDur) - 0.05, 0],
    size: 0.42 * k, color: 'core', color2: 'good',
    alpha: 1, glow: soft ? 0.85 : 0.1,
    p: { radius: 0.62, width: keys([0, 0.02], [0.18, 0.15], [0.62, 0.12], [1, 0.01]), bloom: 0.9 },
  });

  // ---- Contact marks on the floor: the drone's cast shadow, and rings and a star burst where the ticks land.
  fx.shape(disc, {
    name: 'shadow', space: 'ground', at: 0, dur: D, pos: [0, 0],
    size: (u: number) => 0.66 * k * (0.45 + 0.55 * ease.outCubic(clamp01(tm(u) / 0.5))) * ease.outCubic(clamp01((D - tm(u)) / 0.35)),
    color: 'dark', color2: 'dark', alpha: 0.26, glow: 0,
    p: { radius: 0.82, hole: -0.1, bloom: 0.45 },
  });
  const landA = waveA + tFall;
  const landB = waveB + tFall;
  const offA = seedAng - Math.PI / 2 + seedJit;
  const offB = offA + Math.PI + seedJit * 2.2;
  const ringSize = (reach: number) => (u: number): number => reach * (0.32 + 0.86 * ease.outCubic(u));
  fx.shape(ring, {
    name: 'landing', space: 'ground', at: landA, dur: 0.34,
    pos: [Math.cos(offA) * 0.52, Math.sin(offA) * 0.52], size: ringSize(0.68 * k),
    color: 'good', color2: 'accent', alpha: 1, glow: soft ? 0.72 : 0.08,
    p: { radius: 0.62, width: keys([0, 0.2], [0.35, 0.16], [1, 0.01]), bloom: 0.9 },
  });
  fx.shape(ring, {
    name: 'landing', space: 'ground', at: landB, dur: 0.36,
    pos: [Math.cos(offB) * 0.58, Math.sin(offB) * 0.58], size: ringSize(0.58 * k),
    color: 'accent', color2: 'primary', alpha: 1, glow: soft ? 0.68 : 0.08,
    p: { radius: 0.62, width: keys([0, 0.18], [0.35, 0.14], [1, 0.01]), bloom: 0.9 },
  });
  fx.shape(burst, {
    name: 'landing', space: 'ground', at: landA + 0.03, dur: 0.3,
    pos: [Math.cos(offA) * 0.52, Math.sin(offA) * 0.52],
    size: (u: number) => 0.68 * k * ease.outCubic(clamp01(u / 0.22)) * ease.outCubic(clamp01((1 - u) / 0.35)),
    color: 'core', color2: 'good', alpha: 1, glow: soft ? 0.8 : 0.1,
    p: { radius: 0.86, spikes: 10, sharp: 1.4, inner: 0.18, jitter: 0.6 },
  });
  fx.shape(burst, {
    name: 'landing', space: 'ground', at: landB + 0.03, dur: 0.3,
    pos: [Math.cos(offB) * 0.58, Math.sin(offB) * 0.58],
    size: (u: number) => 0.6 * k * ease.outCubic(clamp01(u / 0.22)) * ease.outCubic(clamp01((1 - u) / 0.35)),
    color: 'good', color2: 'core', alpha: 1, glow: soft ? 0.8 : 0.1,
    p: { radius: 0.86, spikes: 9, sharp: 1.4, inner: 0.18, jitter: 0.6 },
  });

  fx.sound('whoosh', { at: 0.04, volume: 0.26, pitch: 0.82 });
  fx.sound('sparkle', { at: waveA, volume: 0.32, pitch: 1.02 });
  fx.sound('chime', { at: landA, volume: 0.22, pitch: 0.96 });
  fx.feel({ shake: 0.05 });
}

export default defineEffect({
  id: 'tech.drone-checkmark-shed',
  title: 'Drone shedding checkmarks',
  category: 'tech',
  use: 'Place on the floor under a hovering drone to show it shedding a shower of green checkmarks and sparks as approval ticks drop and land around it.',
  find: {
    en: ['drone shedding checkmarks', 'drone dropping green check marks', 'quadcopter checkmark sparks', 'delivery drone approval ticks', 'drone drops verified ticks'],
    zh: ['无人机洒落绿色对勾', '无人机投下对勾火花', '四轴无人机勾选标记', '无人机掉落确认勾号', '无人机洒下对勾'],
  },
  events: ['achievement', 'level.complete'],
  timing: 'once',
  duration: 2.1,
  extent: 2.1,
  extentMax: 2.35,
  center: [0, 1.32],
  kind: 'spray',
  objects: ['drone'],
  params: {
    count: { default: 7, min: 2, max: 10, about: 'Checkmarks shed in each of the two waves.' },
    markSize: { default: 0.27, min: 0.17, max: 0.33, about: 'Half size of each falling checkmark.' },
    fan: { default: 0.62, min: 0.25, max: 1.15, about: 'Outward speed the checkmarks fan away from the drone, in units per second.' },
    sparks: { default: 36, min: 12, max: 70, about: 'Sparks shed in the shower.' },
    sparkSize: { default: 0.062, min: 0.035, max: 0.1, about: 'Half width of the largest spark.' },
    speed: { default: 1.7, min: 0.9, max: 2.6, about: 'Fastest spark leaving the drone, in units per second.' },
    hover: { default: 1.9, min: 1.55, max: 2.25, about: 'Height of the drone belly above the floor.' },
  },
  variants: {
    quickDrop: {
      about: 'A brisk, low drop of fewer and smaller ticks with a tight short fan of sparks.',
      speed: 1.15,
      params: { count: 4, markSize: 0.19, fan: 0.4, sparks: 24, sparkSize: 0.05, speed: 1.3, hover: 1.72 },
    },
    heavyCargo: {
      about: 'A dense, heavy drop of large ticks with a wide fan and a thick spark shower.',
      speed: 0.88,
      params: { count: 10, markSize: 0.3, fan: 1.05, sparks: 68, sparkSize: 0.09, speed: 2.3, hover: 2.15 },
    },
    goldRush: {
      about: 'Golden ticks and amber sparks for a payout or premium confirmation.',
      colors: ['#ffc93c', '#b3701a', '#ffe9a8', '#fff6dc'],
      params: { count: 7, markSize: 0.25, fan: 0.7, sparks: 44, speed: 1.8 },
    },
    hoverWatch: {
      about: 'A slow, high hover that keeps shedding a steady fan of small ticks for a watchful patrol.',
      speed: 0.72,
      params: { count: 5, markSize: 0.2, fan: 0.42, sparks: 60, sparkSize: 0.052, speed: 1.25, hover: 2.22 },
    },
  },
  build(fx) {
    assemble(fx, false);
  },
  reduced(fx) {
    assemble(fx, true);
  },
});
