import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { wireBird } from '../../shapes/bird-wire-bounce.ts';

type Knob = 'span' | 'poleHeight' | 'sag' | 'bounce' | 'thickness' | 'birdSize' | 'drop' | 'flecks' | 'landSpot';
interface Pose { x: number; y: number; z: number; rot: number; flap: number; fold: number; head: number; tail: number; k: number }

const DURATION = 3.0;
/** Seconds until the bird's feet touch the wire. */
const LAND_AT = 0.8;
/** Seconds until it takes off again. */
const LEAVE_AT = 2.12;
/** Seconds the departure flight lasts. */
const OUT_TIME = 0.58;
/** Period of the wire's own swing, in seconds. */
const PERIOD = 0.46;
/** Height of the feet inside the bird quad (uv.y), so the bird stands on the wire. */
const FEET = 0.78;
/** Depth the bird flies in from and away to. */
const DEPTH = 0.95;
/** Where the poles' latch rings sit on their shafts (fraction of their height). */
const ATTACH = 0.95;
const POLE_PROFILE: readonly (readonly [number, number])[] = [
  [0.046, 0], [0.040, 0.05], [0.031, 0.86], [0.025, 0.905], [0.042, 0.928],
  [0.042, 0.958], [0.016, 0.972], [0.025, 0.988], [0.025, 1], [0, 1],
];

