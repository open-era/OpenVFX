import { defineEffect, keys } from '../../core/index.ts';
import { flaskAura, wrappedFlask } from '../../shapes/cloth-wrapped-bottle.ts';

type Controls = 'breadth' | 'height' | 'folds' | 'slant' | 'gap' | 'radius' | 'transmission' | 'rise';

export default defineEffect({
  id: 'light.cloth-wrapped-bottle', title: 'Cloth-wrapped bottle glow', category: 'light',
  use: 'Centre on a hidden potion or quest item to show a soft light breathing through the folds of its wrapping.',
  find: {
    en: ['cloth wrapped bottle soft glow', 'light seeping through linen folds', 'wrapped potion flask', 'glowing bandaged bottle', 'covered glass vial'],
    zh: ['布包瓶子透出柔光', '布条缠绕的发光药瓶', '布褶间透光', '裹布玻璃瓶'],
  },
  events: ['pickup.item'], kind: 'glow', objects: ['bottle', 'linen'], elemental: true,
  timing: 'sustained', duration: 3, attack: 0.24, release: 0.68,
  extent: 1.82, extentMax: 2.28,
  params: {
    breadth: { default: 1.31, min: 0.92, max: 1.64, about: 'Width scale of the bottle and the cloth wound around it.' },
    height: { default: 1.57, min: 1.25, max: 1.93, about: 'Height scale from the glass foot to the stopper.' },
    folds: { default: 4.4, min: 2.8, max: 6, about: 'Number of turns of linen per unit of bottle height.' },
    slant: { default: 0.23, min: 0.08, max: 0.39, about: 'Steepness of the bias where the last flap crosses the winding.' },
    gap: { default: 0.039, min: 0.018, max: 0.065, about: 'Opening between neighbouring turns where light escapes.' },
    radius: { default: 1.8, min: 1.34, max: 2.26, about: 'Reach of the soft pool around the wrapped belly.' },
    transmission: { default: 0.91, min: 0.58, max: 1.25, about: 'Strength of the light passing through the weave.' },
    rise: { default: 0.39, min: 0.23, max: 0.71, about: 'Share of each breath spent building to peak brightness.' },
  },
  variants: {
    elixir: { about: 'A slender emerald vial in tight windings marks a rare ingredient.',
      colors: ['#32c898', '#193755', '#f1ff99'], params: { breadth: 0.96, height: 1.85, folds: 5.8, gap: 0.026 } },
    hearth: { about: 'A squat flask spills amber light through broad diagonal folds.',
      colors: ['#f28347', '#562544', '#ffd773'], params: { breadth: 1.6, height: 1.28, slant: 0.37, folds: 3.2, gap: 0.063 } },
    moonlit: { about: 'A slow silver-blue pulse spreads beyond a loosely wrapped bottle.',
      colors: ['#809cff', '#45287a', '#a4feff'], speed: 0.68, params: { radius: 2.23, transmission: 1.18, rise: 0.64, slant: 0.11 } },
    candlelight: { about: 'Warm candle-gold light gutters and flickers quickly through the seams of a bare glass bottle.',
      colors: ['#ffb43c', '#4b2614', '#fff0b5'], speed: 1.8,
      parts: { linen: { off: true }, seams: { speed: 3.6 }, halo: { speed: 2.8 } },
      params: { breadth: 0.98, height: 1.88, folds: 3.4, slant: 0.14, gap: 0.065, radius: 1.55, transmission: 1.25, rise: 0.24 } },
    ivoryGlint: { about: 'Loose pale linen folds part around a brief ivory glint of light.',
      colors: ['#fff2d4', '#3d2f20', '#fffdf2'], speed: 1.32,
      params: { breadth: 1.24, height: 1.68, folds: 2.8, slant: 0.38, gap: 0.065, radius: 1.74, transmission: 1.25, rise: 0.23 } },
  },
  build(fx) {
    const { breadth, height, folds, slant, gap, radius, transmission, rise } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const size = [breadth * k, height * k] as const;
    const offset = fx.rand.range(-2.5, 2.5);
    const source = fx.rand.range(-0.09, 0.09);
    const focus = (u: number) => source + (fx.reduced ? 0 : 0.115 * Math.sin(2 * Math.PI * u + offset));
    const pulse = (u: number) => {
      const t = u < rise ? u / rise : (1 - u) / (1 - rise);
      return 0.73 - (fx.reduced ? 0.07 : 0.27) * Math.cos(Math.PI * t);
    };
    const close = { size: keys([0, 1], [0.16, 0.94], [0.59, 0.26], [0.83, 0], [1, 0]) };
    const p = { folds, slant, gap, offset, pulse, focus, transmission };
    fx.shape(flaskAura, {
      name: 'halo', size: radius * k, color: 'primary', color2: 'secondary', glow: 0.52,
      p: { pulse, focus, transmission }, close,
    });
    fx.shape(wrappedFlask, {
      name: 'bottle', size, color: 'primary', color2: 'secondary', color3: 'core', close, p: { layer: 0 },
    });
    fx.shape(wrappedFlask, {
      name: 'linen', size, color: 'secondary', color2: 'primary', color3: 'accent', close, p: { ...p, layer: 1 },
    });
    fx.shape(wrappedFlask, {
      name: 'seams', size, color: 'primary', color2: 'accent', color3: 'core', glow: 0.56, close, p: { ...p, layer: 2 },
    });
    fx.sound('whoosh', { volume: 0.04, pitch: 0.74, loop: true });
  },
});
