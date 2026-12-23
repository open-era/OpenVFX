import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { pyramidCandles, pyramidFan, pyramidFigures, pyramidFrame } from '../../shapes/ambient-pyramid.ts';

type Params = 'blades' | 'spin' | 'candles' | 'candleHeight' | 'figures' | 'slide' | 'size' | 'heat' | 'bladeWidth' | 'flicker';

const UP = Math.PI / 2;
const TAU = Math.PI * 2;
/** One lap of the pyramid. 3 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon), so stepped themes loop exactly. */
const PERIOD = 3;
// Seconds the ending takes after stop().
const RELEASE = 0.6;
// The pyramid is 3 units tall at size 1; its quad is this half-width and half-height (units) at size 1.
const HALF_W = 1.3;
const HALF_H = 1.5;
// Where the fan sits and how large its quad is, at size 1 (units).
const FAN_Y = 2.79;
const FAN_R = 0.6;

/** The whole pyramid, shared by the full and the calm (reduced-motion) version. */
function pyramid(fx: Fx<Params>, calm: boolean): void {
  const K = fx.p.size;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const blades = Math.round(fx.p.blades);
  // Whole turns of the fan and whole laps of the figures per period, so the loop joins up. The calm version turns once.
  const spin = calm ? 1 : Math.round(fx.p.spin);
  const slide = calm ? 1 : Math.round(fx.p.slide);
  const flicker = calm ? fx.p.flicker * 0.4 : fx.p.flicker;
  // The pyramid breathes in the same moment as its light: a slow swell once a period.
  const swell = (u: number): number => Math.sin(u * TAU * 3);
  // Unrecoloured, the wood is the theme's secondary; a recolour spreads over the roles in turn (wood, vanes, figures, flames).
  const quad = { pos: [0, HALF_H * K] as [number, number], size: [HALF_W * K, HALF_H * K] as [number, number] };
  // At the end the whole frame draws shut, solid, rather than fading: a fade is a ghost in toon and a checker in pixel.
  const shut = { size: keys([0, 1], [0.6, 0.55], [1, 0]) };

  // A warm pool of light round the candles, flickering softly. Only soft themes can draw it.
  if (soft) {
    fx.shape(glow, {
      name: 'glow', pos: [0, 0.85 * K], size: [1.25 * K, 1.1 * K], color: 'primary', color2: 'core', glow: 1,
      alpha: (u) => 0.2 + 0.05 * flicker * swell(u), p: { power: 1.7 }, close: { size: keys([0, 1], [1, 0]), alpha: keys([0, 1], [0.8, 0]) },
    });
  }

  // The wooden frame.
  fx.shape(pyramidFrame, {
    name: 'frame', ...quad, color: 'secondary', color2: 'primary', alpha: 1, p: { post: 1 }, close: shut,
  });

  // The carved figures, one tier each way.
  fx.shape(pyramidFigures, {
    name: 'figures', ...quad, color: 'core', color2: 'accent', alpha: 1, p: { count: fx.p.figures, turn: slide }, close: shut,
  });

  // Candles at the foot: wax, a flame and its hot centre.
  fx.shape(pyramidCandles, {
    name: 'candles', ...quad, color: 'accent', color2: 'core', color3: 'primary', alpha: 1,
    p: { count: Math.round(fx.p.candles), height: fx.p.candleHeight, flicker }, close: shut,
  });

  // Warm air rising from the flames to the fan: buoyant motes, so the game's gravity and wind move them. The longest
  // life (1.5 s) divides the period.
  const reach = (FAN_Y - 0.4) * K;
  const v0 = 0.5 * K;
  const g = (2 * (reach - v0 * 1.5)) / (1.5 * 1.5);
  fx.sprites({
    name: 'heat', sprite: 'mote', rate: 9 * fx.p.heat * n * (0.6 + 0.4 * Math.min(1, fx.p.candles / 4)), life: [1, 1.5],
    from: { shape: 'box', w: 1.0 * K, h: 0.1 * K, at: [0, 0.45 * K] }, dir: UP, spread: 0.18, speed: [0.8 * v0, 1.2 * v0],
    gravity: -g, drag: 0.1, size: flat ? [0.03, 0.05] : [0.05, 0.09], sizeOver: pix ? keys([0, 0.4], [0.2, 1], [0.8, 0.8], [1, 0]) : keys([0, 0.4], [0.2, 1], [1, 0.25]),
    alphaOver: pix || flat ? undefined : fade(0.2, 0.5), wobble: { amp: 0.09 * K, freq: 1.3 }, color: ['core', 'primary', 'primary'], glow: 1,
    close: { size: keys([0, 1], [0.4, 0]) },
  });

  // The fan on top, turned by the rising air.
  fx.shape(pyramidFan, {
    name: 'fan', pos: [0, FAN_Y * K], size: FAN_R * K, color: 'primary', color2: 'core', color3: 'accent', alpha: 1,
    p: { blades, turn: (u) => u * spin, width: fx.p.bladeWidth, tilt: 0.62 }, close: shut,
  });

  fx.light({ name: 'light', pos: [0, 0.8 * K], color: 'primary', intensity: (u) => 0.55 + 0.1 * flicker * swell(u), radius: 3.2 * K });

  fx.sound('whoosh', { loop: true, volume: 0.12 });
}

