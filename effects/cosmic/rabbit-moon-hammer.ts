import { clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { groundRipple, hammerProp, moonFace, moonRipples, rabbitFigure } from '../../shapes/rabbit-moon-hammer.ts';

const DURATION = 1.9;
const MOON_X = 0.62;
const STRIKE_UV: Vec2 = [-0.70, -0.16];
const MOON_UV_R = 0.90;
const PAW_UV: Vec2 = [0.78, 0.10];
const HEAD_UV_X = 0.80;
const MOON_FIT = 1.1;
const RABBIT_FIT = 1.12;
const HAMMER_FIT = 1.18;
const GROUND_X = 0.22;
const RIPPLE_REACH = 1.66;

type Knob =
  | 'moonRadius' | 'moonHeight' | 'rabbitSize' | 'hammerReach' | 'strike'
  | 'ripples' | 'rippleSpread' | 'rippleGap' | 'rippleWidth'
  | 'groundRings' | 'ringReach' | 'ringTime' | 'sparks' | 'impactSize';

function make(calm: boolean) {
  return function build(fx: Fx<Knob>) {
    const { moonRadius, moonHeight, rabbitSize, hammerReach, strike, ripples, rippleSpread, rippleGap, rippleWidth,
      groundRings, ringReach, ringTime, sparks, impactSize } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const D = DURATION;
    const tStrike = Math.min(strike, D * 0.4);
    const uS = tStrike / D;

    // Base layout: the rabbit stands on the ground at the left, the moon floats to the right.
    const R = moonRadius;
    const T_m = R / MOON_UV_R;
    const S_m = T_m * MOON_FIT;
    const moonPos: Vec2 = [MOON_X, moonHeight];
    const strikePos: Vec2 = [moonPos[0] + T_m * STRIKE_UV[0], moonPos[1] + T_m * STRIKE_UV[1]];
    const T_r = 0.78 * rabbitSize;
    const S_r = T_r * RABBIT_FIT;
    const rabbitPosY = 0.92 * T_r;
    const pivotY = rabbitPosY + PAW_UV[1] * T_r;
    const dy = strikePos[1] - pivotY;
    const dx = Math.sqrt(Math.max(0.0025, hammerReach * hammerReach - dy * dy));
    const pivotX = strikePos[0] - dx;
    const rabbitPosX = pivotX - PAW_UV[0] * T_r;
    const strikeAngle = Math.atan2(dy, dx);
    const T_h = hammerReach / HEAD_UV_X;
    const S_h = T_h * HAMMER_FIT;

    const salt = fx.rand.range(0, 12);
    const tilt = fx.rand.range(-0.07, 0.07);
    const burstRot = fx.rand.angle();

    // Objects shrink away together at the end.
    const close = (u: number): number => (u <= 0.8 ? 1 : u >= 0.985 ? 0 : 1 - ease.in((u - 0.8) / 0.185));
    const after = (u: number): number => (u - uS) * D;
    const wobble = (u: number): number => {
      const t = after(u);
      if (t <= 0) return tilt;
      return tilt + (calm ? 0.014 : 0.05) * Math.sin(t * 12.5) * Math.exp(-4.4 * t) * (1 - u);
    };
    const flash = (u: number): number => {
      const t = after(u);
      if (t <= 0) return 0;
      return (calm ? 0.45 : 0.95) * Math.min(1, t / 0.03) * Math.exp(-t * 8.5);
    };

    // Hammer swing: raise to windup, accelerate into the moon, follow through and settle.
    const windupAngle = strikeAngle + (calm ? 0.66 : 1.35);
    const follow = keys(
      [0, strikeAngle],
      [0.055, strikeAngle - (calm ? 0.07 : 0.20)],
      [0.17, strikeAngle - (calm ? 0.03 : 0.02)],
      [0.32, strikeAngle - (calm ? 0.04 : 0.10)],
      [1, strikeAngle - (calm ? 0.04 : 0.09)],
    );
    const hammerAngle = (u: number): number => {
      if (u <= uS) {
        const t = u / Math.max(uS, 1e-4);
        const sw = calm ? ease.inOut(t) : t * t;
        return windupAngle - (windupAngle - strikeAngle) * sw;
      }
      return follow((u - uS) * D);
    };
    const glint = (u: number): number => {
      const t = after(u);
      return t < 0 ? 0 : Math.exp(-t * 13);
    };
    const lean = keys(
      [0, -0.12],
      [uS * 0.6, calm ? -0.2 : -0.45],
      [uS, calm ? 0.16 : 0.42],
      [Math.min(0.99, uS + 0.14), calm ? 0.08 : 0.18],
      [Math.min(0.995, uS + 0.42), 0.05],
      [1, 0.05],
    );
    const ear = keys(
      [0, 0.12],
      [uS * 0.6, calm ? -0.05 : -0.22],
      [uS, calm ? 0.14 : 0.46],
      [Math.min(0.99, uS + 0.14), calm ? -0.03 : -0.18],
      [Math.min(0.995, uS + 0.42), 0.07],
      [1, 0.05],
    );

    // Moon face ripples: a train of rings leaving the strike point and thinning out inside the disc.
    const countR = Math.max(1, Math.round(ripples));
    const frontEnd = RIPPLE_REACH + (countR - 1) * rippleGap + 0.02;
    const front = ramp(0.06, frontEnd, ease.smooth);

    // Ground rings: a train of circles on the floor spreading out from below the pair.
    const countG = Math.max(1, Math.round(groundRings));
    const gGap = 0.155;
    const gFrontEnd = 0.94 + (countG - 1) * gGap + 0.02;

    // Ground rings sit under the pair.
    fx.shape(groundRipple, {
      name: 'groundRings', at: tStrike, dur: ringTime, space: 'ground',
      pos: [k * GROUND_X, 0], size: k * (ringReach / 0.94),
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.55,
      p: { radius: 0.94, front: ramp(0.05, gFrontEnd, ease.smooth), gap: gGap, count: countG, width: 0.045 },
    });

    // Moon.
    fx.shape(moonFace, {
      name: 'moon', dur: D, pos: [k * moonPos[0], k * moonPos[1]], size: (u: number) => k * S_m * close(u),
      color: 'primary', color2: 'core', color3: 'secondary', glow: 0.3,
      p: { radius: MOON_UV_R, tilt: wobble, flash, salt },
    });

    // Rabbit.
    fx.shape(rabbitFigure, {
      name: 'rabbit', dur: D, pos: [k * rabbitPosX, k * rabbitPosY], size: (u: number) => k * S_r * close(u),
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0.12,
      p: { lean, ear },
    });

    // Hammer, turning about the rabbit's paw.
    fx.shape(hammerProp, {
      name: 'hammer', dur: D, pos: [k * pivotX, k * pivotY], size: (u: number) => k * S_h * close(u),
      rot: hammerAngle, color: 'secondary', color2: 'primary', color3: 'core', glow: 0.25,
      p: { glint },
    });

    // Speed smear of the swing, leaving before the impact.
    if (!calm) {
      const lag = 1.2;
      fx.ribbon({
        name: 'swing', dur: tStrike, segments: 16,
        path: (s, u): Vec2 => {
          const ang = Math.min(windupAngle, hammerAngle((u * tStrike) / D) + (1 - s) * lag);
          const rad = k * hammerReach;
          return [k * pivotX + Math.cos(ang) * rad, k * pivotY + Math.sin(ang) * rad];
        },
        taper: (s: number) => s ** 1.15,
        width: (u: number) => k * hammerReach * 0.44 * ease.outCubic(clamp01(u / 0.12)) * (1 - ease.in(clamp01((u - 0.76) / 0.24))),
        color: ['primary', 'accent', 'core'], glow: 0.6,
      });
    }

    // Ripples across the moon face, aligned to the moon quad.
    fx.shape(moonRipples, {
      name: 'ripples', at: tStrike, dur: rippleSpread, pos: [k * moonPos[0], k * moonPos[1]], size: k * S_m,
      color: 'accent', color2: 'primary', color3: 'core', glow: 0.6,
      p: { radius: MOON_UV_R, sx: STRIKE_UV[0], sy: STRIKE_UV[1], front, gap: rippleGap, count: countR, width: rippleWidth, reach: RIPPLE_REACH },
    });

    // Impact flash at the strike point.
    const burstCurve = keys([0, 0], [0.10, 1.0], [0.32, 0.88], [1, 0]);
    fx.shape(burst, {
      name: 'impact', at: tStrike, dur: 0.28, pos: [k * strikePos[0], k * strikePos[1]], rot: burstRot,
      size: (u: number) => k * impactSize * (0.9 / 0.78) * burstCurve(u),
      color: 'accent', color2: 'core', glow: 0.85,
      p: { radius: 0.78, spikes: 9, inner: ramp(0.44, 0.06, ease.out), sharp: 1.7, jitter: 0.42 },
    });
    if (soft) {
      fx.shape(glow, {
        name: 'impact', at: tStrike, dur: 0.26, pos: [k * strikePos[0], k * strikePos[1]],
        size: (u: number) => k * impactSize * 1.1 * (1.4 + 1.2 * ease.outCubic(u)),
        color: 'accent', color2: 'core', glow: 1, p: { radius: 0.9, power: 2.2 },
        alpha: (u: number) => 0.7 * (1 - u) ** 2,
      });
    }
    fx.light({
      name: 'impact', at: tStrike, dur: 0.35, pos: [k * strikePos[0], k * strikePos[1]], color: 'accent',
      radius: k * 2.4, intensity: (u: number) => 1.6 * (1 - u) ** 2,
    });

    // Sparks and moon chips thrown from the strike point.
    const sparkBase = Math.max(0, sparks);
    fx.sprites({
      name: 'sparks', at: tStrike, sprite: 'spark', count: sparkBase * fx.intensity,
      from: { shape: 'disc', r: 0.09 * k, at: [k * strikePos[0], k * strikePos[1]] },
      dir: 1.0, spread: 2.8,
      speed: [2.1 * k, (calm ? 3.4 : 5.6) * k],
      gravity: 7.2, drag: 3.1,
      life: [0.26, 0.58],
      size: [0.055 * k, 0.1 * k],
      aspect: [2.0, 3.8],
      rot: 'velocity',
      velocityStretch: calm ? { amount: 0.2, max: 3 } : { amount: 0.45, max: 4.5 },
      sizeOver: fall(0.22),
      alphaOver: fall(0.16),
      color: ['core', 'accent', 'primary'],
      glow: 0.9,
    });
    fx.sprites({
      name: 'sparks', at: tStrike, sprite: 'shard', count: Math.ceil(sparkBase * 0.5) * fx.intensity,
      from: { shape: 'disc', r: 0.1 * k, at: [k * strikePos[0], k * strikePos[1]] },
      dir: 1.0, spread: 2.5,
      speed: [1.4 * k, (calm ? 2.2 : 3.8) * k],
      gravity: 7.6, drag: 1.1,
      life: [0.3, 0.58],
      size: [0.04 * k, 0.075 * k],
      aspect: [1.2, 2.0],
      spin: [-9, 9],
      sizeOver: fall(0.34),
      alphaOver: fall(0.2),
      color: ['core', 'accent', 'secondary'],
      glow: 0.35,
    });

    fx.sound('whoosh', { pitch: 0.82, volume: 0.4 });
    fx.sound('heavy', { at: tStrike, pitch: 0.72, volume: 0.85 });
    fx.sound('shimmer', { at: tStrike + 0.03, pitch: 1.18, volume: 0.32 });
    fx.feel({ at: tStrike, shake: calm ? 0 : 0.16, hitstop: calm ? 0 : 20 });
  };
}

export default defineEffect({
  id: 'cosmic.rabbit-moon-hammer',
  title: 'Rabbit hammering the moon',
  category: 'cosmic',
  use: 'Place the moon above the ground when a rabbit swings a mallet into it and sends ripples across its face and rings along the floor.',
  find: {
    en: ['rabbit hammering the moon', 'rabbit strikes moon with hammer', 'ripples across the moon face', 'moon hammer shockwave', 'moon rabbit mallet strike'],
    zh: ['兔子用锤子敲月亮', '月面涟漪', '玉兔锤月', '敲击月亮产生波纹'],
  },
  events: ['hit.heavy', 'attack.heavy'],
  timing: 'once', duration: DURATION,
  extent: 2.45, center: [0.1, 0.25], extentMax: 3.4,
  kind: 'rings', objects: ['moon', 'rabbit', 'hammer'], elemental: true,
  params: {
    moonRadius: { default: 1.12, min: 0.82, max: 1.45, about: 'Radius of the moon disc in units.' },
    moonHeight: { default: 1.18, min: 0.85, max: 1.55, about: 'Height of the moon centre above the ground.' },
    rabbitSize: { default: 1, min: 0.72, max: 1.35, about: 'Scale of the rabbit figure.' },
    hammerReach: { default: 0.67, min: 0.5, max: 0.86, about: 'Distance from the rabbit paw to the mallet head in units.' },
    strike: { default: 0.32, min: 0.22, max: 0.46, about: 'Seconds from the start until the mallet lands on the moon.' },
    ripples: { default: 3, min: 1, max: 5, about: 'Number of ripple rings crossing the moon face.' },
    rippleSpread: { default: 1.05, min: 0.75, max: 1.35, about: 'Seconds the moon-face ripples take to cross the disc.' },
    rippleGap: { default: 0.21, min: 0.13, max: 0.3, about: 'Spacing between moon-face ripples as a fraction of the moon radius.' },
    rippleWidth: { default: 0.04, min: 0.022, max: 0.058, about: 'Thickness of one moon-face ripple as a fraction of the moon radius.' },
    groundRings: { default: 3, min: 1, max: 5, about: 'Number of rings spreading across the ground.' },
    ringReach: { default: 2, min: 1.4, max: 2.8, about: 'Outward reach of the ground rings in units.' },
    ringTime: { default: 1.15, min: 0.85, max: 1.4, about: 'Seconds the ground rings take to reach their full spread.' },
    sparks: { default: 16, min: 5, max: 30, about: 'Number of sparks and moon chips thrown by the hit.' },
    impactSize: { default: 0.55, min: 0.35, max: 0.8, about: 'Half-size of the impact burst at the strike point.' },
  },
  variants: {
    timpani: {
      about: 'A huge warm moon tolls low and slow with broad ripples and few scattered sparks.',
      colors: ['#ffd76b', '#ff7b3a', '#ff5db1', '#fff8e0'],
      params: { moonRadius: 1.4, moonHeight: 1.32, rabbitSize: 1.12, hammerReach: 0.78, rippleSpread: 1.32, ripples: 4,
        rippleGap: 0.25, rippleWidth: 0.05, groundRings: 2, ringReach: 2.5, sparks: 8, impactSize: 0.7 },
      speed: 0.92,
    },
    swarm: {
      about: 'A small quick rabbit drums out many tight ripples, dense ground rings and a shower of sparks.',
      colors: ['#8ef7ff', '#3a6df0', '#b06bff', '#f2fbff'],
      params: { rabbitSize: 0.8, hammerReach: 0.55, strike: 0.22, ripples: 5, rippleSpread: 0.78, rippleGap: 0.15,
        rippleWidth: 0.028, groundRings: 5, ringTime: 0.88, ringReach: 2.2, sparks: 30, impactSize: 0.42 },
      speed: 1.18,
    },
    quiet: {
      about: 'A gentle violet full moon answers a single soft ripple and one slow ground ring.',
      colors: ['#c7b4ff', '#5a3df0', '#ff7ad9', '#fdf6ff'],
      params: { moonRadius: 1.32, moonHeight: 1.28, rabbitSize: 1.18, hammerReach: 0.78, strike: 0.42, ripples: 1,
        rippleSpread: 1.3, rippleWidth: 0.055, groundRings: 1, ringTime: 1.35, ringReach: 1.5, sparks: 6, impactSize: 0.4 },
      speed: 0.86,
    },
  },
  build: make(false),
  reduced: make(true),
});
