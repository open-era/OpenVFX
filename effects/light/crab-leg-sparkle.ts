import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { crabShell, crabStar } from '../../shapes/crab-leg-sparkle.ts';

type Params = 'scale' | 'arch' | 'bow' | 'glints' | 'glintSize' | 'sweep' | 'trail' | 'band' | 'motes' | 'moteSize';
type V3 = [number, number, number];

const DURATION = 2;
const SEGMENTS = 4;
/**
 * Design joints [right, height, away] of a walking leg bent like an arch: the foot at the left, the knee high up,
 * a short knuckle, the shin coming down and the pointed claw tip on the ground at the right.
 */
const JOINTS: readonly (readonly [number, number, number])[] = [
  [-0.78, 0.0, 0.0],
  [-0.42, 0.8, 0.13],
  [-0.10, 1.0, 0.18],
  [0.30, 0.54, 0.09],
  [0.62, 0.0, 0.0],
];
const RADII = [0.15, 0.145, 0.12, 0.105] as const;
/** Lathe profile of a shell segment as [radius share, height share]; the ends pinch into the knuckle joints. */
const SHELL_PROFILE: readonly (readonly [number, number])[] = [
  [0.58, 0], [0.86, 0.06], [1.0, 0.26], [0.98, 0.55], [0.86, 0.82], [0.58, 1],
];
/** The dactyl tapers to a point: its last profile station has radius zero. */
const CLAW_PROFILE: readonly (readonly [number, number])[] = [
  [0.60, 0], [0.88, 0.07], [1.0, 0.24], [0.86, 0.48], [0.62, 0.70], [0.30, 0.88], [0, 1],
];
const LEG_ROLES: readonly (readonly [Role, Role, Role])[] = [
  ['primary', 'secondary', 'accent'],
  ['accent', 'primary', 'secondary'],
  ['primary', 'secondary', 'accent'],
  ['accent', 'secondary', 'primary'],
];

interface Shell {
  readonly a: V3;
  readonly b: V3;
  readonly mid: [number, number];
  readonly yaw: number;
  readonly tilt: number;
  readonly rot: number;
  readonly profile: [number, number][];
  readonly hw: number;
  readonly hh: number;
  readonly ra: number;
  readonly rb: number;
  readonly bulge: number;
  readonly cap: number;
}

/** The leg blooms in on the first drawings and shrinks away at the end, so nothing lingers. */
const openCurve = (u: number): number => {
  const rise = ease.outCubic(clamp01(u / 0.12));
  const fall = 1 - ease.in(clamp01((u - 0.86) / 0.09));
  return Math.min(rise, fall);
};

