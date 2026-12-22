import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { sealRing } from '../../shapes/suction-seal.ts';

type Param = 'cupSize' | 'peel' | 'tilt' | 'spring' | 'spin' | 'drops' | 'air' | 'ringReach';

const D = 1.5;
const CUP_SCALE = 0.62;
const RIM_RADIUS = 0.82;
const DRAG = 0.3;
const GRAVITY = 9;
const PEEL_TIME = 0.5;
/** Ground direction the cup leans and springs toward (radians between right and away). */
const FLY_ANGLE = 2.1;

/** The suction cup: a flared rubber bell narrowing to a stem and a knob, turned around the up axis. */
const CUP_SOLID = {
  kind: 'lathe' as const,
  profile: [
    [0, 0], [0.58, 0], [0.78, 0.045], [0.82, 0.1], [0.74, 0.17], [0.62, 0.26], [0.52, 0.38], [0.45, 0.5],
    [0.41, 0.62], [0.34, 0.72], [0.22, 0.79], [0.16, 0.86], [0.15, 0.94], [0.22, 1], [0.26, 1.08],
    [0.22, 1.16], [0.13, 1.21], [0, 1.24],
  ] as Vec2[],
  segments: 20,
};

/** Closed-form distance with drag after `t` seconds. */
const travel = (t: number, drag: number): number => (drag > 1e-4 ? (1 - Math.exp(-drag * t)) / drag : t);
/** Closed-form displacement from an acceleration with drag after `t` seconds. */
const accel = (t: number, drag: number): number => (drag > 1e-4 ? (t - travel(t, drag)) / drag : 0.5 * t * t);

