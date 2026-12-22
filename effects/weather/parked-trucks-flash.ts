import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { horizonLens, lotPool, truckSide, truckSky } from '../../shapes/parked-trucks-flash.ts';

type Param = 'trucks' | 'spacing' | 'truckSize' | 'depth' | 'boltHeight' | 'boltJag' | 'boltWidth' | 'strike' | 'brightness' | 'rain';
type Pt = [number, number];
type TruckKind = 'semi' | 'box';

/** Total play length in seconds. */
const D = 1.4;
/** Main pulse start, and the sky post lengths of the quick pre-flash and the longer main flash. */
const P2_AT = 0.16;
const P1_DUR = 0.11;
const P2_DUR = 0.74;
/** The lightning channel and its forks live this long. */
const BOLT_DUR = 0.64;
/** Afterglow lengths of the horizon lens and the ground pool. */
const GLOW_DUR = 1.12;
const POOL_DUR = 1.08;

const EXTENT = 3.8;
const CENTER_Y = 0.62;
const HORIZON_Y = 0.48;
const HORIZON_HW = 3.7;
const HORIZON_HH = 1.4;
const HORIZON_Z = -1.5;
const POOL_Y = -0.42;
const POOL_HW = 3.1;
const POOL_HD = 0.85;
const BOLT_Z = -1.0;

// Truck side profiles (local design units: right along the truck, up from the ground at y = 0). Each is a simple
// polygon whose bottom edge dips around round wheel arches, so a flat host draws the exact side silhouette and a
// 3D host extrudes it into a solid slab with real thickness. The truckSide shape draws the same profile for flat
// meshes, using the same scaled coordinates.
const BODY_Y = 0.35;
const WHEEL_R = 0.19;
const WHEEL_Y = 0.19;
const WHEEL_DX = Math.sqrt(WHEEL_R * WHEEL_R - (BODY_Y - WHEEL_Y) * (BODY_Y - WHEEL_Y));
const ARC_STEPS = 11;
const TRUCK_DEPTH = 0.56;
/** Half-height on screen (in effect units at size 1) of a truck drawn in the flat ground view: height 1.12 squashed by cos 30. */
const HALF_H = 0.56 * Math.sqrt(0.75);

const AXLES: Record<TruckKind, readonly number[]> = { semi: [0.56, -0.25, -0.66], box: [0.53, -0.4] };

function bodyLine(kind: TruckKind): Pt[] {
  if (kind === 'semi') {
    return [
      [-0.78, BODY_Y], [-0.78, 1.12], [0.1, 1.12], [0.1, 0.58], [0.16, 0.58], [0.16, 0.94],
      [0.56, 0.94], [0.71, 0.58], [0.76, 0.52], [0.78, BODY_Y],
    ];
  }
  return [
    [-0.74, BODY_Y], [-0.74, 1.06], [0.05, 1.06], [0.05, 0.68], [0.11, 0.68], [0.11, 0.86],
    [0.5, 0.86], [0.65, 0.54], [0.7, 0.48], [0.74, BODY_Y],
  ];
}

function truckOutline(kind: TruckKind): Pt[] {
  const pts: Pt[] = [...bodyLine(kind)];
  const a0 = Math.atan2(BODY_Y - WHEEL_Y, WHEEL_DX);
  const sweep = -Math.PI - 2 * a0;
  for (const cx of AXLES[kind]) {
    pts.push([cx + WHEEL_DX, BODY_Y]);
    for (let k = 1; k < ARC_STEPS; k += 1) {
      const a = a0 + (sweep * k) / ARC_STEPS;
      pts.push([cx + Math.cos(a) * WHEEL_R, WHEEL_Y + Math.sin(a) * WHEEL_R]);
    }
    pts.push([cx - WHEEL_DX, BODY_Y]);
  }
  return pts;
}

type TruckSolid = { kind: 'extrude'; outline: Pt[]; depth: number };

function truckSolid(kind: TruckKind, flip: number): TruckSolid {
  const pts = truckOutline(kind);
  return { kind: 'extrude', outline: flip < 0 ? pts.map(([x, y]): Pt => [-x, y]) : pts, depth: TRUCK_DEPTH };
}

// Immutable solid descriptors shared by every build: right-facing and mirrored left-facing semi and box trucks.
const TRUCK_SOLIDS = {
  semi: [truckSolid('semi', 1), truckSolid('semi', -1)],
  box: [truckSolid('box', 1), truckSolid('box', -1)],
} as const;

