import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { hookGlint, hookSilhouette } from '../../shapes/hook-glint-shaking-thread.ts';

type Params =
  | 'length'
  | 'shake'
  | 'waves'
  | 'hookSize'
  | 'glints'
  | 'glintSize'
  | 'sparkle'
  | 'thickness';

/** Two seconds: 30 whole drawings in toon (15 a second) and 24 in pixel (12 a second), so the loop closes cleanly. */
const PERIOD = 2;
const RELEASE = 0.5;

/** Closing curves: everything is gone before the release ends, so flat themes leave no ghost and soft ones no haze. */
const closeSize = keys([0, 1], [0.14, 1.02], [0.7, 0.1], [0.86, 0], [1, 0]);
const closeRibbon = keys([0, 1], [0.28, 1], [0.74, 0], [1, 0]);
const closeSparkle = keys([0, 1], [0.1, 1], [0.36, 0], [1, 0]);

/** Half-size of the quad the flat hook outline is drawn in, in hook-local units (see hookSilhouette). */
const HOOK_QUAD = 1.06;

/** A closed metal hook in its own frame (x right, y up, z toward the viewer; origin at the eye). */
type Solid = { kind: 'custom'; positions: number[]; indices: number[]; normals: number[] };

function hookSolid(): Solid {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const push = (x: number, y: number, z: number, nx: number, ny: number, nz: number): number => {
    positions.push(x, y, z);
    normals.push(nx, ny, nz);
    return positions.length / 3 - 1;
  };
  const tri = (a: number, b: number, c: number, nx: number, ny: number, nz: number): void => {
    const ax = positions[a * 3]!, ay = positions[a * 3 + 1]!, az = positions[a * 3 + 2]!;
    const bx = positions[b * 3]!, by = positions[b * 3 + 1]!, bz = positions[b * 3 + 2]!;
    const cx = positions[c * 3]!, cy = positions[c * 3 + 1]!, cz = positions[c * 3 + 2]!;
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
    if (fx * nx + fy * ny + fz * nz >= 0) indices.push(a, b, c);
    else indices.push(a, c, b);
  };
  const face = (pts: [number, number, number][], n: [number, number, number]): void => {
    const ids = pts.map(([x, y, z]) => push(x, y, z, n[0], n[1], n[2]));
    const [a, b, c, d] = ids as [number, number, number, number];
    tri(a, b, c, n[0], n[1], n[2]);
    tri(a, c, d, n[0], n[1], n[2]);
  };

  // 1. Eye ring at the top: a small torus in the hook's own plane, its axis pointing toward the viewer.
  const ringN = 14, tubeN = 6, major = 0.105, minor = 0.04;
  const base = positions.length / 3;
  for (let i = 0; i < ringN; i++) {
    const phi = (i / ringN) * TAU;
    const cp = Math.cos(phi), sp = Math.sin(phi);
    for (let j = 0; j < tubeN; j++) {
      const psi = (j / tubeN) * TAU;
      const cn = Math.cos(psi), sn = Math.sin(psi);
      const nx = cn * cp, ny = cn * sp, nz = sn;
      positions.push(major * cp + minor * nx, major * sp + minor * ny, minor * nz);
      normals.push(nx, ny, nz);
    }
  }
  const ringAt = (i: number, j: number): number => base + (i % ringN) * tubeN + (j % tubeN);
  for (let i = 0; i < ringN; i++) {
    for (let j = 0; j < tubeN; j++) {
      const a = ringAt(i, j), b = ringAt(i + 1, j), c = ringAt(i + 1, j + 1), d = ringAt(i, j + 1);
      const nx = normals[a * 3]! + normals[c * 3]!;
      const ny = normals[a * 3 + 1]! + normals[c * 3 + 1]!;
      const nz = normals[a * 3 + 2]! + normals[c * 3 + 2]!;
      tri(a, b, c, nx, ny, nz);
      tri(a, c, d, nx, ny, nz);
    }
  }

  // 2. Hook body: a flat bar swept along the centreline (straight shank, round bend, upturned point).
  const samples: { x: number; y: number; w: number; h: number }[] = [];
  for (let i = 0; i <= 3; i++) {
    const t = i / 3;
    samples.push({ x: 0, y: -0.05 - 0.57 * t, w: 0.056, h: 0.045 });
  }
  for (let i = 1; i <= 12; i++) {
    const th = Math.PI + (i / 12) * Math.PI;
    samples.push({ x: 0.19 + 0.19 * Math.cos(th), y: -0.62 + 0.19 * Math.sin(th), w: 0.056, h: 0.045 });
  }
  for (let i = 1; i <= 7; i++) {
    const t = i / 7;
    const v = 1 - t;
    samples.push({
      x: v * v * 0.38 + 2 * t * v * 0.4 + t * t * 0.32,
      y: v * v * -0.62 + 2 * t * v * -0.475 + t * t * -0.35,
      w: 0.056 * (1 - 0.78 * t), h: 0.045 * (1 - 0.65 * t),
    });
  }
  const n = samples.length;
  const tangents = samples.map((_, i) => {
    const a = samples[Math.max(0, i - 1)]!, b = samples[Math.min(n - 1, i + 1)]!;
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len] as const;
  });
  type Corner = { lp: [number, number, number]; rp: [number, number, number]; lm: [number, number, number]; rm: [number, number, number] };
  const rings: Corner[] = samples.map((s, i) => {
    const [tx, ty] = tangents[i]!;
    const nx = -ty, ny = tx;
    const lx = s.x - nx * s.w, ly = s.y - ny * s.w;
    const rx = s.x + nx * s.w, ry = s.y + ny * s.w;
    return { lp: [lx, ly, s.h], rp: [rx, ry, s.h], lm: [lx, ly, -s.h], rm: [rx, ry, -s.h] };
  });
  for (let i = 0; i < n - 1; i++) {
    const a = rings[i]!, b = rings[i + 1]!;
    const [tx, ty] = tangents[i]!;
    const sx = -ty, sy = tx;
    face([a.lp, a.rp, b.rp, b.lp], [0, 0, 1]);
    face([a.rm, a.lm, b.lm, b.rm], [0, 0, -1]);
    face([a.lm, a.lp, b.lp, b.lm], [-sx, -sy, 0]);
    face([a.rp, a.rm, b.rm, b.rp], [sx, sy, 0]);
  }
  const [t0x, t0y] = tangents[0]!;
  face([rings[0]!.lp, rings[0]!.lm, rings[0]!.rm, rings[0]!.rp], [-t0x, -t0y, 0]);
  const [tnx, tny] = tangents[n - 1]!;
  const last = rings[n - 1]!;
  face([last.lp, last.rp, last.rm, last.lm], [tnx, tny, 0]);

  return { kind: 'custom', positions, indices, normals };
}

