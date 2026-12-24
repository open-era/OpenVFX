import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { floodWater } from '../../shapes/flood-debris-squeeze.ts';

type Controls = 'reach' | 'width' | 'rockSize' | 'debris' | 'flow' | 'foam' | 'spray' | 'bob';

// Four seconds is a whole number of drawings in every stepped theme (60 at 15 fps, 48 at 12 fps).
const PERIOD = 4;
const RELEASE = 0.6;

// Faceted lathe boulders, base radius 1 and lower than they are wide so they sit in the flood like river stones.
const BOULDERS = [
  { kind: 'lathe' as const, segments: 7, profile: [[1, 0], [0.86, 0.13], [0.96, 0.3], [0.78, 0.46], [0.66, 0.68], [0.38, 0.9], [0, 1.2]] as const },
  { kind: 'lathe' as const, segments: 6, profile: [[1, 0], [0.86, 0.12], [0.94, 0.28], [0.66, 0.52], [0.5, 0.76], [0, 0.95]] as const },
  { kind: 'lathe' as const, segments: 7, profile: [[1, 0], [0.84, 0.15], [0.92, 0.34], [0.7, 0.58], [0.56, 0.86], [0, 1.08]] as const },
  { kind: 'lathe' as const, segments: 5, profile: [[1, 0], [0.8, 0.14], [0.9, 0.32], [0.56, 0.55], [0, 0.82]] as const },
] as const;

// Solid floating debris: a ragged broken plank, a knotted branch and a split board shard, all broadside to the current.
const PLANK = {
  kind: 'extrude' as const, depth: 0.09, bevel: 0.016,
  outline: [[-0.5, -0.11], [-0.34, -0.13], [-0.2, -0.085], [0.22, -0.1], [0.38, -0.13], [0.5, -0.06],
    [0.47, 0.06], [0.36, 0.1], [0.2, 0.075], [-0.26, 0.11], [-0.4, 0.09], [-0.49, 0.04]] as const,
};
const LOG = {
  kind: 'lathe' as const, segments: 7,
  profile: [[0.085, 0], [0.105, 0.05], [0.09, 0.22], [0.11, 0.36], [0.09, 0.52], [0.1, 0.7], [0.075, 0.9], [0, 0.96]] as const,
};
const SHARD = {
  kind: 'extrude' as const, depth: 0.09, bevel: 0.015,
  outline: [[-0.4, -0.12], [-0.12, -0.15], [0.16, -0.13], [0.42, -0.03], [0.3, 0.11],
    [0.04, 0.16], [-0.2, 0.1], [-0.38, 0.05]] as const,
};

const ROCK_RATIO = [1.06, 0.94, 1.12, 0.9] as const;

/** Catmull-Rom height of the weaving debris corridor at x, through its sorted waypoints. */
function corridorY(pts: readonly (readonly [number, number])[], x: number): number {
  const first = pts[0]!;
  const last = pts[pts.length - 1]!;
  if (x <= first[0]) return first[1];
  if (x >= last[0]) return last[1];
  let i = 0;
  while (i < pts.length - 2 && x > pts[i + 1]![0]) i += 1;
  const p0 = pts[Math.max(0, i - 1)]!;
  const p1 = pts[i]!;
  const p2 = pts[i + 1]!;
  const p3 = pts[Math.min(pts.length - 1, i + 2)]!;
  const t = (x - p1[0]) / (p2[0] - p1[0]);
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2
    + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
}