function make(fx: Fx, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const S0 = p.scale * k;
  const soft = fx.look.edge > 0.2;
  const S = (u: number): number => S0 * openCurve(u);

  // ---- 0. Contact shadow on the ground under the arch, shrinking with the leg.
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: DURATION,
    pos: (u: number): V3 => [-0.12 * S(u), 0.02 * S(u), 0.012],
    size: [(u: number): number => 0.8 * S(u), (u: number): number => 0.13 * S(u)],
    color: 'secondary', color2: 'secondary', color3: 'accent',
    alpha: 0.32, glow: 0,
    p: { radius: 0.86, hole: -0.14, bloom: 0.06 },
  });

  // ---- 1. The crab leg: four turned shell solids chained in space from the foot over the knee down to the tip.
  // The knee settles a little as the leg bows in depth, so the depth parameter also reads in the 2D view.
  const settle = 1 - 0.06 * (p.bow - 1);
  const joints: V3[] = JOINTS.map(([x, h, a]) => [x, h * p.arch * settle, a * p.bow]);
  const shells: Shell[] = [];
  for (let i = 0; i < SEGMENTS; i += 1) {
    const A = joints[i]!;
    const B = joints[i + 1]!;
    const dx = B[0] - A[0];
    const dh = B[1] - A[1];
    const da = B[2] - A[2];
    const len = Math.max(1e-3, Math.hypot(dx, dh, da));
    const r = RADII[i]!;
    const tilt = Math.atan2(Math.hypot(dx, da), dh);
    const yaw = Math.atan2(da, dx);
    const rot = Math.atan2(-dx, dh);
    const profile = (i === SEGMENTS - 1 ? CLAW_PROFILE : SHELL_PROFILE).map(([rf, hf]) => [rf * r, hf * len] as [number, number]);
    const hw = r * 1.35;
    const hh = len / 2 + r * 1.08;
    const r0 = profile[0]![0] / hw;
    const r1 = profile[profile.length - 1]![0] / hw;
    const peak = Math.max(...profile.map((q) => q[0])) / hw;
    shells.push({
      a: A, b: B, mid: [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], yaw, tilt, rot, profile, hw, hh,
      ra: r0, rb: r1, bulge: Math.max(0, peak - (r0 + r1) / 2), cap: len / 2 / hh,
    });
  }
  for (let i = 0; i < shells.length; i += 1) {
    const s = shells[i]!;
    const [c0, c1, c2] = LEG_ROLES[i]!;
    fx.mesh({
      name: 'leg', dur: DURATION,
      geometry: { kind: 'lathe', profile: s.profile, segments: 14 },
      size: S,
      pos: (u: number): V3 => [s.a[0] * S(u), s.a[2] * S(u), s.a[1] * S(u)],
      rot: s.yaw, tilt: s.tilt, variation: 0,
      color: c0, color2: c1, color3: c2, rim: 0.62, emissive: i === SEGMENTS - 1 ? 0.18 : 0.1,
      fallback: {
        shape: crabShell,
        spec: {
          dur: DURATION,
          pos: (u: number): [number, number] => [s.mid[0] * S(u), s.mid[1] * S(u)],
          size: [(u: number): number => s.hw * S(u), (u: number): number => s.hh * S(u)],
          rot: s.rot,
          color: c0, color2: c1, color3: c2, glow: soft ? 0.22 : 0.1,
          p: { ra: s.ra, rb: s.rb, bulge: s.bulge, cap: s.cap, sheen: 0.55, glow: soft ? 0.26 : 0.06 },
        },
      },
    });
  }

  // A point along the leg's centreline as share 0 (foot) .. 1 (claw tip), `front` radii toward the viewer.
  const spans = shells.map((s) => Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]));
  const cum: number[] = [0];
  for (const span of spans) cum.push((cum[cum.length - 1] ?? 0) + span);
  const total = cum[cum.length - 1] ?? 1;
  const radiusAt = (s: Shell, f: number): number => {
    const z = f * Math.max(1e-4, Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]));
    for (let i = 0; i + 1 < s.profile.length; i += 1) {
      const a = s.profile[i]!;
      const b = s.profile[i + 1]!;
      if (z <= b[1]) return lerp(a[0], b[0], clamp01((z - a[1]) / Math.max(1e-6, b[1] - a[1])));
    }
    return s.profile[s.profile.length - 1]![0];
  };
  const legPoint = (share: number, front: number): V3 => {
    const d = clamp01(share) * total;
    let i = 0;
    while (i < shells.length - 1 && d > (cum[i + 1] ?? total)) i += 1;
    const s = shells[i]!;
    const d0 = cum[i] ?? 0;
    const d1 = cum[i + 1] ?? total;
    const f = d1 > d0 ? clamp01((d - d0) / (d1 - d0)) : 0;
    return [lerp(s.a[0], s.b[0], f), lerp(s.a[1], s.b[1], f), -lerp(s.a[2], s.b[2], f) + front * radiusAt(s, f)];
  };
  const legAt = (share: number, front: number, u: number): V3 => {
    const pt = legPoint(share, front);
    const sc = S(u);
    return [pt[0] * sc, pt[1] * sc, pt[2] * sc];
  };

  // ---- 2. The sweep: a bright star of light travels up the shell with a glowing sheen band trailing behind it.
  const T0 = 0.12;
  const span = Math.max(0.12, 0.56 * p.sweep);
  const prog = (u: number): number => clamp01((u - T0) / span);
  const head = (u: number): number => ease.inOut(prog(u));
  const invInOut = (y: number): number => (y < 0.5 ? Math.sqrt(y * 0.5) : 1 - Math.sqrt(Math.max(0, (1 - y) * 0.5)));
  const tail = (u: number): number => {
    if (calm) return 0;
    const pr = prog(u);
    return Math.max(0, head(u) - p.trail * Math.pow(Math.max(0, Math.sin(Math.PI * pr)), 0.7));
  };
  fx.ribbon({
    name: 'sheen', dur: DURATION, segments: 22,
    path: (s: number, u: number): V3 => legAt(s, 1.12, u),
    head: calm ? 1 : head,
    tail,
    width: (u: number): number => S0 * p.band * (calm ? Math.sin(Math.PI * clamp01(u)) * (0.72 + 0.22 * Math.sin(TAU * 1.3 * u)) : openCurve(u)),
    taper: (s: number): number => 0.2 + 0.8 * Math.pow(Math.sin(Math.PI * clamp01(s)), 0.8),
    color: ['secondary', 'primary', 'accent', 'core'],
    glow: soft ? 0.6 : 0.18,
  });

  const glintSize = p.glintSize * S0;

  // ---- 3. The leading sparkle riding the head of the sweep (in reduced motion it twinkles calmly on the knee).
  const leadEnv = (u: number): number => {
    if (calm) return Math.pow(Math.sin(Math.PI * clamp01(u)), 0.6) * (0.72 + 0.28 * Math.sin(TAU * 1.6 * u));
    const pr = prog(u);
    return pr <= 0 || pr >= 1 ? 0 : Math.pow(Math.sin(Math.PI * pr), 0.55);
  };
  fx.shape(crabStar, {
    name: 'sparkles', dur: DURATION,
    pos: (u: number): V3 => legAt(calm ? 0.52 : head(u), 1.2, u),
    size: (u: number): number => glintSize * (calm ? 0.78 + 0.22 * leadEnv(u) : 0.5 + 0.55 * leadEnv(u)),
    rot: (u: number): number => 0.16 + 0.5 * Math.sin(TAU * 0.9 * u + 0.4),
    color: 'accent', color2: 'core', color3: 'primary',
    alpha: leadEnv,
    glow: soft ? 0.85 : 0.3,
    p: { core: 0.28, thin: 0.2, ray: 0.86, diag: 0.52, aura: 0.3 },
  });

  // ---- 4. Twinkling star glints along the shell, flashing in sequence as the sweep passes each one.
  const n = Math.min(7, Math.max(2, Math.round(p.glints * Math.sqrt(k))));
  const tints: readonly (readonly [Role, Role, Role])[] = [
    ['accent', 'core', 'primary'],
    ['primary', 'core', 'accent'],
    ['accent', 'core', 'secondary'],
    ['primary', 'core', 'accent'],
  ];
  for (let i = 0; i < n; i += 1) {
    const share = clamp01((i + 0.55) / (n + 0.1) + fx.rand.range(-0.05, 0.05));
    const ui = T0 + span * invInOut(share);
    const w = fx.rand.range(0.1, 0.14);
    const phase = fx.rand.range(0, TAU);
    const spin = fx.rand.range(-0.55, 0.55);
    const sizeJ = fx.rand.range(0.82, 1.16);
    const flash = (u: number): number => {
      if (calm) {
        return Math.pow(Math.sin(Math.PI * clamp01(u)), 0.75) * (0.34 + 0.66 * (0.5 + 0.5 * Math.sin(TAU * (1.5 + 0.3 * i) * u + phase)));
      }
      const d = Math.abs(u - ui) / w;
      const hit = d >= 1 ? 0 : Math.pow(1 - d, 2.2);
      const tailT = u <= ui ? 0 : clamp01((u - ui) / Math.max(0.08, 0.86 - ui));
      const after = tailT <= 0 || tailT >= 1 ? 0 : Math.sin(Math.PI * tailT) * (0.34 + 0.34 * Math.sin(TAU * (2.6 + 0.35 * i) * (u - ui) + phase)) * 0.75;
      return Math.min(1, Math.max(hit, after));
    };
    const [c0, c1, c2] = tints[i % tints.length]!;
    fx.shape(crabStar, {
      name: 'sparkles', dur: DURATION,
      pos: (u: number): V3 => legAt(share, 1.18, u),
      size: (u: number): number => glintSize * sizeJ * (0.22 + 0.86 * flash(u)),
      rot: (u: number): number => phase + spin * u,
      color: c0, color2: c1, color3: c2,
      alpha: (u: number): number => Math.min(1, flash(u) * 1.45),
      glow: soft ? 0.8 : 0.26,
      p: {
        core: 0.24 + 0.06 * ((i % 3) / 2),
        thin: 0.18 + 0.05 * ((i + 1) % 2),
        ray: 0.74 + 0.1 * (((i * 7) % 3) / 2),
        diag: 0.42 + 0.1 * (i % 2),
        aura: 0.26 + 0.06 * (i % 2),
      },
    });
  }

  // ---- 5. Loose sparkle motes shed off the shell, born through a shallow 3D box around the leg and drifting up.
  const moteCount = Math.round(p.motes * k);
  if (moteCount > 0) {
    const drift = calm ? 0.45 : 1;
    fx.field({
      name: 'motes', sprite: 'flare', at: 0.06, emit: 0.95,
      count: moteCount, life: [0.45, 0.85],
      from: { shape: 'box', w: 1.5 * S0, h: 1.05 * S0, at: [-0.12 * S0, 0.62 * S0] },
      from3d: { shape: 'box', w: 1.5 * S0, h: 1.05 * S0, d: 0.44 * S0, at: [-0.12 * S0, 0.62 * S0, 0] },
      speed: [0.06 * S0 * drift, 0.34 * S0 * drift],
      drag: 1.3, gravity: -0.45, gravityZ: 0.04,
      size: [p.moteSize * 0.7 * k, p.moteSize * 1.5 * k],
      sizeOver: keys([0, 0.55], [0.2, 1], [0.72, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.14, 1], [0.56, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.85 : 0.45,
      spin: [-2.2, 2.2],
      flow: { strength: 0.05, scale: 0.55, scroll: 0.7, z: 0.06 },
    });
  }

  fx.sound('sparkle', { at: 0.16, volume: 0.26, pitch: 1.18 });
  fx.sound('shimmer', { at: 0.12, volume: 0.14, pitch: 0.96 });
}

export default defineEffect({
  id: 'light.crab-leg-sparkle',
  title: 'Sparkles across a crab leg',
  category: 'light',
  use: 'Place on the ground where a crab leg stands or drops in; a sparkling sheen with twinkling stars runs across the shell and sheds motes.',
  find: {
    en: ['sparkle across crab leg', 'sparkles running over crab leg', 'crab leg glint sweep', 'shimmering crab shell leg', 'sparkling crab leg'],
    zh: ['闪光掠过蟹腿', '蟹腿上的闪光', '蟹腿闪耀', '蟹壳腿反光', '蟹腿闪亮'],
  },
  events: ['pickup.item', 'item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 1.3,
  extentMax: 1.9,
  center: [-0.16, 0.72],
  kind: 'glints',
  objects: ['leg'],
  params: {
    scale: { default: 1, min: 0.75, max: 1.3, about: 'Size of the crab leg and of everything around it.' },
    arch: { default: 1, min: 0.75, max: 1.35, about: 'How tall the leg arches above the ground.' },
    bow: { default: 1, min: 0.3, max: 2, about: 'How far the leg bends in depth toward and away from the viewer.' },
    glints: { default: 5, min: 2, max: 7, about: 'Number of star glints twinkling along the shell.' },
    glintSize: { default: 0.28, min: 0.15, max: 0.44, about: 'Size of each star glint.' },
    sweep: { default: 0.85, min: 0.55, max: 1, about: 'Share of the effect the sparkle takes to run along the leg.' },
    trail: { default: 0.16, min: 0.06, max: 0.34, about: 'Length of the glowing sheen trailing the sparkle, as a share of the leg.' },
    band: { default: 0.16, min: 0.08, max: 0.26, about: 'Width of the glowing sheen band crossing the shell.' },
    motes: { default: 34, min: 0, max: 80, about: 'Loose sparkle motes drifting off the shell; 0 for none.' },
    moteSize: { default: 0.08, min: 0.04, max: 0.12, about: 'Size of each drifting sparkle mote.' },
  },
  variants: {
    golden: {
      about: 'A warm gold crab leg with plenty of big twinkles and thick drifting motes.',
      colors: ['#ffb347', '#8a3d1c', '#ffe08a', '#fff6d5'],
      params: { glintSize: 0.34, glints: 7, motes: 60, trail: 0.24, band: 0.2, sweep: 0.7 },
    },
    crimson: {
      about: 'A deep red shell with a slow wide sheen and only a few large glints.',
      colors: ['#e0402a', '#5a0d12', '#ff8a5c', '#ffe1c4'],
      params: { glints: 3, glintSize: 0.36, sweep: 0.8, trail: 0.28, motes: 18, arch: 1.16 },
    },
    quickSilver: {
      about: 'A pale silver leg crossed by a fast thin sparkle that sheds a trail of motes.',
      colors: ['#cfe0f0', '#4b6785', '#ffffff', '#eaf6ff'],
      params: { sweep: 0.55, trail: 0.1, band: 0.1, glints: 6, glintSize: 0.22, motes: 44, scale: 1.08 },
    },
    bare: {
      about: 'The sparkle, sheen and motes alone with the shell and its shadow hidden, for a crab leg the game draws itself.',
      colors: ['#b45309', '#7c2d12', '#0e7490', '#1e1b4b'],
      parts: { leg: { off: true }, shadow: { off: true } },
      params: { glintSize: 0.36, glints: 6, motes: 48, band: 0.2, trail: 0.26, sweep: 0.7 },
    },
  },
  build(fx) {
    make(fx, !!fx.reduced);
  },
});
