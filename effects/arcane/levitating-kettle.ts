import { defineEffect, keys, TAU } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { enamelKettle, giltNimbus, kettleStar } from '../../shapes/levitating-kettle.ts';

export default defineEffect({
  id: 'arcane.levitating-kettle',
  title: 'Levitating kettle with a golden halo',
  category: 'arcane',
  use: 'Place at the centre of an enchanted tea kettle while it hovers over the counter, then stop when collected.',
  find: {
    en: ['levitating kettle golden halo', 'floating tea kettle', 'enchanted teapot', 'hovering kettle with a gold ring', 'magic kitchen utensil'],
    zh: ['金色光环悬浮水壶', '漂浮茶壶', '魔法烧水壶', '悬空茶壶金光圈'],
  },
  events: ['ui.target'],
  timing: 'loop', duration: 4, release: 0.5,
  extent: 1.65, extentMax: 2.06,
  kind: 'orbit', objects: ['kettle'], elemental: true,
  params: {
    kettleSize: { default: 1.12, min: 0.85, max: 1.25, about: 'Size of the enamel kettle inside the halo.' },
    arch: { default: 0.64, min: 0.52, max: 0.77, about: 'Height of the arched handle above the lid.' },
    bob: { default: 0.14, min: 0.04, max: 0.21, about: 'Distance the kettle floats above and below its centre.' },
    sway: { default: 0.085, min: 0.02, max: 0.2, about: 'Angle in radians that the kettle rocks to either side.' },
    radius: { default: 1.23, min: 1.1, max: 1.53, about: 'Radius of the golden halo.' },
    band: { default: 0.049, min: 0.026, max: 0.082, about: 'Weight of the gold band relative to the halo.' },
    count: { default: 5, min: 3, max: 8, about: 'Number of star glints circling the kettle.' },
    glint: { default: 0.215, min: 0.12, max: 0.28, about: 'Length of each star at its brightest point.' },
  },
  variants: {
    moonTea: { about: 'A slender silver halo surrounds a sleepy blue kettle.', colors: ['#c6efff', '#333788', '#77badf', '#f9ffff'], speed: 0.7, params: { count: 3, band: 0.03, sway: 0.03, arch: 0.75 } },
    festival: { about: 'A bright red kettle rocks briskly within a thick crown of golden stars.', parts: { kettle: { colors: ['#ff5637', '#871c41', '#ffda53'] } }, params: { sway: 0.19, count: 8, glint: 0.22, band: 0.074 }, speed: 1.2 },
    tinyBrew: { about: 'A small jade pot floats in an oversized ring for a potion ingredient.', scale: 0.78, colors: ['#46efa1', '#134d60', '#c8ed6a'], params: { kettleSize: 0.88, radius: 1.44, bob: 0.2, arch: 0.56, count: 4 } },
  },
  build(fx) {
    const { kettleSize, arch, bob, sway, radius, band, count, glint } = fx.p as Record<
      'kettleSize' | 'arch' | 'bob' | 'sway' | 'radius' | 'band' | 'count' | 'glint', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, TAU);
    const offset = fx.rand.range(0, TAU);
    const calm = fx.reduced ? 0.14 : 1;
    const rise = (u: number) => calm * Math.sin(2 * TAU * u + phase);
    const rock = (u: number) => calm * Math.cos(TAU * u + phase);
    const turn = (u: number) => offset + (fx.reduced ? 0.055 * Math.sin(TAU * u) : TAU * u);
    const close = { size: keys([0, 1], [0.14, 1.02], [0.54, 0], [1, 0]) };
    const settle = { size: keys([0, 1], [0.21, 0], [1, 0]) };
    const n = Math.round(count);
    fx.shape(disc, {
      name: 'pool', pos: [0, -1.04 * k], size: [u => k * kettleSize * (0.83 - 0.16 * rise(u)), 0.126 * k],
      color: 'secondary', color2: 'accent', glow: 0.19, p: { radius: 0.64, hole: -0.1 }, close: settle,
    });
    fx.shape(giltNimbus, {
      name: 'halo', size: radius * k / 0.76, color: 'gold', color2: 'core', glow: 0.62,
      p: { turn, band, chase: n }, close,
    });
    for (let i = 0; i < n; i++) {
      const angle = (u: number) => TAU * i / n - turn(u);
      const blink = fx.rand.range(0, TAU);
      const flare = (u: number) => 0.78 + calm * 0.28 * Math.sin(3 * TAU * u + blink);
      fx.shape(kettleStar, {
        name: 'stars', size: u => glint * k * flare(u), glow: 0.82, color: 'gold', color2: 'core',
        pos: u => [k * radius * Math.cos(angle(u)), k * radius * Math.sin(angle(u))],
        rot: u => 0.23 * rock(u), close: settle,
      });
    }
    fx.shape(enamelKettle, {
      name: 'kettle', size: k * kettleSize, pos: u => [0, k * bob * rise(u)], rot: u => sway * rock(u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { arch, shine: rock }, close,
    });
    fx.sound('sparkle', { volume: 0.32, pitch: 1.12 });
  },
});