/** Sample a polyline at s in 0..1 by position along its points. */
function along(points: readonly Vec3[]): (s: number) => Vec3 {
  return (s: number): Vec3 => {
    const f = clamp01(s) * (points.length - 1);
    const i = Math.min(points.length - 2, Math.floor(f));
    const a = points[i]!;
    const b = points[i + 1]!;
    const t = f - i;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  };
}

/** Two quick flickers: a short pre-flash and the longer main stroke. */
function pulseAt(t: number): number {
  const p1 = t < 0 ? 0 : t < 0.03 ? t / 0.03 : Math.max(0, 1 - (t - 0.03) / 0.08);
  const m = t - P2_AT;
  const tail = clamp01(1 - (m - 0.045) / 0.4);
  const p2 = m < 0 ? 0 : m < 0.045 ? m / 0.045 : Math.pow(tail, 1.7);
  return Math.max(p1 * 0.8, p2);
}

/** Afterglow envelope for the horizon lens and ground pool, closed to zero at its dur. */
function glowAt(t: number, dur: number): number {
  const p1 = t < 0.03 ? t / 0.03 : Math.max(0, 1 - (t - 0.03) / 0.14);
  const m = t - P2_AT;
  const decay = Math.pow(clamp01(1 - (m - 0.05) / 0.82), 1.25);
  const p2 = m < 0 ? 0 : m < 0.05 ? m / 0.05 : decay;
  return Math.max(p1 * 0.72, p2) * clamp01((dur - t) / 0.24);
}

/** Everything holds still, then eases away at the end of the play (no pop in stepped themes). */
const exit = (t: number): number => 1 - ease.smooth(clamp01((t - (D - 0.36)) / 0.34));

/**
 * A lightning flash in the storm sky behind a row of parked trucks, silhouetting them against the horizon glow.
 * `calm` is the reduced-motion version: one steady flash with no flicker, no camera shake and the same sounds.
 */
