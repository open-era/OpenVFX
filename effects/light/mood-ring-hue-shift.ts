import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  moodCabochon,
  moodRingBand,
  moodSweepArc,
} from '../../shapes/light-mood-ring-hue-shift.ts';

type Params =
  | 'sweepSpeed'
  | 'bandWidth'
  | 'warmStart'
  | 'ringRadius'
  | 'stoneSize'
  | 'sheenStrength'
  | 'glintCount'
  | 'moteCount';

const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;
const DUR = 1.6;

/** Smooth entrance & solid exit envelope for the mood ring (0 by u = 0.89 so zero pop/ghost before DUR). */
function ringEnvelope(size: number, flat: boolean): (u: number) => number {
  return (u) => {
    if (u < 0.09) return size * (0.28 + 0.72 * ease.outBack(u / 0.09));
    if (u <= 0.72) return size;
    const x = Math.min(1, (u - 0.72) / 0.17);
    const s = 1 - ease.inOut(x);
    return flat && s < 0.15 ? 0 : size * Math.max(0, s);
  };
}

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calmMode: boolean): void {
  const radius = fx.p.ringRadius;
  const bandW = fx.p.bandWidth;
  const warmStart = fx.p.warmStart;
  const sweep = calmMode ? Math.min(fx.p.sweepSpeed, 0.65) : fx.p.sweepSpeed;
  const stoneScale = fx.p.stoneSize;
  const sheen = fx.p.sheenStrength;
  const n = fx.intensity;
  const tilt = -0.24 + (fx.rand.next() - 0.5) * 0.18;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  const env = ringEnvelope(radius, flat);
  const prog = (u: number): number => ease.inOut(u);

  // ---- 1. Bevelled mood ring band with rolling thermotropic colour gradient (`band`).
  fx.shape(moodRingBand, {
    name: 'band',
    dur: DUR,
    size: env,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.28,
    p: { bandW, prog, warmStart, sweep, sheen, tilt },
  });

  // ---- 2. Glossy domed oval cabochon stone seated atop the ring crown (`stone`).
  fx.shape(moodCabochon, {
    name: 'stone',
    dur: DUR,
    size: env,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.34,
    p: { stoneScale, prog, sweep, sheen, tilt },
  });

  // ---- 3. Rolling crescent thermal shimmer arc hugging the active hue-shift wavefront (`sweepGlow`).
  fx.shape(moodSweepArc, {
    name: 'sweepGlow',
    dur: DUR,
    size: env,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.9,
    p: { bandW, prog, warmStart, sweep, sheen, tilt },
  });

  // ---- 4. Crisp specular star glints twinkling off the warming band & cabochon (`glints`, buoyant warmth lift!).
  const glintTotal = fx.p.glintCount * n;
  if (glintTotal > 0) {
    fx.sprites({
      name: 'glints',
      at: 0.14,
      sprite: 'flare',
      count: Math.max(2, Math.round(glintTotal)),
      emit: 0.62,
      life: [0.22, 0.36],
      from: { shape: 'ring', r: radius * 0.66 },
      dir: UP,
      spread: 1.8,
      speed: calmMode ? [0.1, 0.24] : [0.22, 0.52],
      gravity: calmMode ? -0.22 : -0.6,
      drag: 1.7,
      rot: [-0.45, 0.45],
      size: [0.105, 0.17],
      sizeOver: keys([0, 0.2], [0.26, 1], [0.72, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.12, 0.35),
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
  }

  // ---- 5. Iridescent thermal motes drifting outward and gently settling (`motes`, real downward gravity!).
  const moteTotal = fx.p.moteCount * n;
  if (moteTotal > 0) {
    fx.sprites({
      name: 'motes',
      at: 0.16,
      sprite: 'mote',
      count: Math.max(2, Math.round(moteTotal)),
      emit: 0.58,
      life: [0.28, 0.44],
      from: { shape: 'ring', r: radius * 0.64 },
      dir: DOWN,
      spread: 2.6,
      speed: calmMode ? [0.18, 0.42] : [0.38, 0.92],
      gravity: 1.8,
      drag: 1.5,
      wobble: calmMode ? undefined : { amp: 0.06, freq: 1.7 },
      size: [0.065, 0.11],
      sizeOver: pix
        ? keys([0, 0.35], [0.16, 1], [0.76, 0.8], [1, 0])
        : keys([0, 0.28], [0.16, 1], [0.78, 0.82], [1, 0.14]),
      alphaOver: pix ? undefined : fade(0.12, 0.36),
      color: ['core', 'secondary', 'accent'],
      glow: 0.88,
    });
  }

  // ---- 6. Warm ambient jewellery glow pulsing gently with the hue shift (`light`).
  fx.light({
    name: 'light',
    dur: DUR,
    color: 'accent',
    intensity: keys([0, 0], [0.15, 0.75], [0.48, 1.2], [0.74, 0.65], [0.89, 0], [1, 0]),
    radius: radius * 2.5,
  });

  // ---- Sounds: shimmering jewel glint, warm harmonic swell, and crisp cool settle chime.
  fx.sound('sparkle', { at: 0.14, pitch: 1.12, volume: 0.46 });
  fx.sound('heal', { at: 0.42, pitch: 1.24, volume: 0.32 });
  fx.sound('pop', { at: 0.92, pitch: 1.38, volume: 0.24 });
}

export default defineEffect({
  id: 'light.mood-ring-hue-shift',
  title: 'Mood Ring Hue Shift',
  category: 'light',
  kind: 'sweep',
  objects: ['band', 'stone'],
  use: 'A bevelled mood ring and its domed oval cabochon slowly roll through a thermotropic colour sweep from a palm-warmed edge before settling back; play on enchantments, mood shifts or jewel pickups.',
  find: {
    en: [
      'mood ring',
      'hue shift',
      'thermotropic ring',
      'colour change ring',
      'cabochon gem',
      'jewel shimmer',
      'heat colour sweep',
      'retro jewellery',
      'ring glint',
    ],
    zh: ['心情戒指', '变色戒指', '热致变色', '宝石光泽', '色相流动', '复古首饰'],
  },
  events: ['pickup.gem', 'ui.select', 'ui.confirm'],
  timing: 'once',
  duration: DUR,
  extent: 1.95,
  extentMax: 3.1,
  elemental: true,
  source: 'mood-ring-hue-shift/thermotropic-band-sweep',
  params: {
    sweepSpeed: {
      default: 1.0,
      min: 0.45,
      max: 2.0,
      about: 'How rapidly the thermotropic colour wave rolls around the mood ring band.',
    },
    bandWidth: {
      default: 0.24,
      min: 0.12,
      max: 0.36,
      about: 'Width of the colour-shifting thermotropic inlay band around the ring.',
    },
    warmStart: {
      default: -1.1,
      min: -2.8,
      max: 0.8,
      about: 'Angle around the ring where palm warmth first blooms, in radians.',
    },
    ringRadius: {
      default: 1.55,
      min: 0.9,
      max: 2.1,
      about: 'Overall size of the mood ring and domed cabochon stone in units.',
    },
    stoneSize: {
      default: 1.0,
      min: 0.55,
      max: 1.55,
      about: 'Scale of the oval domed mood cabochon seated on the crown of the ring.',
    },
    sheenStrength: {
      default: 0.85,
      min: 0.2,
      max: 1.5,
      about: 'Brightness and weight of the rolling crescent shimmer arc and glossy metal shine.',
    },
    glintCount: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Twinkling specular star glints popping along the warming ring; 0 for none.',
    },
    moteCount: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Iridescent thermal motes drifting off the colour-shifting band; 0 for none.',
    },
  },
  variants: {
    classicThermic: {
      about: 'A classic 1970s mood-ring spectrum: rich emerald, deep indigo and warm amber rolling across a broad glossy band.',
      colors: ['#26d99a', '#2644c8', '#ffb833'],
      params: { bandWidth: 0.3, stoneSize: 1.25, sweepSpeed: 1.15 },
    },
    roseQuartz: {
      about: 'A blushing rose-gold ring: slow coral-pink to plum to champagne-gold sweep with abundant glints.',
      colors: ['#ff6b9d', '#5c246e', '#ffe08a'],
      speed: 0.8,
      params: { sweepSpeed: 0.65, sheenStrength: 1.35, glintCount: 22 },
    },
    opalPulse: {
      about: 'A brisk iridescent opal flash: rapid sweep around a slender band crowned by a large glowing cabochon.',
      colors: ['#5ce1ff', '#6a2be0', '#a8ff5a'],
      params: { sweepSpeed: 1.9, bandWidth: 0.16, stoneSize: 1.48, moteCount: 26 },
    },
    silverSignet: {
      about: 'A cool heavy sterling signet band with a modest stone, crisp shimmer and no drifting motes.',
      colors: ['#9ec8ff', '#3a5580', '#70ffd4'],
      params: { bandWidth: 0.34, stoneSize: 0.62, moteCount: 0 },
    },
    amberHeat: {
      about: 'A wave of amber heat sweeps around a broad blue ring, leaving cool blue in its wake.',
      colors: ['#1046e5', '#249eff', '#ffad12'],
      parts: { stone: { off: true } },
      params: { bandWidth: 0.36, sweepSpeed: 0.78, sheenStrength: 0.9, glintCount: 0, moteCount: 0 },
    },
    gemPulse: {
      about: 'A bright turquoise band pulses between violet and ruby inside a glossy oval gem.',
      colors: ['#38ffe4', '#250075', '#b00048'],
      parts: { band: { off: true }, light: { off: true } },
      glow: 0.55,
      params: { ringRadius: 1.9, stoneSize: 1.55, sweepSpeed: 2, sheenStrength: 0.52, glintCount: 0, moteCount: 0 },
    },
    petiteCharm: {
      about: 'A delicate compact mood ring charm with a slender band and gentle sparkle.',
      params: { ringRadius: 0.95, bandWidth: 0.18, glintCount: 8 },
    },
    prismSlide: {
      about: 'A muted indigo band alone with a bright rainbow glint sliding fast along its rim.',
      colors: ['#ffe24a', '#ff3b8d', '#45e6ff'],
      parts: {
        band: { colors: ['#5b6488', '#232a47', '#3b4b7a'] },
        sweepGlow: { colors: { core: '#fff3a0', accent: '#ff3b8d', primary: '#45e6ff' } },
        stone: { off: true },
        glints: { off: true },
        motes: { off: true },
        light: { off: true },
      },
      params: { bandWidth: 0.13, sweepSpeed: 2.0, sheenStrength: 1.15, glintCount: 0, moteCount: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
