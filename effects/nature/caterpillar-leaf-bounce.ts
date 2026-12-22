import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { caterpillarHead, caterpillarSegment } from '../../shapes/caterpillar-leaf-bounce.ts';

type Param = 'span' | 'blade' | 'droop' | 'rebound' | 'settle' | 'girth' | 'segments' | 'wriggle' | 'dew';

const DURATION = 2.9;
const LAND = 0.14;
const REST_UP = -0.3;
const YAW = 0.17;
const LEAF_DEPTH = 0.1;
const LEAF_BEVEL = 0.028;
const BLADE_W = 0.205;

/** Half-width of the blade at s along its length (0 at the hinge, 0 at the pointed tip). */
function bladeHalf(s: number, breadth: number): number {
  const peak = Math.pow(0.42, 0.5) * Math.pow(0.58, 0.68);
  return BLADE_W * breadth * (Math.pow(Math.max(0, s), 0.5) * Math.pow(Math.max(0, 1 - s), 0.68)) / peak
    * (1 + 0.08 * Math.sin(s * Math.PI * 9) * s);
}

/** Leaf blade outline in local units: hinge at [0, 0], length 1 along +x, breadth across z. */
function leafOutline(breadth: number): Vec2[] {
  const n = 18;
  const pts: Vec2[] = [];
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    pts.push([s, bladeHalf(s, breadth)]);
  }
  for (let i = n - 1; i >= 1; i--) {
    const s = i / n;
    pts.push([s, -bladeHalf(s, breadth)]);
  }
  return pts;
}

/**
 * A local point on the leaf blade to a place in the view frame, following the mesh batch's own transform:
 * `rot` turns the leaf a little in depth and `tilt` nods it around the hinge. Local axes are right, away, up.
 */
function leafPoint(lx: number, ly: number, lz: number, tilt: number, yaw: number): Vec3 {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  return [
    lx * c * ct - ly * s + lz * c * st,
    -lx * st + lz * ct,
    -lx * s * ct - ly * c - lz * s * st,
  ];
}

