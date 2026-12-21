import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { clayChip, clayDisc, dustCloud, dustRing, woodBar } from '../../shapes/clay-disc-launcher.ts';

type Params = 'reach' | 'arc' | 'windUp' | 'discSize' | 'spin' | 'wobble' | 'chunks' | 'dust' | 'frame';

// A one-shot throw: wind the wooden arm back, snap it forward, fly the clay disc in a high arc, and shatter it into
// clay and dust where it lands. The longest flight path is 0.30 + 0.18 + 0.56 = 1.04 s, and the landing dust, shards
// and the dissolving launcher all finish by 1.50 s.
const DURATION = 1.56;
const FLIGHT = 0.56;
const SNAP = 0.18;
const FOLLOW = 0.16;
const TILT_REST = -0.5;
const TILT_WOUND = -1.3;
const TILT_REL = 0.62;
const TILT_END = 1.16;
const ARM = 0.82;
const PIVOT_X = 0.08;
const PIVOT_Z = 0.86;
// The flat 3D view looks down 30 degrees: a height in ground space projects to this share of it on screen.
const VIEW_Y = 0.8660254037844386;

/** Timber members of the frame at frame size 1: [right, away, height], length, tilt from vertical, ground turn. */
const FRAME_BEAMS: readonly { pos: Vec3; size: number; tilt: number; rot: number }[] = [
  // two ground skids along the throw
  { pos: [-0.34, -0.17, 0.14], size: 0.72, tilt: Math.PI / 2, rot: 0 },
  { pos: [-0.34, 0.17, 0.14], size: 0.72, tilt: Math.PI / 2, rot: 0 },
  // back axle tying the skids across
  { pos: [-0.34, -0.25, 0.14], size: 0.5, tilt: Math.PI / 2, rot: Math.PI / 2 },
  // uprights
  { pos: [-0.02, -0.17, 0.12], size: 0.78, tilt: 0, rot: 0 },
  { pos: [-0.02, 0.17, 0.12], size: 0.78, tilt: 0, rot: 0 },
  // top crossbar carrying the pivot
  { pos: [-0.02, -0.24, 0.88], size: 0.48, tilt: Math.PI / 2, rot: Math.PI / 2 },
  // diagonal braces from the back skids to the top
  { pos: [-0.32, -0.11, 0.12], size: 0.77, tilt: 0.43, rot: 0 },
  { pos: [-0.32, 0.11, 0.12], size: 0.77, tilt: 0.43, rot: 0 },
];

/**
 * Shared builder for the full and reduced-motion plays. The wooden launcher stands on the ground at the effect
 * origin, throws along +x; the clay disc rides its cup, flies in an arc and breaks on landing into clay chips, dust
 * clouds, a rolling ground ring and a spray of fine grit. The launcher, arm and pivot are 3D meshes, the dust is a
 * procedural volume with 3D puffs, the chips are tumbling mesh shards, and the ground rings lie in the floor plane.
 */
