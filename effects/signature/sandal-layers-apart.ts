import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, ShapeDef, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { sandalFootbed, sandalMidsole, sandalOutsole, sandalStraps } from '../../shapes/sandal-layers.ts';

type Params = 'spread' | 'length' | 'bob' | 'tilt' | 'lugs' | 'strapWidth' | 'sparkles' | 'sparkleSize' | 'aura';

const DURATION = 3;
/** Seconds to pop into the assembled sandal. */
const T_POP = 0.09;
/** Explosion starts and lasts: first layer starts at T_EX0, each a beat later, for T_EX_DUR. */
const T_EX0 = 0.14;
const T_EX_DUR = 1.18;
/** Rejoin window and the shrink-out that ends the play. */
const T_REJOIN_START = 2.1;
const T_REJOIN_END = 2.56;
const T_CLOSE_START = 2.56;
const T_CLOSE_END = 2.8;
/** Layer sizes at length 1: all sole layers share one quad aspect so their shaders draw the same silhouette. */
const BASE_HALF_W = 2.24;
const SOLE_HALF_H = 0.46;
const STRAP_HALF_H = 0.8;
/** Assembled layer heights and the extra gap each one floats by at spread 1. */
const Y_SOLE = -0.34;
const Y_MID = -0.08;
const Y_BED = 0.12;
const Y_STRAPS = 0.75;
const GAP_SOLE = -0.72;
const GAP_MID = -0.18;
const GAP_BED = 0.3;
const GAP_STRAPS = 0.8;
const DELAY_SOLE = 0.13;
const DELAY_MID = 0.09;
const DELAY_BED = 0.05;
const DELAY_STRAPS = 0;
const ROCK_SOLE = 0.55;
const ROCK_MID = -0.4;
const ROCK_BED = 0.35;
const ROCK_STRAPS = -0.65;

