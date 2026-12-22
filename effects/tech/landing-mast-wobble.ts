import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle, Vec3 } from '../../core/types.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';

type Param =
  | 'height'
  | 'sway'
  | 'rate'
  | 'damping'
  | 'flex'
  | 'gauge'
  | 'radius'
  | 'trail'
  | 'shock'
  | 'mountSize'
  | 'dust'
  | 'sparks';

const DURATION = 2.8;
/** Height of the lathe mount in local units, before its own size. */
const MOUNT_H = 0.62;
/** Quad room around the shockwave ring: the ring reaches about 0.9 of its quad. */
const ROOM = 1.1;
/** Share of the first swing the mast keeps all the way through: it never snaps still. */
const REST = 0.62;
/** Phase lag of the bending wave running up the mast, radians. */
const LAG = 0.5;

/** Heavy round floor mount, turned around the up axis: flange, tapered neck, collar bulge and boot. */
const MOUNT_SOLID = {
  kind: 'lathe' as const,
  segments: 14,
  profile: [
    [0.48, 0.0], [0.48, 0.05], [0.42, 0.08], [0.34, 0.13], [0.23, 0.3],
    [0.21, 0.38], [0.285, 0.41], [0.285, 0.47], [0.225, 0.5], [0.165, 0.54],
    [0.115, 0.575], [0.09, 0.62],
  ] as const,
};

/** Beacon bulb at the mast tip: a turned insulator and glass lamp, radius 1 and height 2. */
const TIP_SOLID = {
  kind: 'lathe' as const,
  segments: 12,
  profile: [
    [0.3, 0.0], [0.72, 0.12], [0.96, 0.45], [1.0, 0.85], [0.82, 1.35], [0.5, 1.75], [0.0, 2.0],
  ] as const,
};

/** Dust puffs soften into dense dust as they age (kept from the landing): a small lift highlight at birth. */
const settleDust = (p: Particle): void => {
  p.glow *= 0.35 + 0.65 * Math.max(0, 1 - p.u * 2.2);
};