function parkedRow(fx: Fx<Param>, calm: boolean): void {
  const { trucks, spacing, truckSize, depth, boltHeight, boltJag, boltWidth, strike, brightness, rain } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const bright = brightness;

  // ---- Layout: the strike and the row, all in effect units around the origin on the ground line.
  const strikeX = strike * k;
  const focusUv = strike / EXTENT;

  // ---- 1. Whole-screen storm-sky flash (two separate flash layers: quick pre-flash, then the main pulse).
  if (calm) {
    fx.post(truckSky, {
      name: 'skyFlash', at: 0, dur: D, color: 'accent', color2: 'primary', color3: 'core',
      alpha: (u: number) => 0.13 * bright * exit(u * D),
      p: { horizon: -CENTER_Y / EXTENT, focus: focusUv, strength: 0.62, grain: 0.35 },
    });
  } else {
    fx.post(truckSky, {
      name: 'skyFlash', at: 0, dur: P1_DUR, flash: true, color: 'accent', color2: 'primary', color3: 'core',
      alpha: keys([0, 0], [0.28, 0.85 * bright], [0.62, 0.58 * bright], [1, 0]),
      p: { horizon: -CENTER_Y / EXTENT, focus: focusUv, strength: 0.9, grain: 0.35 },
    });
    fx.post(truckSky, {
      name: 'skyFlash', at: P2_AT, dur: P2_DUR, flash: true, color: 'accent', color2: 'primary', color3: 'core',
      alpha: keys([0, 0.2 * bright], [0.055, bright], [0.15, 0.86 * bright], [0.45, 0.42 * bright], [0.72, 0.16 * bright], [1, 0]),
      p: { horizon: -CENTER_Y / EXTENT, focus: focusUv, strength: 0.95, grain: 0.35 },
    });
  }

  // ---- 2. Horizon lens: a glowing band of sky standing on the horizon behind the truck row (in depth).
  const lensDur = calm ? D : GLOW_DUR;
  fx.shape(horizonLens, {
    name: 'skyFlash', at: 0, dur: lensDur,
    pos: [0, HORIZON_Y * k, HORIZON_Z], facing: 'upright',
    size: [HORIZON_HW * k, HORIZON_HH * k],
    color: 'core', color2: 'secondary', color3: 'accent',
    alpha: calm ? (u: number) => bright * exit(u * D) : (u: number) => bright * glowAt(u * GLOW_DUR, GLOW_DUR),
    glow: soft ? 0.32 : 0,
    p: { horizon: -HORIZON_Y / HORIZON_HH, focus: strike / HORIZON_HH, soft: soft ? 1 : 0 },
  });

  // ---- 3. Lightning channel and forked branches, built in space behind the row.
  const baseY = 0.06;
  const topY = baseY + boltHeight * k;
  const steps = 14;
  const lean = fx.rand.range(-0.38, 0.38) * boltHeight * k * 0.35;
  const channel: Vec3[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const swell = Math.sin(Math.PI * t);
    const kink = i === 0 || i === steps ? 0
      : fx.rand.range(-1, 1) * boltJag * 0.48 * k * (0.3 + 0.7 * swell);
    const jitter = i === 0 || i === steps ? 0 : fx.rand.range(-0.03, 0.03) * k;
    const x = strikeX + lean * (t - 0.5) + kink + jitter;
    const y = baseY + (topY - baseY) * t;
    const z = BOLT_Z - 0.28 * t + (i === 0 || i === steps ? 0 : fx.rand.range(-0.08, 0.08));
    channel.push([x, y, z]);
  }
  const forkSide = fx.rand.sign();
  const forkFrom = (rootIndex: number, side: number): { path: (s: number) => Vec3; rootS: number } => {
    const root = channel[rootIndex]!;
    const pts: Vec3[] = [root];
    const reachX = (0.5 + 0.95 * boltJag) * k;
    const drop = (0.42 + 0.36 * boltJag) * k;
    let x = root[0], y = root[1], z = root[2];
    for (let j = 1; j <= 4; j += 1) {
      x += side * reachX * (0.12 + 0.22 * fx.rand.next());
      y -= drop * (0.26 + 0.24 * fx.rand.next());
      z -= 0.05 + 0.05 * fx.rand.next();
      pts.push([x, y, z]);
    }
    return { path: along(pts), rootS: rootIndex / steps };
  };
  const forks = [forkFrom(5, forkSide), forkFrom(9, -forkSide)];

  const bDur = calm ? D : BOLT_DUR;
  const bHot = (u: number): number => (calm ? 0.92 * exit(u * D) : pulseAt(u * BOLT_DUR));
  const bReach = (u: number): number => (calm ? 1 : clamp01((u * BOLT_DUR) / 0.07));
  const w = boltWidth * k;
  const taperT = (s: number): number => 0.55 + 0.45 * Math.min(1, s * 7, (1 - s) * 5);
  const trunk = along(channel);

  if (soft) {
    fx.ribbon({
      name: 'bolt', at: 0, dur: bDur, path: trunk, segments: 20, head: 1, tail: (u: number) => 1 - bReach(u),
      width: (u: number) => w * 5.0 * bHot(u), taper: taperT, color: 'primary', alpha: (u: number) => 0.3 * bHot(u), glow: 1,
    });
  }
  fx.ribbon({
    name: 'bolt', at: 0, dur: bDur, path: trunk, segments: 16, head: 1, tail: (u: number) => 1 - bReach(u),
    width: (u: number) => w * 2.5 * bHot(u), taper: taperT, color: 'primary', glow: 0.75,
  });
  fx.ribbon({
    name: 'bolt', at: 0, dur: bDur, path: trunk, segments: 16, head: 1, tail: (u: number) => 1 - bReach(u),
    width: (u: number) => w * 1.05 * bHot(u), taper: taperT, color: 'core', glow: 1,
  });
  for (const fork of forks) {
    fx.ribbon({
      name: 'bolt', at: 0, dur: bDur, path: fork.path, segments: 7, head: 1, tail: 0,
      width: (u: number) => w * 1.6 * bHot(u) * clamp01((bReach(u) - (1 - fork.rootS)) * 9),
      taper: (s: number) => 1 - 0.8 * s, color: ['primary', 'core'], glow: 0.85,
    });
  }

  // ---- 4. Ground contact: a pool of reflected flash light on the wet lot floor in front of the trucks.
  const poolDur = calm ? D : POOL_DUR;
  fx.shape(lotPool, {
    name: 'lotPool', at: 0, dur: poolDur, space: 'ground',
    pos: [0, POOL_Y * k, 0], size: [POOL_HW * k, POOL_HD * k],
    color: 'accent', color2: 'primary', color3: 'core',
    alpha: calm ? (u: number) => bright * exit(u * D) : (u: number) => bright * glowAt(u * POOL_DUR, POOL_DUR),
    glow: soft ? 0.28 : 0,
    p: { focus: strike / POOL_HD, soft: soft ? 1 : 0, streaks: 1 },
  });

  // ---- 5. The row of parked trucks: solid extruded silhouettes standing on the ground, staggered in depth and yaw.
  const n = Math.max(1, Math.round(trucks));
  const phase = fx.rand.angle();
  const flipFirst = fx.rand.sign();
  const trucks3d: { x: number; away: number; sc: number; yaw: number; kind: TruckKind; flip: number }[] = [];
  for (let i = 0; i < n; i += 1) {
    const x = (i - (n - 1) / 2) * spacing * k + fx.rand.range(-0.035, 0.035) * k;
    const away = (i % 2 === 0 ? 1 : -1) * (0.18 + 0.14 * Math.sin(phase + i * 1.7)) * depth * k + fx.rand.range(-0.06, 0.06) * depth * k;
    const sc = truckSize * k * fx.rand.range(0.94, 1.06);
    const yaw = fx.rand.range(-0.08, 0.08);
    const kind: TruckKind = fx.rand.next() < 0.45 ? 'box' : 'semi';
    const flip = (i % 2 === 0 ? 1 : -1) * flipFirst;
    trucks3d.push({ x, away, sc, yaw, kind, flip });
  }
  // Farther trucks first, so flat hosts layer the staggered row back to front.
  trucks3d.sort((a, b) => b.away - a.away);
  for (const t of trucks3d) {
    const geom = t.kind === 'semi' ? TRUCK_SOLIDS.semi[t.flip > 0 ? 0 : 1] : TRUCK_SOLIDS.box[t.flip > 0 ? 0 : 1];
    const hw = t.kind === 'semi' ? 0.78 : 0.74;
    const rimCurve = (u: number): number => 0.4 + 0.6 * (calm ? exit(u * D) : clamp01(pulseAt(u * D) * 1.25));
    fx.mesh({
      name: 'trucks', at: 0, dur: D, geometry: geom,
      size: (u: number) => t.sc * exit(u * D),
      pos: [t.x, t.away, 0],
      rot: t.yaw, count: 1, variation: 0,
      color: 'secondary', color2: 'secondary', color3: 'accent',
      rim: 0.6, emissive: 0, erode: 0,
      fallback: {
        shape: truckSide,
        spec: {
          name: 'trucks', at: 0, dur: D,
          pos: (u: number) => [t.x, 0.5 * t.away + HALF_H * t.sc * exit(u * D)],
          size: [(u: number) => hw * t.sc * exit(u * D), (u: number) => HALF_H * t.sc * exit(u * D)],
          color: 'secondary', color2: 'secondary', color3: 'accent', glow: 0,
          p: { model: t.kind === 'box' ? 1 : 0, flip: t.flip, rim: rimCurve },
        },
      },
    });
  }

  // ---- 6. Rain streaks falling through the flash in depth (loose matter: from3d box, real gravity).
  const drops = Math.max(0, Math.round(rain * fx.intensity));
  fx.field({
    name: 'rain', at: 0, emit: 0.72, sprite: 'spark', count: drops,
    life: [0.45, 0.58],
    from3d: { shape: 'box', w: 6.2 * k, h: 0.3, d: 1.9, at: [0, 3.05, -0.15] },
    dir: -Math.PI / 2, spread: 0.14,
    speed: [0.7 * k, 2.2 * k], gravity: 9.5, drag: 0,
    size: [0.026 * k, 0.042 * k], aspect: [2.8, 4.6], rot: 'velocity',
    color: ['core', 'primary', 'accent'], alphaOver: fade(0.1, 0.2), glow: 0.7,
  });

  // ---- 7. Flash illumination for hosts that light the scene, and the delayed thunder rumble.
  const lightDur = calm ? D : P2_AT + P2_DUR;
  fx.light({
    name: 'skyFlash', at: 0, dur: lightDur, color: 'primary', radius: 8 * k, pos: [strikeX, 1.7, -0.4],
    intensity: calm
      ? (u: number) => 0.8 * bright * exit(u * D)
      : (u: number) => 1.1 * bright * pulseAt(u * (P2_AT + P2_DUR)),
  });
  fx.sound('thunder', { at: 0.34, pitch: 0.84, volume: 0.72 });
  fx.feel({ at: 0.36, shake: 0.13 * bright });
}