const HOOK_SOLID = hookSolid();

/** Anchor spots where glints twinkle, in hook-local units; `thread` sits on the thread at that share instead. */
const GLINT_SPOTS: readonly { x: number; y: number; z: number; thread?: number }[] = [
  { x: 0.32, y: -0.35, z: 0.052 },
  { x: 0.19, y: -0.862, z: 0.052 },
  { x: 0, y: -0.36, z: 0.062 },
  { x: 0.432, y: -0.62, z: 0.052 },
  { x: 0, y: 0.145, z: 0.052 },
  { x: 0, y: 0, z: 0, thread: 0.8 },
  { x: 0.36, y: -0.52, z: 0.052 },
];

/** Shared builder for the normal and the reduced-motion version, so parts, colours and sounds never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const motion = calm ? 0.22 : 1;
  const bare = fx.partOff('hook');

  const L = p.length * k;
  const S = p.hookSize * k;
  const shake = p.shake * k * motion;
  const waves = Math.max(1, Math.round(p.waves));
  const glintN = Math.max(1, Math.round(p.glints));
  const glintSize = p.glintSize * k;
  const starSize = glintSize * (flat ? 0.86 : 1);
  const sparkleRate = p.sparkle * fx.intensity;
  const thickness = p.thickness * k * (flat ? 1.55 : 1);
  const liftK = 0.45 / (L + 0.35);

  const ph = fx.rand.range(0, TAU);
  const ph2 = fx.rand.range(0, TAU);
  const lean = fx.rand.range(-0.04, 0.04);

  // The thread pivots at the origin (the tied anchor) and hangs down; a travelling shiver and a slower pendulum
  // sway move it in x and in depth z, so the projection stays clear and the 3D view shows real depth.
  const threadAt = (s: number, u: number): [number, number, number] => {
    const g = Math.pow(s, 1.35);
    const sw = Math.pow(s, 1.7);
    const wx = Math.sin(TAU * (waves * s - 5 * u) + ph);
    const wz = Math.sin(TAU * (waves * s - 5 * u) + ph + 2.05);
    const sx = Math.sin(TAU * u + ph2);
    const sz = Math.sin(TAU * u + ph2 + 1.25);
    const dx = shake * (0.55 * g * wx + 0.8 * sw * sx);
    const z = shake * (0.5 * g * wz + 0.58 * sw * sz);
    const x = dx + lean * L * s;
    // A taut line shortens its vertical drop a little as it bows sideways.
    const y = -L * s + liftK * (dx * dx + z * z) * s;
    return [x, y, z];
  };
  const hangAt = (u: number): [number, number, number] => threadAt(1, u);
  const swingAt = (u: number): number => {
    const a = threadAt(1, u), b = threadAt(0.92, u);
    return Math.atan2(a[0] - b[0], -(a[1] - b[1]));
  };
  const yawAt = (u: number): number => {
    const a = threadAt(1, u), b = threadAt(0.92, u);
    const dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    return Math.max(-0.5, Math.min(0.5, -0.75 * (dz / len)));
  };
  // World point of a point in the hook's own frame, matching the view-space solid mesh's rotation.
  const hookPoint = (lx: number, ly: number, lz: number, u: number): [number, number, number] => {
    const hp = hangAt(u);
    const a = swingAt(u), b = yawAt(u);
    const c = Math.cos(a), s = Math.sin(a), t = Math.cos(b), h = Math.sin(b);
    return [
      hp[0] + S * (lx * c * t - ly * s + lz * c * h),
      hp[1] + S * (lx * s * t + ly * c + lz * s * h),
      hp[2] + S * (-lx * h + lz * t),
    ];
  };

  // ---- 1. The thread: a taut, shivering ribbon from the anchor down to the hook's eye.
  fx.ribbon({
    name: 'thread', dur: PERIOD, segments: 46,
    path: (s, u) => threadAt(s, u),
    width: thickness,
    taper: (s) => 0.72 + 0.28 * Math.sin(Math.PI * s),
    color: ['secondary', 'primary', 'accent', 'core', 'accent', 'primary', 'secondary'],
    glow: soft ? 0.55 : 0.12,
    close: { size: closeSize, alpha: closeRibbon },
  });

  // ---- 2. The hook: a solid metal prop hanging from the thread's end, swinging on its eye ring.
  fx.mesh({
    name: 'hook', space: 'view', geometry: HOOK_SOLID, size: S,
    pos: hangAt, rot: swingAt, tilt: yawAt,
    variation: 0, color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.58, emissive: 0.22,
    close: { size: closeSize },
    fallback: {
      shape: hookSilhouette,
      spec: {
        pos: hangAt, size: S * HOOK_QUAD, rot: swingAt,
        color: 'primary', color2: 'secondary', color3: 'accent',
        glow: soft ? 0.36 : 0.1,
        p: { sheen: 0.42, glow: soft ? 0.55 : 0 },
        close: { size: closeSize },
      },
    },
  });

  // ---- 3. Glints twinkling in turn on the hook and the lower thread; without the hook they ride the thread.
  for (let i = 0; i < Math.min(glintN, GLINT_SPOTS.length); i++) {
    const spot = GLINT_SPOTS[i]!;
    const phase = fx.rand.range(0, TAU);
    const cycles = 2 + (i % 3);
    const angle = fx.rand.range(-0.42, 0.42);
    const jitter = fx.rand.range(0.74, 1.2);
    const thin = fx.rand.range(0.13, 0.2);
    const ray = fx.rand.range(0.56, 0.78);
    const onThread = spot.thread ?? Math.max(0.34, 1 - 0.11 * i);
    const at = (u: number): [number, number, number] => {
      if (bare || spot.thread !== undefined) {
        const q = threadAt(onThread, u);
        return [q[0], q[1], q[2] + 0.04];
      }
      return hookPoint(spot.x, spot.y, spot.z, u);
    };
    fx.shape(hookGlint, {
      name: 'glints', dur: PERIOD,
      pos: at,
      size: (u: number) => starSize * jitter * (0.32 + 0.68 * Math.pow(0.5 + 0.5 * Math.sin(TAU * cycles * u + phase), 2.4)),
      rot: (u: number) => angle + 0.26 * Math.sin(TAU * u + phase),
      color: 'accent', color2: 'core', color3: 'primary',
      glow: soft ? 0.85 : 0.3,
      p: { core: 0.24, thin, ray, aura: 0.24 },
      close: { size: closeSize },
    });
  }

  // ---- 4. Loose sparkles shed from the hook, floating out through a shallow 3D pocket around it.
  if (sparkleRate > 0) {
    const sparkY = -L - 0.55 * S;
    fx.field({
      name: 'sparkles', sprite: 'flare',
      rate: sparkleRate, life: [0.6, 1.0],
      from3d: { shape: 'sphere', at: [0, sparkY, 0], r: 0.42 * S + 0.3 * shake + 0.08 },
      speed: [0.05, 0.3], drag: 2.2, tilt: 0.24, dragZ: 1.8, flow: { strength: 0.04, scale: 0.6, scroll: 0.5, z: 0.03 },
      size: [0.045 + 0.04 * glintSize, 0.075 + 0.1 * glintSize],
      sizeOver: keys([0, 0], [0.12, 1], [0.62, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.1, 1], [0.58, 0.9], [1, 0]),
      aspect: [1, 1.5],
      rot: [0, TAU], spin: [-1.6, 1.6],
      color: ['core', 'accent', 'secondary'],
      glow: 0.85,
      close: { size: closeSparkle },
    });
  }

  fx.sound('sparkle', { volume: 0.24, pitch: 1.2 });
  fx.sound('shimmer', { volume: 0.13, pitch: 0.94 });
}

export default defineEffect({
  id: 'light.hook-glint-shaking-thread',
  title: 'Glinting hook on a shaking thread',
  category: 'light',
  use: 'Place at the anchor point where a line is tied; a metal hook hangs below on a shivering thread while glints twinkle on the hook and loose sparkles shed from it.',
  find: {
    en: ['glinting hook on a shaking thread', 'shaking thread with a hanging hook', 'trembling line with a glinting hook', 'dangling hook catching the light', 'shivering cord and glinting hook'],
    zh: ['抖动的细线与闪光的钩子', '线上晃动的金属钩闪亮', '颤动的绳子和钩子', '闪光的吊钩', '抖纹细线挂钩'],
  },
  events: ['objective', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.25,
  extentMax: 2.15,
  center: [0.08, -0.84],
  kind: 'cord',
  objects: ['hook'],
  elemental: true,
  params: {
    length: { default: 1.05, min: 0.7, max: 1.4, about: 'Length of the hanging thread from the anchor to the hook eye, in units.' },
    shake: { default: 0.2, min: 0.06, max: 0.36, about: 'How far the thread and hook shiver sideways and in depth, in units.' },
    waves: { default: 2, min: 1, max: 4, about: 'Number of ripples running down the shivering thread at once.' },
    hookSize: { default: 0.62, min: 0.45, max: 0.82, about: 'Height of the metal hook in units.' },
    glints: { default: 4, min: 2, max: 7, about: 'Number of glints twinkling on the hook and thread.' },
    glintSize: { default: 0.22, min: 0.13, max: 0.34, about: 'Size of each glint star and of the sparkles it sheds.' },
    sparkle: { default: 8, min: 0, max: 22, about: 'Loose sparkles shed from the hook each second; 0 for none.' },
    thickness: { default: 0.075, min: 0.045, max: 0.11, about: 'Thickness of the thread in units.' },
  },
  variants: {
    goldenHook: {
      about: 'A warm brass hook on a golden cord with large slow glints and plenty of shed sparkles.',
      colors: ['#ffc857', '#a75a1e', '#ffe9a8', '#fff8dd'],
      params: { length: 1.0, shake: 0.24, waves: 3, hookSize: 0.74, glints: 6, glintSize: 0.28, sparkle: 16, thickness: 0.085 },
    },
    fineLine: {
      about: 'A thin pale line whipping in quick ripples with a small hook and a few tiny glints.',
      colors: ['#cfeaff', '#3d6fb8', '#8fd2ff', '#f4fdff'],
      speed: 1.25,
      params: { length: 1.3, shake: 0.3, waves: 4, hookSize: 0.48, glints: 3, glintSize: 0.14, sparkle: 5, thickness: 0.05 },
    },
    ironShackle: {
      about: 'A heavy dark iron hook on a thick short rope that barely shivers, with big slow glints and no shed sparkles.',
      colors: ['#c9d2e0', '#3a4356', '#8fa3c4', '#eef3ff'],
      speed: 0.75,
      params: { length: 0.8, shake: 0.08, waves: 1, hookSize: 0.8, glints: 2, glintSize: 0.32, sparkle: 0, thickness: 0.11 },
    },
    calmHang: {
      about: 'A quiet, slow sway with a small light hook and two calm glints, for a resting lure or sign with no shed sparkles.',
      speed: 0.65,
      params: { length: 1.25, shake: 0.06, waves: 1, hookSize: 0.52, glints: 2, glintSize: 0.14, sparkle: 0, thickness: 0.055 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