/** One builder for the full and the calm (reduced-motion) versions. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { height, sway, rate, damping, flex, gauge, radius, trail, shock, mountSize, dust, sparks } =
    fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const D = fx.duration;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  // Seeded direction, phase and rate so two plays never land the same way.
  const az = fx.rand.sign() * fx.rand.range(0.22, 0.78);
  const phase0 = fx.rand.range(0, TAU);
  const rateMul = 1 + fx.rand.range(-0.06, 0.06);
  const ampMul = 1 + fx.rand.range(-0.08, 0.08);
  const armSkew = fx.rand.range(-0.3, 0.3);

  // Sway axis and its perpendicular in the effect's 3D axes (x right, y up, z depth toward the viewer).
  const ux = Math.cos(az);
  const uz = Math.sin(az);
  const vx = -uz;
  const vz = ux;
  // Crossbar elements, turned a seeded amount about the mast.
  const ax = Math.cos(az + armSkew);
  const azArm = Math.sin(az + armSkew);
  const bx = -azArm;
  const bz = ax;

  const w = TAU * rate * rateMul * (calm ? 0.78 : 1);
  const A0 = sway * k * ampMul * (calm ? 0.55 : 1);
  const damp = damping * (calm ? 1.3 : 1);
  const L = height * k;
  const baseY = MOUNT_H * mountSize * k;
  const arm1 = 0.2 * height * k;
  const arm2 = 0.145 * height * k;

  // Shrink cleanly to nothing over the last tenth of the effect so flat themes hold no ghost or pop.
  const enter = (u: number): number => ease.outCubic(clamp01(u / 0.04));
  const leave = (u: number): number => 1 - ease.smooth(clamp01((u - 0.86) / 0.1));
  const shrink = (u: number): number => Math.min(enter(u), leave(u));

  const envAt = (t: number): number => REST + (1 - REST) * Math.exp(-damp * t);

  /** Mast station point in effect units before the end shrink: x right, y up, z depth toward the viewer. */
  const station = (s: number, t: number): Vec3 => {
    const q = clamp01((s - (1 - flex)) / flex);
    const f = q * q;
    const ph = w * t + phase0 - LAG * s;
    const env = envAt(t);
    // Quick landing jolt on top of the steady sway; concentrated toward the upper mast.
    const jolt = 0.3 * Math.exp(-3.2 * t) * Math.sin(2.25 * w * t + phase0 - 2 * LAG * s + 0.45);
    const along = A0 * (env * Math.sin(ph) + jolt);
    const across = A0 * 0.38 * env * Math.sin(ph + 1.05);
    const dx = f * (ux * along + vx * across);
    const dz = f * (uz * along + vz * across);
    const mag2 = dx * dx + dz * dz;
    // Bending shortens the mast a little, so the tip dips as it swings wide.
    const y = baseY + L * s - 0.3 * mag2;
    return [dx, y, dz];
  };

  const point = (s: number, u: number): Vec3 => {
    const p = station(s, u * D);
    const f = shrink(u);
    return [p[0] * f, p[1] * f, p[2] * f];
  };
  const tipAt = (u: number): Vec3 => point(1, u);
  const tipCentre = (u: number): Vec3 => {
    const p = tipAt(u);
    return [p[0], p[1] + 0.95 * radius * k * shrink(u), p[2]];
  };

  // ---- 1. Heavy round floor mount (solid lathe) with a quick landing-jolt rock.
  const mountTilt = (u: number): number => {
    if (calm) return 0;
    const t = u * D;
    return 0.05 * ampMul * Math.exp(-5.5 * t) * Math.sin(16 * t) * leave(u);
  };
  fx.mesh({
    name: 'mount',
    geometry: MOUNT_SOLID,
    size: (u) => mountSize * k * shrink(u),
    pos: [0, 0, 0],
    rot: -az,
    tilt: mountTilt,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.65,
    emissive: 0.1,
    variation: 0,
    fallback: 'none',
  });

  // Contact shadow pooled under the mount on the floor, breathing with each kick of the mast.
  fx.shape(disc, {
    name: 'mount',
    space: 'ground',
    pos: [0, 0, 0.012],
    size: [(u) => 0.78 * mountSize * k * shrink(u), (u) => 0.64 * mountSize * k * shrink(u)],
    color: 'secondary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 0.5 : 0.36,
    glow: 0,
    p: { radius: 0.62, hole: -0.1, bloom: 0.1 },
  });

  // ---- 2. The flexible whip mast: a spatial ribbon (x, y, z) that sways along seeded 3D axes.
  const taper = (s: number): number => 1.2 - 0.72 * s;
  fx.ribbon({
    name: 'mast',
    segments: 22,
    path: point,
    width: (u) => gauge * k * (flat ? 1.45 : 1.15) * shrink(u),
    taper,
    color: ['secondary', 'primary', 'accent'],
    alpha: leave,
    glow: soft ? 0.14 : 0,
  });
  // Bright metal highlight running down the mast.
  fx.ribbon({
    name: 'mast',
    segments: 22,
    path: point,
    width: (u) => gauge * k * (flat ? 0.52 : 0.44) * shrink(u),
    taper,
    color: ['accent', 'core', 'accent'],
    alpha: leave,
    glow: soft ? 0.36 : 0.12,
  });

  // Two short crossed dipole elements on the upper mast, fixed to the mast and swaying with it in 3D.
  const element = (sAt: number, half: number, dirX: number, dirZ: number): ((s: number, u: number) => Vec3) => {
    return (s, u) => {
      const p = point(sAt, u);
      const f = shrink(u);
      const d = (2 * s - 1) * half * f;
      const droop = 0.1 * half * f * (2 * s - 1) * (2 * s - 1);
      return [p[0] + dirX * d, p[1] - droop, p[2] + dirZ * d];
    };
  };
  fx.ribbon({
    name: 'mast',
    segments: 6,
    path: element(0.7, arm1, ax, azArm),
    width: (u) => gauge * k * (flat ? 0.8 : 0.6) * shrink(u),
    taper: (s) => 0.45 + 0.55 * Math.sin(Math.PI * s),
    color: ['accent', 'primary', 'accent'],
    alpha: leave,
    glow: soft ? 0.16 : 0,
  });
  fx.ribbon({
    name: 'mast',
    segments: 6,
    path: element(0.82, arm2, bx, bz),
    width: (u) => gauge * k * (flat ? 0.72 : 0.55) * shrink(u),
    taper: (s) => 0.45 + 0.55 * Math.sin(Math.PI * s),
    color: ['primary', 'accent', 'primary'],
    alpha: leave,
    glow: soft ? 0.16 : 0,
  });

  // ---- 3. Glowing motion trail sweeping the tip's 3D sway arc (drawn under the bulb so it reads as a tail).
  const trailAt = (s: number, u: number): Vec3 => {
    const back = (1 - s) * trail / (rate * rateMul);
    const tt = Math.max(0, u * D - back);
    const p = station(1, tt);
    const f = shrink(u);
    return [p[0] * f, p[1] * f, p[2] * f];
  };
  fx.ribbon({
    name: 'trail',
    segments: 20,
    path: trailAt,
    width: (u) => radius * k * (flat ? 1.5 : 1.9) * shrink(u),
    taper: (s) => 0.08 + 0.92 * Math.pow(s, 1.8),
    color: ['secondary', 'accent', 'core'],
    alpha: (u) => (flat ? 1 : 0.88) * leave(u),
    glow: soft ? 0.7 : 0,
  });

  // ---- 4. Beacon bulb at the tip (solid lathe) riding the 3D sway, plus its halo light.
  fx.mesh({
    name: 'tip',
    geometry: TIP_SOLID,
    size: (u) => radius * k * shrink(u),
    pos: (u) => {
      const p = tipAt(u);
      const r = radius * k * shrink(u);
      // Mesh ground axes are right, away, height; away is the negative of effect depth.
      return [p[0], -p[2], p[1] - 0.05 * r];
    },
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    rim: 0.85,
    emissive: 0.7,
    variation: 0,
    fallback: 'none',
  });
  if (flat) {
    fx.shape(disc, {
      name: 'tip',
      pos: tipCentre,
      size: (u) => radius * k * 2.3 * shrink(u),
      color: 'primary',
      color2: 'core',
      p: { radius: 0.86, hole: -0.12, bloom: 0.05 },
      glow: 0.1,
    });
  } else {
    fx.shape(glow, {
      name: 'tip',
      pos: tipCentre,
      size: (u) => radius * k * 3.4 * shrink(u),
      color: 'accent',
      color2: 'core',
      alpha: 0.92,
      glow: 0.9,
    });
  }

  // ---- 5. Flat floor shockwave ring racing out from the landing.
  const ringDur = calm ? 0.4 : 0.32;
  fx.shape(ring, {
    name: 'shock',
    space: 'ground',
    at: 0,
    dur: ringDur,
    size: shock * k * ROOM,
    color: 'accent',
    color2: 'primary',
    alpha: 1,
    glow: soft ? 0.62 : 0.15,
    p: {
      radius: ramp(0.18 / ROOM, 0.9 / ROOM, ease.outCubic),
      width: keys([0, 0.24 / ROOM], [0.68, 0.13 / ROOM], [0.93, 0.09 / ROOM], [1, 0]),
      bloom: soft ? 0.55 : 0,
    },
  });

  // ---- 6. Thick rolling dust skirt low along the floor, lifting into 3D depth as it billows.
  const chunk = fx.look.chunk;
  const P = k / Math.sqrt(chunk);
  const dustN = Math.max(1, Math.round(dust * fx.intensity * (calm ? 0.6 : 1)));
  fx.sprites({
    name: 'dust',
    space: 'ground',
    sprite: 'puff',
    at: 0.01,
    count: Math.round(dustN * 0.7),
    emit: 0.09,
    life: [0.52, 0.78],
    from: { shape: 'ring', r: 0.56 * k * mountSize },
    speed: calm ? [1.6 * k, 2.8 * k] : [2.4 * k, 4.0 * k],
    drag: 5.4,
    size: [0.22 * P, 0.4 * P],
    sizeOver: keys([0, 0.32], [0.16, 1.08], [0.74, 1.26], [1, 0]),
    rot: [0, TAU],
    spin: [-1.4, 1.4],
    color: ['secondary', 'secondary', 'primary'],
    alpha: soft ? 0.86 : 0.95,
    alphaOver: keys([0, 0.25], [0.1, 1], [0.68, 0.9], [1, 0]),
    glow: soft ? 0.32 : 0,
    depthOffset: (p) => Math.pow(p.r[3], 1.8) * 0.22 * k * (0.3 + 0.7 * p.u),
    each: settleDust,
  });
  // Lighter dust collar curling up from the base of the mount in 3D.
  fx.sprites({
    name: 'dust',
    space: 'ground',
    sprite: 'puff',
    at: 0.02,
    count: Math.round(dustN * 0.3),
    emit: 0.08,
    life: [0.4, 0.62],
    from: { shape: 'ring', r: 0.44 * k * mountSize },
    speed: calm ? [0.8 * k, 1.5 * k] : [1.0 * k, 1.9 * k],
    drag: 4.4,
    size: [0.14 * P, 0.25 * P],
    sizeOver: keys([0, 0.28], [0.18, 1.02], [0.72, 1.15], [1, 0]),
    rot: [0, TAU],
    spin: [-1.1, 1.1],
    color: ['primary', 'accent', 'primary'],
    alpha: soft ? 0.78 : 0.92,
    alphaOver: keys([0, 0.2], [0.12, 1], [0.66, 0.84], [1, 0]),
    glow: soft ? 0.24 : 0,
    depthOffset: (p) => (0.2 + 0.8 * Math.pow(p.r[3], 1.5)) * 0.28 * k * (0.4 + 0.6 * p.u),
    each: settleDust,
  });

  // ---- 7. Sparks shaken out around the mast foot by the landing jolt, in 3D.
  fx.field({
    name: 'sparks',
    sprite: 'spark',
    at: 0,
    emit: 0.05,
    count: Math.max(1, Math.round(sparks * fx.intensity * (calm ? 0.55 : 1))),
    life: [0.25, 0.5],
    from3d: { shape: 'sphere', at: [0, 0.16 * k, 0], r: 0.16 * k },
    from: { shape: 'ring', r: 0.16 * k },
    speed: [1.5 * k, 4.0 * k],
    gravity: 6.5,
    drag: 1.8,
    dragZ: 1.3,
    size: [0.04 * P, 0.085 * P],
    aspect: [1.5, 2.8],
    rot: [0, TAU],
    spin: [-10, 10],
    sizeOver: keys([0, 1], [0.55, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.05, 1], [0.55, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.85 : 0,
  });

  // ---- 8. Landing thud, dust sweep and the air of the swinging mast.
  fx.feel(calm ? { at: 0, hitstop: 40 } : { at: 0, shake: 0.72, hitstop: 46, zoom: 0.05 });
  fx.sound('heavy', { at: 0, volume: 0.95, pitch: 0.72 });
  fx.sound('whoosh', { at: 0.02, volume: 0.5, pitch: 0.66 });
  fx.sound('wind', { at: 0.06, volume: 0.24, pitch: 0.82 });
  fx.signal('jolt', 0);
}

export default defineEffect({
  id: 'tech.landing-mast-wobble',
  title: 'Landing antenna wobble',
  category: 'tech',
  use: 'Play at the foot of an antenna mast on a vehicle or robot when a hard landing shakes it and the mast keeps swaying back and forth instead of snapping still.',
  find: {
    en: [
      'antenna wobble after hard landing',
      'mast sways after landing',
      'whip antenna keeps swinging',
      'landing jolt antenna sway',
      'radio mast wobble landing',
      'antenna shakes after heavy landing',
    ],
    zh: ['重落地后天线摇晃', '落地后天线持续摆动', '天线杆落地晃动', '硬着陆天线抖动', '载具天线落地摇摆'],
  },
  events: ['land.heavy', 'land'],
  timing: 'once',
  duration: DURATION,
  extent: 3.15,
  extentMax: 4.4,
  center: [0, 1.25],
  kind: 'jolt',
  objects: ['mount', 'mast', 'tip'],
  params: {
    height: { default: 3.0, min: 2.4, max: 3.7, about: 'Height of the whip mast from the top of its mount to the tip, in units.' },
    sway: { default: 0.78, min: 0.45, max: 1.15, about: 'How far the mast tip swings to each side at full sway, in units.' },
    rate: { default: 1.35, min: 0.85, max: 1.95, about: 'Side-to-side sway cycles per second; the mast keeps swinging at this rate.' },
    damping: { default: 0.38, min: 0.05, max: 1.4, about: 'How quickly the first landing jolt softens into the steady ongoing sway, per second.' },
    flex: { default: 0.62, min: 0.35, max: 0.85, about: 'Share of the mast, from the top down, that bends; lower values whip only the top.' },
    gauge: { default: 0.145, min: 0.09, max: 0.2, about: 'Thickness of the whip mast and its crossbar elements at the base, in units.' },
    radius: { default: 0.18, min: 0.11, max: 0.28, about: 'Radius of the glowing beacon bulb at the mast tip, in units.' },
    trail: { default: 0.28, min: 0.12, max: 0.46, about: 'Fraction of one sway cycle the glowing motion trail keeps behind the tip.' },
    shock: { default: 1.7, min: 1.0, max: 2.5, about: 'Radius the flat shockwave ring races out to across the floor, in units.' },
    mountSize: { default: 1, min: 0.75, max: 1.35, about: 'Scale of the heavy round floor mount the mast stands on.' },
    dust: { default: 30, min: 6, max: 48, about: 'How many dust puffs roll outward in the landing skirt.' },
    sparks: { default: 12, min: 4, max: 26, about: 'How many sparks the landing jolt shakes out around the mast foot.' },
  },
  variants: {
    gale: {
      about: 'A tall slender mast in a strong breeze swings wide and slow with a long glowing trail and little dust.',
      colors: ['#5fd8ff', '#274d8a', '#b6f0ff'],
      speed: 0.92,
      params: { height: 3.55, gauge: 0.1, sway: 1.06, rate: 0.92, damping: 0.12, flex: 0.72, radius: 0.15, trail: 0.44, shock: 1.4, mountSize: 0.85, dust: 8, sparks: 6 },
    },
    stout: {
      about: 'A short thick mast snaps through quick tight wobbles over a wide shockwave and a heavy dust skirt.',
      colors: ['#ffb347', '#7a3b1e', '#ffe2a8'],
      speed: 1.12,
      params: { height: 2.5, gauge: 0.19, sway: 0.5, rate: 1.85, damping: 0.85, flex: 0.8, radius: 0.26, trail: 0.14, shock: 2.5, mountSize: 1.3, dust: 30, sparks: 24 },
    },
    signal: {
      about: 'A bright large beacon on a tall mast sweeps a thick violet trail over a wide slow shockwave.',
      colors: ['#d08cff', '#4b2478', '#f2dcff'],
      params: { height: 3.3, gauge: 0.14, sway: 0.86, rate: 1.15, damping: 0.3, flex: 0.58, radius: 0.27, trail: 0.36, shock: 2.4, mountSize: 1.1, dust: 14, sparks: 14 },
    },
    bare: {
      about: 'A green mast on a quiet bare base wobbles briskly with no dust or sparks.',
      colors: ['#7cff6b', '#1f5c2a', '#e6ffd8'],
      params: { height: 2.9, gauge: 0.13, sway: 0.66, rate: 1.62, damping: 0.6, flex: 0.55, radius: 0.2, trail: 0.22, shock: 2.0, mountSize: 0.95, dust: 6, sparks: 4 },
      parts: { dust: { off: true }, sparks: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
