import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { oarWake } from '../../shapes/water-oar-shaft-spring.ts';

type Param = 'count' | 'reach' | 'flex' | 'tremor' | 'pull' | 'stagger' | 'thickness' | 'blade' | 'spray';

/** One full stroke cycle in seconds: whole drawings in both 12 fps and 15 fps themes. */
const PERIOD = 2;
const RELEASE = 0.6;
/** Oarlock row and rest tip layout in effect units at intensity 1 (scaled by sqrt(intensity)). */
const LOCK_X = -1.0;
const LOCK_Y = 1.0;
const TIP_Y = 0.09;
const HANDLE = 0.42;
/** Joint positions along the oar chord: handle+inner shaft, mid shaft, outer shaft with the blade. */
const T1 = 0.36;
const T2 = 0.72;
/** How far the whole oar presses about the oarlock while a rower leans into the pull, in radians. */
const PRESS = 0.04;
/** Blade outline in world units at thickness 1, [across, along], the rower's side of the paddle. */
const BLADE: readonly (readonly [number, number])[] = [
  [0.050, 0.00], [0.047, 0.22], [0.062, 0.38], [0.142, 0.48], [0.178, 0.62],
  [0.180, 0.76], [0.132, 0.90], [0.0, 1.00], [-0.132, 0.90], [-0.180, 0.76],
  [-0.178, 0.62], [-0.142, 0.48], [-0.062, 0.38], [-0.047, 0.22], [-0.050, 0.00],
];
/** Hull strake cross section, [right, up] in effect units at intensity 1: outer face, overhanging rail lip. */
const HULL: readonly (readonly [number, number])[] = [
  [-0.045, 0.04], [0.065, 0.04], [0.100, 0.28], [0.108, 0.86], [0.120, 1.08],
  [0.165, 1.18], [0.155, 1.30], [0.050, 1.36], [-0.090, 1.34], [-0.135, 1.20],
  [-0.105, 1.00], [-0.090, 0.44],
];
/** Power-stroke load 0..1 across its share of the cycle: slight at first, deepening as it gathers power. */
const LOAD = keys([0, 0], [0.14, 0.08], [0.42, 0.26], [0.68, 0.58], [0.88, 0.90], [1, 1]);

/** Mid-shaft arch over one stroke phase: 0 at rest, 1 = peak bow, negative = sprung the other way. */
function archAt(p: number, pull: number): number {
  if (p <= pull) return LOAD(p / pull);
  const ts = clamp01((p - pull) / (1 - pull));
  return Math.exp(-ts * 4.2) * Math.cos(TAU * 4.25 * ts);
}

/** Tip flick of the shaft snapping straight after the blade leaves the water; zero at both ends. */
function swingAt(p: number, pull: number): number {
  if (p <= pull) return 0;
  const ts = clamp01((p - pull) / (1 - pull));
  return Math.exp(-ts * 3.6) * Math.sin(TAU * 4.0 * ts);
}

/** Fast tip quiver after the blade leaves the water; zero at both ends of the recovery. */
function quiverAt(p: number, pull: number): number {
  if (p <= pull) return 0;
  const ts = clamp01((p - pull) / (1 - pull));
  const env = Math.min(1, ts / 0.07) * Math.exp(-ts * 3.4);
  return Math.sin(TAU * 5.5 * ts) * env;
}

/** Press of the whole oar about its oarlock while the rower leans in, easing back over the recovery. */
function pressAt(p: number, pull: number): number {
  if (p <= pull) return LOAD(p / pull);
  const q = clamp01((p - pull) / (1 - pull));
  return (1 - q) * (1 - q);
}

interface Oar {
  phase: number;
  angle: number;
  len: number;
  x: number;
  y: number;
  z: number;
  ringX: number;
  ringY: number;
}

