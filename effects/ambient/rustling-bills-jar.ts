import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { jarSheen } from '../../shapes/rustling-bills-jar.ts';

type P = 'height' | 'girth' | 'count' | 'billSize' | 'rustle' | 'pulses' | 'flecks' | 'shine';

/** Six seconds: whole drawings at 15 fps and 12 fps. */
const DURATION = 6;
const RELEASE = 0.6;
/** Glass wall thickness in profile units. */
const WALL = 0.03;

/** Outer glass wall: rounded foot, straight belly, shoulder, neck and rolled rim. Profile is [radius, height] in jar heights. */
const BODY_PROFILE: readonly Vec2[] = [
  [0, 0],
  [0.31, 0],
  [0.365, 0.022],
  [0.412, 0.068],
  [0.43, 0.135],
  [0.43, 0.64],
  [0.421, 0.735],
  [0.392, 0.815],
  [0.342, 0.875],
  [0.312, 0.92],
  [0.305, 0.955],
  [0.335, 0.978],
  [0.352, 0.994],
];

/** Rounded lid sitting over the rolled rim. */
const LID_PROFILE: readonly Vec2[] = [
  [0, 0.928],
  [0.34, 0.928],
  [0.352, 0.944],
  [0.352, 1.028],
  [0.334, 1.07],
  [0.272, 1.094],
  [0, 1.094],
];

function profileRadius(z: number): number {
  if (z <= BODY_PROFILE[0]![1]) return BODY_PROFILE[0]![0];
  for (let i = 1; i < BODY_PROFILE.length; i += 1) {
    const a = BODY_PROFILE[i - 1]!;
    const b = BODY_PROFILE[i]!;
    if (z <= b[1]) return a[0] + ((b[0] - a[0]) * (z - a[1])) / Math.max(1e-6, b[1] - a[1]);
  }
  const last = BODY_PROFILE[BODY_PROFILE.length - 1]!;
  return last[0];
}

/** A rectangle with softly cut corners, in bill-local [right, up] units. */
function chamferRect(hw: number, hh: number, cut: number): Vec2[] {
  return [
    [-hw + cut, -hh], [hw - cut, -hh], [hw, -hh + cut], [hw, hh - cut],
    [hw - cut, hh], [-hw + cut, hh], [-hw, hh - cut], [-hw, -hh + cut],
  ];
}

