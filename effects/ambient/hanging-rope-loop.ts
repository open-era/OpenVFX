import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Params = 'width' | 'drop' | 'thickness' | 'sway' | 'twist' | 'tail' | 'turn' | 'motes';

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** Height of the loop's top bend, where the knot ties it to the ceiling ring. */
const ANCHOR = -0.22;

/** Knot solid: a rounded binding turned around the upright axis. */
const KNOT: readonly (readonly [number, number])[] = [
  [0, 0], [0.3, 0.04], [0.47, 0.16], [0.5, 0.38], [0.42, 0.6], [0.26, 0.76], [0, 0.84],
];

type Frame = { p: Vec3; t: Vec3; n: Vec3; b: Vec3 };

function make(fx: Fx<Params>, calm: boolean): void {
  const { width, drop, thickness, sway, twist, tail, turn, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const W = width * k;
  const H = drop * k;
  const th = thickness * k;
  const tailLen = tail * k;
  const phase0 = fx.rand.range(0, TAU);
  const braidPhase = fx.rand.range(0, TAU);
  const flexPhase = fx.rand.range(0, TAU);
  const yawJit = fx.rand.range(-0.06, 0.06);
  const lean = fx.rand.range(-0.05, 0.05) * W;
  const braidTurns = Math.max(2, Math.round(twist));
  const tailTurns = Math.max(2, Math.round(braidTurns * 0.45));
  const amp = sway * k * (calm ? 0.32 : 1);
  const yawBase = turn + yawJit;
  const yawAmp = calm ? 0.04 : 0.12;

  // Everything shrinks cleanly shut over the release so flat themes leave no ghost or hairline.
  const vanish = (u: number): number => 1 - smooth(u / 0.84);
  const close = { size: vanish, alpha: vanish };

  // Gentle pendulum swing about the hanging point, with a small depth swing and a slow turn of the plane.
  const swing = (u: number) => {
    const t = TAU * u + phase0;
    return {
      t,
      yaw: yawBase + yawAmp * Math.sin(t + 0.85),
      thx: (amp / H) * Math.sin(t),
      thz: -(amp * 0.36 / H) * Math.cos(t),
    };
  };

  // The closed rope loop in space: a teardrop hung from the ring, swinging as a pendulum.
  const loopPoint = (s: number, u: number): Vec3 => {
    const { t, yaw, thx, thz } = swing(u);
    const phi = TAU * s;
    const down = (1 - Math.cos(phi)) * 0.5;
    const g = 0.36 + 0.64 * down;
    let lx = W * Math.sin(phi) * g;
    let ly = -H * down;
    lx += W * 0.05 * Math.sin(2 * phi) * Math.sin(t - 0.6 + flexPhase) + lean * Math.sin(phi);
    ly *= 1 + 0.014 * Math.sin(t + 0.35) * down;
    const lz = W * 0.14 * Math.sin(phi) * Math.cos(t + 0.4);
    const x0 = lx * Math.cos(yaw);
    const z0 = lx * Math.sin(yaw) + lz;
    const cx = Math.cos(thx), sx = Math.sin(thx);
    const x1 = x0 * cx - ly * sx;
    const y1 = x0 * sx + ly * cx;
    const cz = Math.cos(thz), sz = Math.sin(thz);
    return [x1, ANCHOR + y1 * cz - z0 * sz, y1 * sz + z0 * cz];
  };

  const depthRef = (u: number): Vec3 => {
    const { thz } = swing(u);
    return [0, -Math.sin(thz), Math.cos(thz)];
  };

  const frameAt = (point: (s: number, u: number) => Vec3, ref: Vec3, s: number, u: number, closed: boolean): Frame => {
    const eps = 0.006;
    const p = point(s, u);
    let s0 = s - eps;
    let s1 = s + eps;
    if (closed) {
      if (s0 < 0) s0 += 1;
      if (s1 > 1) s1 -= 1;
    } else {
      s0 = Math.max(0, s0);
      s1 = Math.min(1, s1);
    }
    const a = point(s0, u);
    const b = point(s1, u);
    let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const dl = Math.hypot(dx, dy, dz) || 1;
    dx /= dl; dy /= dl; dz /= dl;
    let nx = ref[1] * dz - ref[2] * dy;
    let ny = ref[2] * dx - ref[0] * dz;
    let nz = ref[0] * dy - ref[1] * dx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    const bx = dy * nz - dz * ny;
    const by = dz * nx - dx * nz;
    const bz = dx * ny - dy * nx;
    return { p, t: [dx, dy, dz], n: [nx, ny, nz], b: [bx, by, bz] };
  };

  const offsetPoint = (f: Frame, along: number, across: number, out: number): Vec3 => [
    f.p[0] + f.n[0] * along + f.b[0] * across + f.t[0] * out,
    f.p[1] + f.n[1] * along + f.b[1] * across + f.t[1] * out,
    f.p[2] + f.n[2] * along + f.b[2] * across + f.t[2] * out,
  ];

  // Tail: the loose whipped end that dangles inside the loop, lagging behind the swing.
  const tailPoint = (s: number, u: number): Vec3 => {
    const t = TAU * u + phase0 - 0.9;
    const lag = s * s;
    const x = 0.045 * k + 0.05 * k * s + amp * 0.55 * lag * Math.sin(t) + 0.018 * k * Math.sin(Math.PI * s);
    const y = ANCHOR - 0.04 * k - tailLen * s;
    const z = 0.045 * k + 0.02 * k * s + amp * 0.24 * lag * Math.cos(t);
    return [x, y, z];
  };

  // ---- 1. Ceiling ring the loop hangs from.
  const rx = 0.085 * k + 0.2 * th;
  const ry = 0.1 * k + 0.35 * th;
  const ringY = 0.02 * k - ry;
  const hookPoint = (s: number, u: number): Vec3 => {
    const a = TAU * s;
    const rock = TAU * u + phase0 + 0.9;
    const ringYaw = (yawBase + 0.07 * Math.sin(rock)) * 0.5;
    const shift = 0.018 * k * Math.sin(rock);
    return [rx * Math.cos(a) * Math.cos(ringYaw) + shift, ringY + ry * Math.sin(a), rx * Math.cos(a) * Math.sin(ringYaw)];
  };
  fx.ribbon({
    name: 'hook', path: hookPoint, head: 1, tail: 0, segments: 16, taper: () => 1,
    width: th * 0.52, color: 'secondary', glow: soft ? 0.12 : 0, close,
  });

  // ---- 2. The loop: jacket, inner strand, highlight and two twisted braid strands.
  const loopSeg = 48;
  const loopRef = (u: number): Vec3 => depthRef(u);
  const loopFrame = (s: number, u: number): Frame => frameAt(loopPoint, loopRef(u), s, u, true);
  fx.ribbon({
    name: 'loop', path: loopPoint, head: 1, tail: 0, segments: loopSeg, taper: () => 1,
    width: th * 1.08, color: 'secondary', glow: soft ? 0.05 : 0, close,
  });
  fx.ribbon({
    name: 'loop', head: 1, tail: 0, segments: loopSeg, taper: () => 1,
    path: (s, u) => offsetPoint(loopFrame(s, u), 0, th * 0.1, 0),
    width: th * 0.78, color: 'primary', glow: soft ? 0.06 : 0, close,
  });
  fx.ribbon({
    name: 'loop', head: 1, tail: 0, segments: loopSeg, taper: () => 1,
    path: (s, u) => offsetPoint(loopFrame(s, u), th * 0.1, th * 0.2, 0),
    width: th * 0.34, color: 'core', glow: soft ? 0.16 : 0.04, close,
  });
  const braidSeg = 56;
  const braidRadius = th * 0.32;
  for (let j = 0; j < 2; j++) {
    const phase = braidPhase + j * Math.PI;
    const angle = (s: number): number => TAU * braidTurns * s + phase;
    fx.ribbon({
      name: 'braid', head: 1, tail: 0, segments: braidSeg, width: th * 0.5, color: 'accent',
      glow: soft ? 0.12 : 0, close,
      taper: (s: number) => {
        const front = Math.sin(angle(s));
        return front <= 0 ? 0 : Math.pow(front, 0.4);
      },
      path: (s, u) => {
        const f = loopFrame(s, u);
        const a = angle(s);
        return offsetPoint(f, Math.cos(a) * braidRadius, Math.sin(a) * braidRadius, 0);
      },
    });
  }

  // ---- 3. Knot binding, wrapped tail and its stopper bead.
  const knotSize = th * 1.8;
  const knotBottom = ANCHOR + 0.01 * k - 0.42 * knotSize;
  fx.mesh({
    name: 'knot', space: 'view', geometry: { kind: 'lathe', segments: 12, profile: KNOT },
    size: knotSize, pos: [0, knotBottom, 0], color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.5, emissive: 0.3, fallback: 'none', close,
  });

  const tailRef: Vec3 = [0, 0, 1];
  const tailFrame = (s: number, u: number): Frame => frameAt(tailPoint, tailRef, s, u, false);
  fx.ribbon({
    name: 'tail', path: tailPoint, head: 1, tail: 0, segments: 12, taper: (s) => 1 - 0.12 * s,
    width: th * 1.0, color: 'secondary', glow: soft ? 0.05 : 0, close,
  });
  fx.ribbon({
    name: 'tail', head: 1, tail: 0, segments: 12, taper: (s) => 1 - 0.12 * s,
    path: (s, u) => offsetPoint(tailFrame(s, u), th * 0.08, th * 0.16, 0),
    width: th * 0.38, color: 'core', glow: soft ? 0.18 : 0.04, close,
  });
  for (let j = 0; j < 2; j++) {
    const phase = braidPhase * 1.3 + j * Math.PI;
    const angle = (s: number): number => TAU * tailTurns * s + phase;
    fx.ribbon({
      name: 'tail', head: 1, tail: 0, segments: 16, width: th * 0.42, color: 'accent',
      glow: soft ? 0.1 : 0, close,
      taper: (s: number) => {
        const front = Math.sin(angle(s));
        return front <= 0 ? 0 : Math.pow(front, 0.4);
      },
      path: (s, u) => {
        const f = tailFrame(s, u);
        const a = angle(s);
        const r = th * 0.3;
        return offsetPoint(f, Math.cos(a) * r, Math.sin(a) * r, 0);
      },
    });
  }
  fx.ribbon({
    name: 'tail', head: 1, tail: 0, segments: 2, taper: () => 1, width: th * 0.42, color: 'accent',
    glow: soft ? 0.1 : 0, close,
    path: (s, u) => {
      const f = tailFrame(0.9, u);
      return offsetPoint(f, th * (0.66 - 1.32 * s), th * 0.2, (s - 0.5) * th * 0.5);
    },
  });
  fx.shape(disc, {
    name: 'tail', pos: (u) => tailPoint(1, u), size: th * 0.86, color: 'primary', color2: 'accent',
    glow: soft ? 0.12 : 0, p: { hole: -0.1, bloom: 0.3 }, close,
  });

  // ---- 4. Dust motes drifting around the swaying loop in space.
  const moteCount = Math.max(1, Math.round(motes * fx.intensity));
  fx.field({
    name: 'motes', sprite: 'mote', rate: moteCount * 1.4, life: [0.5, 1],
    from: { shape: 'box', w: 1.3 * k, h: 1.4 * k, at: [0, -1.2 * k] },
    from3d: { shape: 'box', w: 1.3 * k, h: 1.4 * k, d: 0.8 * k, at: [0, -1.2 * k, 0] },
    speed: [0.02 * k, 0.14 * k], drag: 0.8, gravity: -0.04,
    flow: { strength: calm ? 0.06 : 0.18, scale: 0.85 * k, scroll: calm ? 0.18 : 0.4, z: 0.08 },
    size: [0.03 * k, 0.068 * k],
    sizeOver: keys([0, 0.1], [0.25, 1], [0.7, 0.85], [1, 0]),
    alphaOver: keys([0, 0.14], [0.1, 1], [0.72, 0.8], [1, 0]),
    color: ['accent', 'core', 'primary'], glow: 0.85, close,
  });

  fx.sound('wind', { loop: true, pitch: 0.7, volume: 0.16 });
}

export default defineEffect({
  id: 'ambient.hanging-rope-loop',
  title: 'Hanging rope loop',
  category: 'ambient',
  use: 'Hang it from a ceiling ring or beam as a calm looping ambience where a rope loop sways gently in a light breeze.',
  find: {
    en: ['hanging rope loop swaying gently', 'rope loop hanging from a hook', 'swaying hanging rope loop', 'dangling rope loop in the breeze', 'gentle rope loop sway'],
    zh: ['悬挂的绳圈轻轻摇摆', '挂着的绳环轻轻晃动', '微风中摇摆的绳圈', '吊绳圈', '绳套轻轻摇'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 4,
  release: 0.6,
  attack: 0,
  center: [0, -1.2],
  extent: 1.45,
  extentMax: 2.1,
  kind: 'cord',
  objects: ['hook'],
  elemental: true,
  params: {
    width: { default: 0.72, min: 0.5, max: 1.0, about: 'Half-width of the hanging loop.' },
    drop: { default: 2.2, min: 1.6, max: 2.9, about: 'How far the bottom of the loop hangs below the ring.' },
    thickness: { default: 0.15, min: 0.11, max: 0.2, about: 'Diameter of the rope.' },
    sway: { default: 0.24, min: 0.05, max: 0.5, about: 'Sideways swing of the loop bottom in units.' },
    twist: { default: 5, min: 3, max: 9, about: 'Turns of the twisted strands around the loop.' },
    tail: { default: 0.65, min: 0.25, max: 1.1, about: 'Length of the loose whipped end hanging inside the loop.' },
    turn: { default: 0.42, min: 0.15, max: 0.85, about: 'How far the loop is turned into depth, in radians.' },
    motes: { default: 18, min: 4, max: 36, about: 'Dust motes drifting around the swaying loop.' },
  },
  variants: {
    bellRope: {
      about: 'A thick warm gold bell cord loop that rocks slowly with thick strands and few motes.',
      colors: ['#ffb94e', '#813940', '#ffd682', '#fff7d8'],
      speed: 0.8,
      params: { thickness: 0.19, twist: 3, width: 0.8, drop: 2.25, sway: 0.17, tail: 0.55, motes: 10 },
    },
    mooring: {
      about: 'A heavy dark tarred hawser loop that barely stirs, with a long loose end and sparse motes.',
      colors: ['#6a5847', '#241c15', '#9c876d', '#e2d4bc'],
      speed: 0.85,
      params: { thickness: 0.2, width: 0.62, drop: 2.55, sway: 0.1, twist: 3, tail: 0.95, turn: 0.4, motes: 6 },
    },
    festive: {
      about: 'A bright red tinsel loop with a livelier sway and a cloud of golden motes.',
      colors: ['#ff3b4e', '#8a1c4a', '#ffe36b', '#fff6d0'],
      speed: 1.15,
      params: { sway: 0.36, twist: 8, motes: 32, tail: 0.85, thickness: 0.14, width: 0.68 },
    },
    mini: {
      about: 'A small short rope loop that sways a little faster for a compact charm.',
      scale: 0.72,
      speed: 1.2,
      params: { width: 0.6, drop: 1.75, thickness: 0.13, twist: 4, tail: 0.45, motes: 10, sway: 0.2 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
