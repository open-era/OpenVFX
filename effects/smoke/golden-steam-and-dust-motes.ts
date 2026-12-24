import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { RibbonSpec, Vec2 } from '../../core/types.ts';

const period = 4;
const close = { size: keys([0, 1], [0.42, 0]), alpha: keys([0, 1], [0.43, 1], [0.45, 0]) };

// A broad fold travels up the column. The higher, finer folds catch up to it and peel away.
function fold(height: number, curl: number, offset: number, phase: number, motion: number) {
  return (s: number, u: number): Vec2 => {
    const t = TAU * u;
    const wave = 7.5 * s + 2.8 * s * s + phase - motion * t;
    const reach = curl * (0.12 + 0.88 * s) * (1 - 0.24 * s ** 4);
    const drift = Math.sin(4.6 * s + phase * 0.4 - motion * t) * 0.24;
    return [offset * (0.55 + s) + reach * (Math.sin(wave) + drift),
      height * s + 0.12 * reach * Math.cos(wave)];
  };
}

function veil(width: number, phase: number): Pick<RibbonSpec, 'width' | 'taper' | 'segments' | 'close'> {
  return {
    width, segments: 56, close,
    taper: s => Math.sin(Math.PI * s) ** 0.76 * (0.78 + 0.22 * Math.cos(12 * s + phase)),
  };
}