export default defineEffect({
  id: 'ambient.german-traditions',
  title: 'Turning pyramid fan',
  category: 'ambient',
  kind: 'orbit',
  objects: ['fan', 'figures', 'frame', 'candles'],
  use: 'A wooden Christmas pyramid on a table: candle heat turns the fan on top while carved figures walk round the tiers. Place it on the table or shelf, and stop it when the scene ends.',
  find: {
    en: ['christmas pyramid', 'candle pyramid', 'turning fan', 'german christmas', 'weihnachtspyramide', 'candle carousel', 'wooden pyramid', 'christmas market', 'windmill candles'],
    zh: ['圣诞金字塔', '烛光旋转', '德国圣诞', '木质旋转烛台', '圣诞市集', '风车烛台'],
  },
  events: ['fire.burn', 'ambient.fireflies'],
  source: 'german-traditions/turning-pyramid-fan',
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.4,
  extent: 1.65,
  center: [0, 1.55],
  extentMax: 3.3,
  params: {
    blades: { default: 4, min: 3, max: 8, about: 'Blades on the fan, rounded to a whole number.' },
    spin: { default: 2, min: 1, max: 5, about: 'Turns the fan makes in each three-second loop, rounded to a whole number so the loop has no jump.' },
    candles: { default: 4, min: 2, max: 6, about: 'Candles standing at the foot, rounded to a whole number.' },
    candleHeight: { default: 1, min: 0.5, max: 1.6, about: 'Height of the candle wax, as a share of the usual height.' },
    figures: { default: 5, min: 2, max: 8, about: 'Carved figures on each tier, rounded to a whole number.' },
    slide: { default: 1, min: 1, max: 3, about: 'Laps the figures walk round their tiers in each loop, rounded to a whole number.' },
    size: { default: 1, min: 0.7, max: 1.45, about: 'Size of the whole pyramid, as a share of its usual three units tall.' },
    heat: { default: 1, min: 0, max: 3, about: 'How much warm air rises from the candles to the fan; 0 for none.' },
    bladeWidth: { default: 1, min: 0.6, max: 1.6, about: 'Width of each fan blade, from narrow vanes to broad paddles.' },
    flicker: { default: 1, min: 0, max: 2, about: 'How much the flames and the warm light flicker; 0 holds them steady.' },
  },
  variants: {
    frost: {
      about: 'A cold, snowy pyramid: ice-blue light, a slow fan and a few short candles.',
      colors: ['#8fd3ff', '#3f7fd0', '#e6f6ff', '#ffffff'], params: { spin: 1, candles: 2, candleHeight: 0.7, heat: 0.5 },
    },
    festive: {
      about: 'A red and gold market pyramid with a broad eight-bladed fan and a full ring of figures.',
      colors: ['#e5382c', '#f5b335', '#5aa84a', '#fff0c0'], params: { blades: 8, bladeWidth: 1.2, figures: 8, slide: 2 },
    },
    mini: {
      about: 'A small desk pyramid with two candles, a few figures and a quick little fan.',
      params: { size: 0.7, candles: 2, figures: 3, spin: 4, bladeWidth: 0.8 },
    },
    gale: {
      about: 'A pyramid in a hot draught: a tall flame row, lots of rising air and a fast fan.',
      params: { spin: 5, heat: 3, candles: 6, candleHeight: 1.5, flicker: 2, blades: 6 },
    },
    still: {
      about: 'A quiet pyramid: steady flames, no rising air, a slow fan and a single lap of figures.',
      params: { flicker: 0, heat: 0, spin: 1, slide: 1 }, parts: { glow: { opacity: 0.7 } },
    },
  },
  build(fx) {
    pyramid(fx, false);
  },
  // Reduced motion: the fan turns once a loop, the figures lap once and the flames barely flicker.
  reduced(fx) {
    pyramid(fx, true);
  },
});
