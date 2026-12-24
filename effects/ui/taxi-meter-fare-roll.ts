import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  meterBezel,
  meterClickRing,
  meterDrums,
  meterGlints,
} from '../../shapes/ui-taxi-meter-fare-roll.ts';

type Params =
  | 'digitCount'
  | 'rollSpeed'
  | 'drumGloss'
  | 'meterScale'
  | 'overshoot'
  | 'catchGlow'
  | 'sparks'
  | 'motes';

const DURATION = 1.25;
const UP = Math.PI / 2;

/** Mechanical drum-roll curve: rolls cleanly past 1.0 by `over` then snaps into its detent at 1.0. */
function rollWithOvershoot(u: number, over: number, calm: boolean): number {
  if (u <= 0.06) return 0;
  if (calm) return ease.outCubic(Math.min(1, (u - 0.06) / 0.46));
  if (u < 0.46) {
    const t = (u - 0.06) / 0.4;
    return (1 + 0.22 * over) * ease.outCubic(t);
  }
  if (u < 0.62) {
    const t = (u - 0.46) / 0.16;
    return 1 + 0.22 * over * (1 - ease.out(t));
  }
  return 1;
}

/** Shared builder for full and reduced-motion versions so both read as the same rolling cab fare meter. */
function make(fx: Fx<Params>, calm: boolean): void {
  const digits = Math.round(fx.p.digitCount);
  const speed = fx.p.rollSpeed;
  const gloss = fx.p.drumGloss;
  const scale = fx.p.meterScale;
  const over = fx.p.overshoot;
  const catchGlow = fx.p.catchGlow;
  const sparkCount = fx.p.sparks * fx.intensity;
  const moteCount = fx.p.motes * fx.intensity;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const seed = fx.rand.next();

  // Meter box dimensions scale cleanly with both digitCount and meterScale so 3..6 drums stay proportional.
  const meterW = (1.16 + 0.14 * (digits - 3)) * scale;
  const meterH = 0.72 * scale;
  const meterQuad = meterW / 0.78 + 0.24;
  const hxUv = meterW / meterQuad;
  const hyUv = meterH / meterQuad;

  // Shared opening pop-in, subtle detent kick at t ~ 0.48, and crisp closing shrink so drums and bezel move as one unit.
  const unitSize = (u: number): number => {
    if (u < 0.16) return meterQuad * (0.58 + 0.42 * ease.outBack(u / 0.16));
    if (u < 0.78) {
      const kick = !calm && u > 0.44 && u < 0.62 ? 0.035 * over * Math.sin(((u - 0.44) / 0.18) * Math.PI) : 0;
      return meterQuad * (1 + kick);
    }
    const t = Math.min(1, (u - 0.78) / 0.2);
    const s = 1 - ease.in(t);
    return flat && s < 0.24 ? 0 : meterQuad * s;
  };
  const unitAlpha = flat ? 1 : keys([0, 0.35], [0.1, 1], [0.8, 0.96], [0.96, 0], [1, 0]);

  // ---- 1. Click-pulse ring expanding cleanly around the meter bezel right as the new fare digit catches.
  const ringQuad = meterW + 0.52 * scale + 0.14 * catchGlow;
  const ringStartX = meterW / ringQuad;
  const ringStartY = meterH / ringQuad;
  const ringEndX = Math.min(0.9, (meterW + 0.38 * scale) / ringQuad);
  const ringEndY = Math.min(0.86, (meterH + 0.34 * scale) / ringQuad);
  const ringW = (0.068 * (0.7 + 0.42 * catchGlow) * (flat ? Math.sqrt(chunk) : 1)) / (ringQuad / 2.0);

  fx.shape(meterClickRing, {
    name: 'clickPulse',
    at: 0.44,
    dur: 0.58,
    size: ringQuad,
    color: 'accent',
    color2: 'core',
    glow: 0.9,
    alpha: flat ? 1 : keys([0, 0], [0.12, 0.92], [0.6, 0.45], [0.94, 0], [1, 0]),
    p: {
      hx: ramp(ringStartX, ringEndX, ease.outCubic),
      hy: ramp(ringStartY, ringEndY, ease.outCubic),
      width: flat ? keys([0, ringW * 1.35], [0.76, 0], [1, 0]) : ramp(ringW * 1.25, ringW * 0.16, ease.out),
      bloom: 0.06 + 0.07 * catchGlow,
    },
  });

  // ---- 2. Cylindrical rolling fare digit drums inside the recessed meter window.
  fx.shape(meterDrums, {
    name: 'drums',
    at: 0,
    dur: 1.15,
    size: unitSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.45,
    alpha: unitAlpha,
    p: {
      hx: hxUv * 0.9,
      hy: hyUv * 0.82,
      digits,
      roll: (u) => rollWithOvershoot(u, over, calm),
      speed,
      gloss,
      catchGlow: (u) => catchGlow * keys([0, 0.35], [0.42, 0.5], [0.54, 1.3], [0.82, 0.85], [1, 0.2])(u),
      seed,
    },
  });

  // ---- 3. Recessed chrome/dashboard taxi meter bezel framing the rolling drums and dividers.
  fx.shape(meterBezel, {
    name: 'bezel',
    at: 0,
    dur: 1.15,
    size: unitSize,
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: 0.48,
    alpha: unitAlpha,
    p: {
      hx: hxUv,
      hy: hyUv,
      digits,
      gloss,
      glow: (u) => catchGlow * keys([0, 0.3], [0.44, 0.45], [0.56, 1.2], [0.85, 0.75], [1, 0.2])(u),
    },
  });

  // ---- 4. Crisp specular catch-glints flashing over the newly caught rightmost drum and upper bezel corner.
  const glintPeak = Math.min(0.32, (0.24 * (0.75 + 0.35 * catchGlow) * (flat ? 0.95 + 0.2 * chunk : 1)) / (meterQuad / 1.9));
  const rightDrumX = hxUv * (0.9 - 0.9 / digits);
  fx.shape(meterGlints, {
    name: 'glints',
    at: 0.42,
    dur: 0.56,
    size: meterQuad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.98,
    alpha: flat ? 1 : keys([0, 0], [0.18, 1], [0.65, 0.65], [0.95, 0], [1, 0]),
    p: {
      x0: rightDrumX,
      y0: hyUv * 0.52,
      x1: -hxUv * 0.78,
      y1: hyUv * 0.72,
      size: (u) => {
        if (u < 0.22) return glintPeak * ease.outBack(u / 0.22);
        const t = Math.min(1, (u - 0.22) / 0.72);
        return glintPeak * (1 - ease.in(t));
      },
    },
  });

  // ---- 5. Crisp click sparks popping off the catching right-hand drum edge (real buoyant gravity).
  const sparkSizeOver = pix ? keys([0, 0.55], [0.16, 1], [0.72, 0.78], [1, 0]) : keys([0, 0.35], [0.16, 1], [1, 0.14]);
  const sparkAlphaOver = pix ? undefined : fade(0.08, 0.36);

  fx.sprites({
    name: 'sparks',
    at: 0.44,
    sprite: 'spark',
    count: sparkCount,
    emit: 0.08,
    life: [0.28, 0.52],
    from: { shape: 'line', from: [meterW * 0.18, -meterH * 0.75], to: [meterW * 0.95, meterH * 0.75] },
    dir: 0.45,
    spread: 2.2,
    speed: calm ? [0.55, 1.1] : [1.1, 2.2],
    gravity: -1.85,
    drag: 2.6,
    size: [0.055, 0.095],
    aspect: [1.8, 3.2],
    rot: 'velocity',
    sizeOver: sparkSizeOver,
    alphaOver: sparkAlphaOver,
    color: ['core', 'accent', 'primary'],
    glow: 0.96,
  });

  // ---- 6. Warm backlit motes drifting gently upward off the illuminated fare display.
  const moteSizeOver = pix ? keys([0, 0.5], [0.18, 1], [0.75, 0.75], [1, 0]) : keys([0, 0.3], [0.18, 1], [0.8, 0.65], [1, 0.15]);
  fx.sprites({
    name: 'motes',
    at: 0.44,
    sprite: 'mote',
    count: moteCount,
    emit: 0.14,
    life: [0.28, 0.46],
    from: { shape: 'line', from: [-meterW * 0.75, meterH * 0.58], to: [meterW * 0.85, meterH * 0.58] },
    dir: UP,
    spread: 1.1,
    speed: calm ? [0.25, 0.55] : [0.45, 0.95],
    gravity: -1.35,
    drag: 1.5,
    wobble: { amp: 0.06, freq: 1.4 },
    size: [0.065, 0.11],
    sizeOver: moteSizeOver,
    alphaOver: pix ? undefined : fade(0.12, 0.4),
    color: ['core', 'primary', 'secondary'],
    glow: 0.92,
  });

  // ---- 7. Dynamic dashboard light, subtle tactile click feel & mechanical fare chimes.
  fx.light({
    name: 'light',
    at: 0.04,
    dur: 1.05,
    color: 'primary',
    intensity: keys([0, 0.25 * catchGlow], [0.48, 1.15 * catchGlow], [0.78, 0.75 * catchGlow], [1, 0]),
    radius: meterW * 2.4,
  });

  fx.feel({ zoom: 0.04 });
  fx.sound('pop', { at: 0.08, volume: 0.42, pitch: 1.25 });
  fx.sound('coin', { at: 0.46, volume: 0.65, pitch: 1.12 });
  fx.sound('sparkle', { at: 0.52, volume: 0.36, pitch: 1.05 });
}