/** Shared builder for normal and reduced motion: calm keeps the layers apart but drops overshoot, bobbing and tilt. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { spread, length, bob, tilt, lugs, strapWidth, sparkles, sparkleSize, aura } = fx.p as Record<Params, number>;
  const DUR = fx.duration;
  const len = length;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const seed = fx.rand.angle();
  const pix = fx.look.theme.pixel > 0;

  const eff = (u: number, delay: number): number => {
    const x = clamp01((u * DUR - T_EX0 - delay) / T_EX_DUR);
    return calm ? ease.outCubic(x) : ease.outBack(x) * 0.86 + ease.outCubic(x) * 0.14;
  };
  const apart = (u: number, delay: number): number => {
    const time = u * DUR;
    if (time <= T_REJOIN_START) return eff(u, delay);
    const r = clamp01((time - T_REJOIN_START) / (T_REJOIN_END - T_REJOIN_START));
    const held = eff(T_REJOIN_START / DUR, delay);
    return held * (1 - ease.inOut(r));
  };
  const popScale = (u: number): number => {
    const p = clamp01((u * DUR) / T_POP);
    return 0.6 + 0.4 * (calm ? ease.outCubic(p) : ease.outBack(p));
  };
  const closeScale = (u: number): number => {
    const time = u * DUR;
    if (time < T_CLOSE_START) return 1;
    if (time < T_CLOSE_END) return 1 - ease.inCubic((time - T_CLOSE_START) / (T_CLOSE_END - T_CLOSE_START));
    return 0;
  };
  const sizeScale = (u: number): number => closeScale(u) * popScale(u);
  const place = (u: number, baseY: number, gapY: number, delay: number, ph: number): Vec2 => {
    const time = u * DUR;
    const e = apart(u, delay);
    const bobY = calm ? 0 : bob * Math.sin(TAU * 0.9 * time + ph) * e;
    const swayX = calm ? 0 : bob * 0.35 * Math.sin(TAU * 0.6 * time + ph * 1.31 + 0.5) * e;
    return [swayX, (baseY + gapY * spread * e) * len + bobY];
  };
  const rock = (u: number, delay: number, factor: number, ph: number): number => {
    if (calm) return 0;
    const e = apart(u, delay);
    return tilt * factor * e * Math.sin(TAU * 0.55 * u * DUR + ph + 1.2);
  };

  // ---- aura: a soft pool and pulse ring as the layers unlock, then a quick ring as they click back together.
  if (soft) {
    fx.shape(glow, {
      name: 'aura', at: 0.03, dur: DUR - 0.25, pos: [0, 0.28],
      size: (u) => aura * 2.0 * (0.9 + 0.1 * u),
      color: 'secondary', color2: 'accent',
      alpha: keys([0, 0], [0.16, 0.34], [0.7, 0.34], [0.94, 0], [1, 0]),
      glow: 0.4,
    });
  }
  fx.shape(ring, {
    name: 'aura', at: 0.1, dur: 1.25, pos: [0, 0.26], size: aura * 2.05,
    color: 'accent', color2: 'core', glow: soft ? 0.75 : 0,
    p: {
      radius: ramp(0.14, 0.88, ease.outCubic),
      width: pix ? keys([0, 0], [0.12, 0.14], [0.72, 0.07], [1, 0]) : keys([0, 0], [0.12, 0.05], [0.72, 0.022], [1, 0]),
    },
  });
  fx.shape(ring, {
    name: 'aura', at: 2.36, dur: 0.38, pos: [0, 0.26], size: aura * 1.5,
    color: 'core', color2: 'accent', glow: soft ? 0.8 : 0,
    p: {
      radius: ramp(0.12, 0.72, ease.outCubic),
      width: pix ? keys([0, 0], [0.15, 0.14], [0.72, 0.065], [1, 0]) : keys([0, 0], [0.15, 0.055], [0.72, 0.022], [1, 0]),
    },
  });

  // ---- the sandal layers: outsole, midsole, footbed and straps each float up or down into an exploded stack.
  const drawLayer = (
    def: ShapeDef, name: string, baseY: number, gapY: number, delay: number, factor: number,
    ph: number, halfH: number, cols: readonly [Role, Role, Role], p: Record<string, number>,
  ): void => {
    fx.shape(def, {
      name, dur: DUR,
      pos: (u): Vec2 => place(u, baseY, gapY, delay, ph),
      size: [(u) => BASE_HALF_W * len * sizeScale(u), (u) => halfH * len * sizeScale(u)],
      rot: (u) => rock(u, delay, factor, ph),
      color: cols[0], color2: cols[1], color3: cols[2],
      glow: soft ? 0.55 : 0,
      p,
    });
  };
  const ph0 = seed;
  const ph1 = seed + 1.93;
  const ph2 = seed + 3.86;
  const ph3 = seed + 5.79;
  drawLayer(sandalOutsole, 'sole', Y_SOLE, GAP_SOLE, DELAY_SOLE, ROCK_SOLE, ph0, SOLE_HALF_H,
    ['secondary', 'primary', 'core'], { lift: 0.3, lugs });
  drawLayer(sandalMidsole, 'midsole', Y_MID, GAP_MID, DELAY_MID, ROCK_MID, ph1, SOLE_HALF_H,
    ['primary', 'accent', 'core'], { lift: 0.3, wave: 1 });
  drawLayer(sandalFootbed, 'footbed', Y_BED, GAP_BED, DELAY_BED, ROCK_BED, ph2, SOLE_HALF_H,
    ['accent', 'primary', 'core'], { lift: 0.22 });
  drawLayer(sandalStraps, 'straps', Y_STRAPS, GAP_STRAPS, DELAY_STRAPS, ROCK_STRAPS, ph3, STRAP_HALF_H,
    ['primary', 'core', 'accent'], { width: strapWidth * 0.23 });

  // ---- sparkles: glints that lift off the floating gaps, then a small pop as the layers settle back together.
  const sz = sparkleSize * k * (pix ? 1.5 : 1);
  const sizeOver = keys([0, 0], [0.2, 1], [0.7, 0.9], [1, 0]);
  const firstCount = Math.round(sparkles * fx.intensity * (pix ? 0.6 : 1));
  if (firstCount > 0) {
    fx.sprites({
      name: 'sparkles', at: 0.92, sprite: pix ? 'mote' : 'flare', count: firstCount, emit: 0.5,
      from: { shape: 'box', w: 2.2 * len, h: 2.3 * len * Math.sqrt(spread), at: [0, 0.25 * len] },
      speed: calm ? [0.08, 0.25] : [0.16, 0.55],
      gravity: calm ? -0.4 : -1.1, drag: 1.4,
      life: [0.35, 0.7],
      size: [sz * 0.7, sz * 1.25],
      sizeOver,
      alphaOver: flat ? undefined : fade(0.12, 0.4),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.9 : 0,
    });
  }
  const popCount = Math.round(sparkles * 0.35 * fx.intensity * (pix ? 0.6 : 1));
  if (popCount > 0) {
    fx.sprites({
      name: 'sparkles', at: 2.46, sprite: pix ? 'mote' : 'flare', count: popCount, emit: 0.1,
      from: { shape: 'box', w: 2.0 * len, h: 0.9 * len * Math.sqrt(spread), at: [0, 0.1 * len] },
      speed: calm ? [0.1, 0.25] : [0.25, 0.7],
      gravity: calm ? -0.3 : -0.8, drag: 1.6,
      life: [0.18, 0.36],
      size: [sz * 0.55, sz * 1.0],
      sizeOver,
      alphaOver: flat ? undefined : fade(0.12, 0.4),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.9 : 0,
    });
  }

  // ---- sound and a tiny nudge as the layers click back home.
  fx.sound('whoosh', { at: 0.06, pitch: 0.95, volume: 0.42 });
  fx.sound('rise', { at: 0.55, pitch: 1.02, volume: 0.34 });
  fx.sound('sparkle', { at: 1.0, pitch: 1.15, volume: 0.36 });
  fx.sound('pop', { at: 2.5, pitch: 1.12, volume: 0.42 });
  if (!calm) fx.feel({ at: 2.54, shake: 0.06, zoom: 0.01 });
}

export default defineEffect({
  id: 'signature.sandal-layers-apart',
  title: 'Sandal layers apart',
  category: 'signature',
  use: 'An item-inspection or crafting showcase: a sandal splits into its outsole, midsole, footbed and straps, floats apart as an exploded view with glints, then clicks back together.',
  find: {
    en: ['sandal layers float apart', 'sandal layers', 'floating sandal layers', 'exploded sandal view', 'sandal parts separated', 'footwear exploded diagram', 'shoe layers apart'],
    zh: ['凉鞋分层悬浮', '凉鞋部件漂浮分开', '凉鞋结构拆解', '凉鞋爆炸图'],
  },
  events: ['pickup.item', 'ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  extentMax: 2.9,
  center: [0, 0.28],
  elemental: true,
  kind: 'hud',
  objects: ['sole', 'midsole', 'footbed', 'straps'],
  params: {
    spread: { default: 1, min: 0.45, max: 1.3, about: 'How far the layers float apart, as a multiple of the usual gaps.' },
    length: { default: 1, min: 0.8, max: 1.2, about: 'Length of the sandal as a multiple of the usual size; every layer scales with it.' },
    bob: { default: 0.06, min: 0, max: 0.13, about: 'Height in units each separated layer bobs up and down; 0 holds them perfectly still.' },
    tilt: { default: 0.1, min: 0, max: 0.2, about: 'How far in radians each layer rocks while it floats; 0 keeps them level.' },
    lugs: { default: 7, min: 3, max: 11, about: 'Tread lugs cut along the bottom of the outsole; rounded to a whole number.' },
    strapWidth: { default: 1, min: 0.6, max: 1.4, about: 'Thickness of both sandal straps as a multiple of the usual width.' },
    sparkles: { default: 16, min: 0, max: 32, about: 'Twinkling sparkles that lift off the floating layers; 0 for none.' },
    sparkleSize: { default: 0.12, min: 0.07, max: 0.18, about: 'Half-width in units of each sparkle.' },
    aura: { default: 1, min: 0.7, max: 1.4, about: 'Size of the soft glow and pulse rings around the floating sandal.' },
  },
  variants: {
    wideSpread: {
      about: 'A wide exploded view: the layers float far apart with a long slow hover and broad rocking.',
      params: { spread: 1.3, tilt: 0.2, bob: 0.12, sparkles: 20 },
      speed: 0.85,
    },
    compact: {
      about: 'A tight snappy close-up: the layers barely part, settle quickly and show only a few sparkles.',
      params: { spread: 0.45, bob: 0.02, tilt: 0.03, sparkles: 5, sparkleSize: 0.07 },
      speed: 1.25,
    },
    sunset: {
      about: 'A warm sunset colourway with broad straps, deep tread grooves and a large glinting aura.',
      colors: ['#ffb347', '#ff5e3a', '#ffe680'],
      params: { strapWidth: 1.35, lugs: 10, aura: 1.3, sparkleSize: 0.12, tilt: 0.16 },
    },
    frost: {
      about: 'An icy blue colourway with slim straps, fewer glints and thick layers pulled close.',
      colors: ['#c9f4ff', '#2b6fd6', '#9fffe0'],
      params: { strapWidth: 0.65, lugs: 4, spread: 0.75, sparkles: 10, aura: 0.85 },
      speed: 0.9,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