export default defineEffect({
  id: 'weather.parked-trucks-flash',
  title: 'Parked trucks lightning flash',
  category: 'weather',
  kind: 'branch',
  objects: ['trucks'],
  elemental: true,
  events: ['weather.thunder', 'strike.lightning'],
  timing: 'once',
  duration: D,
  extent: EXTENT,
  extentMax: 5.2,
  center: [0, CENTER_Y],
  use: 'Play across a truck yard or roadside row of parked trucks when a lightning flash in the storm sky silhouettes them against the horizon.',
  find: {
    en: ['lightning flash silhouettes parked trucks', 'lightning over parked trucks', 'storm flash behind row of trucks', 'truck row silhouette lightning', 'parked semi trucks thunderstorm'],
    zh: ['闪电照亮停放的卡车', '雷击停车场货车剪影', '一排卡车的闪电剪影', '夜雨停车场闪电', '货车剪影闪光'],
  },
  params: {
    trucks: { default: 4, min: 3, max: 5, about: 'How many parked trucks stand in the row.' },
    spacing: { default: 1.78, min: 1.55, max: 1.95, about: 'Distance between the centres of neighbouring trucks, in units.' },
    truckSize: { default: 1, min: 0.85, max: 1.1, about: 'Size of each parked truck.' },
    depth: { default: 0.6, min: 0, max: 1, about: 'How far the parked row staggers back in depth: 0 for a single straight line.' },
    boltHeight: { default: 2.4, min: 1.6, max: 3, about: 'How high the lightning reaches above the ground line, in units.' },
    boltJag: { default: 0.5, min: 0.15, max: 0.95, about: 'How jagged the channel is and how far its forks spread.' },
    boltWidth: { default: 0.11, min: 0.06, max: 0.16, about: 'Thickness of the lightning channel in units.' },
    strike: { default: 0, min: -1.2, max: 1.2, about: 'Horizontal position of the strike along the row, in units.' },
    brightness: { default: 0.82, min: 0.45, max: 1, about: 'Overall brightness of the sky flash, horizon glow and ground pool.' },
    rain: { default: 70, min: 0, max: 140, about: 'Number of rain streaks falling through the flash: 0 for none.' },
  },
  variants: {
    boxRow: {
      about: 'A tight row of five box trucks under a tall, jagged bolt with heavy rain.',
      params: { trucks: 5, spacing: 1.55, truckSize: 0.98, boltHeight: 2.9, boltJag: 0.85, boltWidth: 0.12, strike: 0.8, depth: 0.8, brightness: 0.95, rain: 115 },
    },
    distantStorm: {
      about: 'A far pale-blue sheet flash over a wide row of five trucks with a slender distant bolt and no rain.',
      colors: ['#9ed8ff', '#3851a8', '#e8f8ff'],
      params: { trucks: 5, spacing: 1.82, truckSize: 1.05, boltHeight: 1.6, boltJag: 0.18, boltWidth: 0.06, strike: -1.1, depth: 0.15, brightness: 0.66, rain: 0 },
    },
    heavyRain: {
      about: 'Brilliant lightning and dense silver rain wash over five widely staggered trucks in a drenched lot.',
      colors: ['#b7f2ff', '#4a5cff', '#ff8fe0'],
      params: { trucks: 5, spacing: 1.95, truckSize: 1.1, boltHeight: 2.8, boltJag: 0.9, boltWidth: 0.13, depth: 0.95, brightness: 1, rain: 140 },
    },
    amberDry: {
      about: 'Warm amber lightning silhouettes three wide trucks on a quiet dry lot.',
      colors: ['#ffb347', '#b24a1e', '#ffe9a8'],
      params: { trucks: 3, spacing: 1.85, truckSize: 1.1, boltHeight: 2.1, boltJag: 0.5, strike: 1.1, depth: 0.35, brightness: 0.86, rain: 20 },
    },
  },
  build(fx) {
    parkedRow(fx, false);
  },
  reduced(fx) {
    parkedRow(fx, true);
  },
});
