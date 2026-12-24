import { defineEffect, clamp01, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { dashedArc } from '../../shapes/gravity-slingshot.ts';

type Params = 'well' | 'bend' | 'reach' | 'trail' | 'arcHeight' | 'arcSpan' | 'arcDashes' | 'arcWidth' | 'streak' | 'sparks';

// Whole run: the well opens, the mass swings around it and escapes, the jump arc plots and retracts, everything closes.
const DUR = 2.2;
// Height of the gravity well above the floor (the effect origin stands on the floor).
const HC = 1.1;
// Eccentricity of the hyperbolic flyby around the well.
const ECC = 1.45;
// Polar angle of the closest pass around the well (radians, 282 degrees: under and right of the well).
const PERI = 4.9218;
// The bead launches, bends around the well and escapes; its trail then drains into the exit point.
const LAUNCH = 0.18;
const FLIGHT = 1.0;
const DRAIN = 0.45;
const TRAJ_DUR = FLIGHT + DRAIN;
// The symmetric dashed jump arc plots outward from its apex, holds and retracts back to it.
const ARC_AT = 0.32;
const ARC_DUR = 1.4;
const ARC_Z = -0.22;
// Sparks shed around the well while the mass whips past.
const SPARK_AT = 0.3;
const SPARK_EMIT = 0.5;
const SPARK_LIFE_MIN = 0.4;
const SPARK_LIFE_MAX = 0.85;
// A plain unit sphere, Z up, for the well's solid body: 9 profile rings, 18 segments (252 triangles).
const SPHERE = {
  kind: 'lathe' as const,
  profile: [
    [0, -1], [0.3827, -0.9239], [0.7071, -0.7071], [0.9239, -0.3827], [1, 0],
    [0.9239, 0.3827], [0.7071, 0.7071], [0.3827, 0.9239], [0, 1],
  ] as [number, number][],
  segments: 18,
};

/** One shared builder: `calm` is the reduced-motion version, which lays the whole curve in place instead of racing it. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { well, bend, reach, trail, arcHeight, arcSpan, arcDashes, arcWidth, streak, sparks } = fx.p;
  const soft = fx.look.edge > 0.2;
  // Flat themes have no soft glow, so their lines get a little more weight to read at game scale.
  const flat = fx.look.solid;
  const arcT = arcWidth * (1 + 0.5 * flat);
  const bandW = streak * (1 + 0.3 * flat);

  // Seeded choices: the bend swings a little, the orbital plane skews a little, the well rings start at another angle.
  const phase = fx.rand.next() * TAU;
  const periA = PERI + (fx.rand.next() - 0.5) * 0.22;
  const zSkew = (fx.rand.next() - 0.5) * 0.5;

  // Hyperbola r(t) = bend * (e + 1) / (1 + e cos t) around the well, cut at radius reach (approach) and 1.12 reach (escape).
  const rEscape = reach * 1.12;
  const clampCos = (v: number): number => Math.max(-0.97, Math.min(0.97, v));
  const thIn = Math.acos(clampCos(((ECC + 1) * bend / reach - 1) / ECC));
  const thOut = Math.acos(clampCos(((ECC + 1) * bend / rEscape - 1) / ECC));
  const sweep = thIn + thOut;

  // Point on the spatial trajectory, in right, height and depth toward the viewer.
  const pathPoint = (s: number): [number, number, number] => {
    const theta = -thIn + sweep * s;
    const r = bend * (ECC + 1) / (1 + ECC * Math.cos(theta));
    const ang = periA + theta;
    const z = -0.92 + 1.84 * s + 0.3 * Math.sin(Math.PI * s) + zSkew * (s - 0.5);
    return [r * Math.cos(ang), HC + r * Math.sin(ang), z];
  };

  // The well opens with a small overshoot, breathes while it holds and collapses shut at the end.
  const orbPulse = (u: number): number => {
    if (calm) {
      if (u < 0.16) return ease.outCubic(clamp01(u / 0.16));
      if (u < 0.72) return 1;
      return Math.max(0, 1 - ease.inCubic(clamp01((u - 0.72) / 0.22)));
    }
    const t = u * DUR;
    if (t < 0.36) return ease.outBack(clamp01(t / 0.36));
    if (t < 1.5) return 1 + 0.045 * Math.sin((t - 0.36) * 4.2 + phase);
    return Math.max(0, 1 - ease.inCubic(clamp01((t - 1.5) / 0.5)));
  };

  // Trajectory layer clock (seconds since launch).
  const tau = (u: number): number => u * TRAJ_DUR;
  const headCurve = calm ? (): number => 1 : (u: number): number => clamp01(tau(u) / FLIGHT);
  const tailCurve = calm ? (): number => 0 : (u: number): number => {
    const t = tau(u);
    if (t <= FLIGHT) return Math.max(0, clamp01(t / FLIGHT) - trail);
    return 1 - trail * (1 - clamp01((t - FLIGHT) / DRAIN));
  };
  const widthEnv = calm
    ? (u: number): number => keys([0, 0], [0.12, 1], [0.7, 1], [0.94, 0])(u)
    : (u: number): number => {
      const t = tau(u);
      const grow = 0.55 + 0.45 * clamp01(t / 0.22);
      const shrink = 1 - 0.45 * clamp01((t - FLIGHT - 0.08) / (DRAIN - 0.08));
      return grow * shrink;
    };
  const beadEnv = calm
    ? (u: number): number => keys([0, 0], [0.12, 1], [0.7, 1], [0.94, 0])(u)
    : (u: number): number => keys([0, 0], [0.06, 1], [0.69, 1], [0.79, 0])(u);
  const beadPos = (u: number): [number, number, number] => pathPoint(calm ? 0.5 : clamp01(tau(u) / FLIGHT));
  const beadR = bandW * 1.15;

  // The dashed jump arc plots out from its apex, holds and retracts back to it (symmetric at every moment).
  const arcReveal = (u: number): number => {
    if (calm) {
      if (u < 0.42) return ease.outCubic(clamp01(u / 0.42));
      if (u < 0.72) return 1;
      return 1 - ease.inOut(clamp01((u - 0.72) / 0.24));
    }
    const t = u * ARC_DUR;
    if (t < 0.42) return ease.outCubic(clamp01(t / 0.42));
    if (t < 0.95) return 1;
    return 1 - ease.inOut(clamp01((t - 0.95) / (ARC_DUR - 0.95)));
  };

  // ---- 1. The gravity well: a glowing solid orb hovering above the floor.
  if (soft) {
    fx.shape(glow, {
      name: 'well', pos: [0, HC, 0], size: (u) => well * 3.2 * orbPulse(u),
      color: 'primary', color2: 'secondary', alpha: (u) => 0.5 * clamp01(orbPulse(u)), glow: 0.9,
      p: { radius: 0.95, power: 2.2 },
    });
  }
  // Two tilted orbital rings around the orb: they lie in space and change with the camera.
  const orbits: readonly { n: readonly [number, number, number]; orbit: number; width: number; ph: number }[] = [
    { n: [0.34, 0.78, 0.52], orbit: 2.2, width: 0.06, ph: phase },
    { n: [-0.48, 0.36, 0.8], orbit: 1.72, width: 0.05, ph: phase + 2.1 },
  ];
  for (const o of fx.look.theme.pixel > 0 ? orbits.slice(0, 1) : orbits) {
    const [nx, ny, nz] = o.n;
    const len = Math.hypot(nx, ny, nz);
    const normal: [number, number, number] = [nx / len, ny / len, nz / len];
    fx.shape(ring, {
      name: 'well', pos: [0, HC, 0], facing: normal,
      size: (u) => well * (o.orbit / 0.7) * orbPulse(u),
      color: 'accent', color2: 'secondary', color3: 'core', glow: soft ? 0.75 : 0,
      p: {
        radius: (u) => 0.7 + (calm ? 0 : 0.03 * Math.sin(2.6 * u * DUR + o.ph)),
        width: (u) => o.width * (1 + (calm ? 0 : 0.25 * Math.sin(3.3 * u * DUR + o.ph * 1.3))),
        bloom: 0.7,
      },
    });
  }
  fx.mesh({
    name: 'well', geometry: SPHERE, space: 'view', pos: [0, HC, 0],
    size: (u) => well * orbPulse(u),
    color: 'secondary', color2: 'primary', color3: 'core',
    rim: 0.62, emissive: soft ? 0.6 : 0.25, fallback: 'none',
  });
  fx.shape(ring, {
    name: 'well', pos: [0, HC, 0], size: (u) => well * 1.58 * orbPulse(u),
    color: 'primary', color2: 'core', color3: 'accent', glow: soft ? 0.9 : 0,
    p: {
      radius: (u) => 0.72 + (calm ? 0 : 0.02 * Math.sin(4.4 * u * DUR + phase)),
      width: 0.09, bloom: 0.85,
    },
  });

  // ---- 2. Floor contact: one gravity ripple spreads on the floor under the well as the mass swings past.
  fx.shape(ring, {
    name: 'footprint', space: 'ground', pos: [0, 0], at: calm ? 0.2 : 0.24, dur: 1.25,
    size: well * 3.9, color: 'secondary', color2: 'primary', color3: 'core', glow: soft ? 0.55 : 0,
    p: {
      radius: (u) => 0.1 + 0.58 * ease.outCubic(u),
      width: (u) => 0.11 * Math.max(0, Math.sin(Math.PI * u)) ** 0.7,
      bloom: 0.7,
    },
  });

  // ---- 3. The slingshot trajectory: a wide luminous ribbon with a hot inner core, riding an authored 3D path.
  fx.ribbon({
    name: 'trajectory', at: LAUNCH, dur: TRAJ_DUR, segments: 44,
    path: (s) => pathPoint(s),
    head: headCurve, tail: tailCurve,
    width: (u) => bandW * widthEnv(u),
    taper: (s) => (s ** 0.55) * (1.05 - 0.35 * s),
    color: ['secondary', 'primary', 'accent', 'core'] as const,
    glow: soft ? 0.55 : 0.12,
  });
  fx.ribbon({
    name: 'trajectory', at: LAUNCH, dur: TRAJ_DUR, segments: 34,
    path: (s) => pathPoint(s),
    head: headCurve, tail: tailCurve,
    width: (u) => bandW * 0.36 * widthEnv(u),
    taper: (s) => (s ** 0.5) * (1.1 - 0.4 * s),
    color: ['primary', 'accent', 'core'] as const,
    glow: soft ? 0.95 : 0.22,
  });
  // The bright bead that rides the path: a shape, so wind and lift cannot blow it off the curve.
  fx.shape(disc, {
    name: 'trajectory', at: LAUNCH, dur: TRAJ_DUR,
    pos: (u) => beadPos(u),
    size: (u) => (beadR / 0.72) * beadEnv(u),
    color: 'primary', color2: 'core', color3: 'core', glow: soft ? 1 : 0.18,
    p: { radius: 0.72, hole: -0.1, bloom: 1 },
  });

  // ---- 4. The symmetric dashed jump arc, an upright guide standing over the well in space.
  fx.shape(dashedArc, {
    name: 'jumpArc', at: ARC_AT, dur: ARC_DUR, facing: 'upright',
    pos: [0, arcHeight * 0.5, ARC_Z],
    size: [arcSpan * 1.22, arcHeight * 0.78],
    color: 'primary', color2: 'accent', color3: 'secondary',
    glow: soft ? 0.8 : 0,
    p: { span: arcSpan, height: arcHeight, dashes: arcDashes, width: arcT, reveal: arcReveal },
  });

  // ---- 5. Sparks shed around the well during the flyby: spatial launch (from3d) with per-particle depth.
  fx.sprites({
    name: 'sparks', sprite: 'spark', at: SPARK_AT, count: Math.max(3, Math.round(sparks * fx.intensity)), emit: SPARK_EMIT,
    life: [SPARK_LIFE_MIN, SPARK_LIFE_MAX],
    from: { shape: 'disc', r: 0.24 + bend * 0.16, at: [0, HC - 0.06] },
    flight: { from3d: { shape: 'sphere', at: [0, HC - 0.06, 0], r: 0.2 + bend * 0.15 }, tilt: 0.36, dragZ: 1.6, flowZ: 0.14 },
    speed: [0.8, 2.4], drag: 2.0, gravity: 1.5,
    depthOffset: (p) => (p.r[3] - 0.5) * 1.1 * (0.3 + 0.7 * p.u),
    size: [0.065, 0.125], aspect: [1.6, 2.8],
    sizeOver: keys([0, 0.15], [0.35, 1], [0.7, 0.8], [1, 0]),
    alphaOver: fade(0.05, 0.4),
    color: ['core', 'primary', 'accent'] as const,
    glow: soft ? 0.9 : 0.2,
  });

  // ---- 6. Sound and camera feel.
  fx.sound('charge', { at: 0, volume: 0.38, pitch: 1.12 });
  fx.sound('whoosh', { at: LAUNCH, volume: 0.5, pitch: 1.16 });
  fx.sound('sweep', { at: 0.62, volume: 0.42, pitch: 1.0 });
  fx.sound('shimmer', { at: ARC_AT, volume: 0.3, pitch: 1.25 });
  if (!calm) fx.feel({ at: 0.62, shake: 0.09 });
}

export default defineEffect({
  id: 'trail.gravity-slingshot',
  title: 'Gravity slingshot',
  category: 'trail',
  use: 'Place at a gravity well to show a glowing mass swing in, bend tightly around it and escape, with a symmetric dashed jump arc over the well.',
  find: {
    en: ['gravity slingshot', 'slingshot trajectory', 'glowing trajectory', 'gravity well curve', 'dashed jump arc', 'gravity assist', 'orbital slingshot', 'trajectory arc preview'],
    zh: ['引力弹弓', '重力弹弓轨迹', '发光轨迹', '虚线跳跃弧线', '抛物线轨迹预览'],
  },
  events: ['projectile.fire', 'spell.cast'],
  timing: 'once',
  duration: DUR,
  center: [0, 1.2],
  extent: 2.6,
  extentMax: 3.4,
  kind: 'trail',
  objects: [],
  elemental: true,
  params: {
    well: { default: 0.26, min: 0.16, max: 0.34, about: 'Radius of the glowing gravity well orb.' },
    bend: { default: 0.64, min: 0.5, max: 0.92, about: 'Closest distance the trajectory passes from the well centre: smaller hugs the well tighter.' },
    reach: { default: 2.3, min: 1.7, max: 3.0, about: 'Distance from the well to the far ends of the approach and escape.' },
    trail: { default: 0.56, min: 0.28, max: 0.88, about: 'Share of the trajectory kept as a glowing trail behind the moving bead.' },
    arcHeight: { default: 1.95, min: 1.25, max: 2.6, about: 'Height of the dashed jump arc apex above the floor.' },
    arcSpan: { default: 2.05, min: 1.5, max: 2.5, about: 'Half-width of the symmetric dashed jump arc across the floor.' },
    arcDashes: { default: 9, min: 5, max: 13, about: 'Number of dashes along the jump arc, rounded to a whole count.' },
    arcWidth: { default: 0.085, min: 0.05, max: 0.14, about: 'Thickness of the jump arc dashes in units.' },
    streak: { default: 0.22, min: 0.13, max: 0.34, about: 'Thickness of the glowing slingshot trail and its bright head.' },
    sparks: { default: 20, min: 6, max: 36, about: 'Number of glowing sparks shed around the well during the flyby.' },
  },
  variants: {
    hyperdrive: {
      about: 'A cold-blue warp slingshot: a tighter, faster bend with a long bright trail and a wider jump arc.',
      colors: ['#b8f2ff', '#2f7dff', '#fff3b0'],
      speed: 1.25,
      params: { bend: 0.54, reach: 2.8, trail: 0.8, arcHeight: 2.35, arcSpan: 2.4, arcDashes: 11, streak: 0.26 },
    },
    slowWell: {
      about: 'A heavy golden well: the mass takes a wide slow breath around a larger orb with a short trail and a small arc.',
      colors: ['#ffcc66', '#e07022', '#fff4cf'],
      speed: 0.75,
      params: { well: 0.33, bend: 0.88, reach: 2.0, trail: 0.4, arcHeight: 1.55, arcSpan: 1.7, arcDashes: 7 },
    },
    grazing: {
      about: 'A thin quick graze: a narrow skim close to a small well with a low short arc and only a wisp of floor ripple.',
      params: { well: 0.2, bend: 0.5, trail: 0.32, arcHeight: 1.25, arcSpan: 1.5, arcDashes: 5, arcWidth: 0.055, streak: 0.14 },
      parts: { footprint: { off: true } },
    },
    eclipse: {
      about: 'A violet eclipse: a thick luminous trail and arc with no stray sparks, leaving only the well, the swing and the dashed guide.',
      colors: ['#c084ff', '#5a23b8', '#fbe9ff'],
      speed: 0.9,
      params: { streak: 0.3, arcWidth: 0.115, arcDashes: 13, trail: 0.78, reach: 2.65, arcHeight: 2.2, arcSpan: 2.25 },
      parts: { sparks: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