export default defineEffect({
  id: 'ui.taxi-meter-fare-roll',
  title: 'Taxi Meter Fare Roll',
  category: 'ui',
  kind: 'hud',
  objects: ['drums', 'bezel'],
  use: 'A mechanical cab fare display rolls its numbered drums over with a springy overshoot and warm catch glow; place over a score, toll or fare readout.',
  find: {
    en: ['taxi meter', 'fare roll', 'digit drum', 'odometer roll', 'counter click', 'score roll', 'mechanical counter', 'cab meter'],
    zh: ['计价器翻滚', '出租车计价器', '数字滚轮', '里程表跳字', '计分器翻转'],
  },
  events: ['ui.confirm', 'ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 2.0,
  extentMax: 3.4,
  elemental: true,
  source: 'taxi-meter-fare-roll/fare-digit-drum-roll',
  params: {
    digitCount: {
      default: 4,
      min: 3,
      max: 6,
      about: 'Number of mechanical numbered fare drums across the display; rounded to a whole number.',
    },
    rollSpeed: {
      default: 1.0,
      min: 0.45,
      max: 2.0,
      about: 'How fast and how many figures the rightmost fare drums spin before catching their new digit.',
    },
    drumGloss: {
      default: 1.0,
      min: 0.2,
      max: 2.0,
      about: 'Strength of the curved glass sheen and glossy highlight across the mechanical drum cylinders.',
    },
    meterScale: {
      default: 1.0,
      min: 0.55,
      max: 1.45,
      about: 'Overall size of the taxi fare meter bezel and digit drums.',
    },
    overshoot: {
      default: 1.0,
      min: 0.15,
      max: 2.0,
      about: 'How far each rolling drum overshoots past its detent before clicking back into place.',
    },
    catchGlow: {
      default: 1.0,
      min: 0.3,
      max: 2.0,
      about: 'Brightness and reach of the warm glow left on each newly caught digit and the outer click ring.',
    },
    sparks: {
      default: 14,
      min: 0,
      max: 34,
      about: 'Crisp metallic click sparks popping off the catching drums; 0 for none.',
    },
    motes: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Warm glowing motes drifting upward off the lit fare figures; 0 for none.',
    },
  },
  variants: {
    nightCab: {
      about: 'A classic midnight city cab meter: warm amber backlit digits, deep slate housing, gleaming glass and soft rising motes.',
      colors: ['#ffb32c', '#3c495c', '#ffe27a'],
      params: { digitCount: 4, drumGloss: 1.45, catchGlow: 1.5, motes: 20, sparks: 10 },
    },
    surgeTick: {
      about: 'A frantic rush-hour surge fare: six fast-spinning crimson-and-gold drums with heavy bounce overshoot and lively click sparks.',
      colors: ['#ff5436', '#5e2329', '#ffd147'],
      speed: 1.25,
      params: { digitCount: 6, rollSpeed: 1.85, overshoot: 1.85, catchGlow: 1.6, sparks: 30 },
    },
    vintageChrome: {
      about: 'A retro three-digit cream-and-teal mechanical odometer with slow heavy roll, polished glass gloss and no floating motes.',
      colors: ['#5ce0d2', '#4c5c68', '#fff2c2'],
      speed: 0.8,
      params: { digitCount: 3, rollSpeed: 0.6, drumGloss: 1.8, overshoot: 0.7, sparks: 8, motes: 0 },
    },
    neonArcade: {
      about: 'A cyber-cab digital-drum counter in electric cyan and hot magenta with five rapid drums and vivid catch glints.',
      colors: ['#38f0ff', '#4b238a', '#ff47c2'],
      params: { digitCount: 5, rollSpeed: 1.5, catchGlow: 1.75, meterScale: 1.15, sparks: 22 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
