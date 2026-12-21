import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { forkCarriage, forkliftRig, pumpkinPallet } from '../../shapes/vehicle-forklift-pumpkin-pallet.ts';

type Param =
  | 'liftHeight'
  | 'liftTime'
  | 'bounce'
  | 'loadScale'
  | 'dust'
  | 'chaff'
  | 'hydraulic'
  | 'streaks'
  | 'glint';

const DURATION = 1.6;
const LIFT_START = 0.1;
const SETTLE_DUR = 0.3;
const CLOSE_START = 1.27;
const CLOSE_END = 1.49;
const REST_Y = 0.32;
const BODY_X = -0.28;
const BODY_Y = 1.55;
const FORK_X = 1.20;
const LOAD_X = 1.35;
const MAST_X = 0.54;

/** Shared builder for full motion and the calm reduced-motion version. */
function make(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  const liftDur = p.liftTime;
  const liftEnd = LIFT_START + liftDur;
  const loadScale = p.loadScale;
  const travel = p.liftHeight;
  const hyd = p.hydraulic * (0.86 + 0.14 * k);
  const glint = p.glint * (0.85 + 0.15 * k);
  const chaffAt = liftEnd + 0.02;
  const chaffMax = Math.max(0.40, Math.min(0.58, DURATION - 0.14 - chaffAt - 0.08));
  const chaffMin = Math.min(0.28, chaffMax * 0.72);

  const liftPhase = (t: number): number => clamp01((t - LIFT_START) / liftDur);
  const closeAt = (t: number): number => {
    if (t <= CLOSE_START) return 1;
    return Math.max(0, 1 - ease.in(clamp01((t - CLOSE_START) / (CLOSE_END - CLOSE_START))));
  };
  const bounceAt = (t: number): number => {
    if (calm || t <= liftEnd) return 0;
    const s = clamp01((t - liftEnd) / SETTLE_DUR);
    return p.bounce * 0.16 * Math.sin(s * Math.PI * 3) * (1 - s) * (1 - s);
  };
  const liftY = (t: number): number => REST_Y + travel * ease.smooth(liftPhase(t)) + bounceAt(t);
  const rumble = (t: number): number => {
    if (calm) return 0;
    const env = clamp01((t - LIFT_START) / 0.12) * (1 - clamp01((t - liftEnd) / 0.2));
    return 0.006 * env * Math.sin(t * 58);
  };

  // ---- Object: the forklift rig (chassis, counterweight, cab guard, wheels and mast) idling with a small tremor.
  fx.shape(forkliftRig, {
    name: 'forklift', dur: DURATION,
    pos: (u) => [BODY_X, BODY_Y + rumble(u * DURATION)],
    size: [u => 1.30 * closeAt(u * DURATION), u => 1.78 * closeAt(u * DURATION)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: flat ? 1 : (u) => closeAt(u * DURATION),
    glow: 0.22,
  });

  // ---- Hydraulic pulse: an accent band climbing the mast in step with the rising forks.
  fx.ribbon({
    name: 'hydraulic', at: LIFT_START, dur: liftDur, segments: 18,
    path: (s, u) => [MAST_X + 0.014 * Math.sin(s * 9 + u * 7), 0.16 + 2.82 * s],
    head: (u) => ramp(0.05, 1, ease.smooth)(u),
    tail: (u) => Math.max(0, ramp(0.05, 1, ease.smooth)(u) - 0.26),
    width: (u) => 0.27 * hyd * (soft ? 1 : 0.8) * keys([0, 0], [0.10, 1], [0.72, 0.92], [0.92, 0.34], [1, 0])(u),
    taper: (s) => 0.40 + 0.60 * s,
    color: ['secondary', 'accent', 'core'], alpha: 1, glow: 0.9,
  });

  // ---- Object: sliding fork carriage whose tines carry the pallet.
  fx.shape(forkCarriage, {
    name: 'forklift', dur: DURATION,
    pos: (u) => [FORK_X, liftY(u * DURATION)],
    size: [u => 1.06 * closeAt(u * DURATION), u => 0.55 * closeAt(u * DURATION)],
    color: 'accent', color2: 'secondary', color3: 'core',
    alpha: flat ? 1 : (u) => closeAt(u * DURATION),
    glow: 0.26,
  });

  // ---- Object: wooden pallet loaded with a stacked pumpkin pyramid resting on the fork tines.
  fx.shape(pumpkinPallet, {
    name: 'load', dur: DURATION,
    pos: (u) => [LOAD_X, liftY(u * DURATION) + 0.635 * loadScale],
    size: [u => 0.84 * loadScale * closeAt(u * DURATION), u => 0.86 * loadScale * closeAt(u * DURATION)],
    color: fx.recoloured('load') ? 'primary' : 'gold', color2: 'secondary', color3: 'core',
    alpha: flat ? 1 : (u) => closeAt(u * DURATION),
    glow: 0.22,
  });

  // ---- Dust kicked out from under the wheels as the hydraulics take the weight.
  if (p.dust >= 1) {
    fx.sprites({
      name: 'dust', sprite: 'puff',
      at: LIFT_START - 0.02, emit: 0.18,
      count: p.dust * fx.intensity,
      life: [0.45, 0.70],
      from: { shape: 'line', from: [-1.05, 0.11], to: [0.45, 0.11] },
      dir: Math.PI / 2, spread: 1.40,
      speed: calm ? [0.40, 0.95] : [0.50, 1.20],
      gravity: 0.55, drag: 2.3,
      size: [0.045 * k, 0.085 * k],
      sizeOver: keys([0, 0.34], [0.24, 1], [0.78, 1.1], [1, 0.32]),
      rot: [0, TAU], spin: [-1.2, 1.2],
      color: ['secondary', 'primary'],
      alpha: soft ? 0.68 : 1,
      alphaOver: fade(0.10, 0.46),
      glow: 0.18,
    });
  }

  // ---- Upward air streaks trailing the load as the forks climb.
  if (p.streaks >= 1) {
    fx.sprites({
      name: 'riseStreaks', sprite: 'spark',
      at: LIFT_START, emit: liftDur * 0.62,
      count: p.streaks * fx.intensity,
      life: [0.32, 0.50],
      from: { shape: 'box', w: 1.0, h: 0.45, at: [1.22, REST_Y + 0.55] },
      dir: Math.PI / 2, spread: 0.40,
      speed: [1.0, 2.1],
      gravity: -3.0, drag: 0.5,
      size: [0.050 * k, 0.080 * k],
      aspect: [3.4, 5.2],
      rot: 'velocity',
      sizeOver: keys([0, 0.34], [0.24, 1], [0.80, 0.62], [1, 0.25]),
      color: ['accent', 'core', 'primary'],
      alpha: soft ? 0.9 : 1,
      alphaOver: fade(0.12, 0.44),
      glow: 0.85,
    });
  }

  // ---- Straw and pumpkin flecks shaken loose when the carriage stops at the top of the mast.
  if (p.chaff >= 1) {
    fx.sprites({
      name: 'chaff', sprite: 'shard',
      at: chaffAt, emit: 0.08,
      count: p.chaff * fx.intensity,
      life: [chaffMin, chaffMax],
      from: { shape: 'box', w: 0.90 * loadScale, h: 0.35 * loadScale, at: [LOAD_X, REST_Y + travel + 1.00 * loadScale] },
      dir: Math.PI / 2, spread: 1.15,
      speed: [0.65, 1.5],
      gravity: 7.5, drag: 1.4,
      size: [0.045 * k, 0.080 * k],
      aspect: [1.3, 2.2],
      rot: [0, TAU], spin: [-7, 7],
      sizeOver: fall(0.35),
      color: ['core', 'primary', 'secondary'],
      alpha: soft ? 0.95 : 1,
      alphaOver: fade(0.06, 0.36),
      glow: 0.4,
    });
  }

  // ---- Bright four-point glint on the pumpkin crown when the lift locks home at the top.
  fx.shape(burst, {
    name: 'glint', at: liftEnd + 0.03, dur: 0.30,
    pos: [LOAD_X + 0.16 * loadScale, REST_Y + travel + 1.04 * loadScale],
    size: (u) => 0.28 * glint * Math.pow(Math.max(0, Math.sin(Math.PI * u)), 0.72),
    color: 'core', color2: 'accent',
    alpha: flat ? 1 : (u) => Math.sin(Math.PI * u),
    glow: 0.95,
    p: { radius: 0.95, spikes: 4, sharp: 2.0, inner: 0.09, jitter: 0.22 },
  });

  // Mechanical feel and dock audio cues.
  if (!calm) fx.feel({ at: liftEnd + 0.04, shake: 0.09, zoom: 0.012 });
  fx.sound('hiss', { at: 0.02, volume: 0.34, pitch: 0.86 });
  fx.sound('sweep', { at: LIFT_START, volume: 0.32, pitch: 0.74 });
  fx.sound('heavy', { at: liftEnd + 0.02, volume: 0.42, pitch: 1.14 });
  fx.sound('click', { at: liftEnd + 0.10, volume: 0.32, pitch: 1.08 });
}

export default defineEffect({
  id: 'vehicle.forklift-pumpkin-pallet',
  title: 'Forklift raising pumpkin pallet',
  category: 'vehicle',
  kind: 'jolt',
  objects: ['forklift', 'load'],
  use: 'Play at ground level under a forklift when its forks raise a wooden pallet stacked with pumpkins; play with objects off over your own forklift art.',
  find: {
    en: [
      'forklift raising loaded pumpkin pallet', 'forklift lifting pumpkin pallet', 'forklift lift', 'loaded pumpkin pallet',
      'pumpkin harvest pallet', 'warehouse forklift', 'pallet lift', 'pumpkin stack on forks',
    ],
    zh: ['叉车举起南瓜托盘', '叉车提升装满南瓜的托盘', '南瓜托盘', '叉车升降', '南瓜丰收装运', '仓库叉车'],
  },
  events: ['pickup.item', 'level.complete'],
  timing: 'once',
  duration: DURATION,
  extent: 1.98,
  extentMax: 2.12,
  center: [0.40, 1.55],
  elemental: true,
  params: {
    liftHeight: { default: 1.05, min: 0.55, max: 1.35, about: 'How far the forks raise the loaded pallet up the mast, in units.' },
    liftTime: { default: 0.68, min: 0.52, max: 0.82, about: 'Seconds the hydraulics take to raise the loaded pallet to the top.' },
    bounce: { default: 0.8, min: 0.15, max: 1.3, about: 'Strength of the hydraulic overshoot and settle as the lift stops at the top.' },
    loadScale: { default: 1.0, min: 0.85, max: 1.18, about: 'Size of the wooden pallet and stacked pumpkin pyramid on the forks.' },
    dust: { default: 9, min: 0, max: 24, about: 'Dust puffs kicked out from under the forklift as the lift starts; 0 for none.' },
    chaff: { default: 8, min: 0, max: 18, about: 'Straw and pumpkin flecks shaken loose when the carriage stops at the top; 0 for none.' },
    hydraulic: { default: 1.0, min: 0.45, max: 1.6, about: 'Width and strength of the hydraulic pulse climbing the mast.' },
    streaks: { default: 8, min: 0, max: 16, about: 'Upward air streaks trailing the rising pallet; 0 for none.' },
    glint: { default: 1.0, min: 0.4, max: 1.6, about: 'Size of the bright lock-in glint on the pumpkin crown.' },
  },
  variants: {
    overloaded: {
      about: 'A heavy, oversized stack of pumpkins that climbs slowly and lurches to a bouncing stop, shedding thick dust and chaff.',
      colors: ['#e88f2e', '#5c3d2e', '#ffd166', '#fff3cf'],
      params: { liftHeight: 1.25, liftTime: 0.82, bounce: 1.25, loadScale: 1.16, dust: 20, chaff: 16, hydraulic: 1.2, streaks: 5, glint: 0.7 },
    },
    express: {
      about: 'A quick, snappy warehouse lift: a light pallet snapping to the top with bright hydraulic streaks and little dust.',
      colors: ['#ffd23f', '#2f4858', '#3fd8ff', '#fffbe6'],
      speed: 1.25,
      params: { liftHeight: 1.32, liftTime: 0.52, bounce: 0.35, dust: 3, chaff: 3, hydraulic: 1.15, streaks: 13, glint: 1.4 },
    },
    mini: {
      about: 'A compact pallet-lift for small scenes and tight spaces, scaled down with a tidy dust puff and modest bounce.',
      scale: 0.68,
      params: { liftHeight: 0.80, loadScale: 0.88, bounce: 0.5, dust: 6, chaff: 5, streaks: 5 },
    },
    nightShift: {
      about: 'A cold night-shift lift in deep blue steel with luminous cyan hydraulics and a bright lock-in glint.',
      colors: ['#5b9bff', '#1e2c44', '#40f0ff', '#eef9ff'],
      params: { liftTime: 0.78, hydraulic: 1.6, glint: 1.5, dust: 6, streaks: 12, chaff: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
