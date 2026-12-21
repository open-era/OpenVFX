import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { hydraulicMast, pistonRod, steelBin, twinProngs } from '../../shapes/tech-hydraulic-prongs-lift-bin.ts';

type Param =
  | 'liftHeight'
  | 'liftTime'
  | 'bounce'
  | 'binScale'
  | 'hydraulic'
  | 'dust'
  | 'grit'
  | 'sparks'
  | 'streaks';

const DURATION = 1.8;
const LIFT_START = 0.10;
const SETTLE_DUR = 0.30;
const CLOSE_START = 1.44;
const CLOSE_END = 1.66;
const BIN_X = 0.42;
const ROD_X = -0.84;
const ROD_BASE = 0.54;
const ROD_JOINT = 0.58;

/** Shared builder for the full motion and the calm reduced-motion version. */
function make(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  const liftDur = p.liftTime;
  const liftEnd = LIFT_START + liftDur;
  const travel = p.liftHeight;
  const bscale = p.binScale;
  const hyd = p.hydraulic * (0.86 + 0.14 * k);
  // Rest height: the bin's skid feet just touch the ground with the prongs slipped under the bin floor.
  const restY = 0.005 + 0.26 * bscale;
  const liftTop = restY + travel;

  const liftPhase = (t: number): number => clamp01((t - LIFT_START) / liftDur);
  const closeAt = (t: number): number => {
    if (t <= CLOSE_START) return 1;
    return Math.max(0, 1 - ease.in(clamp01((t - CLOSE_START) / (CLOSE_END - CLOSE_START))));
  };
  const bounceAt = (t: number): number => {
    if (calm || t <= liftEnd) return 0;
    const s = clamp01((t - liftEnd) / SETTLE_DUR);
    return p.bounce * 0.24 * Math.sin(s * Math.PI * 3) * (1 - s) * (1 - s);
  };
  const liftY = (t: number): number => restY + travel * ease.smooth(liftPhase(t)) + bounceAt(t);
  const rumble = (t: number): number => {
    if (calm) return 0;
    const env = clamp01((t - LIFT_START) / 0.12) * (1 - clamp01((t - liftEnd) / 0.20));
    return 0.005 * env * Math.sin(t * 62);
  };
  const rodTop = (t: number): number => liftY(t) + ROD_JOINT;
  const rodHalf = (t: number): number => Math.max(0.02, (rodTop(t) - ROD_BASE) / 2);
  const rodMid = (t: number): number => (rodTop(t) + ROD_BASE) / 2;

  // ---- Object: the fixed hydraulic mast, bolted foot, gauge and ribbed cylinder barrel.
  fx.shape(hydraulicMast, {
    name: 'rig', dur: DURATION,
    pos: (u) => [-1.0, 1.5 + rumble(u * DURATION) * 0.6],
    size: [u => 0.52 * closeAt(u * DURATION), u => 1.60 * closeAt(u * DURATION)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: flat ? 1 : (u) => closeAt(u * DURATION),
    glow: 0.34,
  });

  // ---- Object: the chrome piston rod emerging from the barrel as the carriage climbs.
  fx.shape(pistonRod, {
    name: 'rig', dur: DURATION,
    pos: (u) => [ROD_X, rodMid(u * DURATION)],
    size: [u => 0.11 * closeAt(u * DURATION), u => (rodHalf(u * DURATION) + 0.09) * closeAt(u * DURATION)],
    color: 'accent', color2: 'secondary', color3: 'primary',
    alpha: flat ? 1 : (u) => closeAt(u * DURATION),
    glow: 0.36,
    p: { len: (u) => rodHalf(u * DURATION) + 0.09 },
  });

  // ---- Object: the sliding carriage with twin steel prongs, carrying the bin floor.
  fx.shape(twinProngs, {
    name: 'prongs', dur: DURATION,
    pos: (u) => [0.14, liftY(u * DURATION) + 0.22 + rumble(u * DURATION)],
    size: [u => 1.06 * closeAt(u * DURATION), u => 0.50 * closeAt(u * DURATION)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: flat ? 1 : (u) => closeAt(u * DURATION),
    glow: 0.34,
  });

  // ---- Object: the steel bin hoisted on the prongs.
  fx.shape(steelBin, {
    name: 'bin', dur: DURATION,
    pos: (u) => [BIN_X, liftY(u * DURATION) + 0.39 * bscale],
    size: [u => 0.72 * bscale * closeAt(u * DURATION), u => 0.73 * bscale * closeAt(u * DURATION)],
    color: 'accent', color2: 'secondary', color3: 'primary',
    alpha: flat ? 1 : (u) => closeAt(u * DURATION),
    glow: 0.34,
  });

  // ---- Hydraulic pressure pulse: a bright band climbing the ram in step with the lift.
  fx.ribbon({
    name: 'pressure', at: LIFT_START, dur: liftDur, segments: 16,
    path: (s, u) => [ROD_X + 0.012 * Math.sin(s * 9 + u * 7), 0.22 + (liftTop + ROD_JOINT - 0.22) * s],
    head: (u) => ramp(0.05, 1, ease.smooth)(u),
    tail: (u) => Math.max(0, ramp(0.05, 1, ease.smooth)(u) - 0.26),
    width: (u) => 0.22 * hyd * (soft ? 1 : 0.8) * keys([0, 0], [0.10, 1], [0.72, 0.92], [0.92, 0.34], [1, 0])(u),
    taper: (s) => 0.50 + 0.50 * s,
    color: ['secondary', 'accent', 'core'], alpha: 1, glow: 0.95,
  });
  fx.light({
    name: 'pressure', pos: [ROD_X, 0.72],
    color: 'accent', radius: 2.6,
    intensity: (u) => hyd * 1.0 * keys([0, 0.12], [0.10, 0.70], [0.46, 1], [0.78, 0.55], [0.88, 0], [1, 0])(u),
  });

  // ---- Lock-in glint bursting from the top of the ram as the carriage reaches its stop.
  fx.shape(burst, {
    name: 'pressure', at: liftEnd + 0.02, dur: 0.30,
    pos: [ROD_X, liftTop + ROD_JOINT],
    size: (u) => 0.38 * hyd * Math.pow(Math.max(0, Math.sin(Math.PI * u)), 0.72),
    color: 'core', color2: 'accent',
    alpha: flat ? 1 : (u) => Math.sin(Math.PI * u),
    glow: 0.95,
    p: { radius: 0.90, spikes: 6, sharp: 1.8, inner: 0.12, jitter: 0.25 },
  });

  // ---- Ground dust kicked up under the bin as the hydraulic ram takes the weight.
  if (p.dust >= 1) {
    fx.sprites({
      name: 'dust', sprite: 'puff',
      at: LIFT_START - 0.02, emit: 0.22,
      count: p.dust * fx.intensity,
      life: [0.40, 0.62],
      from: { shape: 'line', from: [-0.15, 0.06], to: [1.0, 0.06] },
      dir: Math.PI / 2, spread: 1.45,
      speed: calm ? [0.35, 0.85] : [0.45, 1.10],
      gravity: 0.55, drag: 2.4,
      size: [0.050 * k, 0.095 * k],
      sizeOver: keys([0, 0.34], [0.24, 1], [0.78, 1.1], [1, 0.32]),
      rot: [0, TAU], spin: [-1.2, 1.2],
      color: ['primary', 'secondary'],
      alpha: soft ? 0.68 : 1,
      alphaOver: fade(0.10, 0.46),
      glow: 0.35,
    });
  }

  // ---- Grit and rust flecks shaken off the bin underside as the lift locks home.
  if (p.grit >= 1) {
    fx.sprites({
      name: 'dust', sprite: 'shard',
      at: liftEnd + 0.02, emit: 0.08,
      count: p.grit * fx.intensity,
      life: [0.34, 0.48],
      from: { shape: 'box', w: 0.90 * bscale, h: 0.14, at: [BIN_X, liftTop + 0.04] },
      dir: -Math.PI / 2, spread: 0.90,
      speed: [0.25, 0.95],
      gravity: 7.5, drag: 0.9,
      size: [0.045 * k, 0.075 * k],
      aspect: [1.3, 2.1],
      rot: [0, TAU], spin: [-7, 7],
      sizeOver: fall(0.35),
      color: ['core', 'primary', 'secondary'],
      alpha: soft ? 0.95 : 1,
      alphaOver: fade(0.06, 0.36),
      glow: 0.4,
    });
  }

  // ---- Contact sparks scraping out from under the bin as the prongs engage.
  if (p.sparks >= 1) {
    fx.sprites({
      name: 'sparks', sprite: 'spark',
      at: LIFT_START - 0.04, emit: 0.16,
      count: p.sparks * fx.intensity,
      life: [0.22, 0.38],
      from: { shape: 'line', from: [-0.10, 0.06], to: [0.80, 0.06] },
      dir: 0.18, spread: 1.0,
      speed: [1.2, 2.6],
      gravity: 6.5, drag: 2.6,
      size: [0.032 * k, 0.056 * k],
      aspect: [2.4, 3.8],
      rot: 'velocity',
      sizeOver: keys([0, 0.32], [0.22, 1], [0.80, 0.60], [1, 0.22]),
      color: ['core', 'primary', 'accent'],
      alpha: soft ? 0.95 : 1,
      alphaOver: fade(0.08, 0.40),
      glow: 0.9,
    });
    // A shorter burst of sparks from the clevis as the ram stops at the top.
    fx.sprites({
      name: 'sparks', sprite: 'spark',
      at: liftEnd + 0.02, emit: 0.06,
      count: p.sparks * fx.intensity * 0.5,
      life: [0.18, 0.30],
      from: { shape: 'box', w: 0.22, h: 0.10, at: [ROD_X + 0.14, liftTop + ROD_JOINT - 0.06] },
      dir: Math.PI / 2, spread: 2.4,
      speed: [1.0, 2.2],
      gravity: 5.0, drag: 2.2,
      size: [0.030 * k, 0.052 * k],
      aspect: [2.2, 3.6],
      rot: 'velocity',
      sizeOver: keys([0, 0.32], [0.22, 1], [0.80, 0.60], [1, 0.22]),
      color: ['core', 'primary', 'accent'],
      alpha: soft ? 0.95 : 1,
      alphaOver: fade(0.08, 0.40),
      glow: 0.9,
    });
  }

  // ---- Upward air streaks trailing the rising prongs and bin.
  if (p.streaks >= 1) {
    fx.sprites({
      name: 'streaks', sprite: 'spark',
      at: LIFT_START, emit: liftDur * 0.68,
      count: p.streaks * fx.intensity,
      life: [0.28, 0.44],
      from: { shape: 'line', from: [1.00, restY + 0.04], to: [1.16, restY + 0.04] },
      dir: Math.PI / 2, spread: 0.32,
      speed: [1.1, 2.3],
      gravity: -2.6, drag: 0.5,
      size: [0.045 * k, 0.075 * k],
      aspect: [3.0, 4.8],
      rot: 'velocity',
      sizeOver: keys([0, 0.34], [0.24, 1], [0.80, 0.62], [1, 0.25]),
      color: ['accent', 'core', 'primary'],
      alpha: soft ? 0.9 : 1,
      alphaOver: fade(0.12, 0.44),
      glow: 0.9,
    });
  }

  // Mechanical feel and hydraulic audio cues.
  if (!calm) fx.feel({ at: LIFT_START, shake: 0.05 });
  if (!calm) fx.feel({ at: liftEnd + 0.03, shake: 0.10, zoom: 0.012 });
  fx.sound('hiss', { at: 0.01, volume: 0.34, pitch: 0.86 });
  fx.sound('sweep', { at: LIFT_START, volume: 0.32, pitch: 0.72 });
  fx.sound('heavy', { at: liftEnd + 0.02, volume: 0.44, pitch: 1.08 });
  fx.sound('click', { at: liftEnd + 0.10, volume: 0.30, pitch: 1.06 });
}

export default defineEffect({
  id: 'tech.hydraulic-prongs-lift-bin',
  title: 'Hydraulic bin lift',
  category: 'tech',
  kind: 'jolt',
  objects: ['rig', 'prongs', 'bin'],
  use: 'Play at ground level beside a steel bin when hydraulic prongs slide under it and hoist it up; play with objects off over your own machine and bin art.',
  find: {
    en: [
      'hydraulic steel prongs lifting bin', 'hydraulic prongs lift bin', 'steel prongs raising a bin',
      'hydraulic bin lift', 'bin hoist', 'hydraulic tines lifting dumpster', 'skip bin lifted by hydraulic fork',
    ],
    zh: ['液压钢叉举升垃圾桶', '液压叉齿抬起料箱', '钢叉提升铁箱', '液压升降叉臂', '垃圾箱举升', '液压货叉抬高箱体'],
  },
  events: ['pickup.item', 'level.complete'],
  timing: 'once',
  duration: DURATION,
  extent: 1.6,
  extentMax: 1.7,
  center: [-0.10, 1.50],
  elemental: true,
  params: {
    liftHeight: { default: 1.05, min: 0.55, max: 1.35, about: 'How far the prongs raise the bin up the mast, in units.' },
    liftTime: { default: 0.72, min: 0.50, max: 0.95, about: 'Seconds the hydraulic ram takes to raise the bin to the top.' },
    bounce: { default: 0.80, min: 0.15, max: 1.30, about: 'Strength of the hydraulic overshoot and settle as the lift stops at the top.' },
    binScale: { default: 1.00, min: 0.82, max: 1.20, about: 'Size of the steel bin on the prongs.' },
    hydraulic: { default: 1.00, min: 0.40, max: 1.60, about: 'Width and strength of the hydraulic pressure pulse and lock-in glint.' },
    dust: { default: 10, min: 0, max: 26, about: 'Dust puffs kicked up under the bin as the lift starts; 0 for none.' },
    grit: { default: 9, min: 0, max: 20, about: 'Grit and rust flecks shaken off the bin as the lift locks home; 0 for none.' },
    sparks: { default: 10, min: 0, max: 22, about: 'Contact sparks scraping out as the prongs engage the bin; 0 for none.' },
    streaks: { default: 8, min: 0, max: 18, about: 'Upward air streaks trailing the rising bin; 0 for none.' },
  },
  variants: {
    heavy: {
      about: 'An overloaded skip hoisted slowly: a huge bin, thick hydraulics and a deep settle that sheds heavy dust and grit.',
      colors: ['#e8912e', '#5a3a22', '#ffd166', '#fff4d6'],
      params: { binScale: 1.18, liftHeight: 1.25, liftTime: 0.94, bounce: 1.25, hydraulic: 1.35, dust: 22, grit: 16, sparks: 16, streaks: 4 },
    },
    quick: {
      about: 'A snappy warehouse hoist: a light bin snapping to the top with bright streaks and little dust.',
      colors: ['#4fd6ff', '#243a5c', '#ffd23f', '#f2fdff'],
      speed: 1.2,
      params: { binScale: 0.94, liftHeight: 1.30, liftTime: 0.50, bounce: 0.35, hydraulic: 1.20, dust: 3, grit: 4, sparks: 6, streaks: 16 },
    },
    compact: {
      about: 'A mini bin-lift for small scenes and tight spaces, scaled down with a tidy dust puff and modest bounce.',
      scale: 0.68,
      params: { binScale: 0.84, liftHeight: 0.72, bounce: 0.50, dust: 6, grit: 5, streaks: 4 },
    },
    nightShift: {
      about: 'A cold night-shift lift in deep blue steel with luminous cyan hydraulics and a bright lock-in glint.',
      colors: ['#5b9bff', '#1e2c44', '#40f0ff', '#eef9ff'],
      params: { liftTime: 0.82, hydraulic: 1.60, sparks: 14, dust: 6, grit: 7, streaks: 12, bounce: 0.90 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