function oval(cx: number, cy: number, rx: number, ry: number, n: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

/** One paper slab, width 1 (from -0.5 to 0.5), height 0.44 and depth 0.052 in bill-local units. */
const BILL_GEO = { kind: 'extrude' as const, outline: chamferRect(0.5, 0.22, 0.055), depth: 0.052, bevel: 0.016 };
/** A printed band across the front bill. */
const BAND_GEO = { kind: 'extrude' as const, outline: [[0.13, -0.204], [0.27, -0.204], [0.27, 0.204], [0.13, 0.204]] as Vec2[], depth: 0.066, bevel: 0.008 };
/** A round seal on the front bill. */
const SEAL_GEO = { kind: 'extrude' as const, outline: oval(-0.17, 0, 0.105, 0.105, 12), depth: 0.064, bevel: 0.006 };

/** Paper tones: pale note, tinted note and coloured note, each with its own shading and rim roles. */
const TONES: readonly [Role, Role, Role][] = [
  ['core', 'primary', 'accent'],
  ['primary', 'secondary', 'core'],
  ['accent', 'secondary', 'core'],
];

type Slot = { dir: number; frac: number; z: number; yaw: number; tilt: number; weight: number; tone: number };

/** Eight bill places inside the jar, ordered so any prefix of the list fills the jar from the bottom up. */
const SLOTS: readonly Slot[] = [
  { dir: -1.75, frac: 0.55, z: 0.34, yaw: 0.2, tilt: -0.52, weight: 0.75, tone: 0 },
  { dir: -0.45, frac: 0.6, z: 0.3, yaw: -0.4, tilt: 0.72, weight: 0.72, tone: 1 },
  { dir: -2.65, frac: 0.55, z: 0.42, yaw: -0.18, tilt: 0.86, weight: 0.82, tone: 2 },
  { dir: 0.7, frac: 0.5, z: 0.45, yaw: 0.46, tilt: -0.76, weight: 0.88, tone: 0 },
  { dir: 2.55, frac: 0.5, z: 0.5, yaw: -0.32, tilt: 0.64, weight: 0.96, tone: 1 },
  { dir: -1.15, frac: 0.4, z: 0.56, yaw: 0.58, tilt: 0.74, weight: 1.05, tone: 2 },
  { dir: 3.65, frac: 0.45, z: 0.63, yaw: 0.1, tilt: -0.58, weight: 1.18, tone: 1 },
  { dir: -1.55, frac: 0.25, z: 0.7, yaw: -0.24, tilt: 0.38, weight: 1.36, tone: 0 },
];

type Bill = { x: number; y: number; z: number; yaw: number; tilt: number; weight: number; tone: number; phase: readonly [number, number, number] };

/** Periodic rocking and bobbing of one bill: the rustle wave runs up the stack while each note keeps its own sway. */
function motionOf(b: Bill, index: number, H: number, pulseCount: number, rust: number) {
  const [p0, p1, p2] = b.phase;
  const ph = index * 0.72;
  const amp = b.weight * rust;
  const tiltAmp = 0.2 * amp;
  const yawAmp = 0.16 * amp;
  const bobAmp = 0.03 * H * amp;
  const driftAmp = 0.02 * H * amp;
  const wave = (u: number): number => Math.sin(TAU * (pulseCount * u) - ph + p0 * 0.55);
  const pos = (u: number): Vec3 => [
    b.x + driftAmp * Math.sin(TAU * u + p0),
    b.y + driftAmp * Math.cos(TAU * u + p1),
    b.z + bobAmp * (0.62 * wave(u) + 0.38 * Math.sin(TAU * 2 * u + p2)),
  ];
  const rot = (u: number): number => b.yaw + yawAmp * (0.62 * Math.sin(TAU * (pulseCount * u) - ph + p0 + 0.5) + 0.38 * Math.sin(TAU * u + p1));
  const tilt = (u: number): number => b.tilt + tiltAmp * (0.65 * wave(u) + 0.35 * Math.sin(TAU * u + p2));
  return { pos, rot, tilt };
}

function make(fx: Fx<P>, calm: boolean): void {
  const { height, girth, count, billSize, rustle, pulses, flecks, shine } = fx.p as Record<P, number>;
  const H = height;
  const G = girth;
  const R = H * G;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const pulseCount = Math.max(1, Math.round(pulses));
  const calmK = calm ? 0.24 : 1;
  const rust = rustle * calmK;
  const n = Math.max(1, Math.min(SLOTS.length, Math.round(count)));
  const closeSize = keys([0, 1], [0.14, 0.96], [0.58, 0.22], [0.74, 0]);
  const close = { size: closeSize };

  // ---- Fit the loose bills inside the glass before drawing anything.
  const billScale = billSize * (H / 1.5) * Math.sqrt(G);
  const w = billScale;
  const hb = w * 0.44;
  const thick = w * 0.052;
  const innerR = (zNorm: number): number => Math.max(0.6 * WALL * R, (profileRadius(Math.min(0.955, Math.max(0.065, zNorm))) - WALL) * R);
  const cornerSet = (yaw: number, tilt: number): Vec3[] => {
    const c = Math.cos(yaw);
    const sn = Math.sin(yaw);
    const t = Math.cos(tilt);
    const h = Math.sin(tilt);
    const out: Vec3[] = [];
    for (const lx of [-w / 2, w / 2]) {
      for (const lz of [-hb, hb]) {
        for (const lv of [-thick / 2, thick / 2]) {
          const su = lx * t + lz * h;
          out.push([su * c - lv * sn, su * sn + lv * c, -lx * h + lz * t]);
        }
      }
    }
    return out;
  };
  const bills: Bill[] = [];
  for (let i = 0; i < n; i += 1) {
    const s = SLOTS[i]!;
    const yaw0 = s.yaw + fx.rand.range(-0.09, 0.09);
    const tilt0 = s.tilt + fx.rand.range(-0.09, 0.09);
    const yawSpread = 0.16 * s.weight * rustle;
    const tiltSpread = 0.2 * s.weight * rustle;
    const corners: Vec3[] = [];
    for (const dyaw of [-yawSpread, 0, yawSpread]) {
      for (const dtilt of [-tiltSpread, 0, tiltSpread]) corners.push(...cornerSet(yaw0 + dyaw, tilt0 + dtilt));
    }
    const vHalf = Math.max(0, ...corners.map((c) => Math.abs(c[2])));
    const bobMax = 0.03 * H * s.weight * rustle + 0.004 * H;
    const lo = 0.055 * H + vHalf + bobMax;
    const hi = 0.9 * H - vHalf - bobMax;
    const zc = hi > lo ? Math.min(hi, Math.max(lo, s.z * H)) : 0.5 * (lo + hi);
    const margin = 0.02 * H * s.weight * rustle + 0.006 * H + 0.006 * R;
    const fitsAt = (x: number, y: number): boolean => corners.every(([ox, oy, oz]) => {
      const zz = zc + oz;
      if (zz < 0.04 * H || zz > 0.925 * H) return false;
      return Math.hypot(x + ox, y + oy) <= innerR(zz / H) - margin;
    });
    const dx = Math.cos(s.dir);
    const dy = Math.sin(s.dir);
    let r0 = s.frac * 0.95 * innerR(zc / H);
    let ok = fitsAt(r0 * dx, r0 * dy);
    for (let step = 0; step < 40 && !ok && r0 >= 0.004 * R; step += 1) {
      r0 *= 0.85;
      ok = fitsAt(r0 * dx, r0 * dy);
    }
    if (!ok) r0 = 0;
    bills.push({
      x: r0 * dx, y: r0 * dy, z: zc, yaw: yaw0, tilt: tilt0, weight: s.weight, tone: s.tone,
      phase: [fx.rand.range(0, TAU), fx.rand.range(0, TAU), fx.rand.range(0, TAU)] as const,
    });
  }

  // ---- Contact shadow on the floor under the jar.
  fx.shape(disc, {
    name: 'shadow', space: 'ground', pos: [0, 0.035 * R],
    size: flat ? [0.58 * R, 0.24 * R] : [0.7 * R, 0.29 * R], close,
    color: 'dark', color2: 'dark', alpha: flat ? 1 : 0.36, glow: 0,
    p: { radius: 0.82, hole: -0.12, bloom: 0.35 },
  });

  // ---- The glass jar itself: a lathe-turned body and its rounded lid standing on the floor.
  const bodyGeometry = { kind: 'lathe' as const, profile: BODY_PROFILE.map(([r, z]) => [r * G, z] as [number, number]), segments: 20 };
  const lidGeometry = { kind: 'lathe' as const, profile: LID_PROFILE.map(([r, z]) => [r * G, z] as [number, number]), segments: 16 };
  fx.mesh({
    name: 'jar', geometry: bodyGeometry, size: H, variation: 0, close,
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: flat ? 1 : 0.34, emissive: flat ? 0.05 : 0.2, rim: flat ? 0.5 : 1.1,
    fallback: 'none',
  });
  fx.mesh({
    name: 'jar', geometry: lidGeometry, size: H, variation: 0, close,
    color: 'accent', color2: 'secondary', color3: 'core',
    alpha: 1, emissive: flat ? 0.1 : 0.16, rim: 0.85, fallback: 'none',
  });

  // ---- Loose paper bills packed in the jar, far ones first so the nearest sit on top.
  const order = bills.map((b, i) => i).sort((a, b) => bills[b]!.y - bills[a]!.y);
  for (const i of order) {
    const b = bills[i]!;
    const [c0, c1, c2] = TONES[b.tone % TONES.length]!;
    const { pos, rot, tilt } = motionOf(b, i, H, pulseCount, rust);
    fx.mesh({
      name: 'bills', geometry: BILL_GEO, size: billScale, pos, rot, tilt, variation: 0, close,
      color: c0, color2: c1, color3: c2, alpha: 1, emissive: flat ? 0.05 : 0.13, rim: flat ? 0.45 : 0.9,
      fallback: 'none',
    });
    if (i === 0) {
      // Printed band and seal on the front bill, riding exactly with it.
      fx.mesh({
        name: 'bills', geometry: BAND_GEO, size: billScale, pos, rot, tilt, variation: 0, close,
        color: 'accent', color2: 'secondary', color3: 'core', alpha: 1, emissive: flat ? 0.06 : 0.16, rim: 0.7,
        fallback: 'none',
      });
      fx.mesh({
        name: 'bills', geometry: SEAL_GEO, size: billScale, pos, rot, tilt, variation: 0, close,
        color: 'secondary', color2: 'accent', color3: 'primary', alpha: 1, emissive: flat ? 0.04 : 0.1, rim: 0.55,
        fallback: 'none',
      });
    }
  }

  // ---- Paper flecks shaken loose by the rustling, drifting through the air inside the glass.
  const fleckRate = Math.max(0, flecks) * (calm ? 0.45 : 1) * fx.intensity;
  fx.field({
    name: 'flecks', sprite: 'mote', rate: fleckRate, life: [1, 2],
    from3d: { shape: 'box', at: [0, 0.47 * H, 0], w: 0.52 * R, h: 0.56 * H, d: 0.52 * R },
    dir: Math.PI / 2, spread: 2.4, speed: [0.02, 0.12], gravity: 0.06, drag: 2, dragZ: 2,
    size: [0.024 * k, 0.052 * k], sizeOver: keys([0, 0.18], [0.18, 1], [0.7, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 1], [0.65, 0.8], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.4,
    flow: { strength: 0.13 * k, scale: 0.4, scroll: 0.85, z: 0.1 },
    close: soft
      ? { alpha: keys([0, 1], [0.82, 0.12], [0.95, 0]), size: keys([0, 1], [0.94, 0.5]) }
      : { size: keys([0, 1], [0.5, 0]), alpha: keys([0, 1], [0.54, 0]) },
  });

  // ---- A faint pane of glass over the bills, only in soft themes where it can tint them without hiding them.
  if (!flat) {
    const frontGeometry = { kind: 'lathe' as const, profile: BODY_PROFILE.map(([r, z]) => [r * G, z] as [number, number]), segments: 16 };
    fx.mesh({
      name: 'jar', geometry: frontGeometry, size: H, variation: 0, close,
      color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: 0.15, emissive: 0.12, rim: 0.95, fallback: 'none',
    });
  }

  // ---- Glass highlights in front of the bills: steady streaks, a low bounce gleam and a slow sweeping sheen.
  fx.shape(jarSheen, {
    name: 'jar', pos: [0, 0.52 * H, 0], facing: 'camera', size: [0.46 * R, 0.56 * H], close,
    color: 'core', color2: 'accent', color3: 'primary', glow: 0,
    p: { shine, sweep: (u: number) => u },
  });

  // ---- Dry paper rustling inside the sealed glass.
  fx.sound('hiss', { loop: true, pitch: 1.28, volume: 0.16 });
}

export default defineEffect({
  id: 'ambient.rustling-bills-jar',
  title: 'Bills rustling in a glass jar',
  category: 'ambient',
  use: 'Place at the foot of a glass jar on a counter or shelf to show loose paper bills jostling and rustling inside.',
  find: {
    en: ['bills rustling inside glass jar', 'paper money rustling in jar', 'loose banknotes in a jar', 'jar of fluttering bills', 'cash rustling in glass'],
    zh: ['玻璃罐里纸币沙沙作响', '罐中散落钞票', '玻璃罐装纸币', '纸币抖动'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  center: [0, 0.86],
  extent: 1.15,
  extentMax: 1.45,
  kind: 'debris',
  objects: ['jar'],
  params: {
    height: { default: 1.5, min: 1.15, max: 1.85, about: 'Height of the glass jar in units.' },
    girth: { default: 1, min: 0.86, max: 1.18, about: 'Width of the jar relative to its height.' },
    count: { default: 7, min: 4, max: 8, about: 'Loose paper bills packed inside the jar.' },
    billSize: { default: 0.58, min: 0.42, max: 0.7, about: 'Width of a paper bill in jar-height units.' },
    rustle: { default: 1, min: 0.45, max: 1.5, about: 'How strongly the bills rock, turn and shift as they rustle.' },
    pulses: { default: 2, min: 1, max: 3, about: 'Rustle waves that pass up through the bills each cycle.' },
    flecks: { default: 18, min: 6, max: 36, about: 'Paper flecks drifting inside the jar.' },
    shine: { default: 0.8, min: 0.35, max: 1.45, about: 'Brightness of the highlights sweeping over the glass.' },
  },
  variants: {
    taxTime: {
      about: 'A tall jar crammed with paper bills rustles briskly in cool mint and gold.',
      colors: ['#6fe6a8', '#17564a', '#ffd85e', '#fffdf0'],
      params: { count: 8, billSize: 0.68, rustle: 1.38, pulses: 3, flecks: 30, height: 1.72, girth: 1.08 },
    },
    tipJar: {
      about: 'A small narrow jar holds four short bills with a gentle rustle and only a few slow flecks.',
      params: { count: 4, billSize: 0.46, height: 1.2, girth: 0.88, rustle: 0.62, pulses: 1, flecks: 8, shine: 0.55 },
    },
    reserve: {
      about: 'A tall golden jar of crisp large notes sways slowly through one deep rustle.',
      colors: ['#ffd36b', '#7a4b12', '#fff2b0', '#fffbe8'],
      params: { count: 8, billSize: 0.66, height: 1.82, girth: 0.95, rustle: 0.8, pulses: 1, flecks: 24, shine: 1.3 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
