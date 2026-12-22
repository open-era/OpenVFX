import { defineEffect } from '../../core/index.ts';
import type { Fx, Paint, Role, Vec2 } from '../../core/types.ts';

// ---- 3D-first design: the baton is a solid turned prop (lathe parts: wrapped grip with four raised ridges,
// ferrule, shaft and tip) swinging in the world xy plane, with the drawn ribbon strokes as the face on its
// front and the dashed wake peeling back in depth as it ages. A mesh layer stands a play's origin on the floor,
// so every layer is lifted by LIFT and the declared centre by the same amount, which leaves the 2D framed
// picture where it was. Flat 2D hosts draw a solid as its own silhouette squashed FLAT in y, so the tilt
// inverts that squash: the silhouette lies along the drawn stick and inside its bands, so the drawn strokes
// stay in front of it and the 2D picture keeps its position, size, colour and timing (the soft ribbon flanks
// only pick up a little of the solid's colour), while in space the solid body sits just behind the drawn face.
const EXTENT = 2;
const LIFT = 1.28 * EXTENT / 1.45;
const FLAT = Math.sqrt(0.75);
const AWAY = 2 * (1 - FLAT) * LIFT;
const PLANE = -AWAY;
const WAKE_DEPTH = 0.3;
const FRONT_EPS = 0.006;

type Lathe = { kind: 'lathe'; profile: readonly (readonly [number, number])[]; segments: number };
type BatonSolids = { grip: Lathe; ferrule: Lathe; shaft: Lathe; tip: Lathe; tipCore: Lathe };
const batons = new Map<string, BatonSolids>();

/** Lathe parts of the baton in stick-length units: local z runs along the stick from the grip end to the tip. */
function batonSolids(thick: number, length: number, curl: number): BatonSolids {
  const key = `${(thick / length).toFixed(5)}|${curl.toFixed(4)}`;
  const found = batons.get(key);
  if (found) return found;
  const q = thick / length;
  const R = (band: number): number => band * q;
  const shank = 1 - curl;
  const grip = R(0.46), ridge = R(0.50), ferrule = R(0.44), shaft = R(0.39), tip = R(0.38), core = R(0.39);
  const gripP: [number, number][] = [[grip * 0.86, -0.134], [grip, -0.128]];
  for (let i = 0; i < 4; i++) {
    const a = i * 0.061 - 0.11;
    gripP.push([grip, a + 0.006], [ridge, a + 0.010], [ridge, a + 0.028], [grip, a + 0.032]);
  }
  gripP.push([grip, 0.152], [grip * 0.86, 0.156]);
  const ferruleP: [number, number][] = [[ferrule * 0.82, 0.146], [ferrule, 0.150], [ferrule, 0.170], [ferrule * 0.82, 0.174]];
  const shaftP: [number, number][] = [[shaft, 0.14], [shaft, shank - 0.014], [shaft * 0.9, shank - 0.006]];
  const tipP: [number, number][] = [[tip * 0.85, shank - 0.070], [tip, shank - 0.064], [tip, shank - 0.012], [tip * 0.85, shank - 0.006]];
  const coreP: [number, number][] = [[core * 0.85, shank - 0.070], [core, shank - 0.066], [core, shank - 0.061], [core * 0.85, shank - 0.057]];
  const solids: BatonSolids = {
    grip: { kind: 'lathe', profile: gripP, segments: 12 },
    ferrule: { kind: 'lathe', profile: ferruleP, segments: 12 },
    shaft: { kind: 'lathe', profile: shaftP, segments: 14 },
    tip: { kind: 'lathe', profile: tipP, segments: 12 },
    tipCore: { kind: 'lathe', profile: coreP, segments: 12 },
  };
  batons.set(key, solids);
  return solids;
}

const clamp = (x: number) => Math.max(0, Math.min(1, x));
function smooth(x: number) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}