/** Shared builder: `calm` is the reduced-motion version, a small gentle flex and slow dip. */
function build(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p as Record<Param, number>;
  const k = Math.sqrt(Math.max(0.25, fx.intensity));
  const soft = fx.look.edge > 0.2;
  const n = Math.max(2, Math.min(4, Math.round(p.count)));
  const reach = p.reach;
  const flex = p.flex * (calm ? 0.3 : 1) * k;
  const tremor = p.tremor * (calm ? 0.2 : 1) * k;
  const pull = p.pull;
  const stagger = p.stagger * (calm ? 0.25 : 1);
  const thick = p.thickness;
  const bladeW = p.blade;
  const spray = Math.max(0, Math.round(p.spray * fx.intensity * (calm ? 0.3 : 1)));
  const rowPhase = fx.rand.range(0, 0.06);
  const closing = keys([0, 1], [0.24, 0.84], [0.68, 0], [1, 0]);

  const oars: Oar[] = [];
  for (let i = 0; i < n; i += 1) {
    const f = n > 1 ? i / (n - 1) : 0.5;
    const jit = fx.rand.range(-0.018, 0.018);
    const dx = (2.46 - 0.84 * f) * reach * (1 + jit) * k;
    const dy = (TIP_Y - LOCK_Y) * k;
    const angle = Math.atan2(dy, dx);
    const len = Math.hypot(dx, dy);
    const x = LOCK_X * k;
    const y = LOCK_Y * k;
    const z = (-0.30 + 0.60 * f) * k;
    const contactX = x + Math.cos(angle) * len * 0.94;
    const contactY = y + Math.sin(angle) * len * 0.94;
    oars.push({
      phase: rowPhase + i * stagger, angle, len, x, y, z,
      ringX: contactX, ringY: 0.5 * (-z) + 0.866 * contactY,
    });
  }

  // Shaft centreline of one oar in world space (right, up, toward viewer) at chord fraction t and cycle age u.
  const pointAt = (o: Oar, t: number, u: number): [number, number, number] => {
    const raw = u - o.phase;
    const ph = raw - Math.floor(raw);
    const th = o.angle - PRESS * pressAt(ph, pull);
    const arch = flex * archAt(ph, pull) * Math.sin(Math.PI * t) ** 2;
    const tip = flex * 0.55 * swingAt(ph, pull) * Math.pow(t, 2.2) + tremor * quiverAt(ph, pull) * Math.pow(t, 2.4);
    const disp = arch + tip;
    return [
      o.x + Math.cos(th) * o.len * t - Math.sin(th) * disp,
      o.y + Math.sin(th) * o.len * t + Math.cos(th) * disp,
      o.z,
    ];
  };

  // ---- 1. Ripple rings and foam on the water surface (the floor), one cluster per blade waterline.
  let xMin = Infinity; let xMax = -Infinity; let yMin = Infinity; let yMax = -Infinity;
  for (const o of oars) {
    xMin = Math.min(xMin, o.ringX); xMax = Math.max(xMax, o.ringX);
    yMin = Math.min(yMin, o.ringY); yMax = Math.max(yMax, o.ringY);
  }
  const pad = 0.42 * k;
  xMin -= pad; xMax += pad; yMin -= pad; yMax += pad;
  const qx = (xMin + xMax) / 2;
  const qy = (yMin + yMax) / 2;
  const halfW = Math.max(0.4 * k, (xMax - xMin) / 2);
  const halfH = Math.max(0.4 * k, (yMax - yMin) / 2);
  const spot = (i: number): [number, number] => {
    const o = oars[i];
    return o ? [(o.ringX - qx) / halfW, (o.ringY - qy) / halfH] : [0, 0];
  };
  const [ax, ay] = spot(0);
  const [bx, by] = spot(1);
  const [cx, cy] = spot(2);
  const [dx3, dy3] = spot(3);
  fx.shape(oarWake, {
    name: 'ripples', space: 'ground', dur: PERIOD, loop: true,
    pos: [qx, qy], size: [halfW, halfH],
    color: 'primary', color2: 'core', color3: 'accent',
    glow: soft ? 0.42 : 0.1,
    close: { size: keys([0, 1], [0.35, 0], [1, 0]), alpha: keys([0, 1], [0.35, 0], [1, 0]) },
    p: {
      x0: ax, y0: ay, x1: bx, y1: by, x2: cx, y2: cy, x3: dx3, y3: dy3,
      rx: (0.34 * k) / halfH, ry: (0.30 * k) / halfH,
      thin: (0.075 * k) / halfH,
      stagger, phase: rowPhase, pull, count: n,
    },
  });

  // ---- 2. The galley's hull strake, a solid plank running along depth through the oarlocks.
  const hullOutline: [number, number][] = HULL.map(([x, z]) => [x * k, z * k] as [number, number]);
  fx.mesh({
    name: 'hull', dur: PERIOD, loop: true,
    geometry: { kind: 'extrude', outline: hullOutline, depth: 1.56 * k, bevel: 0.012 * k },
    pos: [(LOCK_X - 0.10) * k, 0, 0], size: 1, variation: 0,
    color: 'secondary', color2: 'secondary', color3: 'primary',
    rim: 0.35, emissive: 0.05,
    close: { size: closing },
    fallback: 'none',
  });

  // ---- 3. The bank of long ash oars: solid turned shaft segments and a flat blade, bowed along a bending spine.
  const rBase = 0.046 * thick * k;
  const gripW = 0.060 * thick * k;
  const collarW = 0.066 * thick * k;
  const bladeT = 0.072 * thick * k;
  for (const o of oars) {
    const rest0 = o.len * T1;
    const rest1 = o.len * (T2 - T1);
    const rest2 = o.len * (1 - T2);
    const zH = -(HANDLE * k) / rest0;
    const prof0: [number, number][] = [
      [0, zH],
      [(0.86 * gripW) / rest0, zH + 0.10 * -zH],
      [gripW / rest0, zH + 0.36 * -zH],
      [(0.94 * gripW) / rest0, zH + 0.76 * -zH],
      [collarW / rest0, 0.03],
      [rBase / rest0, 0.12],
      [(rBase * 0.96) / rest0, 0.58],
      [(rBase * 0.90) / rest0, 1.0],
    ];
    const prof1: [number, number][] = [
      [(rBase * 0.90) / rest1, 0],
      [(rBase * 0.93) / rest1, 0.45],
      [(rBase * 0.86) / rest1, 1],
    ];
    const bladeOutline: [number, number][] = BLADE.map(([x, v]) => {
      const sx = x < 0 ? -1 : 1;
      const wx = (0.050 + Math.max(0, Math.abs(x) - 0.050) * bladeW) * k;
      return [(sx * wx) / rest2, v] as [number, number];
    });
    const segPos = (t: number) => (u: number): Vec3 => {
      const q = pointAt(o, t, u);
      return [q[0], -q[2], q[1]];
    };
    const segTilt = (t0: number, t1: number) => (u: number): number => {
      const a = pointAt(o, t0, u);
      const b = pointAt(o, t1, u);
      return Math.atan2(b[0] - a[0], b[1] - a[1]);
    };
    const segSize = (t0: number, t1: number) => (u: number): number => {
      const a = pointAt(o, t0, u);
      const b = pointAt(o, t1, u);
      return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    };
    const timing = { name: 'oars', dur: PERIOD, loop: true, count: 1, variation: 0, fallback: 'none' as const, close: { size: closing } };
    fx.mesh({
      ...timing,
      geometry: { kind: 'lathe', profile: prof0, segments: 8 },
      pos: segPos(0), tilt: segTilt(0, T1), size: segSize(0, T1),
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.4, emissive: 0.05,
    });
    fx.mesh({
      ...timing,
      geometry: { kind: 'lathe', profile: prof1, segments: 8 },
      pos: segPos(T1), tilt: segTilt(T1, T2), size: segSize(T1, T2),
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.42, emissive: 0.05,
    });
    fx.mesh({
      ...timing,
      geometry: { kind: 'extrude', outline: bladeOutline, depth: bladeT / rest2, bevel: (0.016 * thick * k) / rest2 },
      pos: segPos(T2), tilt: segTilt(T2, 1), size: segSize(T2, 1),
      color: 'accent', color2: 'primary', color3: 'core', rim: 0.35, emissive: 0.08,
    });
  }

  // ---- 4. Droplets flung off the blades in 3D as each blade frees the water and springs back.
  const startAt = Math.max(0, (pull + rowPhase) * PERIOD - 0.04);
  const emit = 0.28 + (n - 1) * stagger * PERIOD;
  fx.sprites({
    name: 'spray', sprite: 'drop', dur: PERIOD, loop: true, at: startAt,
    count: spray, emit,
    from: { shape: 'box', w: 1.0 * k, h: 0.36 * k, at: [0.92 * k, 0.12 * k] },
    flight: { from3d: { shape: 'sphere', at: [0.92 * k, 0.16 * k, 0], r: 0.34 * k } },
    dir: Math.PI / 2, spread: 1.2, rot: 'velocity',
    speed: calm ? [0.3 * k, 0.7 * k] : [1.0 * k, 2.6 * k],
    gravity: 5.6 * k, drag: 0.4,
    life: calm ? [0.45, 0.7] : [0.34, 0.7],
    size: [0.06 * k, 0.115 * k], aspect: [0.9, 1.3],
    sizeOver: (u: number): number => 1 - 0.4 * u,
    alphaOver: keys([0, 0], [0.06, 1], [0.7, 1], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.5 : 0.1,
    close: { size: closing, alpha: keys([0, 1], [0.6, 0], [1, 0]) },
  });

  // ---- Sounds: steady water under the hull, a sweep on each pull and the dip of the blades.
  fx.sound('water', { loop: true, volume: calm ? 0.18 : 0.3, pitch: 0.82 });
  fx.sound('sweep', { at: (rowPhase * PERIOD + pull * PERIOD) % PERIOD, volume: 0.22, pitch: 0.92 });
  for (let i = 0; i < n; i += 1) {
    const at = ((rowPhase + i * stagger) * PERIOD + pull * PERIOD) % PERIOD;
    fx.sound('splash', { at, volume: 0.14 + 0.02 * i, pitch: 0.9 + 0.05 * i });
  }
}

export default defineEffect({
  id: 'water.oar-shaft-spring',
  title: 'Long oar shaft spring',
  category: 'water',
  use: 'Place on the waterline beside a hull when a bank of long rowing oars bends under each pull and springs back with a quiver.',
  find: {
    en: ['long paddle shafts spring', 'long ash oar shafts bending and springing back', 'oar bank flexing under the pull', 'rowers pulling long oars with quiver at the waterline', 'trireme oars bowing in the water'],
    zh: ['长桨杆弯曲回弹', '长木桨杆受拉弯弹', '划桨杆颤动回弹', '战船船桨弯曲', '长桨杆入水颤动'],
  },
  events: ['slide'],
  source: 'trireme-galleys/trireme-ash-oar-shaft-flex',
  elemental: true,
  timing: 'sustained', duration: PERIOD, release: RELEASE,
  center: [0.12, 0.46], extent: 1.72, extentMax: 2.35,
  kind: 'deform', objects: ['oars', 'hull'],
  params: {
    count: { default: 4, min: 3, max: 4, about: 'Number of long oars in the bank.' },
    reach: { default: 1, min: 0.82, max: 1.15, about: 'Horizontal reach of each oar from the oarlock to its tip.' },
    flex: { default: 0.36, min: 0.18, max: 0.5, about: 'How high the shafts arch in the middle at the peak of the pull, in units.' },
    tremor: { default: 0.055, min: 0.015, max: 0.1, about: 'How hard the tips shake after each blade leaves the water, in units.' },
    pull: { default: 0.3, min: 0.2, max: 0.5, about: 'Share of the stroke cycle spent under load before the shafts spring back.' },
    stagger: { default: 0.035, min: 0, max: 0.06, about: 'How much each oar trails its neighbour in the stroke cycle.' },
    thickness: { default: 1, min: 0.75, max: 1.3, about: 'Girth of the turned shafts and their grips.' },
    blade: { default: 1, min: 0.7, max: 1.35, about: 'Width of the flat paddle blades.' },
    spray: { default: 54, min: 0, max: 80, about: 'Droplets flung off the blades per stroke; 0 for none.' },
  },
  variants: {
    shortShafts: {
      about: 'Three compact short oars dip quickly in a tighter bank.',
      params: { count: 3, reach: 0.84, flex: 0.23, blade: 0.86 }, speed: 1.12,
    },
    heavySweep: {
      about: 'Slow dark bronze oars bow deep with a heavy settling tremor.',
      colors: ['#d89b4a', '#5c3418', '#f6c667', '#fff3d2'],
      params: { flex: 0.42, tremor: 0.09, thickness: 1.24, pull: 0.36 }, speed: 0.82,
    },
    sprayStrike: {
      about: 'A fast bright pull that kicks up a wide fan of pale spray.',
      colors: ['#7fe4ff', '#1e5e8c', '#b8f4ff', '#ffffff'],
      params: { spray: 78, flex: 0.33, tremor: 0.07, blade: 1.22 }, speed: 1.22,
    },
    longTide: {
      about: 'Extra-long shafts with a wide stagger rolling down the bank.',
      params: { reach: 1.14, stagger: 0.058, flex: 0.26, pull: 0.26 }, speed: 0.92,
    },
  },
  build(fx) { build(fx, false); },
  reduced(fx) { build(fx, true); },
});