const smooth = (v: number) => ease.smooth(clamp01(v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function scene(fx: Fx<Knob>, calm: boolean) {
  const { span, poleHeight, sag, bounce, thickness, birdSize, drop, flecks, landSpot } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const half = (span * k) / 2;
  const H = poleHeight * k;
  const sagK = sag * k;
  const birdK = birdSize * k;
  const thick = thickness * k;
  const dropK = drop * k;
  const c = Math.min(0.7, Math.max(0.3, landSpot + fx.rand.range(-0.02, 0.02)));
  const landX = (c - 0.5) * span * k;
  const weight = fx.rand.range(0.94, 1.06);
  const bowJit = fx.rand.range(0.86, 1.14);
  const phase = fx.rand.range(0, TAU);
  const tailPhase = fx.rand.range(0, TAU);
  const restSag = 0.035 * (span * k) / 3.8;
  const kFull = birdK * 0.8;
  const xStart = half * 0.86;
  const xEnd = -half * 0.86;
  const yStart = H + dropK;
  const yLeave = H + Math.max(0.55 * k, dropK * 0.78);

  // Damped step response of a wire struck by the bird's weight: sags, overshoots, rebounds and settles.
  const omega = TAU / PERIOD;
  const nBounce = Math.max(1, Math.round(bounce));
  const lambda = calm ? 0.55 * omega : 3 / (nBounce * PERIOD);
  const omegaL = omega * (calm ? Math.sqrt(1 - 0.55 * 0.55) : 1);
  const psi = (tau: number): number => {
    if (tau <= 0) return 0;
    return 1 - Math.exp(-lambda * tau) * (Math.cos(omegaL * tau) + (lambda / omegaL) * Math.sin(omegaL * tau));
  };
  // The wire's spring-up when the bird leaves: starts at the held sag and rings out to straight.
  const lambdaOff = lambda * 1.25;
  const omegaOff = omega * 1.08;
  const residual = psi(LEAVE_AT - LAND_AT);
  const psiOff = (sigma: number): number => {
    if (sigma <= 0) return 1;
    return Math.exp(-lambdaOff * sigma) * (Math.cos(omegaOff * sigma) + (lambdaOff / omegaOff) * Math.sin(omegaOff * sigma));
  };
  const dipAt = (t: number): number => {
    if (t < LAND_AT) return 0;
    if (t < LEAVE_AT) return sagK * weight * psi(t - LAND_AT);
    return sagK * weight * residual * psiOff(t - LEAVE_AT);
  };
  // Lateral bow toward the viewer: swings out and back after the landing, and dies away.
  const bowAmp = sagK * 0.78 * bowJit * (calm ? 0.32 : 1);
  const bowOmega = omegaL * 0.82;
  const bowAt = (t: number): number => {
    const tau = t - LAND_AT;
    if (tau <= 0) return 0;
    return bowAmp * Math.exp(-lambda * tau) * Math.sin(bowOmega * tau);
  };
  // Shape of the dip along the span: triangular pull at the landing spot, rounded by a sine mode.
  const mode = (s: number): number => {
    const tent = s <= c ? s / c : (1 - s) / (1 - c);
    const sn = Math.sin(Math.PI * s);
    return (0.55 * tent + 0.45 * sn) / (0.55 + 0.45 * Math.sin(Math.PI * c));
  };
  const wireY = (s: number, t: number): number => H - restSag * Math.sin(Math.PI * s) - dipAt(t) * mode(s);
  const wireZ = (s: number, t: number): number => bowAt(t) * mode(s);
  const wireAnchor = (t: number): Vec3 => [landX, wireY(c, t), wireZ(c, t)];
  const envAt = (t: number): number => {
    const u = t / DURATION;
    return smooth((0.992 - u) / 0.13);
  };

  // Bird poses: glide in, brake on landing, settle, take off.
  const perchedFlap = (tau: number): number => {
    const start = calm ? 0.3 : 0.9 * Math.sin(phase);
    const settle = smooth(tau / 0.22);
    const flutter = (calm ? 0.05 : 0.28) * Math.sin(TAU * 1.7 * tau) * Math.exp(-2.2 * tau);
    return lerp(start, -0.2, settle) + flutter;
  };
  const perchedTail = (tau: number): number => (calm
    ? 0.12 * Math.sin(clamp01(tau / 0.8) * Math.PI)
    : 0.65 * Math.exp(-1.7 * tau) * Math.sin(TAU * 2.1 * tau + tailPhase));
  const tauEnd = LEAVE_AT - LAND_AT;
  const flapEnd = perchedFlap(tauEnd);
  const tailEnd = perchedTail(tauEnd);
  const pose = (t: number): Pose => {
    const env = envAt(t);
    let anchorX: number;
    let anchorY: number;
    let anchorZ: number;
    let rot: number;
    let flap: number;
    let fold: number;
    let head: number;
    let tail: number;
    let sizeK: number;
    if (t < LAND_AT) {
      const p = clamp01(t / LAND_AT);
      const e = ease.outCubic(p);
      const landY = wireY(c, LAND_AT);
      const bob = calm ? 0 : 0.035 * Math.sin(TAU * 2 * p + phase) * (1 - e);
      anchorX = lerp(xStart, landX, e);
      anchorY = lerp(yStart, landY, e) + bob;
      anchorZ = DEPTH * (1 - e) * (calm ? 0.55 : 1);
      flap = calm ? 0.3 : 0.9 * Math.sin(TAU * 2 * p + phase);
      fold = 0;
      head = 0;
      tail = calm ? 0 : 0.25 * Math.sin(TAU * 1.2 * p + tailPhase) * (1 - e);
      rot = 0.16 * (1 - e) + (calm ? 0 : 0.04 * Math.sin(TAU * 2 * p + phase)) * (1 - e);
      sizeK = kFull * smooth(p / 0.1) * env;
    } else if (t < LEAVE_AT) {
      const tau = t - LAND_AT;
      const a = wireAnchor(t);
      anchorX = a[0];
      anchorY = a[1];
      anchorZ = a[2];
      const settle = calm ? smooth(tau / 0.5) : smooth((tau - 0.12) / 0.26);
      const open = 1 - smooth((t - (LEAVE_AT - 0.12)) / 0.12);
      fold = settle * open;
      flap = perchedFlap(tau);
      head = calm
        ? 0.18 * Math.sin(clamp01(tau / 0.9) * Math.PI)
        : 0.5 * Math.sin(clamp01((tau - 0.36) / 0.44) * Math.PI) + 0.28 * Math.sin(clamp01((tau - 0.98) / 0.34) * Math.PI);
      tail = perchedTail(tau);
      rot = calm ? 0 : -0.09 * Math.exp(-3.2 * tau) * Math.sin(TAU * 1.6 * tau);
      sizeK = kFull * env;
    } else {
      const sigma = t - LEAVE_AT;
      const p2 = clamp01(sigma / OUT_TIME);
      const ex = p2 ** 1.35;
      const ey = ease.outCubic(clamp01(p2 * 1.3));
      const from = wireAnchor(LEAVE_AT);
      anchorX = lerp(from[0], xEnd, ex);
      anchorY = lerp(from[1], yLeave, ey) + (calm ? 0 : 0.04 * Math.sin(TAU * 2.6 * p2 + phase) * p2);
      anchorZ = lerp(from[2], -DEPTH * (calm ? 0.55 : 1), ey);
      flap = lerp(flapEnd, calm ? 0.42 + 0.08 * Math.sin(TAU * 0.8 * p2 + phase) : Math.sin(TAU * 2.6 * p2 + phase), smooth(p2 / 0.15));
      fold = 0;
      head = 0.3 * smooth(p2 / 0.2);
      tail = lerp(tailEnd, calm ? 0.25 * smooth(p2 / 0.2) : 0.45 * Math.sin(TAU * 2.6 * p2 + tailPhase), smooth(p2 / 0.15));
      rot = lerp(0, calm ? -0.1 : -0.15 - 0.05 * Math.sin(TAU * 2.6 * p2 + phase), smooth(p2 / 0.18));
      sizeK = kFull * env;
    }
    // Stand the feet (uv 0, -FEET) on the anchor through the body tilt.
    return {
      x: anchorX - FEET * sizeK * Math.sin(rot),
      y: anchorY + FEET * sizeK * Math.cos(rot),
      z: anchorZ, rot, flap, fold, head, tail, k: sizeK,
    };
  };

  // 1. The two poles standing on the floor, solid turned posts with an insulator cap.
  const poleSize = H / ATTACH;
  for (const side of [-1, 1]) {
    fx.mesh({
      name: 'posts', geometry: { kind: 'lathe', profile: POLE_PROFILE, segments: 14 },
      size: (u) => poleSize * envAt(u * DURATION),
      pos: [side * half, 0, 0], count: 1, variation: 0,
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.45, emissive: 0.1, alpha: 1,
      fallback: 'none',
    });
  }

  // 2. The wire: a thin band sagging and ringing in three dimensions between the poles.
  // The wire's layer ends a hair before the play, once its closing envelope has taken it to nothing.
  const wireDur = DURATION - 0.04;
  fx.ribbon({
    name: 'wire', segments: 48, dur: wireDur,
    path: (s, u): Vec3 => {
      const t = u * wireDur;
      return [(s - 0.5) * span * k, wireY(s, t), wireZ(s, t)];
    },
    head: 1, tail: 0,
    width: (u) => thick * envAt(u * wireDur),
    taper: () => 1,
    color: ['secondary', 'primary', 'accent'],
    alpha: (u) => envAt(u * wireDur), glow: 0.75,
  });

  // 3. The bird: flies in from the right and above, lands mid-span, rides the bouncing wire, flutters off left.
  fx.shape(wireBird, {
    name: 'bird', facing: 'upright',
    size: (u) => pose(u * DURATION).k,
    pos: (u): Vec3 => {
      const b = pose(u * DURATION);
      return [b.x, b.y, b.z];
    },
    rot: (u) => pose(u * DURATION).rot,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, alpha: 1,
    p: {
      face: -1,
      flap: (u) => pose(u * DURATION).flap,
      fold: (u) => pose(u * DURATION).fold,
      head: (u) => pose(u * DURATION).head,
      tail: (u) => pose(u * DURATION).tail,
    },
  });

  // 4. Contact marks on the floor: the bird's cast shadow, the wire's shadow band and the pole feet.
  const shadowAt = (t: number) => {
    const b = pose(t);
    const ax = b.x + FEET * b.k * Math.sin(b.rot);
    let strength = 1;
    let grow = 1;
    if (t < LAND_AT) {
      const e = ease.outCubic(clamp01(t / LAND_AT));
      strength = 0.3 + 0.7 * e;
      grow = 0.82 + 0.18 * e;
    } else if (t < LEAVE_AT) {
      const dn = clamp01(dipAt(t) / Math.max(0.05, sagK * weight));
      strength = 0.86 + 0.14 * dn;
      grow = 1 - 0.1 * dn;
    } else {
      const p2 = clamp01((t - LEAVE_AT) / OUT_TIME);
      strength = 1 - smooth(p2 * 1.1);
      grow = 1 + 0.25 * p2;
    }
    return { ax, strength, grow };
  };
  fx.shape(disc, {
    name: 'shadows', space: 'ground', dur: DURATION,
    pos: (u): Vec2 => [shadowAt(u * DURATION).ax, 0],
    size: [
      (u) => kFull * 0.98 * shadowAt(u * DURATION).grow * envAt(u * DURATION),
      (u) => kFull * 0.52 * shadowAt(u * DURATION).grow * envAt(u * DURATION),
    ],
    color: 'secondary', color2: 'secondary', glow: 0,
    alpha: (u) => 0.3 * shadowAt(u * DURATION).strength * envAt(u * DURATION),
    p: { radius: 0.92, hole: -0.1, bloom: 0.3 },
  });
  fx.shape(disc, {
    name: 'shadows', space: 'ground', dur: DURATION,
    pos: [0, 0],
    size: [
      (u) => half * 0.96 * envAt(u * DURATION),
      (u) => Math.max(0.035, thick * 1.4) * envAt(u * DURATION),
    ],
    color: 'secondary', color2: 'secondary', glow: 0,
    alpha: (u) => 0.2 * envAt(u * DURATION),
    p: { radius: 0.9, hole: -0.1, bloom: 0.2 },
  });
  for (const side of [-1, 1]) {
    fx.shape(disc, {
      name: 'shadows', space: 'ground', dur: DURATION,
      pos: [side * half, 0],
      size: [
        (u) => 0.27 * k * envAt(u * DURATION),
        (u) => 0.14 * k * envAt(u * DURATION),
      ],
      color: 'secondary', color2: 'secondary', glow: 0,
      alpha: (u) => 0.28 * envAt(u * DURATION),
      p: { radius: 0.92, hole: -0.1, bloom: 0.2 },
    });
  }

  // 5. Downy specks shaken off the wire as it dips: a spatial burst that drifts and falls with gravity.
  const nFlecks = Math.round(flecks * fx.intensity);
  if (nFlecks > 0) {
    fx.field({
      name: 'flecks', sprite: 'shard', at: LAND_AT - 0.03, count: nFlecks, emit: 0.14,
      life: [0.55, 1.0],
      from3d: { shape: 'box', w: span * k * 0.55, h: 0.09, d: 0.24, at: [landX, H - 0.14 - sagK * 0.3, 0] },
      speed: [0.35, 1.25], gravity: 4.2, drag: 0.85,
      size: [0.042, 0.08], aspect: [1.5, 2.4], rot: [0, TAU], spin: [-5, 5],
      sizeOver: keys([0, 0.55], [0.14, 1], [0.72, 0.8], [1, 0]),
      alpha: 1, alphaOver: fade(0.06, 0.35),
      color: ['core', 'accent', 'primary'], glow: 0.55,
      flow: { strength: 0.22, z: 0.45, scale: 0.7, scroll: 1.2 },
    });
  }

  fx.sound('whoosh', { at: LAND_AT - 0.62, volume: 0.22, pitch: 1.45 });
  fx.sound('pop', { at: LAND_AT, volume: 0.42, pitch: 1.28 });
  fx.sound('sweep', { at: LAND_AT + 0.04, volume: 0.2, pitch: 0.82 });
  fx.sound('whoosh', { at: LEAVE_AT, volume: 0.16, pitch: 1.65 });
  fx.feel({ at: LAND_AT, shake: 0.07 });
}

export default defineEffect({
  id: 'nature.bird-wire-bounce',
  title: 'Bird landing on a wire',
  category: 'nature',
  use: 'Place where a bird lands on a strung cable between two posts: its weight dips the wire, the wire rebounds in waves while the bird settles, then it flutters off and the wire springs back.',
  find: {
    en: ['bird landing on a wire', 'bird lands on a cable', 'cable sags and bounces', 'wire bounces under a bird', 'bird on a power line', 'landing shakes the cable'],
    zh: ['小鸟落在电线上', '鸟落脚压弯电线回弹', '电缆被压得上下晃动', '小鸟落在电缆上', '电线回弹'],
  },
  events: ['land'],
  timing: 'once',
  duration: DURATION,
  extent: 2.45,
  center: [0, 1.45],
  extentMax: 3.2,
  kind: 'cord',
  objects: ['posts', 'bird'],
  params: {
    span: { default: 3.8, min: 2.8, max: 5.0, about: 'Distance between the two poles in units.' },
    poleHeight: { default: 2.25, min: 1.8, max: 2.6, about: 'Height where the wire is tied to the poles.' },
    sag: { default: 0.42, min: 0.18, max: 0.72, about: 'How deep the wire dips under the bird\'s weight.' },
    bounce: { default: 3, min: 1, max: 5, about: 'How many rebounds the wire makes before it settles; rounded to a whole number.' },
    thickness: { default: 0.085, min: 0.05, max: 0.14, about: 'Thickness of the wire in units.' },
    birdSize: { default: 0.68, min: 0.46, max: 0.9, about: 'Size of the landing bird in units.' },
    drop: { default: 0.72, min: 0.35, max: 1.0, about: 'Height above the wire where the bird starts its approach.' },
    flecks: { default: 10, min: 0, max: 24, about: 'Downy specks shaken off the wire by the landing; 0 for none.' },
    landSpot: { default: 0.5, min: 0.32, max: 0.68, about: 'Where along the wire the bird lands: 0.5 is mid-span.' },
  },
  variants: {
    heavyCrow: {
      about: 'A big, heavy crow drops onto a long loose wire that sags deep and rings back with long bounces.',
      colors: ['#4b5563', '#1f2937', '#f59e0b', '#f8fafc'],
      params: { birdSize: 0.88, sag: 0.7, bounce: 5, span: 4.4, thickness: 0.11, drop: 1.0, flecks: 20 },
      speed: 0.9,
    },
    lightFinch: {
      about: 'A tiny quick finch barely dips a taut short wire and flits away.',
      colors: ['#ffd166', '#ef476f', '#06d6a0', '#fffdf0'],
      params: { birdSize: 0.48, sag: 0.2, bounce: 1, span: 3.0, thickness: 0.055, drop: 0.45, flecks: 3, landSpot: 0.44 },
      speed: 1.25,
    },
    slySwing: {
      about: 'A small bird lands off-centre on a long wire that bows out in depth and keeps swinging.',
      colors: ['#7cf2ff', '#2b4a7a', '#ffe066', '#fffbe8'],
      params: { landSpot: 0.66, span: 4.7, sag: 0.52, bounce: 5, thickness: 0.075, flecks: 14, drop: 0.7, birdSize: 0.6 },
    },
  },
  build(fx) {
    scene(fx, false);
  },
  reduced(fx) {
    scene(fx, true);
  },
});