function scene(fx: Fx<Param>, calm: boolean): void {
  const { span, blade, droop, rebound, settle, girth, segments, wriggle, dew } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(1, Math.round(segments));
  const T = DURATION;
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.4 : 1;
  const w = TAU / (rebound * (calm ? 1.35 : 1));
  const damp = 3 / (settle * (calm ? 0.85 : 1));
  const amp = droop * (calm ? 0.45 : 1);

  const grow = (t: number): number => ease.outCubic(clamp01((t + 0.02) / 0.12));
  const close = (t: number): number => 1 - ease.inCubic(clamp01((t - (T - 0.46)) / 0.42));
  const show = (t: number): number => grow(t) * close(t);
  const tiltAt = (t: number): number => {
    if (t <= LAND) return REST_UP;
    const dt = t - LAND;
    const step = 1 - Math.exp(-damp * dt) * (Math.cos(w * dt) + (damp / w) * Math.sin(w * dt));
    return REST_UP + amp * step;
  };
  const scaleAt = (t: number): number => span * k * show(t);

  // ---- Stem: a short twig curving down from the left to the leaf hinge at the origin.
  fx.ribbon({
    name: 'stem', dur: T, segments: 12, glow: 0.06, color: ['secondary', 'primary', 'accent'],
    alpha: (u) => close(u * T),
    width: (u) => 0.2 * k * show(u * T),
    taper: (s) => 0.45 + 0.7 * s,
    path: (s, u) => {
      const e = show(u * T);
      const q = 1 - s;
      return [-0.95 * q * e, -0.52 * Math.pow(q, 1.3) * e - 0.06 * Math.sin(Math.PI * q) * e, -0.32 * q * q * e];
    },
  });

  // ---- Leaf blade: a solid extruded blade that hinges at the origin and dips under the caterpillar's weight.
  fx.mesh({
    name: 'leaf', dur: T, geometry: { kind: 'extrude', outline: leafOutline(blade), depth: LEAF_DEPTH, bevel: LEAF_BEVEL },
    size: (u) => scaleAt(u * T), pos: [0, 0, 0], count: 1, variation: 0, spin: 0, speed: 0, lift: 0, gravity: 0, drag: 0,
    rot: YAW, tilt: (u) => tiltAt(u * T),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.72, emissive: soft ? 0.16 : 0,
    fallback: 'none',
  });

  // ---- Midrib vein laid along the front face of the blade, following every dip and rebound.
  fx.ribbon({
    name: 'leaf', dur: T, segments: 12, glow: 0.1, color: ['secondary', 'core', 'primary'],
    alpha: (u) => close(u * T),
    width: (u) => 0.115 * k * show(u * T),
    taper: (s) => Math.pow(1 - s, 0.42) * (0.7 + 0.5 * s),
    path: (s, u) => {
      const t = u * T;
      const sc = scaleAt(t);
      const p = leafPoint(0.03 + s * 0.9, -(LEAF_DEPTH / 2 + 0.012), 0.0, tiltAt(t), YAW);
      return [p[0] * sc, p[1] * sc, p[2] * sc];
    },
  });

  // ---- Paired side veins swept forward from the midrib to the edge of the blade, one layer per pair.
  for (const veinAt of [0.4, 0.62]) {
    fx.ribbon({
      name: 'leaf', dur: T, segments: 12, glow: 0.08, color: ['secondary', 'core', 'secondary'],
      alpha: (u) => close(u * T),
      width: (u) => 0.07 * k * show(u * T),
      taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.55),
      path: (s, u) => {
        const t = u * T;
        const sc = scaleAt(t);
        const v = Math.abs(2 * s - 1);
        const side = s < 0.5 ? 1 : -1;
        const lx = veinAt + 0.15 * v * v;
        const lz = side * bladeHalf(lx, blade) * 0.82 * v;
        const p = leafPoint(lx, -(LEAF_DEPTH / 2 + 0.014), lz, tiltAt(t), YAW);
        return [p[0] * sc, p[1] * sc, p[2] * sc];
      },
    });
  }

  // ---- Pollen and leaf fuzz shaken nearby as the blade starts to bounce, drifting in three dimensions.
  fx.field({
    name: 'pollen', sprite: 'mote', dur: T, at: LAND + 0.02, emit: calm ? 0.2 : 0.42,
    count: Math.max(1, Math.round(16 * fx.intensity)),
    from3d: { shape: 'box', w: 1.05 * k, h: 0.42 * k, d: 0.38 * k, at: [0.95 * k, 0.12 * k, 0] },
    life: [0.5, 0.95], speed: [0.2, 0.85], gravity: 0.9, drag: 1.7,
    size: [0.032 * k, 0.062 * k], sizeOver: keys([0, 0.6], [0.15, 1], [0.7, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.85,
    flow: { strength: 0.26, scale: 0.6, scroll: 0.8, z: 0.22 },
  });

  // ---- Caterpillar: overlapping drawn segments riding the upper face of the leaf, each its own layer in space.
  const front = -(LEAF_DEPTH / 2 + 0.075);
  for (let i = 0; i < n; i++) {
    const f = i / n;
    const seed = fx.rand.range(-0.35, 0.35);
    const lx0 = 0.31 + 0.38 * f;
    const lz0 = 0.02 + 0.03 * Math.sin(f * 4.5 + seed);
    const phase = i * 0.95 + seed;
    const lag = 0.024 * i * motion;
    const at = (t: number): Vec3 => {
      const ang = tiltAt(Math.max(0, t - lag));
      const lx = lx0 + 0.012 * wriggle * motion * Math.sin((TAU * t) / rebound * 0.55 - phase);
      const lz = lz0 + 0.02 * wriggle * motion * Math.cos((TAU * t) / rebound * 0.55 - phase) * (0.3 + 0.7 * f);
      const p = leafPoint(lx, front, lz, ang, YAW);
      const sc = scaleAt(t);
      return [p[0] * sc, p[1] * sc, p[2] * sc];
    };
    fx.shape(caterpillarSegment, {
      name: 'caterpillar', dur: T, glow: soft ? 0.16 : 0,
      color: 'accent', color2: 'secondary', color3: 'core',
      pos: (u) => at(u * T),
      size: (u) => {
        const t = u * T;
        const pulse = 1 + 0.05 * wriggle * motion * Math.sin((TAU * t) / rebound * 0.55 - phase);
        return scaleAt(t) * 0.12 * girth * pulse;
      },
      rot: (u) => {
        const t = u * T;
        const ang = tiltAt(Math.max(0, t - lag));
        return -ang + 0.1 * wriggle * motion * Math.sin((TAU * t) / rebound * 0.55 - phase);
      },
      p: { band: 0.2, gloss: 1 },
    });
  }
  {
    const seed = fx.rand.range(-0.35, 0.35);
    const lag = 0.024 * n * motion;
    const headAt = (t: number): Vec3 => {
      const ang = tiltAt(Math.max(0, t - lag));
      const lx = 0.73 + 0.012 * wriggle * motion * Math.sin((TAU * t) / rebound * 0.55 - seed);
      const lz = 0.055 + 0.028 * wriggle * motion * Math.cos((TAU * t) / rebound * 0.55 - seed);
      const p = leafPoint(lx, front - 0.01, lz, ang, YAW);
      const sc = scaleAt(t);
      return [p[0] * sc, p[1] * sc, p[2] * sc];
    };
    fx.shape(caterpillarHead, {
      name: 'caterpillar', dur: T, glow: soft ? 0.16 : 0,
      color: 'accent', color2: 'secondary', color3: 'core',
      pos: (u) => headAt(u * T),
      size: (u) => scaleAt(u * T) * 0.148 * girth,
      rot: (u) => {
        const t = u * T;
        const ang = tiltAt(Math.max(0, t - lag));
        return -ang + 0.12 * wriggle * motion * Math.sin((TAU * t) / rebound * 0.55 - seed);
      },
      p: { antenna: 1 + 0.12 * wriggle * motion },
    });
  }

  // ---- Dew shaken off the upper edge of the leaf as it springs back up.
  const tFlick = LAND + 1.45 * Math.PI / w;
  const scF = scaleAt(tFlick);
  const tip = leafPoint(0.93, -(LEAF_DEPTH / 2 + 0.012), 0.19 * blade, tiltAt(tFlick), YAW);
  const tipX = tip[0] * scF;
  const tipY = tip[1] * scF;
  const tipZ = tip[2] * scF;
  fx.sprites({
    name: 'dew', sprite: 'mote', dur: T, at: tFlick, emit: calm ? 0.16 : 0.36,
    count: Math.max(0, Math.round(dew * fx.intensity)),
    from: { shape: 'point', at: [tipX, tipY] },
    flight: { from3d: { shape: 'sphere', at: [tipX, tipY, tipZ], r: 0.2 * k }, tilt: 0.35, dragZ: 1.0, flowZ: 0.06 },
    dir: 0.85, spread: 1.3, speed: [1.6 * k, 4.0 * k], gravity: 7.5, drag: 1.1,
    life: [0.55, 0.95], size: [0.062 * k, 0.115 * k], aspect: [1.05, 1.45],
    sizeOver: keys([0, 0.55], [0.18, 1], [0.62, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.75,
  });

  fx.sound('step', { at: LAND, volume: 0.3, pitch: 1.15 * girth });
  fx.sound('drip', { at: tFlick + 0.08, volume: 0.18, pitch: 1.5 });
}

export default defineEffect({
  id: 'nature.caterpillar-leaf-bounce',
  title: 'Leaf bouncing under caterpillar weight',
  category: 'nature',
  use: 'Place at the stem hinge of an overhanging leaf when a caterpillar settles onto it and the blade dips, springs back and settles.',
  find: {
    en: ['leaf bouncing under caterpillar weight', 'caterpillar bobbing on leaf', 'leaf sagging under caterpillar', 'leaf springing back under bug', 'bouncing leaf with caterpillar'],
    zh: ['毛毛虫压弯树叶弹跳', '树叶被毛毛虫压得上下弹', '叶片承重弹回', '毛虫在叶上晃动'],
  },
  events: ['spawn'],
  timing: 'once', duration: DURATION, extent: 2.45, extentMax: 3.7, center: [1.1, -0.45],
  kind: 'deform', objects: ['caterpillar'],
  params: {
    span: { default: 2.3, min: 1.85, max: 2.85, about: 'Length of the leaf blade from its stem hinge to the tip in units.' },
    blade: { default: 1, min: 0.74, max: 1.3, about: 'Breadth of the leaf blade relative to its default.' },
    droop: { default: 0.5, min: 0.24, max: 0.72, about: 'How far the leaf dips under the caterpillar in radians.' },
    rebound: { default: 0.68, min: 0.45, max: 1.0, about: 'Seconds for one full spring rebound of the leaf.' },
    settle: { default: 1.5, min: 0.8, max: 2.2, about: 'Seconds for the bouncing to die down.' },
    girth: { default: 1, min: 0.72, max: 1.32, about: 'Thickness of the caterpillar body.' },
    segments: { default: 5, min: 4, max: 6, about: 'Number of body segments behind the caterpillar head, rounded to a whole number.' },
    wriggle: { default: 0.6, min: 0.15, max: 1, about: 'How much the caterpillar ripples and shifts along the leaf as it bobs.' },
    dew: { default: 10, min: 0, max: 20, about: 'Droplets of dew shaken off the leaf edge; 0 for none.' },
  },
  variants: {
    heavy: {
      about: 'A huge brown caterpillar bows a broad leaf far down and shakes loose a heavy shower of dew.',
      colors: ['#8a6a3a', '#3a2a16', '#ffd36b'],
      params: { girth: 1.32, droop: 0.6, rebound: 0.9, settle: 2.0, dew: 18, segments: 6, span: 2.6, blade: 1.25, wriggle: 0.85 },
    },
    light: {
      about: 'A tiny pale caterpillar barely dips a small narrow leaf with a quick shiver.',
      colors: ['#9fd66b', '#3d7c3a', '#f7ffe0'], scale: 0.86,
      params: { girth: 0.72, droop: 0.24, span: 1.85, blade: 0.74, dew: 2, segments: 4, rebound: 0.45, settle: 0.8, wriggle: 0.15 },
    },
    autumn: {
      about: 'A crimson autumn leaf bends heavily and swings back slowly while a golden caterpillar ripples.',
      colors: ['#d6502a', '#5a1a12', '#ffd58a'],
      params: { blade: 1.28, droop: 0.52, rebound: 0.95, settle: 2.0, dew: 13, girth: 1.12, wriggle: 0.9 },
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});
