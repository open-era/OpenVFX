import { clamp01, defineEffect, ease, fall, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { carCast } from '../../shapes/hook-car-lift.ts';

type Knob = 'height' | 'stretch' | 'hoist' | 'sway' | 'softness' | 'dust' | 'sparks';
type P3 = [number, number, number];
type Solid = Extract<MeshSpec['geometry'], { kind: string }>;

/** Whole seconds: 30 drawings in toon (15 fps) and 24 in pixel (12 fps). */
const DURATION = 2.0;
/** Hook reaches the roof ring. */
const T_BITE = 0.42;
/** Car leaves the floor. */
const T_LIFT = 0.5;
/** Whole assembly starts dissolving away. */
const T_EXIT = 1.52;
const EXIT = DURATION - T_EXIT;
/** Fixed hoist anchor at the top of the cable. */
const ANCHOR_Y = 3.75;
/** Roof ring and hook hang in the car's centre plane. */
const HOOK_X = -0.13;
const EYE_DX = -0.165;
const EYE_Y = 0.97;
const RING_BASE_Y = 0.84;
const RING_Z = 0.219;
const RING_Y = RING_BASE_Y + RING_Z;
const BOWL_DROP = 0.185;
const HOOK_REST_Y = RING_Y + BOWL_DROP;
const PIVOT_X = HOOK_X + EYE_DX;
const PIVOT_Y = HOOK_REST_Y + EYE_Y;
const DROP_H = 0.8;
const WHEEL_R = 0.24;
const WHEEL_AWAY = 0.4;
const WHEEL_XS: readonly number[] = [0.58, -0.56];
const SHADOW_SIDE = 2.3;
const SHADOW_DEPTH = 0.7;
const SHADOW_CX = 0.86;
const SHADOW_AWAY = 0.56;
const SHADOW_HMAX = 1.22;

function circleOutline(n: number, r: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

function tri(out: number[], positions: number[], a: P3, b: P3, c: P3, n: P3): void {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const add = (p: P3): number => {
    positions.push(p[0], p[1], p[2]);
    return positions.length / 3 - 1;
  };
  if (nx * n[0] + ny * n[1] + nz * n[2] >= 0) out.push(add(a), add(b), add(c));
  else out.push(add(a), add(c), add(b));
}

function quad(out: number[], positions: number[], a: P3, b: P3, c: P3, d: P3, n: P3): void {
  tri(out, positions, a, b, c, n);
  tri(out, positions, a, c, d, n);
}

/** The roof lifting ring: a small torus standing in the x-z plane on a low mounting block. */
function liftingRing(): Solid {
  const positions: number[] = [];
  const indices: number[] = [];
  const RM = 0.125, rm = 0.034, A = 14, B = 6;
  const CZ = 0.06 + RM + rm;
  const pt = (a: number, b: number): P3 => {
    const rad = RM + rm * Math.cos(b);
    return [rad * Math.cos(a), rm * Math.sin(b), CZ + rad * Math.sin(a)];
  };
  for (let i = 0; i < A; i += 1) {
    const a0 = (i / A) * TAU, a1 = ((i + 1) / A) * TAU;
    for (let j = 0; j < B; j += 1) {
      const b0 = (j / B) * TAU, b1 = ((j + 1) / B) * TAU;
      const am = (a0 + a1) / 2, bm = (b0 + b1) / 2;
      const n: P3 = [Math.cos(bm) * Math.cos(am), Math.sin(bm), Math.cos(bm) * Math.sin(am)];
      quad(indices, positions, pt(a0, b0), pt(a1, b0), pt(a1, b1), pt(a0, b1), n);
    }
  }
  const bx = 0.08, by = 0.11, bz = 0.06;
  const v = (x: number, y: number, z: number): P3 => [x, y, z];
  quad(indices, positions, v(-bx, -by, 0), v(bx, -by, 0), v(bx, -by, bz), v(-bx, -by, bz), [0, -1, 0]);
  quad(indices, positions, v(-bx, by, 0), v(-bx, by, bz), v(bx, by, bz), v(bx, by, 0), [0, 1, 0]);
  quad(indices, positions, v(-bx, -by, 0), v(-bx, -by, bz), v(-bx, by, bz), v(-bx, by, 0), [-1, 0, 0]);
  quad(indices, positions, v(bx, -by, 0), v(bx, by, 0), v(bx, by, bz), v(bx, -by, bz), [1, 0, 0]);
  quad(indices, positions, v(-bx, -by, bz), v(bx, -by, bz), v(bx, by, bz), v(-bx, by, bz), [0, 0, 1]);
  quad(indices, positions, v(-bx, -by, 0), v(-bx, by, 0), v(bx, by, 0), v(bx, -by, 0), [0, 0, -1]);
  return { kind: 'custom', positions, indices };
}

/** A crane hook cut from its side profile: bowl opening up-right, straight shank and round eye at the top. */
function hookOutline(): Vec2[] {
  const pts: Vec2[] = [];
  const rin = 0.14, rout = 0.23;
  const push = (r: number, deg: number): void => {
    const a = (deg * Math.PI) / 180;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  };
  const N = 12;
  for (let i = 0; i <= N; i += 1) push(rin, 168 + ((50 - 168 + 360) * i) / N);
  push(rout, 44);
  for (let i = 1; i <= N; i += 1) push(rout, 44 - ((44 - 172 + 360) * i) / N);
  pts.push([-0.225, 0.1]);
  const N2 = 8;
  for (let i = 0; i <= N2; i += 1) {
    const a = ((233.13 - 286.26 * (i / N2)) * Math.PI) / 180;
    pts.push([-0.165 + Math.cos(a) * 0.1, 0.87 + Math.sin(a) * 0.1]);
  }
  pts.push([-0.105, 0.05]);
  return pts;
}

const WHEEL: Solid = { kind: 'extrude', outline: circleOutline(12, WHEEL_R), depth: 0.2, bevel: 0.028 };

const CAR_BODY: Solid = {
  kind: 'extrude',
  outline: [
    [-0.86, 0.2], [-0.9, 0.28], [-0.9, 0.44], [-0.86, 0.52], [-0.58, 0.54], [-0.38, 0.8],
    [-0.34, 0.84], [0.1, 0.84], [0.14, 0.8], [0.36, 0.56], [0.62, 0.52], [0.86, 0.46],
    [0.9, 0.36], [0.86, 0.2],
  ],
  depth: 0.78,
  bevel: 0.032,
};

const HOOK: Solid = { kind: 'extrude', outline: hookOutline(), depth: 0.16, bevel: 0.025 };

const RING: Solid = liftingRing();

function build(fx: Fx<Knob>): void {
  const { height, stretch, hoist, sway, softness, dust, sparks } = fx.p as Record<Knob, number>;
  const D = fx.duration;
  const calm = fx.reduced === true;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const phase = fx.rand.range(0, 1);
  const swayAmp = sway * (calm ? 0.35 : 1);

  const dropAt = (t: number): number => DROP_H * (1 - ease.outCubic(clamp01(t / T_BITE)));
  const liftAt = (t: number): number => ease.outCubic(clamp01((t - T_LIFT) / hoist));
  const liftYAt = (t: number): number => height * liftAt(t);
  const eyeYAt = (t: number): number => PIVOT_Y + dropAt(t) + liftYAt(t);
  const swingAt = (t: number): number => {
    const s = t - T_LIFT;
    if (s <= 0 || swayAmp <= 0) return 0;
    return swayAmp * Math.exp(-1.7 * s) * Math.sin(7.2 * s);
  };
  // Rotate a rest point [right, height] rigidly about the cable's attachment at the eye of the hook.
  const swung = (t: number, ox: number, oz: number): [number, number] => {
    const th = swingAt(t);
    if (th === 0) return [ox, oz];
    const pz = eyeYAt(t);
    const c = Math.cos(th), s = Math.sin(th);
    const dx = ox - PIVOT_X, dz = oz - pz;
    return [PIVOT_X + dx * c + dz * s, pz - dx * s + dz * c];
  };
  const erodeAt = (u: number): number => ease.smooth(clamp01((u * D - T_EXIT) / EXIT));
  const shadowAlpha = (u: number): number => {
    const t = u * D;
    return t <= T_EXIT ? 1 : 1 - ease.smooth(clamp01((t - T_EXIT) / EXIT));
  };
  const tiltAt = (u: number): number => swingAt(u * D);

  // 1. The stretching cast shadow on the floor. It sits under the car while the hook drops, then shears far to
  //    the right and softens as the car rises, with the roof ring's shadow reaching furthest.
  const ownShadow = fx.recoloured('shadow', true);
  fx.shape(carCast, {
    name: 'shadow', space: 'ground', dur: D, pos: [SHADOW_CX, 0, 0.004],
    size: [SHADOW_SIDE, SHADOW_DEPTH],
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: shadowAlpha, glow: 0,
    p: {
      side: SHADOW_SIDE, depth: SHADOW_DEPTH, cx: SHADOW_CX, cy: 0,
      away: SHADOW_AWAY, hmax: SHADOW_HMAX,
      lift: (u: number): number => liftAt(u * D),
      stretch, root: 0.24, softness, tone: ownShadow ? 0.6 : 0.42, phase,
    },
  });

  // 2. Low dust ring shaken off the tyres as the car breaks free of the floor.
  fx.shape(ring, {
    name: 'dust', space: 'ground', at: T_LIFT + 0.02, dur: 0.72, pos: [0.02, 0, 0.007],
    size: [(u: number): number => (0.55 + 0.8 * ease.outCubic(u)) * k, (u: number): number => (0.36 + 0.52 * ease.outCubic(u)) * k],
    color: 'accent', color2: 'primary',
    alpha: keys([0, 0], [0.08, 1], [0.5, 0.72], [1, 0]),
    glow: flat ? 0 : 0.4,
    p: { radius: ramp(0.28, 0.88, ease.outCubic), width: keys([0, 0.17], [0.5, 0.07], [1, 0.015]), bloom: 0.8 },
  });

  // 3. The car: a solid extruded body, four wheels and its roof lifting ring, raised by the hook and swinging
  //    gently around the cable's attachment point.
  fx.mesh({
    name: 'car', geometry: CAR_BODY, size: 1, variation: 0,
    pos: (u: number): P3 => {
      const t = u * D;
      const [x, z] = swung(t, 0, liftYAt(t));
      return [x, 0, z];
    },
    tilt: tiltAt, erode: erodeAt,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.2, fallback: 'none',
  });
  for (const wx of WHEEL_XS) {
    for (const away of [-WHEEL_AWAY, WHEEL_AWAY]) {
      fx.mesh({
        name: 'car', geometry: WHEEL, size: 1, variation: 0,
        pos: (u: number): P3 => {
          const t = u * D;
          const [x, z] = swung(t, wx, WHEEL_R + liftYAt(t));
          return [x, away, z];
        },
        tilt: tiltAt, erode: erodeAt,
        color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: 0.12, fallback: 'none',
      });
    }
  }
  fx.mesh({
    name: 'car', geometry: RING, size: 1, variation: 0,
    pos: (u: number): P3 => {
      const t = u * D;
      const [x, z] = swung(t, HOOK_X, RING_BASE_Y + liftYAt(t));
      return [x, 0, z];
    },
    tilt: tiltAt, erode: erodeAt,
    color: 'primary', color2: 'accent', color3: 'core', rim: 0.7, emissive: 0.28, fallback: 'none',
  });

  // 4. The crane hook: drops from above, bites the ring at the bite moment, then rises with the car. Its bowl
  //    wraps the ring while the bar passes through the ring's hole.
  fx.mesh({
    name: 'hook', geometry: HOOK, size: 1, variation: 0,
    pos: (u: number): P3 => {
      const t = u * D;
      const [x, z] = swung(t, HOOK_X, HOOK_REST_Y + dropAt(t) + liftYAt(t));
      return [x, 0, z];
    },
    tilt: tiltAt, erode: erodeAt,
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.75, emissive: 0.3, fallback: 'none',
  });

  // 5. The hoist cable from the hook's eye to the fixed anchor above, thinning to nothing at the end.
  fx.ribbon({
    name: 'hook', segments: 8, width: 0.066,
    tail: (u: number): number => ease.inOut(clamp01((u * D - T_EXIT) / (EXIT * 0.64))),
    color: ['secondary', 'primary', 'core'], glow: 0.25,
    taper: (s: number): number => 0.82 + 0.18 * s,
    path: (s: number, u: number): P3 => {
      const t = u * D;
      const pz = eyeYAt(t);
      const wob = 0.018 * Math.sin(Math.PI * s) * Math.sin(TAU * 1.4 * t + 0.7);
      return [PIVOT_X + wob, pz + s * (ANCHOR_Y - pz), 0];
    },
  });

  // 6. Dust puffs shaken from under the wheels, drifting up and thinning away.
  const dustCount = Math.max(1, Math.round(dust * fx.intensity));
  const spreadK = Math.min(1.5, k);
  fx.field({
    name: 'dust', sprite: 'puff', at: T_LIFT, count: dustCount, emit: 0.34,
    from3d: { shape: 'box', at: [0, 0.12, 0], w: 1.55 * spreadK, h: 0.05, d: 0.62 },
    dir: Math.PI / 2, spread: 2.3, tilt: 0.35,
    speed: [0.25, 1.05], gravity: 0.55, drag: 1.8,
    life: [0.4, 0.85], size: [0.055, 0.12], sizeOver: (u: number): number => 0.8 + 0.5 * u,
    color: ['accent', 'primary', 'secondary'],
    alphaOver: fade(0.12, 0.55), glow: flat ? 0 : 0.35,
  });

  // 7. Sparks jumping off the ring as the hook bites it.
  const sparkCount = Math.max(1, Math.round(sparks * fx.intensity));
  const ownSparks = fx.recoloured('sparks', true);
  const sparkPaint: readonly ('core' | 'primary' | 'secondary' | 'accent')[] = ownSparks
    ? ['primary', 'accent', 'secondary']
    : ['core', 'accent', 'primary'];
  fx.field({
    name: 'sparks', sprite: 'spark', at: T_BITE, count: sparkCount, emit: 0.05,
    from3d: { shape: 'sphere', at: [HOOK_X, RING_Y, 0], r: 0.05 },
    dir: Math.PI / 2, spread: 2.2, tilt: 0.45,
    speed: [1.3, 3.6], gravity: 4.0, drag: 1.3,
    life: [0.22, 0.48], size: [0.032, 0.062], aspect: [2.0, 3.4], spin: [-6, 6],
    color: sparkPaint, alphaOver: fall(0.35), glow: 0.85,
  });

  fx.feel({ at: T_LIFT, shake: 0.2 });
  fx.sound('click', { at: T_BITE, pitch: 1.12, volume: 0.5 });
  fx.sound('heavy', { at: T_LIFT, pitch: 0.72, volume: 0.55 });
}

export default defineEffect({
  id: 'shadow.hook-car-lift',
  title: 'Hook lifting car with stretching shadow',
  category: 'shadow',
  use: 'Place on the floor under a crane hook when a car is hooked by its roof ring and hoisted off the ground, leaving a shadow that stretches across the floor as it rises.',
  find: {
    en: ['hook lifting car', 'crane hook hoisting a car', 'car lifted by tow hook', 'stretching car shadow as it lifts', 'hook tow car shadow stretch'],
    zh: ['吊钩吊起汽车', '吊车钩起汽车', '汽车被吊起拉长的影子', '吊钩提升汽车', '吊起汽车拉伸影子'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  center: [0.86, 1.435],
  kind: 'shadow',
  objects: ['car', 'hook'],
  elemental: true,
  params: {
    height: { default: 0.85, min: 0.55, max: 1.12, about: 'Height the hook lifts the car off the floor, in units.' },
    stretch: { default: 2.0, min: 1.0, max: 2.6, about: 'How far the top of the cast shadow stretches across the floor at full lift, in units.' },
    hoist: { default: 0.8, min: 0.6, max: 1.0, about: 'Seconds the car takes to rise from the floor to full height.' },
    sway: { default: 0.14, min: 0, max: 0.22, about: 'Swing of the hanging car in radians; 0 hangs dead still.' },
    softness: { default: 0.15, min: 0.05, max: 0.3, about: 'Width of the soft ragged edge of the stretched shadow.' },
    dust: { default: 30, min: 8, max: 48, about: 'Dust puffs shaken off the wheels as the car leaves the floor.' },
    sparks: { default: 12, min: 2, max: 22, about: 'Sparks that jump from the ring when the hook bites.' },
  },
  variants: {
    snatch: {
      about: 'A fast, snappy hoist with a wide swing and a burst of sparks.',
      colors: ['#ffd166', '#b0552a', '#fff4cc'], speed: 1.12,
      params: { hoist: 0.6, sway: 0.2, height: 1.0, sparks: 18 },
    },
    heavy: {
      about: 'A slow, ponderous crane lift dragging a long soft shadow in thick dust.',
      colors: ['#ff9a52', '#5a2a2a', '#ffe3b0'], speed: 0.86,
      params: { hoist: 1.0, height: 0.62, stretch: 2.4, softness: 0.3, sway: 0.06, dust: 42 },
    },
    mini: {
      about: 'A compact, low hoist for tight spaces with a short shadow and light dust.',
      colors: ['#7ee8fa', '#25508a', '#e8fbff'], scale: 0.72,
      params: { height: 0.58, stretch: 1.15, hoist: 0.72, sway: 0.1, dust: 10, sparks: 5 },
    },
    eclipse: {
      about: 'A tall, dustless hoist whose shadow stretches far across the ground.',
      colors: ['#c084fc', '#3b1f6b', '#f5e8ff'],
      params: { height: 1.1, stretch: 2.55, softness: 0.24, sway: 0.12, sparks: 3 },
      parts: { dust: { off: true } },
    },
  },
  build,
});
