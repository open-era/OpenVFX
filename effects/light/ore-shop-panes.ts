import { defineEffect, keys } from '../../core/index.ts';
import { shopFront, oreLight, oreBed, paneShine, facetStars } from '../../shapes/ore-shop-panes.ts';

export default defineEffect({
  id: 'light.ore-shop-panes',
  title: 'Glowing ore in shop panes',
  category: 'light',
  use: 'Centre on a mineral shop window to draw attention to luminous ore for sale behind the glass.',
  find: {
    en: ['glowing ore in shop panes', 'crystal shop window', 'luminous minerals for sale', 'gem display case', 'sparkling ore behind glass'],
    zh: ['橱窗里的发光矿石', '水晶商店橱窗', '矿石陈列柜', '玻璃后的闪光宝石'],
  },
  events: ['objective'],
  timing: 'loop', duration: 3, release: 0.6,
  extent: 2.5, extentMax: 3.1, kind: 'glow', elemental: true,
  objects: ['shop', 'ore'],
  params: {
    panes: { default: 3, min: 2, max: 4, about: 'Number of glass bays, each with a separate specimen.' },
    width: { default: 2.5, min: 1.95, max: 3.1, about: 'Half width of the display including the projecting sill.' },
    height: { default: 0.74, min: 0.5, max: 0.9, about: 'Height of the tallest crystal above its rock bed.' },
    splay: { default: 0.29, min: 0.1, max: 0.48, about: 'Outward lean of the two side crystals.' },
    spread: { default: 0.66, min: 0.4, max: 0.9, about: 'Reach of coloured light across each pane.' },
    beats: { default: 2, min: 1, max: 3, about: 'Number of light pulses in a three second cycle.' },
    glare: { default: 0.12, min: 0.05, max: 0.24, about: 'Width of the paired reflections crossing the glass.' },
    glint: { default: 0.19, min: 0.1, max: 0.28, about: 'Reach of the four rays on each polished crystal tip.' },
  },
  variants: {
    amethyst: { about: 'Two large purple specimens breathe slowly in a jeweller’s window.', colors: ['#bc7aff', '#4a2686', '#f8a1fb'], params: { panes: 2, height: 0.9, beats: 1, spread: 0.87 } },
    fireOpal: { about: 'Four squat orange clusters flicker in a wide market stall.', colors: ['#ff8c29', '#af303d', '#ffde55'], params: { width: 3, panes: 4, height: 0.55, beats: 3, splay: 0.44 } },
    mineSample: { about: 'Show the ore without the storefront or glass on an existing shelf.', parts: { shop: { off: true }, reflections: { off: true } }, params: { spread: 0.46, splay: 0.17, glint: 0.26 } },
  },
  build(fx) {
    const { panes, width, height, splay, spread, beats, glare, glint } = fx.p as Record<
      'panes' | 'width' | 'height' | 'splay' | 'spread' | 'beats' | 'glare' | 'glint', number>;
    const seed = fx.rand.next();
    const n = Math.round(panes);
    const k = Math.sqrt(fx.intensity);
    const size: [number, number] = [width * k, 2.45 * k];
    const close = { size: keys([0, 1], [0.14, 0.96], [0.62, 0], [1, 0]) };
    const lit = fx.look.solid > 0 ? 0 : 1;
    const cycle = (u: number) => u * (fx.reduced ? 1 : Math.round(beats)) + seed;
    const shared = { panes: n, seed, height, cycle, motion: fx.reduced ? 0.18 : 1 };
    fx.shape(shopFront, {
      name: 'shop', size, close, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { panes: n },
    });
    fx.shape(oreLight, {
      name: 'radiance', size, close, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.42 * lit,
      p: { ...shared, spread },
    });
    fx.shape(oreBed, {
      name: 'ore', size, close, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.08 * lit,
      p: { ...shared, splay },
    });
    fx.shape(paneShine, {
      name: 'reflections', size, close, color: 'accent', color2: 'primary', color3: 'core', glow: 0.24 * lit,
      p: { panes: n, glare, drift: u => (fx.reduced ? 0.04 : 0.49) * Math.sin(6.2831853 * (u + seed)) },
    });
    fx.shape(facetStars, {
      name: 'glints', size, close, color: 'core', color2: 'accent', color3: 'primary', glow: 0.64 * lit,
      p: { ...shared, glint },
    });
    fx.sound('sparkle', { volume: 0.16, pitch: 0.86 });
  },
});
