import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { handPumpPuddle, handPumpWater } from '../../shapes/hand-pump-bucket.ts';

type P = 'pumpSize' | 'stroke' | 'flow' | 'bucketSize' | 'fill' | 'spray' | 'ripples' | 'puddle' | 'drips';

const DUR = 2.7;
/** Flat hosts draw a ground mesh's silhouette with its height shortened by cos 30°. */
const KLIFT = Math.sqrt(0.75);
const PX = -0.98;
const PAWAY = 0.05;
const BX = 0.5;
const BAWAY = 0;
/** Height of one pump unit and one bucket unit, in effect units. */
const SP = 1.32;
const SB = 0.8;
const S0 = 0.16;
const TFALL = 0.24;
const POUR = 1.04;
const T_LAND = S0 + TFALL;
/** Depth over width of the water surface ellipse (the ground plane seen from the front). */
const ASPECT = 0.45;

// The pump: a turned cast body with a flared foot and domed cap, a bent pouring spout, and a bar lever on top.
const PUMP_SOLID = {
  kind: 'lathe' as const,
  segments: 12,
  profile: [
    [0, 0], [0.35, 0], [0.37, 0.035], [0.28, 0.08], [0.21, 0.14], [0.185, 0.45],
    [0.19, 0.74], [0.245, 0.83], [0.23, 0.9], [0.16, 0.97], [0, 1],
  ] as const,
};
const SPOUT_SOLID = {
  kind: 'extrude' as const,
  depth: 0.14,
  bevel: 0.02,
  outline: [
    [0.1, 0.8], [0.1, 0.905], [0.3, 0.925], [0.5, 0.9], [0.64, 0.84], [0.69, 0.74],
    [0.69, 0.62], [0.58, 0.62], [0.58, 0.73], [0.54, 0.8], [0.42, 0.83], [0.3, 0.84],
  ] as const,
};
const LEVER_SOLID = {
  kind: 'extrude' as const,
  depth: 0.08,
  bevel: 0.012,
  outline: [
    [0.075, 0.05], [0.085, 0], [0.075, -0.05], [-0.01, -0.06], [-0.06, -0.04],
    [-0.3, -0.032], [-0.39, -0.065], [-0.455, -0.062], [-0.485, 0], [-0.455, 0.062], [-0.39, 0.065],
    [-0.3, 0.032], [-0.06, 0.04], [-0.01, 0.06],
  ] as const,
};

/** A hollow tapered bucket built from stacked rings: outer wall, rolled rim, inner wall and both floors. */
function makeBucket(): { kind: 'custom'; positions: number[]; indices: number[] } {
  const SEG = 12;
  const positions: number[] = [];
  const indices: number[] = [];
  const ringAt = (r: number, z: number): number => {
    const base = positions.length / 3;
    for (let i = 0; i < SEG; i += 1) {
      const a = (i / SEG) * Math.PI * 2;
      positions.push(Math.cos(a) * r, Math.sin(a) * r, z);
    }
    return base;
  };
  const tri = (a: number, b: number, c: number): void => {
    indices.push(a, b, c);
  };
  const quad = (a: number, b: number, c: number, d: number): void => {
    tri(a, b, c);
    tri(a, c, d);
  };
  const o0 = ringAt(0.315, 0.02);
  const o1 = ringAt(0.335, 0.06);
  const o2 = ringAt(0.395, 0.48);
  const o3 = ringAt(0.47, 0.95);
  const i3 = ringAt(0.435, 0.95);
  const i2 = ringAt(0.37, 0.5);
  const i1 = ringAt(0.3, 0.1);
  for (let i = 0; i < SEG; i += 1) {
    const j = (i + 1) % SEG;
    quad(o0 + i, o0 + j, o1 + j, o1 + i);
    quad(o1 + i, o1 + j, o2 + j, o2 + i);
    quad(o2 + i, o2 + j, o3 + j, o3 + i);
    quad(i3 + i, o3 + i, o3 + j, i3 + j);
    quad(i1 + i, i2 + i, i2 + j, i1 + j);
    quad(i2 + i, i3 + i, i3 + j, i2 + j);
  }
  const cb = positions.length / 3;
  positions.push(0, 0, 0.02);
  for (let i = 0; i < SEG; i += 1) tri(cb, o0 + ((i + 1) % SEG), o0 + i);
  const ci = positions.length / 3;
  positions.push(0, 0, 0.1);
  for (let i = 0; i < SEG; i += 1) tri(ci, i1 + i, i1 + ((i + 1) % SEG));
  return { kind: 'custom', positions, indices };
}
const BUCKET_SOLID = makeBucket();