function paint(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const look = fx.look;
  const soft = look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  const fs = p.frame * k;
  const discR = p.discSize * k;
  const phase = fx.rand.next() * TAU;

  const tRel = Math.round((p.windUp + SNAP) * 1000) / 1000;
  const tLand = Math.round((tRel + FLIGHT) * 1000) / 1000;
  const fadeStart = tLand + 0.05;
  const erodeAt = (age: number): number => ease.inOut(clamp01((age - fadeStart) / 0.32));
  const vanish = (u: number): number => 1 - erodeAt(u * DURATION);

  const wob = calm ? p.wobble * 0.45 : p.wobble;
  const spin = calm ? p.spin * 0.55 : p.spin;

  // ---- geometry: the pivot and arm tip, and the release point where the cup lets the disc go.
  const pivotX = PIVOT_X * fs;
  const pivotZ = PIVOT_Z * fs;
  const armLen = ARM * fs;
  const tipX = (tilt: number): number => pivotX + armLen * Math.sin(tilt);
  const tipZ = (tilt: number): number => pivotZ + armLen * Math.cos(tilt);
  const launchX = tipX(TILT_REL);
  const launchZ = tipZ(TILT_REL);
  const landX = p.reach;
  const landZ = discR;

  const tiltAt = (age: number): number => {
    if (age <= 0) return TILT_REST;
    if (age < p.windUp) return TILT_REST + (TILT_WOUND - TILT_REST) * ease.inOut(age / p.windUp);
    if (age < tRel) return TILT_WOUND + (TILT_REL - TILT_WOUND) * ease.inCubic((age - p.windUp) / SNAP);
    if (age < tRel + FOLLOW) return TILT_REL + (TILT_END - TILT_REL) * ease.outCubic((age - tRel) / FOLLOW);
    return TILT_END;
  };

  // ---- the flight in 3D (right, height), and its projection into the flat view plane.
  const flightAt = (u: number): Vec2 => {
    const t = clamp01(u);
    const x = launchX + (landX - launchX) * t;
    const base = launchZ + (landZ - launchZ) * t;
    const hop = 4 * p.arc * t * (1 - t);
    const weave = wob * 0.16 * Math.sin(TAU * 1.5 * t + phase) * Math.sin(Math.PI * t);
    return [x, base + hop + weave];
  };
  const flightScreen = (u: number): Vec2 => {
    const [x, h] = flightAt(u);
    return [x, h * VIEW_Y];
  };
  const discPos = (age: number): Vec2 => {
    if (age <= tRel) {
      const tilt = tiltAt(age);
      return [tipX(tilt), tipZ(tilt) * VIEW_Y];
    }
    if (age <= tLand) return flightScreen((age - tRel) / FLIGHT);
    return [landX, landZ * VIEW_Y];
  };
  const discAngle = (age: number): number => {
    const roll = 0.55;
    if (age <= tRel) return phase - roll * (tiltAt(age) - TILT_WOUND);
    return phase - roll * (TILT_REL - TILT_WOUND) + TAU * spin * clamp01((age - tRel) / FLIGHT);
  };
  const discBank = (age: number): number => {
    if (age <= tRel) return 0.92;
    const t = clamp01((age - tRel) / FLIGHT);
    return 0.92 - 0.38 * wob * Math.sin(TAU * 1.5 * t + phase + 0.9);
  };
  const discLife = (age: number): number => (age < tLand ? 1 : 1 - ease.out(clamp01((age - tLand) / 0.05)));
  const discW = (u: number): number => discR * discLife(u * DURATION);
  const discH = (u: number): number => discR * VIEW_Y * discBank(u * DURATION) * discLife(u * DURATION);

  // ---- 1. The wooden launcher frame on the ground: skids, axles, uprights, crossbar and braces.
  for (const b of FRAME_BEAMS) {
    const pos: Vec3 = [b.pos[0] * fs, b.pos[1] * fs, b.pos[2] * fs];
    const len = b.size * fs;
    const dx = Math.cos(b.rot) * Math.sin(b.tilt);
    const dy = Math.sin(b.rot) * Math.sin(b.tilt);
    const dz = Math.cos(b.tilt);
    const p0: Vec2 = [pos[0], 0.5 * pos[1] + VIEW_Y * pos[2]];
    const p1: Vec2 = [pos[0] + len * dx, 0.5 * (pos[1] + len * dy) + VIEW_Y * (pos[2] + len * dz)];
    const fx0 = (p0[0] + p1[0]) * 0.5;
    const fy0 = (p0[1] + p1[1]) * 0.5;
    const flatRot = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
    const flatHalf = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) * 0.5;
    fx.mesh({
      name: 'launcher', geometry: 'column',
      pos, size: len, tilt: b.tilt, rot: b.rot,
      erode: (u) => erodeAt(u * DURATION),
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.32, emissive: 0.08,
      fallback: {
        shape: woodBar,
        spec: {
          pos: [fx0, fy0], rot: flatRot,
          size: [(u) => flatHalf * vanish(u), (u) => 0.22 * len * vanish(u)],
          color: 'primary', color2: 'secondary', color3: 'accent',
        },
      },
    });
  }

  // ---- 2. The throwing arm, pivoting at the top of the frame: winds back, snaps forward, follows through.
  fx.mesh({
    name: 'launcher', geometry: 'column',
    pos: [pivotX, 0, pivotZ], size: armLen,
    tilt: (u) => tiltAt(u * DURATION),
    erode: (u) => erodeAt(u * DURATION),
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.38, emissive: 0.08,
    fallback: {
      shape: woodBar,
      spec: {
        pos: (u) => {
          const tilt = tiltAt(u * DURATION);
          return [pivotX + 0.5 * armLen * Math.sin(tilt), VIEW_Y * (pivotZ + 0.5 * armLen * Math.cos(tilt))];
        },
        rot: (u) => Math.PI / 2 - tiltAt(u * DURATION),
        size: [(u) => 0.5 * armLen * vanish(u), (u) => 0.22 * armLen * vanish(u)],
        color: 'primary', color2: 'secondary', color3: 'accent',
      },
    },
  });

  // ---- 3. The clay disc: sits in the cup through the wind-up, spins through the air and breaks on landing.
  fx.shape(clayDisc, {
    name: 'disc', dur: DURATION,
    pos: (u) => discPos(u * DURATION),
    rot: (u) => {
      const age = u * DURATION;
      if (age <= tRel) return -(tiltAt(age) - TILT_REL) * 0.5;
      const t = clamp01((age - tRel) / FLIGHT);
      return wob * 0.9 * Math.sin(TAU * 1.5 * t + phase);
    },
    size: [discW, discH],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.2 : 0.04,
    p: { phase: (u) => discAngle(u * DURATION), notches: 3 },
  });

  // ---- 4. The dusty arc the disc leaves behind in flight: a broad pale trail and a thinner bright line.
  fx.ribbon({
    name: 'trail', at: tRel, dur: FLIGHT, segments: 22,
    path: (s, u) => {
      const head = clamp01(u);
      return flightScreen(Math.max(0, head - 0.52 * (1 - s)));
    },
    width: (u) => 0.2 * k * keys([0, 0.16], [0.08, 1], [0.82, 0.85], [0.96, 0], [1, 0])(u),
    taper: (s) => Math.pow(s, 0.7),
    color: ['accent', 'secondary', 'primary'],
    glow: soft ? 0.5 : 0.08,
    alpha: 1,
  });
  fx.ribbon({
    name: 'trail', at: tRel, dur: FLIGHT, segments: 18,
    path: (s, u) => {
      const head = clamp01(u);
      return flightScreen(Math.max(0, head - 0.3 * (1 - s)));
    },
    width: (u) => 0.066 * k * keys([0, 0.14], [0.1, 1], [0.8, 0.8], [0.96, 0], [1, 0])(u),
    taper: (s) => s * s,
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.9 : 0.1,
    alpha: 1,
  });

  // ---- 5. Dust: billowing clouds (a procedural volume with an ordinary shape fallback) and 3D puffs at launch
  //         and at the crash, each following the game's gravity and wind.
  const dustK = p.dust * k;
  fx.volume({
    name: 'dust', material: 'earth', fallback: dustCloud,
    at: tRel, dur: 0.42,
    pos: (u) => [0.1 * fs + 0.36 * ease.outCubic(u), 0.3 * fs + 0.38 * ease.outCubic(u)],
    size: (u) => dustK * (0.76 + 1.0 * ease.outCubic(u)),
    thickness: 0.7, density: 1, turbulence: 0.9, flow: 0.5,
    color: 'primary', color2: 'accent', color3: 'secondary',
    glow: soft ? 0.25 : 0.04,
    alpha: keys([0, 0], [0.1, 0.96], [0.56, 0.8], [0.9, 0], [1, 0]),
    p: { age: (u) => u, drift: 0.34, turn: 0.31 },
  });
  fx.volume({
    name: 'dust', material: 'earth', fallback: dustCloud,
    at: tLand, dur: 0.46,
    pos: (u) => [landX + 0.1 * ease.outCubic(u), 0.16 + 0.44 * ease.outCubic(u)],
    size: (u) => dustK * (0.85 + 1.25 * ease.outCubic(u)),
    thickness: 0.74, density: 1.1, turbulence: 1, flow: 0.5,
    color: 'primary', color2: 'accent', color3: 'secondary',
    glow: soft ? 0.25 : 0.04,
    alpha: keys([0, 0], [0.08, 0.96], [0.56, 0.8], [0.9, 0], [1, 0]),
    p: { age: (u) => u, drift: 0.42, turn: 0.71 },
  });
  fx.field({
    name: 'dust', sprite: 'puff', at: tRel, emit: 0.06,
    count: Math.round((7 + 13 * p.dust) * fx.intensity),
    life: [0.22, 0.36],
    from3d: { shape: 'sphere', r: 0.16 * fs, at: [launchX - 0.05, launchZ * VIEW_Y - 0.04, 0] },
    speed: [0.45, 1.4], gravity: -0.35, drag: 2.4, dragZ: 2.4,
    flow: { strength: 0.14, scale: 0.5, scroll: 1.0, z: 0.2 },
    size: [0.09 * dustK, 0.2 * dustK],
    sizeOver: keys([0, 0.25], [0.14, 0.72], [0.42, 1], [0.74, 0.82], [0.92, 0], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 0.9], [0.5, 0.7], [0.84, 0.32], [1, 0]),
    color: ['core', 'primary', 'accent', 'secondary'],
    glow: soft ? 0.28 : 0.04,
  });
  fx.field({
    name: 'dust', sprite: 'puff', at: tLand, emit: 0.08,
    count: Math.round((12 + 20 * p.dust) * fx.intensity),
    life: [0.24, 0.38],
    from3d: { shape: 'sphere', r: discR * 0.75, at: [landX, 0.14, 0] },
    speed: [0.55, 1.8], gravity: -0.3, drag: 2.1, dragZ: 2.1,
    flow: { strength: 0.16, scale: 0.55, scroll: 1.0, z: 0.22 },
    size: [0.12 * dustK, 0.28 * dustK],
    sizeOver: keys([0, 0.2], [0.14, 0.68], [0.42, 1], [0.72, 0.86], [0.92, 0], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 0.9], [0.5, 0.72], [0.84, 0.35], [1, 0]),
    color: ['core', 'primary', 'accent', 'secondary'],
    glow: soft ? 0.28 : 0.04,
  });

  // ---- 6. Dust rings rolling outward on the floor at the snap of the arm and at the crash.
  const launchRing = 0.95 * fs * k;
  fx.shape(dustRing, {
    name: 'ring', space: 'ground', at: tRel, dur: 0.3,
    pos: [0.06 * fs, 0],
    size: launchRing,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.25 : 0.03,
    alpha: 1,
    p: {
      radius: (u) => 0.1 + 0.52 * ease.outCubic(u),
      width: keys([0, 0.24], [0.35, 0.18], [0.84, 0.04], [0.96, 0], [1, 0]),
      ragged: keys([0, 0.25], [0.45, 0.5], [1, 0.95]),
    },
  });
  const landRing = (0.86 + 0.56 * p.dust) * k;
  fx.shape(dustRing, {
    name: 'ring', space: 'ground', at: tLand, dur: 0.36,
    pos: [landX, 0],
    size: landRing,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.25 : 0.03,
    alpha: 1,
    p: {
      radius: (u) => 0.08 + 0.54 * ease.outCubic(u),
      width: keys([0, 0.2], [0.3, 0.15], [0.84, 0.035], [0.96, 0], [1, 0]),
      ragged: keys([0, 0.28], [0.45, 0.52], [1, 0.95]),
    },
  });

  // ---- 7. Clay shards: tumbling chunks and fine chips from the broken disc, plus crumbs shed at the launch.
  const chunkR = discR * 0.38;
  const chunkCurve = keys([0, 0.35], [0.07, 1], [0.62, 0.92], [0.94, 0], [1, 0]);
  fx.mesh({
    name: 'shards', geometry: 'shards', at: tLand, dur: 0.46,
    count: Math.max(3, Math.round(p.chunks * fx.intensity)),
    pos: [landX, 0, 0.1 * discR + 0.04],
    radius: discR * 0.5,
    size: (u) => chunkR * chunkCurve(u),
    speed: 1.25, lift: 2.6, gravity: 7.5, drag: 0.85, spin: 7,
    variation: 0.55,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.4, emissive: 0.1,
    fallback: {
      shape: clayChip,
      spec: {
        at: tLand, dur: 0.46,
        pos: [landX, 0.16],
        size: (u) => chunkR * 2.1 * chunkCurve(u),
        color: 'primary', color2: 'secondary', color3: 'accent',
      },
    },
  });
  fx.field({
    name: 'shards', sprite: 'shard', at: tLand, emit: 0.06,
    count: Math.round((p.chunks * 2 + 4) * fx.intensity),
    life: [0.26, 0.4],
    from3d: { shape: 'sphere', r: discR * 0.6, at: [landX, 0.16, 0] },
    speed: [0.9, 2.3], gravity: 7.0, drag: 0.7, dragZ: 0.8,
    flow: { strength: 0.1, scale: 0.5, scroll: 0.9, z: 0.15 },
    size: [0.032 * k, 0.068 * k],
    sizeOver: keys([0, 0.4], [0.08, 1], [0.7, 0.85], [0.94, 0], [1, 0]),
    alphaOver: keys([0, 0], [0.06, 1], [0.62, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent', 'secondary'],
    glow: soft ? 0.35 : 0.06,
  });
  // ---- 8. The snapping arm's whoosh, the clay crashing and a little camera thump on each.
  fx.signal('launch', tRel);
  fx.signal('impact', tLand);
  fx.feel({ at: tRel, shake: 0.05 });
  fx.feel({ at: tLand, shake: 0.16 });
  fx.sound('whoosh', { at: tRel, volume: 0.45, pitch: 0.85 });
  fx.sound('hit', { at: tLand, volume: 0.5, pitch: 0.78 });
}

export default defineEffect({
  id: 'projectile.clay-disc-launcher',
  title: 'Clay disc launcher',
  category: 'projectile',
  use: 'Place on a wooden launcher on the ground when it snaps an arm forward and throws a clay target disc in an arc that breaks on landing.',
  find: {
    en: [
      'wooden launcher throwing clay disc',
      'catapult flings clay target disc',
      'sling arm throws clay pigeon',
      'wooden siege frame launches clay disc',
      'clay disc shatters on landing',
    ],
    zh: ['木制投石器抛出陶土圆盘', '弹射木臂投掷陶盘', '泥盘飞出后碎裂', '投石架抛射黏土飞盘'],
  },
  events: ['projectile.fire'],
  timing: 'once',
  duration: DURATION,
  center: [1.15, 0.95],
  extent: 2.25,
  extentMax: 4.2,
  kind: 'trail',
  objects: ['launcher'],
  params: {
    reach: { default: 2.5, min: 1.6, max: 3.1, about: 'Horizontal distance from the launcher to where the clay disc lands, in units.' },
    arc: { default: 1, min: 0.5, max: 1.3, about: 'Extra height of the disc arc above the straight line from release to landing, in units.' },
    windUp: { default: 0.16, min: 0.07, max: 0.3, about: 'Seconds the wooden arm winds back before it snaps forward.' },
    discSize: { default: 0.32, min: 0.22, max: 0.4, about: 'Radius of the clay disc in units.' },
    spin: { default: 2.4, min: 0.5, max: 4.5, about: 'Revolutions the clay disc turns through in flight.' },
    wobble: { default: 0.25, min: 0, max: 0.55, about: 'Sideways weave and bank of the disc in flight; 0 for a clean arc.' },
    chunks: { default: 9, min: 3, max: 18, about: 'Clay shards the disc breaks into where it lands.' },
    dust: { default: 0.66, min: 0.35, max: 1, about: 'Size of the dust clouds and rings thrown up at launch and landing.' },
    frame: { default: 1, min: 0.75, max: 1.15, about: 'Size of the wooden launcher frame relative to the default.' },
  },
  variants: {
    heavy: {
      about: 'A larger, heavier launcher throws a thick disc in a high slow arc with many clay chunks and thick dust.',
      colors: ['#ff7a3c', '#5a2c16', '#ffd27a'],
      params: { frame: 1.15, discSize: 0.4, arc: 1.25, reach: 3, chunks: 16, dust: 0.95, spin: 1.7, wobble: 0.16, windUp: 0.24 },
      speed: 0.9,
    },
    quick: {
      about: 'A small fast throw skims low, spins hard and breaks into a few chips and a light puff of dust.',
      colors: ['#f2d39b', '#8f6236', '#ffb347'],
      params: { windUp: 0.08, arc: 0.5, reach: 2.1, spin: 4.2, wobble: 0.1, dust: 0.42, chunks: 5 },
      speed: 1.2,
    },
    mini: {
      about: 'A compact toy-sized launcher with a small disc and a short hop that fits small characters.',
      params: { frame: 0.75, discSize: 0.23, reach: 1.8, arc: 0.62, dust: 0.42, chunks: 5, spin: 3.4 },
    },
    muddy: {
      about: 'Dark wet clay that bursts into a wide muddy cloud and heavy clods with little flight.',
      colors: ['#8a5a2b', '#2f1c12', '#c9a26b'],
      params: { arc: 0.9, reach: 2.4, dust: 1, chunks: 18, spin: 1.5, wobble: 0.38, windUp: 0.22 },
      speed: 0.85,
    },
  },
  build(fx) {
    paint(fx, false);
  },
  reduced(fx) {
    paint(fx, true);
  },
});