function make(fx: Fx<Controls>, calm: boolean): void {
  const { reach, width, rockSize, debris, flow, foam, spray, bob } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const L = reach * k;
  const W = width * k;
  const R = rockSize * k;
  const Lt = L * 0.97;
  const cycles = calm ? 0 : Math.max(1, Math.round(2 * flow));
  const wander = calm ? 0.28 : 1;
  const phaseA = fx.rand.angle();
  const phaseB = fx.rand.next();

  // ---- Boulders straddle the channel in a staggered line, each blocking its bank, so the gaps pick the route.
  const ys = [0.4 * W, -0.4 * W, 0.4 * W, -0.4 * W];
  const rs = [R * ROCK_RATIO[0], R * ROCK_RATIO[1], R * ROCK_RATIO[2], R * ROCK_RATIO[3]];
  const gap = Math.max(0.3 * k, Math.min(0.46 * k, 0.72 * W - 0.78 * R));
  const dxs: number[] = [];
  for (let i = 0; i < 3; i += 1) {
    const dy = ys[i]! - ys[i + 1]!;
    const span = rs[i]! + rs[i + 1]! + gap;
    dxs.push(Math.sqrt(Math.max(0.0001, span * span - dy * dy)));
  }
  const spanX = dxs[0]! + dxs[1]! + dxs[2]!;
  const x0 = -spanX * 0.5;
  const rockX = [x0, x0 + dxs[0]!, x0 + dxs[0]! + dxs[1]!, x0 + spanX];

  // ---- Corridor between the boulders: at each rock the path leans away from its face, at each gap it runs through.
  const clear = 0.15 * k;
  const wpts: [number, number][] = [[-Lt, 0]];
  const gapXs: number[] = [];
  for (let i = 0; i < 4; i += 1) {
    const side = ys[i]! >= 0 ? 1 : -1;
    wpts.push([rockX[i]!, ys[i]! - side * (rs[i]! + clear)]);
    if (i < 3) {
      const dx = rockX[i + 1]! - rockX[i]!;
      const dy = ys[i + 1]! - ys[i]!;
      const t = (rs[i]! + gap * 0.5) / Math.hypot(dx, dy);
      const gx = rockX[i]! + dx * t;
      gapXs.push(gx);
      wpts.push([gx, ys[i]! + dy * t]);
    }
  }
  wpts.push([Lt, 0]);
  const pathY = (x: number): number => corridorY(wpts, x);
  const squeezeAt = (x: number): number => {
    let s = 0;
    for (const gx of gapXs) s = Math.max(s, ease.smooth(clamp01(1 - Math.abs(x - gx) / (0.32 * k))));
    return s;
  };

  // ---- 1. The flood sheet on the ground: streaked current, pulsing foam flecks and churned whitewater round each rock.
  const rocksOn = !fx.partOff('boulders');
  const rockP = (i: number): { x: number; y: number; r: number } => (rocksOn
    ? { x: rockX[i]!, y: ys[i]!, r: rs[i]! }
    : { x: rockX[i]!, y: ys[i]!, r: 0 });
  const r1 = rockP(0), r2 = rockP(1), r3 = rockP(2), r4 = rockP(3);
  fx.shape(floodWater, {
    name: 'flood', space: 'ground', size: [L + 0.35, W + 0.32],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.03, alpha: 1,
    close: { alpha: keys([0, 1], [0.5, 0.55], [0.82, 0], [1, 0]) },
    p: {
      phase: calm ? 0.15 + phaseB : (u: number) => u * cycles + phaseB,
      foam, spanX: L, spanY: W,
      r1x: r1.x, r1y: r1.y, r1r: r1.r,
      r2x: r2.x, r2y: r2.y, r2r: r2.r,
      r3x: r3.x, r3y: r3.y, r3r: r3.r,
      r4x: r4.x, r4y: r4.y, r4r: r4.r,
    },
  });

  // ---- 2. Solid boulders standing in the flood. One batch each so the camera turn and the 45 degree view see round rocks.
  for (let i = 0; i < 4; i += 1) {
    const lean = 0.045 * (ys[i]! >= 0 ? 1 : -1) + 0.02 * Math.sin(phaseA + i * 1.7);
    const yaw = fx.rand.angle();
    fx.mesh({
      name: 'boulders', geometry: BOULDERS[i]!, count: 1, size: rs[i]!, variation: 0,
      pos: [rockX[i]!, ys[i]!, 0], rot: yaw, tilt: lean,
      color: 'primary', color2: 'secondary', color3: 'core',
      rim: 0.65, emissive: 0.1, alpha: 1,
      close: { size: keys([0, 1], [0.5, 0.65], [0.85, 0], [1, 0]) },
      fallback: 'none',
    });
  }

  // ---- 3. Foam ribbons lifted through the gaps: two bands follow the corridor, undulating and pinching as the surge runs.
  const foamW = foam * k;
  const foamClose = { size: keys([0, 1], [0.45, 0.65], [0.82, 0], [1, 0]), alpha: keys([0, 1], [0.5, 0.7], [0.85, 0], [1, 0]) };
  fx.ribbon({
    name: 'foam', space: 'ground', segments: 36, dur: PERIOD, loop: true,
    path: (s: number, u: number): [number, number, number] => {
      const x = -Lt + 2 * Lt * s;
      const wv = Math.sin(TAU * (1.4 * s - cycles * u) + phaseA);
      const lat = wander * k * (0.125 * wv + 0.04 * Math.sin(TAU * (2.2 * s + cycles * u) + 0.3));
      return [x, pathY(x) + lat, k * (0.05 + 0.04 * Math.sin(TAU * (2 * s - cycles * u) + 0.5))];
    },
    width: (u: number): number => foamW * (0.42 + (calm ? 0.07 * Math.sin(TAU * u + phaseB) : 0.16 * Math.sin(TAU * (cycles * u) + phaseB))),
    taper: (s: number): number => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.45) * (0.82 + 0.18 * Math.sin(TAU * 3.1 * s + phaseA)),
    color: ['primary', 'core', 'primary'], alpha: 1, glow: 0.18, close: foamClose,
  });
  fx.ribbon({
    name: 'foam', space: 'ground', segments: 32, dur: PERIOD, loop: true,
    path: (s: number, u: number): [number, number, number] => {
      const x = -Lt + 2 * Lt * s;
      const lat = wander * k * (-0.075 * Math.sin(TAU * (1.9 * s + cycles * u) + phaseA + 0.5)
        + 0.03 * Math.sin(TAU * (2.7 * s - cycles * u) + phaseB));
      return [x, pathY(x) + lat, k * (0.085 + 0.05 * Math.sin(TAU * (2.4 * s + cycles * u) + 0.9))];
    },
    width: (u: number): number => foamW * (0.2 + (calm ? 0.04 * Math.sin(TAU * u + phaseA) : 0.08 * Math.sin(TAU * (cycles * u + 0.5) + phaseA))),
    taper: (s: number): number => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.55) * (0.86 + 0.14 * Math.sin(TAU * 4.3 * s + 1.0)),
    color: ['accent', 'core', 'accent'], alpha: 1, glow: 0.34, close: foamClose,
  });

  // ---- 4. Floating debris: solid planks, logs and board shards riding the corridor and squeezing through each gap.
  const count = Math.max(2, Math.min(16, Math.round(debris * fx.intensity)));
  const start = fx.rand.next();
  for (let i = 0; i < count; i += 1) {
    const kind = i % 3;
    const solid = kind === 0 ? PLANK : kind === 1 ? LOG : SHARD;
    const baseSize = (kind === 0 ? 1.5 : kind === 1 ? 1.35 : 1) * k * fx.rand.range(0.86, 1.06);
    const offset = (start + i * 0.6180339887 + fx.rand.range(-0.04, 0.04) + 1) % 1;
    const lane = fx.rand.range(-0.07, 0.07) * k;
    const phase0 = fx.rand.angle();
    const phase1 = fx.rand.angle();
    const calmT = clamp01(0.2 + 0.6 * ((i + 0.5) / count) + fx.rand.range(-0.02, 0.02));
    const travel = (u: number): number => (calm ? calmT + 0.018 * Math.sin(TAU * u + phase0) : (u + offset) % 1);
    const env = (t: number): number => (calm ? 1 : ease.smooth(clamp01(t / 0.07)) * ease.smooth(clamp01((1 - t) / 0.07)));
    const along = (t: number): number => -Lt + 2 * Lt * t;
    const wobble = (t: number): number => 0.045 * k * Math.sin(TAU * (2 * t) + phase1);
    const height = (t: number): number => {
      const x = along(t);
      const b = 0.5 + 0.5 * Math.sin(TAU * (3 * t) + phase1);
      return k * (0.035 + bob * (0.045 * b + 0.075 * squeezeAt(x)));
    };
    const slope = (x: number): number => (pathY(x + 0.06) - pathY(x - 0.06)) / 0.12;
    const yawAt = (t: number): number => {
      const x = along(t);
      const sq = squeezeAt(x);
      const turn = 0.18 * wander * Math.sin(TAU * (2 * t) + phase0);
      const twist = kind === 2 ? 0.55 * sq * Math.sin(TAU * t + phase1) : 0;
      return Math.atan2(slope(x), 1) + turn + twist;
    };
    const tiltAt = (t: number): number => {
      const x = along(t);
      const sq = squeezeAt(x);
      if (kind === 1) return Math.PI / 2 + 0.15 * Math.sin(TAU * (2 * t) + phase0) + 0.12 * sq;
      const pitch = 0.22 * Math.sin(TAU * (2 * t) + phase1);
      if (kind === 0) return 0.22 + 0.55 * sq + pitch;
      return 0.2 + 0.5 * sq + pitch;
    };
    const sizeAt = (u: number): number => {
      const t = travel(u);
      const x = along(t);
      return baseSize * env(t) * (1 - 0.12 * squeezeAt(x));
    };
    fx.mesh({
      name: 'debris', geometry: solid, count: 1, size: sizeAt, variation: 0,
      pos: (u: number): [number, number, number] => {
        const t = travel(u);
        const x = along(t);
        return [x, pathY(x) + lane + wobble(t), height(t)];
      },
      rot: (u: number): number => yawAt(travel(u)),
      tilt: (u: number): number => tiltAt(travel(u)),
      color: 'accent', color2: 'secondary', color3: 'core',
      rim: 0.5, emissive: 0.1, alpha: 1,
      close: { size: keys([0, 1], [0.5, 0.65], [0.85, 0], [1, 0]) },
      fallback: 'none',
    });
  }

  // ---- 5. Whitewater spray thrown up over the channel in 3D: droplets arc above the floor and drop back into the flood.
  const current = (0.55 + 0.42 * flow) * k;
  fx.field({
    name: 'spray', space: 'ground', sprite: 'mote',
    rate: spray * fx.intensity * (calm ? 0.3 : 1),
    life: [0.4, 0.8],
    from3d: { shape: 'box', w: 1.12 * Lt, h: 0.66 * W, d: 0.07 * k, at: [0, 0, 0.05 * k] },
    dir: 0, spread: 0.42, tilt: calm ? 0.2 : 0.55,
    speed: [current * (calm ? 0.22 : 0.85), current * (calm ? 0.4 : 1.35)],
    gravityZ: calm ? 0 : -2.2 * k, dragZ: 0.4,
    size: [0.055 * k, 0.115 * k],
    sizeOver: keys([0, 0.25], [0.2, 1], [0.62, 0.85], [1, 0]),
    alphaOver: keys([0, 0.08], [0.15, 1], [0.7, 0.85], [1, 0]),
    color: ['core', 'core', 'primary'], glow: 0.55,
    close: { size: keys([0, 1], [0.25, 1], [0.7, 0], [1, 0]) },
  });

  fx.sound('water', { loop: true, volume: 0.34, pitch: 0.95 });
}