function swing(fx: Fx, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const length = p.length! * k;
  const thick = p.thickness! * k;
  const arc = p.arc!;
  const lean = fx.rand.range(-0.09, 0.09);
  const continuous = p.duty === 1;
  const count = continuous ? 1 : Math.round(p.count!);
  const progress = (u: number) => calm ? 0.72 : smooth((u - 0.08) / p.swingTime!);
  const angle = (t: number) => lean + arc * (0.5 - t);
  const release = (u: number) => smooth((0.91 - u) / 0.19);
  const show = (u: number) => smooth(u / 0.13) * release(u);
  const radius = length * p.curl!;
  const shank = length - radius;
  // ---- The solid baton: lathe parts swinging in the world xy plane, with the drawn strokes just in front.
  const solids = batonSolids(thick, length, p.curl!);
  const faceZ = (u: number): number => PLANE + 0.62 * thick * Math.sqrt(show(u)) + FRONT_EPS;
  // Flat hosts squash a solid's silhouette by FLAT in y; this tilt inverts that squash so it points along the stick.
  const tilt = (u: number): number => {
    const a = angle(progress(u));
    return Math.atan2(FLAT * Math.cos(a), Math.sin(a));
  };
  const solidAlpha = (u: number): number => release(u) * smooth((u - 0.06) / 0.06) * smooth((0.74 - u) / 0.04);
  const baton = (name: string, geometry: Lathe, color: Role, color2: Role, color3: Role, rim: number, emissive: number): void => {
    fx.mesh({
      name, geometry, pos: [0, AWAY, LIFT], size: (u: number) => length * show(u), count: 1, variation: 0,
      rot: 0, tilt, spin: 0, speed: 0, lift: 0, gravity: 0, drag: 0,
      color, color2, color3, rim, emissive, alpha: solidAlpha, fallback: 'none',
    });
  };
  baton('shaft', solids.shaft, 'primary', 'secondary', 'accent', 0.55, 0.16);
  baton('grip', solids.grip, 'accent', 'secondary', 'core', 0.62, 0.18);
  baton('grip', solids.ferrule, 'core', 'accent', 'core', 0.7, 0.3);
  baton('tip', solids.tip, 'accent', 'primary', 'core', 0.62, 0.2);
  baton('tip', solids.tipCore, 'core', 'accent', 'core', 0.7, 0.3);

  // The wake is laid down in world angle, not translated with the moving tip.
  const offset = Math.atan2(radius, length);
  const reach = Math.hypot(length, radius);
  const front = (u: number) => progress(u) - 0.015;
  const back = (u: number) => calm ? 0.72 - p.trail! : Math.max(progress(u) - p.trail!, smooth((u - 0.56) / 0.37));
  for (let i = 0; i < count; i++) {
    const start = i / count;
    const span = p.duty! / count;
    const age = (u: number) => continuous ? 0 : clamp((front(u) - start) / p.trail!);
    fx.ribbon({
      name: 'dashes', segments: continuous ? 48 : 8,
      path(s, u) {
        const a = angle(start + span * s) - offset;
        const r = reach * Math.sqrt(show(u)) * (calm ? 1 : 1 - 0.018 * age(u));
        return [r * Math.cos(a), r * Math.sin(a) + LIFT, faceZ(u) - WAKE_DEPTH * age(u)];
      },
      head: u => clamp((front(u) - start) / span),
      tail: u => clamp((back(u) - start) / span),
      width: u => k * p.width! * (1 - 0.48 * age(u)) * show(u),
      taper: s => 0.86 + 0.14 * Math.sin(Math.PI * s),
      alpha: u => release(u) * (fx.look.solid > 0 ? 1 : 1 - 0.36 * age(u)),
      color: ['secondary', 'accent', 'primary'], glow: 0.65,
    });
  }

  // All fittings are in the same rotating frame as the long axis of the stick.
  function local(x: number, y: number, u: number): Vec2 {
    const a = angle(progress(u));
    const c = Math.cos(a), s = Math.sin(a);
    const size = Math.sqrt(show(u));
    return [(x * c - y * s) * size, (x * s + y * c) * size];
  }
  function strip(name: string, from: number, to: number, width: number, side: number, color: Paint) {
    fx.ribbon({
      name, segments: 5, color, glow: 0,
      path: (s, u) => {
        const q = local(from + (to - from) * s, side * thick * show(u), u);
        return [q[0], q[1] + LIFT, faceZ(u)];
      },
      alpha: release, width: u => width * thick * show(u),
      taper: s => 0.88 + 0.12 * Math.sin(Math.PI * s),
    });
  }
  strip('shaft', -0.13 * length, shank, 1, 0, 'secondary');
  strip('shaft', 0.09 * length, shank, 0.66, 0.1, ['primary', 'primary', 'accent']);
  strip('shaft', 0.19 * length, shank * 0.95, 0.13, 0.29, 'core');
  strip('grip', -0.14 * length, 0.16 * length, 1.22, 0, 'accent');
  for (let i = 0; i < 4; i++) {
    const x = (i * 0.061 - 0.11) * length;
    strip('grip', x, x + 0.038 * length, 1.24, 0, 'secondary');
  }
  strip('grip', 0.14 * length, 0.18 * length, 1.42, 0, 'core');
  strip('tip', shank - length * 0.079, shank, 1.1, 0, 'accent');
  strip('tip', shank - length * 0.075, shank - length * 0.054, 1.12, 0, 'core');
  if (radius > 0) {
    fx.ribbon({
      name: 'tip', segments: 32, color: ['accent', 'primary', 'core'], glow: 0,
      path(s, u) {
        const a = s * 3.92;
        const q = local(shank + radius * Math.sin(a), radius * (Math.cos(a) - 1), u);
        return [q[0], q[1] + LIFT, faceZ(u)];
      },
      alpha: release, width: u => thick * show(u), taper: s => 1 - 0.98 * s ** 4,
    });
  }
  fx.sound('whoosh', { at: 0.08 + p.swingTime! * 0.23, volume: 0.68 });
}