/** Inner bucket radius at a fraction of the rim height, in bucket units. */
const innerR = (f: number): number => 0.3 + clamp01((f - 0.1) / 0.85) * 0.135;

/** Shared builder for the full pour and its calm version. */
function make(fx: Fx<P>, calm: boolean): void {
  const { pumpSize, stroke, flow, bucketSize, fill, spray, ripples, puddle, drips } = fx.p as Record<P, number>;
  const k = Math.sqrt(fx.intensity);
  const rand = fx.rand;
  const sp = SP * pumpSize;
  const sb = SB * bucketSize;
  const impactX = BX + rand.range(-0.085, 0.085) * bucketSize;
  const impactZ = -BAWAY + rand.range(-0.032, 0.032);
  const phase = rand.range(0, Math.PI * 2);
  const restAngle = 0.58;
  const pressAngle = restAngle - 0.66 * stroke;
  const vanishStart = DUR - 0.4;
  const vanishSpan = 0.36;

  const env = (t: number): number => ease.outCubic(clamp01(t / 0.1)) * (1 - ease.smooth(clamp01((t - vanishStart) / vanishSpan)));
  const pulseDown = (t: number, t0: number, t1: number, t2: number, t3: number): number =>
    ease.smooth(clamp01((t - t0) / (t1 - t0))) * (1 - ease.smooth(clamp01((t - t2) / (t3 - t2))));
  const strokeAt = (t: number): number => (calm
    ? pulseDown(t, 0.14, 0.56, 0.8, 1.26)
    : Math.max(pulseDown(t, 0.1, 0.32, 0.44, 0.66), pulseDown(t, 0.66, 0.88, 1.0, 1.22)));
  const leverAngle = (t: number): number => restAngle + (pressAngle - restAngle) * strokeAt(t);
  const fill0 = 0.2;
  const fillFrac = (t: number): number => fill0 + (fill - fill0) * ease.out(clamp01((t - T_LAND) / 1.04));
  const waterH = (t: number): number => KLIFT * sb * env(t) * fillFrac(t);
  const waterR = (t: number): number => sb * env(t) * innerR(fillFrac(t)) * 0.99;
  const sloshAt = (t: number): number => Math.sin(phase + t * 5.2) * (calm ? 0.35 : 1);

  // Spout mouth: the height a stream point sits at in both the 3D floor view and the compressed 2D silhouette.
  const x0 = PX + sp * 0.635;
  const y0 = sp * 0.64;
  const z0 = -PAWAY;
  const bowZ = 0.02;
  const streamW = 0.165 * flow * (0.8 + 0.2 * k);
  const streamDur = POUR + TFALL;

  // ---- 1. Spilled puddle on the floor, growing as the bucket takes water.
  const pudX = BX - 0.02;
  const pudRx = 0.72 * bucketSize * puddle;
  const pudRy = 0.34 * bucketSize * puddle;
  const pudEnv = (u: number): number => {
    const t = u * DUR;
    return ease.outCubic(clamp01((t - T_LAND) / 0.95)) * (1 - ease.smooth(clamp01((t - vanishStart) / vanishSpan)));
  };
  fx.shape(handPumpPuddle, {
    name: 'puddle', at: 0, dur: DUR, space: 'ground',
    pos: [pudX, BAWAY, 0.012],
    size: [(u: number) => pudRx * pudEnv(u), (u: number) => pudRy * pudEnv(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
    alpha: (u: number) => clamp01((pudEnv(u) - 0.18) * 5),
    p: {
      phase: (u: number) => phase + u * DUR * 1.6 * (calm ? 0.45 : 1),
      wave: calm ? 0.3 : 0.55,
      sheen: 0.55,
      edge: 0.82,
    },
  });

  // ---- 2. The hand pump: cast body, bent spout and the lever that pumps it.
  const pumpEnv = (u: number): number => env(u * DUR);
  fx.mesh({
    name: 'pump', at: 0, dur: DUR, geometry: PUMP_SOLID,
    size: (u: number) => sp * pumpEnv(u), pos: [PX, PAWAY, 0], variation: 0,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.45, emissive: 0.08, fallback: 'none',
  });
  fx.mesh({
    name: 'pump', at: 0, dur: DUR, geometry: SPOUT_SOLID,
    size: (u: number) => sp * pumpEnv(u), pos: [PX, PAWAY, 0], variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.1, fallback: 'none',
  });
  fx.mesh({
    name: 'pump', at: 0, dur: DUR, geometry: LEVER_SOLID,
    size: (u: number) => sp * pumpEnv(u),
    pos: (u: number) => [PX, PAWAY, sp * 0.985 * pumpEnv(u)],
    tilt: (u: number) => leverAngle(u * DUR), variation: 0,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.12, fallback: 'none',
  });

  // ---- 3. The bucket standing on the ground under the spout.
  const bucketEnv = (u: number): number => env(u * DUR);
  fx.mesh({
    name: 'bucket', at: 0, dur: DUR, geometry: BUCKET_SOLID,
    size: (u: number) => sb * bucketEnv(u), pos: [BX, BAWAY, 0], variation: 0,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.1, fallback: 'none',
  });

  // ---- 4. The water surface inside the bucket, rising as the pour lands.
  fx.shape(handPumpWater, {
    name: 'water', at: 0, dur: DUR, facing: 'floor',
    pos: (u: number) => {
      const t = u * DUR;
      return [BX, waterH(t), -BAWAY];
    },
    size: [(u: number) => waterR(u * DUR) * 1.06, (u: number) => waterR(u * DUR) * 1.06 * ASPECT],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.12,
    alpha: (u: number) => clamp01((env(u * DUR) - 0.2) * 4),
    p: {
      radius: 0.94,
      phase: (u: number) => phase + u * DUR * 2.4 * (calm ? 0.45 : 1),
      ripple: calm ? 0.45 : 0.78,
      pulse: (u: number) => {
        const t = u * DUR;
        if (t < T_LAND || t > 1.86) return 1;
        return ((t - T_LAND) / 0.46) % 1;
      },
      amp: (u: number) => {
        const t = u * DUR;
        return t < T_LAND ? 0 : 1 - clamp01((t - 1.48) / 0.36);
      },
      foam: 0.68,
      slosh: (u: number) => sloshAt(u * DUR),
      sheen: 0.55,
    },
  });

  // ---- 5. Ripple rings running out from where the stream strikes the water.
  const waterRmax = sb * innerR(fill) * 0.99;
  const ringSize = waterRmax * (0.62 + 0.38 * ripples) * 0.96;
  const ringStarts = [T_LAND + 0.01, T_LAND + 0.2, 0.96];
  const ringDurs = [0.72, 0.62, 0.74];
  const ringDrifts = [0, -0.04 * bucketSize, 0.05 * bucketSize];
  const widthK = 0.13 + 0.05 * ripples;
  for (let i = 0; i < 3; i += 1) {
    const at = ringStarts[i] ?? T_LAND;
    const dur = ringDurs[i] ?? 0.7;
    const drift = ringDrifts[i] ?? 0;
    fx.shape(ring, {
      name: 'ripples', at, dur, facing: 'floor',
      pos: (u: number) => {
        const t = at + u * dur;
        return [impactX + drift * u, waterH(t) + 0.007 * sb, impactZ];
      },
      size: [ringSize, ringSize * ASPECT],
      color: 'core', color2: 'accent', glow: 0.35,
      alpha: (u: number) => (1 - u * u) * (calm ? 0.62 : 0.95),
      p: {
        radius: (u: number) => 0.16 + 0.68 * ease.outCubic(u),
        width: (u: number) => widthK * (1 - 0.82 * u) + 0.02,
        bloom: 0.35,
      },
    });
  }

  // ---- 6. The stream: a curved band falling from the spout into the bucket, surging on each stroke.
  fx.ribbon({
    name: 'stream', at: S0, dur: streamDur, segments: 22,
    head: (u: number) => clamp01((u * streamDur) / TFALL),
    tail: (u: number) => clamp01((u * streamDur - POUR) / TFALL),
    width: (u: number) => streamW * (0.76 + 0.24 * strokeAt(S0 + u * streamDur)),
    taper: (s: number) => 0.72 + 0.28 * Math.pow(s, 0.55),
    color: ['core', 'primary', 'accent'], glow: 0.22,
    path: (s: number, u: number): Vec3 => {
      const t = S0 + u * streamDur;
      const yLand = waterH(t) + 0.008 * sb;
      const x = x0 + (impactX - x0) * s;
      const y = y0 + (yLand - y0) * Math.pow(s, 1.7);
      const z = z0 + (impactZ - z0) * s + bowZ * Math.sin(Math.PI * s);
      return [x, y, z];
    },
  });

  // ---- 7. Droplets flung up at the impact, in two depth stacks so the spray follows the rising water.
  const tA = T_LAND;
  const tB = 0.86;
  const yA = waterH(T_LAND + 0.26);
  const yB = waterH(tB + 0.25);
  const droplets = (at: number, yAt: number, emit: number, n: number): void => {
    fx.field({
      name: 'splash', at, emit, count: Math.max(1, Math.round(n * spray * fx.intensity)),
      sprite: 'mote', life: [0.3, 0.56],
      from3d: { shape: 'cone', r: 0.15 * bucketSize, h: 0.09, at: [impactX, yAt, impactZ] },
      dir: Math.PI / 2, spread: 1.25, tilt: 0,
      speed: [0.85 * (0.7 + 0.3 * spray), 2.35 * (0.75 + 0.25 * spray)],
      gravity: 7.4, drag: 0.55,
      size: [0.034, 0.078],
      sizeOver: keys([0, 0.72], [0.14, 1], [0.72, 0.88], [1, 0]),
      alphaOver: keys([0, 0.18], [0.12, 1], [0.7, 1], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: calm ? 0.18 : 0.38,
    });
  };
  droplets(tA, yA, 0.52, 26);
  droplets(tB, yB, 0.5, 30);

  // ---- 8. Late drips falling from the spout mouth once the pumping stops.
  fx.field({
    name: 'splash', at: 1.24, emit: 0.42, count: Math.max(1, Math.round(drips * fx.intensity)),
    sprite: 'mote', life: [0.36, 0.46],
    from3d: { shape: 'sphere', r: 0.02, at: [x0, y0 - 0.01, z0] },
    dir: -Math.PI / 2, spread: 0.3, tilt: 0,
    speed: [0.1, 0.45], gravity: 8, drag: 0.15,
    size: [0.02, 0.042],
    sizeOver: keys([0, 0.5], [0.14, 1], [0.78, 0.85], [1, 0]),
    alphaOver: keys([0, 0.18], [0.12, 1], [0.7, 1], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.35,
  });

  fx.sound('water', { at: S0, volume: 0.34, pitch: 1.05 });
  fx.sound('splash', { at: T_LAND + 0.02, volume: 0.46, pitch: 1.06 });
  fx.sound('splash', { at: tB + 0.02, volume: 0.26, pitch: 1.2 });
  fx.sound('drip', { at: 1.26, volume: 0.24, pitch: 1.12 });
}

export default defineEffect({
  id: 'water.hand-pump-bucket',
  title: 'Hand pump splashing into bucket',
  category: 'water',
  use: 'Place on the ground beside a hand pump and bucket when a character works the lever and water gushes from the spout into the pail.',
  find: {
    en: ['hand pump splashing into bucket', 'hand pump filling a bucket', 'old water pump pouring into a pail', 'lever pump splashing water into bucket'],
    zh: ['手摇水泵往水桶里灌水', '手压水泵喷水入桶', '老式手摇水泵打水'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DUR,
  center: [-0.2, 0.84],
  extent: 1.4,
  extentMax: 1.95,
  kind: 'liquid',
  objects: ['pump', 'bucket'],
  elemental: true,
  params: {
    pumpSize: { default: 1, min: 0.86, max: 1.16, about: 'Scale of the pump body, spout and lever.' },
    stroke: { default: 1, min: 0.6, max: 1.3, about: 'How far the lever presses down on each pump stroke.' },
    flow: { default: 1, min: 0.68, max: 1.4, about: 'Thickness of the stream pouring from the spout.' },
    bucketSize: { default: 1, min: 0.84, max: 1.14, about: 'Size of the bucket and its water surface.' },
    fill: { default: 0.6, min: 0.42, max: 0.72, about: 'How high the water rises inside the bucket.' },
    spray: { default: 1, min: 0.55, max: 1.6, about: 'How many droplets splash up at the impact.' },
    ripples: { default: 1, min: 0.55, max: 1.5, about: 'Reach and thickness of the ripples on the water.' },
    puddle: { default: 1, min: 0.6, max: 1.4, about: 'Spread of the spilled puddle on the floor.' },
    drips: { default: 8, min: 4, max: 14, about: 'Number of drips falling from the spout once pumping stops.' },
  },
  variants: {
    rustySpurt: {
      about: 'A slow, thin rusty spurt trickles into the bucket with few splashes and a small spill.',
      speed: 0.82, colors: ['#d99a52', '#7a3d1c', '#ffd9a0', '#fff6e6'],
      params: { pumpSize: 1.1, flow: 0.68, spray: 0.58, puddle: 0.7, ripples: 0.7, fill: 0.46, stroke: 0.85 },
    },
    gush: {
      about: 'A thick, fast stream gushes into a large bucket and flings wide spray across the floor.',
      speed: 1.1, scale: 1.02,
      params: { flow: 1.38, spray: 1.55, fill: 0.67, bucketSize: 1.12, ripples: 1.35, puddle: 1.25, stroke: 1.15 },
    },
    slimTrickle: {
      about: 'Quick lever strokes send a narrow green trickle into a small bucket.',
      speed: 1.2, colors: ['#8fe7c8', '#1f6f6a', '#e8fff8', '#ffffff'],
      params: { flow: 0.72, spray: 0.62, bucketSize: 0.86, fill: 0.42, ripples: 0.72, stroke: 1.25, puddle: 0.72, drips: 5 },
    },
    quietFill: {
      about: 'A calm, gentle pour fills a small pail with soft ripples and hardly any spray.',
      speed: 0.9, scale: 0.92,
      params: { fill: 0.56, spray: 0.55, ripples: 0.6, stroke: 0.75, bucketSize: 0.92, puddle: 0.8, flow: 0.88 },
      parts: { splash: { opacity: 0.55 } },
    },
  },
  build(fx) {
    make(fx, fx.reduced === true);
  },
  reduced(fx) {
    make(fx, true);
  },
});