export default defineEffect({
  id: 'water.flood-debris-squeeze',
  title: 'Flood debris squeezing past rocks',
  category: 'water',
  use: 'Place across a flooded channel flowing toward +x to show churning floodwater and solid floating planks, logs and board shards squeezing through the gaps between boulders.',
  find: {
    en: ['flood debris squeezing past rocks', 'floating debris between boulders', 'floodwater weaving past rocks', 'rapids carrying planks and logs', 'debris squeezing through rock gaps', 'flood channel flotsam around boulders'],
    zh: ['洪水冲过岩石夹缝的漂浮杂物', '巨石间挤过的洪水漂浮物', '激流裹挟木板穿过石缝', '洪水中的浮木绕过岩石', '漂流杂物穿过礁石'],
  },
  events: ['weather.rain'],
  timing: 'loop', duration: PERIOD, attack: 0, release: RELEASE,
  extent: 3.2, extentMax: 3.9,
  kind: 'debris', objects: ['boulders'], elemental: true,
  params: {
    reach: { default: 2.8, min: 2.7, max: 3.3, about: 'Half the length of the flooded channel in units.' },
    width: { default: 1.12, min: 1, max: 1.3, about: 'Half the width of the channel and how far apart the banks hold the boulders.' },
    rockSize: { default: 0.56, min: 0.46, max: 0.6, about: 'Scale of the boulders and how tightly their gaps pinch the debris.' },
    debris: { default: 5, min: 3, max: 6, about: 'Number of floating planks, logs and board shards carried down the channel.' },
    flow: { default: 1, min: 0.4, max: 2, about: 'Pace of the flood: surges and ripples passing the rocks per loop.' },
    foam: { default: 1, min: 0.45, max: 1.5, about: 'Thickness and brightness of the churning foam bands; 0.45 for a light skim.' },
    spray: { default: 16, min: 0, max: 30, about: 'Whitewater droplets thrown up around the rocks per second; 0 for none.' },
    bob: { default: 0.6, min: 0.2, max: 1, about: 'How far the floating debris bobs and tips up as it squeezes through each gap.' },
  },
  variants: {
    freshet: {
      about: 'A fast spring flood swells the channel with thick foam and a crowded run of planks and logs.',
      params: { reach: 3.1, width: 1.28, flow: 1.8, foam: 1.45, debris: 6, bob: 0.85, spray: 26 },
      colors: ['#18a8d8', '#123f73', '#7fe7ea', '#f2ffff'],
    },
    shallows: {
      about: 'Low, slow water exposes big boulders with thin foam and only a few drifting boards.',
      params: { reach: 2.72, width: 1.05, rockSize: 0.59, flow: 0.55, foam: 0.5, debris: 4, spray: 6, bob: 0.4 },
      colors: ['#22b09a', '#14565c', '#96e0b4', '#eefff2'],
    },
    logJam: {
      about: 'A slow muddy flood jams thick logs and boards into the rock gaps under heavy spray.',
      params: { flow: 0.65, debris: 6, foam: 1.2, rockSize: 0.54, bob: 0.9, spray: 24 },
      colors: ['#c98a4a', '#7a4a26', '#f2c879', '#fff3d6'],
    },
    nightSurge: {
      about: 'A dark cold surge drives big planks and logs through the rocks under dense spray.',
      params: { reach: 3.3, width: 1.3, rockSize: 0.6, flow: 2, foam: 1.35, debris: 6, spray: 30, bob: 1 },
      colors: ['#3a6cff', '#161c66', '#9ad8ff', '#ffffff'],
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