export default defineEffect({
  id: 'smoke.golden-steam-and-dust-motes',
  title: 'Golden steam and dust motes',
  category: 'smoke',
  use: 'Place at the source of warm air to send up golden steam among slowly drifting specks of sunlit dust.',
  find: {
    en: ['golden steam and dust motes', 'sunlit vapor', 'golden wisps', 'warm mist with dust', 'curling steam', 'floating gold dust', 'backlit vapour'],
    zh: ['金色蒸汽和浮尘', '阳光下的尘埃', '金色热气', '袅袅蒸汽', '金色薄雾', '漂浮的金粉'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: period, attack: 0.26, release: 0.85,
  center: [0, 1.42], extent: 1.98, extentMax: 2.75,
  kind: 'vapour', objects: [],
  params: {
    height: { default: 2.9, min: 2, max: 3.85, about: 'Height of the longest wisp above the source.' },
    curl: { default: 0.53, min: 0.22, max: 0.88, about: 'Sideways reach of the curling steam.' },
    width: { default: 0.29, min: 0.15, max: 0.48, about: 'Thickness of the folds of steam.' },
    rise: { default: 1.2, min: 0.55, max: 1.75, about: 'Buoyancy of the small clouds rising between the folds.' },
    dustRate: { default: 21, min: 8, max: 38, about: 'Number of sunlit dust grains entering the air per second.' },
    spread: { default: 3, min: 1.65, max: 4.1, about: 'Width of the patch of air carrying the dust.' },
    grain: { default: 0.076, min: 0.048, max: 0.115, about: 'Size of the nearest flecks of dust.' },
  },
  variants: {
    incense: {
      about: 'A thin, slow strand of amber steam for a quiet shrine.',
      params: { curl: 0.28, width: 0.16, height: 3.7, dustRate: 10, spread: 1.85 }, speed: 0.72,
    },
    pollen: {
      about: 'Broad low curls carry a thick drift of large pollen grains in afternoon light.',
      params: { height: 2.15, curl: 0.77, width: 0.4, dustRate: 36, spread: 3.8, grain: 0.103 },
      colors: ['#ffb335', '#dd6027', '#ffe473', '#fff7c8'],
    },
    moonlit: {
      about: 'Blue silver mist and fine glistening dust above a cool spring at night.',
      colors: ['#76caff', '#7170d8', '#99f4eb', '#edfaff'], speed: 0.84,
      params: { width: 0.43, rise: 0.7, grain: 0.058, spread: 3.7 },
    },
    sunbeams: {
      about: 'Tall pale-gold shafts of sunlight cut down through slow drifting grill smoke.',
      colors: ['#ffe6a3', '#d08a3e', '#fff7d6', '#ffffff'],
      speed: 0.6, wind: 0.6, glow: 1.15,
      params: { height: 3.85, curl: 0.22, width: 0.4, rise: 1.75, dustRate: 10, spread: 3.8, grain: 0.06 },
      parts: {
        mist: { colors: ['#c2baac', '#7a746a'], size: 1.5, density: 2.1, glow: 0.5 },
        farDust: { colors: ['#c4bcae'], density: 0.7 },
        motes: { size: 0.75, density: 0.9 },
      },
    },
    emberGravel: {
      about: 'Low ember-lit steam curls over a hot bed of glowing gravel and bright specks of ember.',
      colors: ['#ff7f1f', '#a8320c', '#ffc94f', '#fff0c4'],
      speed: 0.8, glow: 1.25, wind: 0.35,
      params: { height: 2.05, curl: 0.86, width: 0.46, rise: 0.72, dustRate: 34, spread: 1.68, grain: 0.112 },
      parts: {
        mist: { colors: ['#ff9a42', '#b84414'], size: 1.25, density: 1.35, glow: 0.5 },
        farDust: { colors: ['#ff8c2c'], density: 1.2, glow: 0.45 },
        motes: { colors: ['#ffb84d', '#ff6a1a', '#ffe9a8'], size: 1.25, density: 1.2, glow: 0.95 },
      },
    },
    thickSteam: {
      about: 'A low, thick bank of pale steam that curls in dense rolls around a crib.',
      colors: ['#f4ebd9', '#7d766b', '#fffbf0', '#ffffff'],
      speed: 0.58, wind: 0.1, glow: 1.05, density: 1.25,
      params: { height: 2, curl: 0.88, width: 0.48, rise: 0.55, dustRate: 12, spread: 3, grain: 0.052 },
      parts: {
        mist: { colors: ['#f7f1e4', '#968d7c'], size: 2, density: 2 },
        farDust: { colors: ['#e9e0cd'], size: 0.8, density: 0.4 },
        motes: { colors: ['#fff7e8', '#ffffff', '#fff0d4'], size: 0.75, density: 0.45 },
        steam: { size: 1.12, opacity: 0.78 },
        folds: { size: 1.12, opacity: 0.82 },
      },
    },
  },
  build(fx) {
    const { height, curl, width, rise, dustRate, spread, grain } = fx.p as Record<'height' | 'curl' | 'width' | 'rise' | 'dustRate' | 'spread' | 'grain', number>;
    const soft = fx.look.edge > 0.2;
    const phase = fx.rand.angle();
    const strength = Math.sqrt(fx.intensity);
    const size = grain * (soft ? 1.6 : 0.66);
    const gold = fx.recoloured('steam') ? 'primary' : 'gold';
    const shade = fx.recoloured('steam') ? 'secondary' : 'gold';
    const gleam = fx.recoloured('folds') ? 'accent' : 'gold';
    const air = { shape: 'box' as const, w: spread, h: height * 0.8, at: [0, height * 0.44] as Vec2 };
    const dustClose = soft ? { size: keys([0, 1], [0.56, 0]), alpha: keys([0, 1], [0.6, 0]) } : close;
    fx.sprites({
      name: 'farDust', sprite: 'mote', from: air, rate: dustRate * 0.65 * fx.intensity, life: [2.4, period],
      speed: [0.02, 0.11], drag: 1.3, gravity: 0.055, wobble: { amp: 0.11, freq: 0.42 },
      size: [0.36 * size, 0.78 * size], sizeOver: fade(0.22, 0.29), alpha: soft ? 0.74 : 1,
      color: fx.recoloured('farDust') ? 'secondary' : 'gold', glow: soft ? 0.4 : 0, close: dustClose,
    });
    fx.sprites({
      name: 'mist', sprite: 'puff', rate: 10 * fx.intensity, life: [1.4, 2],
      from: { shape: 'line', from: [-0.24, 0.08], to: [0.24, 0.08] },
      gravity: -rise, drag: 0.65, speed: [0.03, 0.21], wobble: { amp: curl * 0.44, freq: 0.72 },
      size: [width * (soft ? 1.05 : 0.52), width * (soft ? 1.86 : 1.19)],
      sizeOver: keys([0, 0], [0.33, 0.8], [0.66, 1], [1, 0]),
      color: fx.recoloured('mist') ? ['primary', 'secondary'] : ['gold', 'gold'],
      alpha: soft ? 0.33 : 0.13, alphaOver: fade(0.2, 0.48), glow: soft ? 0.32 : 0, close,
    });
    if (soft) {
      fx.ribbon({
        name: 'steam', path: fold(height, curl, -0.16, phase, 1), ...veil(width * 3.4 * strength, phase + 0.8),
        color: [gold, shade, gold], alpha: 0.22, glow: 0.42,
      });
    }
    fx.ribbon({
      name: 'steam', path: fold(height, curl, -0.16, phase, 1), ...veil(width * strength, phase),
      color: [gold, 'core', shade, gold], alpha: soft ? 0.61 : 1, glow: soft ? 0.38 : 0,
    });
    fx.ribbon({
      name: 'steam', path: fold(height * 0.8, curl * 0.74, 0.26, phase + 1.4, 1), ...veil(width * 0.74 * strength, phase + 2),
      color: [shade, gold, shade], alpha: soft ? 0.5 : 1, glow: soft ? 0.28 : 0,
    });
    fx.ribbon({
      name: 'folds', path: fold(height * 0.96, curl * 1.08, -0.095, phase + 0.24, 1), ...veil(width * (soft ? 0.72 : 0.41) * strength, phase + 3),
      color: [gleam, 'core', gleam], alpha: soft ? 0.57 : 1, glow: soft ? 0.52 : 0,
    });
    fx.sprites({
      name: 'motes', sprite: 'mote', from: air, rate: dustRate * 0.35 * fx.intensity, life: [2.2, period],
      speed: [0.03, 0.14], drag: 1.2, gravity: -0.14, wobble: { amp: 0.16, freq: 0.54 },
      size: [0.64 * size, 1.02 * size], sizeOver: fade(0.19, 0.32),
      color: fx.recoloured('motes') ? ['accent', 'primary', 'accent'] : ['gold', 'core', 'gold'],
      glow: soft ? 0.76 : 0, close: dustClose,
    });
    fx.sound('whoosh', { volume: 0.12, pitch: 0.86 });
  },
  reduced(fx) {
    const { height, curl, width, dustRate, spread, grain } = fx.p as Record<'height' | 'curl' | 'width' | 'dustRate' | 'spread' | 'grain', number>;
    const phase = fx.rand.angle();
    const tone = fx.recoloured('steam') ? 'primary' : 'gold';
    fx.ribbon({ name: 'steam', path: fold(height, curl, -0.12, phase, 0), ...veil(width, phase),
      color: [tone, 'core', tone], alpha: fx.look.solid ? 1 : 0.62 });
    fx.ribbon({ name: 'folds', path: fold(height * 0.79, curl * 0.76, 0.22, phase + 1.5, 0), ...veil(width * 0.62, phase + 2),
      color: fx.recoloured('folds') ? ['secondary', 'accent'] : ['gold', 'core', 'gold'], alpha: fx.look.solid ? 1 : 0.65 });
    fx.sprites({ name: 'motes', sprite: 'mote', from: { shape: 'box', w: spread, h: height * 0.78, at: [0, height * 0.49] },
      rate: dustRate * fx.intensity, life: period, gravity: -0.016, size: [grain * 0.6, grain * 1.23],
      sizeOver: fade(0.28, 0.38), color: fx.recoloured('motes') ? 'accent' : 'gold', close });
    fx.sound('whoosh', { volume: 0.12, pitch: 0.86 });
  },
});
