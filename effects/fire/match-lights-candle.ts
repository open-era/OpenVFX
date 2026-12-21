// A burning match comes in from the right, touches the wick of a single candle, sets it alight and withdraws,
// its own flame going out as it pulls away. The candle then keeps a live, flickering flame with a warm halo and a
// pool of light on the ground until the game stops the effect: it is blown out and a thin wisp of smoke rises.
import { clamp01, defineEffect, ease, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { fireTongue } from '../../shapes/fire-tongue.ts';
import { candleWax, matchStick, smokeWisp, wick } from '../../shapes/match-lights-candle.ts';

type Param = 'candleHeight' | 'flameSize' | 'flicker' | 'reach' | 'matchLength' | 'sparkCount' | 'sparkSpeed' | 'smoke' | 'glow';

/** Effect period in seconds: a whole number of drawings in toon (15 a second) and pixel (12 a second). */
const PERIOD = 2;
/** Seconds from stop() to the effect being empty. */
const RELEASE = 1;
/** Length of the one-shot opening: the match comes in, lights the candle and withdraws. Shorter than PERIOD. */
const OPEN = 1.6;
/** Seconds: the match head meets the wick, pauses, withdraws and its flame goes out. */
const T_TOUCH = 0.62;
const T_HOLD = 0.78;
const T_OUT = 1.04;
/** The candle catches just after contact and grows in over GROW seconds, then loops every second. */
const T_LIGHT = 0.64;
const GROW = 0.24;
const LOOP_FLAME = 1;
/** Where the match head touches the wick, and the matchstick's tilt at the start and at the wick. */
const TOUCH_X = 0.075;
const SWING = 0.62;
const TOUCH_TILT = 0.31;
/** Matchstick shape placement: head centre at uv x -0.48, far end at 0.97; visible length is 1.85 half-lengths. */
const HEAD_UV = -0.48;
const STICK_SPAN = 1.85;

function make(fx: Fx<Param>, calm: boolean): void {
  const { candleHeight, flameSize, flicker, reach, matchLength, sparkCount, sparkSpeed, smoke, glow: glowAmt } = fx.p;
  const H = candleHeight;
  const halfH = 0.3 * flameSize;
  const halfW = 0.22 * flameSize;
  const baseY = H + 0.06;
  const flameY = baseY + 0.82 * halfH;
  const wickTipY = H + 0.11;
  const halfLen = matchLength / STICK_SPAN;
  const halfThick = matchLength * 0.22;
  const rch = calm ? reach * 0.55 : reach;
  const flk = calm ? flicker * 0.25 : flicker;
  const phase = fx.rand.next();
  const matchPhase = (phase + 0.37) % 1;
  const soft = fx.look.edge > 0.2;
  const windUv = Math.max(-0.3, Math.min(0.3, fx.look.wind * 0.006));
  const fadeOut = keys([0, 1], [0.55, 0.78], [1, 0]);
  const riseGrow = keys([0, 0.38], [0.16, 0.85], [0.6, 1], [0.88, 1.05], [1, 0]);
  const withdrawEase = calm ? ease.inOut : ease.outCubic;

  const tiltAt = (t: number): number =>
    t <= T_TOUCH
      ? lerp(SWING, TOUCH_TILT, ease.inOut(clamp01(t / T_TOUCH)))
      : TOUCH_TILT + 0.1 * ease.inOut(clamp01((t - T_HOLD) / 0.44));
  const headAt = (t: number): readonly [number, number] => {
    if (t <= T_TOUCH) {
      const k = ease.inOut(clamp01(t / T_TOUCH));
      return [lerp(rch, TOUCH_X, k), lerp(H + 0.36, H + 0.085, k)];
    }
    if (t <= T_HOLD) {
      const k = Math.sin(clamp01((t - T_TOUCH) / (T_HOLD - T_TOUCH)) * Math.PI);
      return [TOUCH_X, H + 0.085 - 0.012 * k];
    }
    const out = withdrawEase(clamp01((t - T_HOLD) / 0.44));
    const drift = clamp01((t - (T_HOLD + 0.44)) / 0.4);
    return [lerp(TOUCH_X, rch, out) + 0.06 * drift, lerp(H + 0.085, H + 0.42, out) + 0.08 * drift];
  };
  const outHead = headAt(T_OUT);

  // ---- 1. Pool of warm light on the floor around the candle, lying flat in the world, appears when it catches.
  const poolR = 0.52 * H * Math.sqrt(glowAmt);
  fx.shape(disc, {
    name: 'halo', space: 'ground', at: T_LIGHT, loop: true, dur: PERIOD,
    pos: [0, 0.015],
    size: [poolR, poolR * 0.66],
    color: 'secondary', color2: 'primary', glow: soft ? 0.85 : 0,
    alpha: soft ? 0.62 : 1,
    p: { radius: 0.86, hole: -0.5, bloom: 0.55 },
    close: { size: keys([0, 1], [0.6, 0.72], [1, 0]), alpha: keys([0, 1], [0.55, 0.7], [1, 0]) },
  });

  // ---- 2. The candle: upright wax body, a melted wax ring lying on the ground around its foot, and its wick.
  const waxH = H / 1.72;
  const waxW = (0.21 * H) / 0.58;
  fx.shape(candleWax, {
    name: 'candle', loop: true, dur: PERIOD,
    pos: [0, waxH],
    size: [waxW, waxH],
    color: 'accent', color2: 'core', color3: 'secondary', glow: 0.1,
    p: { melt: 0.5 },
    close: { size: fadeOut },
  });
  fx.mesh({
    name: 'candle', geometry: 'ring3', count: 1, variation: 0,
    size: 0.28 * H,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.35, emissive: 0.06,
    close: { size: fadeOut },
    fallback: {
      shape: ring,
      spec: { pos: [0, 0], size: [0.28 * H, 0.145 * H], color: 'accent', color2: 'secondary', color3: 'core',
        glow: 0.1, alpha: 1, p: { radius: 0.8, width: 0.16, bloom: 0.4 } },
    },
  });
  fx.shape(wick, {
    name: 'candle', loop: true, dur: PERIOD,
    pos: [0, H + 0.05],
    size: [0.045, 0.07],
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0.3,
    p: { ember: 0 },
    close: { size: fadeOut },
  });
  // Ember on the wick tip, lit once the match touches it.
  fx.shape(wick, {
    name: 'candle', at: T_LIGHT, loop: true, dur: PERIOD,
    pos: [0, H + 0.05],
    size: [0.045, 0.07],
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0.45,
    p: { ember: (u: number) => 0.78 + 0.22 * Math.sin(u * TAU + phase * TAU) },
    close: { size: fadeOut },
  });

  // ---- 3. Soft warm halo behind the candle flame (soft themes) with a brief flare when it catches, plus a light.
  const haloW = 0.92 * flameSize * Math.sqrt(glowAmt);
  const haloH = 1.02 * flameSize * Math.sqrt(glowAmt);
  const haloCy = baseY + 0.75 * halfH;
  if (soft) {
    fx.shape(glow, {
      name: 'halo', at: T_LIGHT, loop: true, dur: PERIOD,
      pos: [0, haloCy],
      size: [haloW, haloH],
      color: 'secondary', color2: 'primary', glow: 1,
      alpha: (u: number) => 0.34 + 0.09 * Math.sin(u * TAU * 2 + phase * TAU),
      p: { radius: 1, power: 2 },
      close: { size: keys([0, 1], [0.55, 0.8], [1, 0]), alpha: keys([0, 1], [0.55, 0.7], [1, 0]) },
    });
    fx.shape(glow, {
      name: 'halo', at: T_LIGHT, loop: false, dur: 0.4,
      pos: [0, haloCy],
      size: [ramp(haloW * 0.5, haloW * 1.35, ease.outCubic), ramp(haloH * 0.5, haloH * 1.35, ease.outCubic)],
      color: 'secondary', color2: 'primary', glow: 1,
      alpha: keys([0, 0.6], [0.2, 0.42], [1, 0]),
      p: { radius: 1, power: 2 },
    });
  }
  fx.light({
    name: 'halo', at: T_LIGHT, loop: true, dur: PERIOD,
    color: 'primary',
    intensity: (u: number) => 0.95 + 0.12 * Math.sin(u * TAU * 2 + phase * TAU),
    radius: 2.3 * glowAmt + 0.4,
    pos: [0, baseY + 0.35],
    close: { alpha: keys([0, 1], [0.5, 0.8], [1, 0]) },
  });

  // ---- 4. The wick catches: a flame grows in from nothing, then a steady looping flame until stop().
  fx.volume({
    name: 'candleFlame', material: 'fire', fallback: fireTongue,
    at: T_LIGHT, loop: false, dur: GROW,
    pos: [0, flameY],
    size: [ramp(halfW * 0.42, halfW, ease.outCubic), ramp(halfH * 0.34, halfH, ease.outCubic)],
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.9,
    p: { tall: ramp(0.14, 1, ease.outCubic), spread: 0.68, wind: windUv, anchor: 0, flicker: flk, bloom: glowAmt, phase },
  });
  fx.volume({
    name: 'candleFlame', material: 'fire', fallback: fireTongue,
    at: T_LIGHT + GROW, loop: true, dur: LOOP_FLAME,
    pos: [0, flameY],
    size: [halfW, halfH],
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.9,
    p: { tall: 1, spread: 0.68, wind: windUv, anchor: 0, flicker: flk, bloom: glowAmt, phase },
    close: {
      size: keys([0, 1], [0.65, 0.42], [1, 0]),
      p: { tall: keys([0, 1], [0.6, 0.45], [1, 0]) },
    },
  });

  // ---- 5. The match itself: a wooden stick angled in from the right, touching the wick and pulling away to die.
  fx.shape(matchStick, {
    name: 'match', loop: false, dur: OPEN,
    pos: (u: number) => {
      const h = headAt(u * OPEN);
      const a = tiltAt(u * OPEN);
      return [h[0] - HEAD_UV * halfLen * Math.cos(a), h[1] - HEAD_UV * halfLen * Math.sin(a)];
    },
    rot: (u: number) => tiltAt(u * OPEN),
    size: [
      (u: number) => halfLen * (1 - ease.in(clamp01((u * OPEN - 1.22) / 0.38))),
      (u: number) => halfThick * (1 - ease.in(clamp01((u * OPEN - 1.22) / 0.38))),
    ],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.45,
    p: {
      burn: (u: number) => 0.5 + 0.4 * clamp01(u),
      ember: (u: number) => 1 - ease.smooth(clamp01((u * OPEN - T_OUT) / 0.1)),
    },
  });

  // ---- 6. The match's own little flame rides the head, leans against its motion and goes out as it pulls away.
  const MATCH_DUR = 1.16;
  const matchH = 0.26;
  const matchW = 0.19;
  const TU = T_OUT / MATCH_DUR;
  fx.volume({
    name: 'matchFlame', material: 'fire', fallback: fireTongue,
    loop: false, dur: MATCH_DUR,
    pos: (u: number) => {
      const h = headAt(Math.min(u * MATCH_DUR, OPEN));
      return [h[0] - 0.005, h[1] + 0.02 + 0.82 * matchH];
    },
    size: [matchW, matchH],
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.85,
    p: {
      tall: keys([0, 1], [TU, 1], [TU + 0.085, 0], [1, 0]),
      spread: 0.72,
      wind: keys([0, 0.16], [T_TOUCH / MATCH_DUR, 0.02], [T_HOLD / MATCH_DUR, 0],
        [(T_HOLD + 0.12) / MATCH_DUR, -0.24], [TU, -0.2], [1, -0.05]),
      anchor: 0,
      flicker: flk,
      bloom: glowAmt,
      phase: matchPhase,
    },
  });

  // ---- 7. Sparks thrown off the wick when the match touches it, launched in 3D from the wick tip.
  fx.field({
    name: 'sparks', sprite: 'spark',
    at: T_TOUCH, loop: false, dur: 1,
    count: Math.round(sparkCount * fx.intensity), emit: 0.08,
    life: [0.3, 0.9],
    from3d: { shape: 'sphere', r: 0.035, at: [0.02, wickTipY, 0] },
    speed: [0.35, sparkSpeed], drag: 2.8, gravity: -0.55, gravityZ: 0.25,
    size: [0.026, 0.05], aspect: [1.4, 2.4], rot: 'velocity',
    sizeOver: keys([0, 0.55], [0.16, 0.8], [0.55, 0.75], [1, 0.1]),
    alphaOver: keys([0, 1], [0.55, 0.85], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 0.9,
  });

  // ---- 8. Smoke wisps: one when the match goes out and one when the candle is blown out on stop().
  const smokeScale = Math.sqrt(smoke);
  const smokeThick = 0.24 + 0.16 * smoke;
  fx.volume({
    name: 'smoke', material: 'smoke', fallback: smokeWisp,
    at: T_OUT, loop: false, dur: 0.86,
    pos: (u: number) => [outHead[0] + 0.05 * u, outHead[1] + 0.04 + (0.42 + 0.1 * smoke) * u * (0.4 + 0.6 * u)],
    size: [(u: number) => 0.28 * smokeScale * riseGrow(u), (u: number) => 0.24 * smokeScale * riseGrow(u)],
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.1,
    alpha: keys([0, 0], [0.12, 0.92], [0.55, 0.58], [0.86, 0.18], [1, 0]),
    p: { curl: 0.85, thick: smokeThick },
    density: 0.7 * smoke, thickness: 0.8, turbulence: 0.85, flow: 0.5,
  });
  fx.volume({
    name: 'smoke', material: 'smoke', fallback: smokeWisp,
    when: 'stop', at: 0.03, dur: RELEASE - 0.08,
    pos: (u: number) => [0.02 + 0.05 * u, wickTipY + 0.02 + (0.5 + 0.12 * smoke) * u * (0.35 + 0.65 * u)],
    size: [(u: number) => 0.3 * smokeScale * riseGrow(u), (u: number) => 0.26 * smokeScale * riseGrow(u)],
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.1,
    alpha: keys([0, 0], [0.12, 0.95], [0.55, 0.58], [0.86, 0.18], [0.98, 0], [1, 0]),
    p: { curl: 0.95, thick: smokeThick },
    density: 0.8 * smoke, thickness: 0.85, turbulence: 0.9, flow: 0.55,
  });

  fx.sound('fire', { at: T_TOUCH, pitch: 1.3, volume: 0.35 });
  fx.sound('hiss', { at: T_OUT, pitch: 1.25, volume: 0.35 });
  fx.sound('hiss', { when: 'stop', pitch: 0.8, volume: 0.55 });
}

export default defineEffect<Param>({
  id: 'fire.match-lights-candle',
  title: 'Match lights candle',
  category: 'fire',
  use: 'Place at the foot of a single candle when a burning match reaches in, lights its wick and withdraws; keep it playing while the candle burns and stop() to blow it out.',
  find: {
    en: ['match lights a candle', 'lighting a candle with a match', 'burning match touches wick', 'candle catches fire', 'light a candle'],
    zh: ['火柴点燃蜡烛', '火柴点蜡烛', '点燃蜡烛', '烛芯起火'],
  },
  events: ['fire.burn'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.9,
  extentMax: 3.1,
  center: [0.35, 1.05],
  elemental: true,
  kind: 'flame',
  objects: ['candle', 'match'],
  params: {
    candleHeight: { default: 1, min: 0.75, max: 1.25, about: 'Height of the candle body in units.' },
    flameSize: { default: 1, min: 0.65, max: 1.4, about: 'Size of the candle flame and its halo.' },
    flicker: { default: 1, min: 0.35, max: 1.8, about: 'How lively both flames lick and sway.' },
    reach: { default: 1.35, min: 0.95, max: 1.8, about: 'How far to the right the burning match starts before it comes in.' },
    matchLength: { default: 0.62, min: 0.42, max: 0.9, about: 'Length of the matchstick.' },
    sparkCount: { default: 16, min: 6, max: 28, about: 'Spark specks thrown off when the wick catches.' },
    sparkSpeed: { default: 2.4, min: 1.2, max: 3.4, about: 'How fast those sparks fly out.' },
    smoke: { default: 0.8, min: 0.35, max: 1.4, about: 'Amount and density of the smoke wisps when the match and candle go out.' },
    glow: { default: 1, min: 0.5, max: 1.6, about: 'Strength and size of the warm halo around the candle flame.' },
  },
  variants: {
    hearth: {
      about: 'A warm amber hearth candle with a bigger, calmer flame and a broad glow, lit slowly.',
      colors: ['#ffc15e', '#b5451c', '#ffe7ad', '#fff4d6'],
      params: { flameSize: 1.2, glow: 1.3, flicker: 0.7, smoke: 1 },
      speed: 0.85,
    },
    snappy: {
      about: 'A brisk lighting with a lively flame and a quick shower of sparks, good for a fast-forwarded scene.',
      params: { sparkCount: 28, sparkSpeed: 3.1, flicker: 1.5, glow: 0.75, smoke: 0.45 },
      speed: 1.3,
    },
    spiritLight: {
      about: 'A cool blue spirit light with a small flame, a wide halo and no sparks.',
      colors: ['#7fe3ff', '#2f5fa8', '#c8f4ff', '#ffffff'],
      params: { flameSize: 0.8, glow: 1.5, smoke: 0.5, flicker: 0.65 },
      parts: { sparks: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
