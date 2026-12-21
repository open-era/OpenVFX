import { defineEffect, clamp01, ease, fade, fall } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  shrinkingCandleWax, shrinkingCandleFlame, shrinkingCandleHalo, shrinkingDawnLight,
} from '../../shapes/candle-halos.ts';

type Params =
  | 'candles' | 'candleSize' | 'haloRadius' | 'haloWidth' | 'shrink'
  | 'dawn' | 'pace' | 'flicker' | 'motes' | 'rays';

const DURATION = 3.6;
// A fraction of the play between 0 and 1, clipped.
const span = (u: number, a: number, b: number): number => clamp01((u - a) / (b - a));

/** Both versions share one builder; `calm` is the reduced-motion one: still flames and halos, no flicker. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { candles, candleSize, haloRadius, haloWidth, shrink, dawn, pace, flicker: flickerP, motes, rays } = fx.p;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const n = Math.min(5, Math.max(1, Math.round(candles)));
  const s = candleSize;
  const flicker = calm ? 0 : flickerP;
  const seed = fx.rand.range(0.1, 9.9);

  // The row of candles standing on the origin line.
  const rowHalf = 0.5 * (n - 1) * 0.5;

  // Time curves: `d` is how far the sun has climbed, `out` closes the whole scene at the end.
  const d = (u: number): number => ease.inOut(span(u, 0.12, pace));
  const out = (u: number): number => 1 - ease.inCubic(span(u, 0.82, 0.97));
  const open = (u: number): number => 0.35 + 0.65 * ease.outCubic(span(u, 0.0, 0.14));
  const haloScale = (u: number): number => open(u) * (1 - shrink * d(u)) * out(u);
  const haloGlow = (u: number): number => open(u) * (1 - 0.45 * d(u)) * out(u);
  const flameOut = (u: number): number => 1 - ease.inCubic(span(u, 0.80, 0.96));
  const flameScale = (u: number): number => (1 - 0.15 * d(u)) * flameOut(u);
  const waxSink = (u: number): number => 1 - ease.inCubic(span(u, 0.82, 0.97));

  // ---- the sunrise behind the row: a rising sun and a broad dawn glow, in a quad that runs below the horizon line.
  const SUN_SY = 1.25;
  const sunRise = 0.95 * dawn;
  const riseCurve = (u: number): number => -0.22 + (sunRise + 0.22) * d(u);
  const sunRadius = (u: number): number => 0.34 * dawn * (0.70 + 0.30 * d(u)) * (flat ? out(u) : 1);
  const glowRadius = (u: number): number => 1.5 * dawn * (0.42 + 0.58 * d(u)) * (flat ? out(u) : 1);
  const sunriseAlpha = (u: number): number => ease.outCubic(span(u, 0.0, 0.16)) * (0.4 + 0.6 * d(u)) * out(u);
  fx.shape(shrinkingDawnLight, {
    name: 'sunrise', pos: [0, 0.75], size: [2.0, SUN_SY], alpha: flat ? 1 : sunriseAlpha,
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.45,
    p: {
      sun: (u) => sunRadius(u) / SUN_SY, rise: (u) => riseCurve(u) / SUN_SY,
      glow: (u) => glowRadius(u) / SUN_SY, rays, hor: -0.75 / SUN_SY,
    },
  });

  // ---- the halos: glowing rings round each flame that contract and dim as the sun takes over.
  const S_h = 1.04 * rowHalf + 1.60 * haloRadius;
  const haloCy = 0.92 * s;
  fx.shape(shrinkingCandleHalo, {
    name: 'halos', pos: [0, haloCy], size: S_h, alpha: flat ? 1 : haloGlow,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.65,
    p: {
      n, row: rowHalf / S_h, jit: 0.08, seed, vary: 0.14,
      r: (u) => haloRadius * haloScale(u) / S_h,
      thick: (u) => haloWidth * haloScale(u) / S_h,
      cy: haloCy / S_h,
      flicker,
    },
  });
  fx.light({
    name: 'halos', color: 'primary', radius: 3.2 * haloRadius * s, pos: [0, haloCy],
    intensity: (u) => 0.85 * haloGlow(u),
  });

  // ---- the candles: short pillar sticks standing on the row, melting down at the very end.
  const S_w = Math.max(1.04 * rowHalf + 0.16 * s, 0.44 * s);
  const waxCy = 0.31 * s;
  fx.shape(shrinkingCandleWax, {
    name: 'candles', pos: [0, waxCy], size: S_w, alpha: flat ? 1 : out,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: {
      n, row: rowHalf / S_w, jit: 0.08, seed, vary: 0.14,
      hw: (u) => (0.115 * s / S_w) * waxSink(u),
      hh: (u) => (0.31 * s / S_w) * waxSink(u),
    },
  });

  // ---- the flames: one small teardrop over each wick, flickering in the night air and shrinking at the end.
  const S_f = Math.max(1.04 * rowHalf + 0.18 * s, 0.30 * s);
  const flameCy = 0.86 * s;
  fx.shape(shrinkingCandleFlame, {
    name: 'flames', pos: [0, flameCy], size: S_f, alpha: flat ? 1 : flameOut,
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0.8,
    p: {
      n, row: rowHalf / S_f, jit: 0.08, seed, vary: 0.14,
      s0: s / S_f,
      len: (u) => (0.45 * s / S_f) * flameScale(u),
      wid: (u) => (0.105 * s / S_f) * flameScale(u),
      flicker,
    },
  });

  // ---- the motes: warm specks lifting off the flames into the brightening air.
  fx.sprites({
    name: 'motes', sprite: 'mote', count: Math.max(1, Math.round(motes * k)), emit: DURATION * 0.42,
    life: [0.9, 1.55],
    from: { shape: 'box', w: 2 * rowHalf + 0.18 * s, h: 0.10 * s, at: [0, 0.98 * s] },
    dir: Math.PI / 2, spread: 1.0, speed: [0.16 * s, 0.6 * s], gravity: -0.42 * s, drag: 0.75,
    wobble: { amp: 0.06 * s, freq: 1.9 },
    size: [0.042 * s, 0.09 * s], sizeOver: fall(0.3, ease.out), alphaOver: fade(0.12, 0.42),
    color: ['core', 'primary', 'accent'], glow: 0.85,
  });

  fx.sound('fire', { volume: 0.2, pitch: 0.9 });
  fx.sound('chime', { at: DURATION * 0.3, volume: 0.14, pitch: 0.62 });
}

export default defineEffect({
  id: 'light.candle-halos-at-sunrise',
  title: 'Candle halos shrinking at sunrise',
  category: 'light',
  kind: 'glow',
  objects: ['candles'],
  use: 'Place over an altar or candle row at daybreak to let the warm halos around the flames contract and dim as the sun climbs behind them.',
  find: {
    en: ['candle halos shrinking at sunrise', 'candle halos at dawn', 'candlelight shrinking at daybreak', 'dawn overtakes candle glow', 'morning light shrinks candle halos'],
    zh: ['日出时收缩的烛光光环', '烛光光晕随日出缩小', '黎明烛火光环', '日出蜡烛光晕渐隐', '晨光下的烛火'],
  },
  events: ['level.start', 'scene.change'],
  timing: 'once',
  duration: DURATION,
  extent: 1.7,
  extentMax: 2.5,
  center: [0, 1.0],
  elemental: true,
  params: {
    candles: { default: 3, min: 1, max: 5, about: 'Number of candles standing in the row: 1 for a single altar candle, 5 for a full row.' },
    candleSize: { default: 1, min: 0.65, max: 1.45, about: 'Height of each candle stick and flame relative to the default: 0.65 short votives, 1.45 tall tapers.' },
    haloRadius: { default: 0.64, min: 0.45, max: 0.95, about: 'Radius of each candle halo before the sun rises, in units.' },
    haloWidth: { default: 0.12, min: 0.06, max: 0.24, about: 'Thickness of the glowing band of each halo, in units.' },
    shrink: { default: 0.75, min: 0.4, max: 0.92, about: 'Share of its radius each halo loses by sunrise: 0.4 a gentle tightening, 0.92 almost collapsing to the wick.' },
    dawn: { default: 1, min: 0.6, max: 1.25, about: 'Strength and size of the rising sun and its dawn glow: 0.6 a low narrow glow, 1.25 a broad blaze.' },
    pace: { default: 0.68, min: 0.45, max: 0.86, about: 'Fraction of the play by which the sun is up and the halos have finished shrinking: 0.45 a quick dawn, 0.86 a slow one.' },
    flicker: { default: 1, min: 0, max: 1.8, about: 'How much the flames and halos shiver: 0 for still light, 1.8 for a guttering draft.' },
    motes: { default: 12, min: 2, max: 20, about: 'Warm glowing motes lifting from the flames into the dawn air.' },
    rays: { default: 0.6, min: 0, max: 1.2, about: 'Strength of the soft dawn rays fanning up from the sun: 0 for none.' },
  },
  variants: {
    singleVotive: {
      about: 'One small votive candle with a close halo that tightens quickly as a low sun peeks over the horizon.',
      params: { candles: 1, candleSize: 0.82, haloRadius: 0.52, haloWidth: 0.1, shrink: 0.62, motes: 4, dawn: 0.85, pace: 0.58 },
      speed: 1.15,
    },
    candleMass: {
      about: 'A full row of five tall candles with broad halos that contract before a blazing dawn.',
      params: { candles: 5, candleSize: 1.25, haloRadius: 0.88, haloWidth: 0.18, shrink: 0.82, dawn: 1.25, motes: 20, flicker: 1.5 },
      speed: 0.85,
    },
    paleDawn: {
      about: 'Two pale candles under a cold blue morning, slow to tighten and almost perfectly still.',
      colors: ['#7fd4ff', '#5a6ee8', '#ffd9a0', '#ffffff'],
      params: { candles: 2, candleSize: 1.05, haloRadius: 0.62, shrink: 0.55, flicker: 0, motes: 6, dawn: 0.8, pace: 0.8 },
      speed: 0.7,
    },
    emberNight: {
      about: 'Low red candles with steady halos that hold out longer while only the faintest hint of dawn creeps up.',
      colors: ['#ff6a3d', '#a3243b', '#ffd089', '#fff3d6'],
      params: { candles: 3, candleSize: 0.9, haloRadius: 0.78, haloWidth: 0.16, shrink: 0.9, dawn: 0.6, flicker: 1.6, motes: 16, rays: 0 },
      parts: { sunrise: { opacity: 0.5 } },
    },
    glassRing: {
      about: 'A single candle wrapped in one thick cool glass-blue halo ring that contracts almost to the flame with no sunrise behind it.',
      params: { candles: 1, candleSize: 1, haloRadius: 0.92, haloWidth: 0.24, shrink: 0.92, dawn: 0.6, pace: 0.84, flicker: 0.25, motes: 2, rays: 0 },
      parts: {
        sunrise: { off: true },
        halos: { colors: ['#d6f1ff', '#5f9fe0', '#88c8ff', '#ffffff'] },
        candles: { colors: ['#ffd38a', '#b56a2e', '#ffb066', '#ffe8c2'] },
        flames: { colors: ['#ffd27a', '#ff8a3c', '#ffaa55', '#fff6d8'] },
        motes: { colors: ['#ffd27a', '#ff9a4a', '#ffb85c', '#fff0c8'] },
      },
      speed: 0.82,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