/** Shared builder: the full play, and `calm` for reduced motion (a gentler peel and a short hop). */
function suction(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const { cupSize, peel, tilt, spring, spin, drops, air, ringReach } = fx.p;

  const S = CUP_SCALE * cupSize * k;
  const rimR = RIM_RADIUS * S;
  const peelDur = Math.min(PEEL_TIME * peel, D - 0.45);
  const flightDur = D - peelDur;
  const lean = tilt * (calm ? 0.72 : 1);
  const spinNow = spin * (calm ? 0.25 : 1);
  const springiness = spring * (calm ? 0.5 : 1);

  // The cup springs away on an arc that lands just as the flight ends.
  const dist = 1.35 * springiness * (0.6 + 0.4 * cupSize);
  const speed = dist / travel(flightDur, DRAG);
  const lift = (GRAVITY * accel(flightDur, DRAG)) / travel(flightDur, DRAG);

  // The seal gap opens on the side of the rim that lifts off the floor.
  const gapTurn = TAU - ((FLY_ANGLE + Math.PI) % TAU);

  // The vacuum pad on the floor: the sealed contact area under the cup, shrinking as air leaks in.
  fx.shape(disc, {
    name: 'seal', space: 'ground', dur: peelDur, pos: [0, 0], size: rimR * 1.3,
    color: 'secondary', color2: 'accent', alpha: 1, glow: 0.15,
    p: { radius: keys([0, 0.8], [0.55, 0.72], [1, 0.5]), hole: -0.1, bloom: 0.35 },
  });

  // The vacuum seal on the floor: a contact ring whose wedge gap opens as the rim peels away.
  fx.shape(sealRing, {
    name: 'seal', space: 'ground', dur: peelDur, pos: [0, 0], size: rimR * 1.5,
    color: 'core', color2: 'accent', alpha: 1, glow: 0.3,
    p: {
      radius: keys([0, 0.7], [1, 0.74]),
      width: keys([0, 0.13], [0.7, 0.105], [1, 0.03]),
      gap: keys([0, 0], [0.35, 0.08], [0.7, 0.3], [1, 0.95]),
      turn: gapTurn, bloom: 1,
    },
  });

  // The breaking seal snaps outward as a ring of released pressure over the floor.
  fx.shape(ring, {
    name: 'seal', space: 'ground', at: peelDur, dur: 0.46, pos: [0, 0], size: 1.35 * ringReach * (0.55 + 0.45 * cupSize) * k,
    color: 'accent', color2: 'core', alpha: 1, glow: 0.7,
    p: { radius: ramp(0.16, 0.92, ease.outCubic), width: ramp(0.18, 0, ease.out), bloom: 1 },
  });

  // The standing cup: its rim peels loose on one side, tipping the cup and stretching it under tension.
  fx.mesh({
    name: 'cup', geometry: CUP_SOLID, dur: peelDur, count: 1, variation: 0,
    pos: [0, 0, 0], rot: FLY_ANGLE,
    tilt: (u: number): number => lean * keys([0, 0], [0.3, 0.14], [0.55, 0.42], [0.78, 0.76], [1, 1])(u),
    size: (u: number): number => S * keys([0, 0.96], [0.45, 0.99], [0.82, 1.05], [1, 1.1])(u),
    speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.07,
    fallback: 'none',
  });

  // The freed cup: it tears off the surface, tumbles through the air and settles back to the floor.
  fx.mesh({
    name: 'cup', geometry: CUP_SOLID, at: peelDur, dur: flightDur, count: 1, variation: 0,
    pos: [0, 0, 0], rot: FLY_ANGLE,
    tilt: (u: number): number => lean * keys([0, 1], [0.5, 0.72], [1, 1.25])(u),
    size: (u: number): number => S * keys([0, 1.1], [0.68, 1.04], [0.86, 0.92], [0.985, 0.12], [1, 0])(u),
    speed, lift, gravity: GRAVITY, drag: DRAG, spin: spinNow,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.07,
    fallback: 'none',
  });

  const blast = (0.55 + 0.45 * spring) * (0.7 + 0.3 * cupSize);

  // Air that rushes in under the lifted rim and puffs out around the cup at the pop.
  fx.sprites({
    name: 'air', sprite: 'puff', at: peelDur, count: Math.max(1, Math.round(air * fx.intensity)), emit: 0.06,
    life: [0.35, 0.62], from: { shape: 'ring', r: rimR * 0.95 },
    speed: [0.6 * blast * k, 2.0 * blast * k], drag: 2.1, gravity: -1.4,
    size: [0.09 * cupSize * k, 0.185 * cupSize * k], aspect: [1, 1.5], rot: [0, TAU],
    sizeOver: keys([0, 0.55], [0.18, 1], [1, 0.2]),
    alphaOver: keys([0, 1], [0.55, 0.75], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 0.12,
    depthOffset: (p): number => (p.r[3] - 0.5) * 0.6 * p.u,
  });

  // Droplets squeezed out round the rim when the seal breaks, flung out and falling back.
  fx.sprites({
    name: 'drops', sprite: 'mote', at: peelDur, count: Math.max(1, Math.round(drops * fx.intensity)), emit: 0.04,
    life: [0.3, 0.5], from: { shape: 'ring', r: rimR * 0.9 },
    speed: [0.9 * blast * k, 2.4 * blast * k], drag: 1.6, gravity: 6.5,
    size: [0.042 * cupSize * k, 0.078 * cupSize * k], aspect: [1, 1.35], rot: [0, TAU],
    sizeOver: keys([0, 0.78], [0.18, 1], [1, 0.25]),
    alphaOver: keys([0, 1], [0.6, 0.9], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.22,
    depthOffset: (p): number => (p.r[3] - 0.5) * 0.7 * p.u,
  });

  fx.sound('hiss', { at: Math.max(0, peelDur * 0.5), volume: 0.32, pitch: 1.2 });
  fx.sound('pop', { at: peelDur, volume: 0.85, pitch: 1.08 });
  fx.feel({ at: peelDur, shake: (calm ? 0.06 : 0.22) * clamp01(0.6 + 0.4 * spring) });
}

export default defineEffect({
  id: 'ambient.suction-cup-pop',
  title: 'Suction cup popping loose',
  category: 'ambient',
  use: 'Play where a rubber suction cup clings to a smooth surface, peels at the rim under tension, breaks its seal and springs away.',
  find: {
    en: ['suction cup popping loose', 'suction cup peel', 'suction pop', 'suction cup breaks seal', 'sucker pops off', 'rubber cup pop'],
    zh: ['吸盘脱落', '吸盘弹开', '吸盘松开', '吸盘漏气'],
  },
  events: ['hit.light', 'spawn'],
  timing: 'once',
  duration: D,
  extent: 2.05,
  extentMax: 3.2,
  center: [0, 0.8],
  kind: 'peel',
  objects: ['cup'],
  params: {
    cupSize: { default: 1, min: 0.72, max: 1.32, about: 'Size of the suction cup and its rim seal, as a share of the usual cup.' },
    peel: { default: 1, min: 0.5, max: 1.6, about: 'How long the rim clings and peels before the seal breaks, as a share of the usual peel.' },
    tilt: { default: 0.4, min: 0.15, max: 0.78, about: 'How far the cup tips up on its rim as it peels, in radians.' },
    spring: { default: 1, min: 0.6, max: 1.5, about: 'How hard the cup springs away and how far it flies, as a share of the usual pop.' },
    spin: { default: 8, min: 2, max: 15, about: 'Tumbling spin of the flying cup, in radians per second.' },
    drops: { default: 14, min: 4, max: 28, about: 'Droplets squeezed out round the rim when the seal breaks.' },
    air: { default: 10, min: 3, max: 20, about: 'Air puffs escaping from under the rim when the seal breaks.' },
    ringReach: { default: 1, min: 0.55, max: 1.6, about: 'Reach of the released-pressure ring spreading over the floor.' },
  },
  variants: {
    stuckHard: {
      about: 'A cup that clings a long time, tips far over under strain and then springs away spinning fast.',
      params: { peel: 1.55, spring: 1.45, spin: 13, tilt: 0.7, air: 14 },
    },
    tiny: {
      about: 'A small quick cup that pops off with a short hop and only a few droplets.',
      scale: 0.85, params: { cupSize: 0.72, peel: 0.6, spring: 0.8, drops: 8, air: 6 },
    },
    soaked: {
      about: 'A wet cup that peels slowly and throws a wide spray of droplets and a broad seal ring.',
      params: { drops: 28, air: 20, peel: 1.2, spring: 0.85, ringReach: 1.45, spin: 4 },
    },
    bigPop: {
      about: 'A large cup with a heavy rim seal and a wide, hard spring away from the surface.',
      params: { cupSize: 1.32, spring: 1.5, ringReach: 1.6, tilt: 0.6, spin: 10 },
    },
  },
  build(fx) {
    suction(fx, false);
  },
  reduced(fx) {
    suction(fx, true);
  },
});