export default defineEffect({
  id: 'trail.stick-swing', title: 'Swinging stick with a dashed trail', category: 'trail',
  use: 'Place the wrapped grip at the hand for a downward stick swing that draws a broken arc in the air.',
  find: {
    en: ['swinging stick leaving dashed trail', 'baton swing', 'broken arc behind a rod', 'staff swipe with dash marks'],
    zh: ['挥棒留下虚线轨迹', '棍棒挥舞', '短棍划出弧线', '挥棍残影'],
  },
  events: ['attack.melee'], timing: 'once', duration: 0.84, extent: 2, extentMax: 2.6,
  center: [0.54, LIFT], kind: 'sweep', objects: ['shaft', 'grip', 'tip'],
  params: {
    length: { default: 1.8, min: 1.2, max: 2.3, about: 'Reach from the grip to the striking end.' },
    thickness: { default: 0.16, min: 0.1, max: 0.24, about: 'Thickness of the rod and its wrapped handle.' },
    arc: { default: 2.78, min: 1.65, max: 3.4, about: 'Angle swept by the stick in radians.' },
    swingTime: { default: 0.61, min: 0.42, max: 0.72, about: 'Share of the play spent swinging forward.' },
    count: { default: 11, min: 6, max: 17, about: 'Number of marks along the full arc.' },
    trail: { default: 0.68, min: 0.4, max: 1, about: 'Fraction of the swing retained behind the tip.' },
    width: { default: 0.14, min: 0.045, max: 0.2, about: 'Width of each fresh mark in the wake.' },
    duty: { default: 0.62, min: 0.34, max: 1, about: 'Filled fraction of each dash interval, with 1 for a continuous line.' },
    curl: { default: 0, min: 0, max: 0.23, about: 'Bend radius as a fraction of reach, with 0 for a straight stick.' },
  },
  variants: {
    faintHook: {
      about: 'A slender silver hook swings down with a faint unbroken trail for a grappling strike.',
      colors: ['#7ca8ce', '#37486b', '#a3e2ea'], params: { curl: 0.21, thickness: 0.12, duty: 1, width: 0.065, trail: 0.55 },
      parts: { dashes: { opacity: 0.4 } },
    },
    heavyClub: {
      about: 'A broad copper club leaves a few thick strokes through a slow heavy swing.',
      colors: ['#d97934', '#853d30', '#ffc349'], speed: 0.78, params: { count: 6, thickness: 0.24, width: 0.17, arc: 2.32 },
    },
    quickTap: {
      about: 'A short training baton flicks through a tight arc of fine ticks for a quick tap.',
      speed: 1.35, params: { length: 1.58, arc: 2.05, thickness: 0.2, width: 0.18, duty: 0.48, count: 14, trail: 0.58 },
    },
  },
  build: fx => swing(fx, false), reduced: fx => swing(fx, true),
});
