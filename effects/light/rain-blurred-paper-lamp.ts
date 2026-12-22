import { defineEffect, keys } from '../../core/index.ts';
import { lampBeads, paperLantern, rainyBloom, rainOnGlass } from '../../shapes/rain-blurred-paper-lamp.ts';

export default defineEffect({
  id: 'light.rain-blurred-paper-lamp',
  title: 'Rain-blurred paper lamp',
  category: 'light',
  use: 'Place at the centre of a hanging paper lantern seen through a rain-streaked window.',
  find: {
    en: ['raindrops blurring paper lamp glow', 'lantern through wet glass', 'rainy window bokeh', 'paper lantern in rain'],
    zh: ['雨滴模糊纸灯光', '雨窗灯笼', '雨夜灯晕', '玻璃水珠散景'],
  },
  events: ['weather.rain'],
  timing: 'loop', duration: 2, release: 0.48,
  extent: 2.2,
  kind: 'drops', objects: ['lantern'],
  params: {
    breadth: { default: 0.45, min: 0.32, max: 0.59, about: 'Width of the paper shade relative to its height.' },
    ribs: { default: 9, min: 5, max: 14, about: 'Number of curved bamboo ribs under the paper.' },
    blur: { default: 0.075, min: 0.016, max: 0.15, about: 'How far the beads smear and bend the light behind them.' },
    grid: { default: 3.3, min: 2.6, max: 6, about: 'Number of beads across half the pane.' },
    bead: { default: 0.25, min: 0.15, max: 0.28, about: 'Radius of a water bead within its patch of glass.' },
    spread: { default: 0.82, min: 0.62, max: 0.95, about: 'Reach of the lantern’s scattered light.' },
    flare: { default: 0.6, min: 0.2, max: 1.75, about: 'Length of the glints that flare across individual drops.' },
    rate: { default: 32, min: 12, max: 64, about: 'Density of fresh impacts across the pane.' },
    ripple: { default: 0.18, min: 0.1, max: 0.23, about: 'Radius of each spreading rain impact within its patch.' },
  },
  variants: {
    flaringRain: {
      about: 'Bright amber rain flares against a narrow lamp in a night shower.',
      colors: ['#ffad32', '#b74339', '#ffe586', '#fff9db'],
      params: { breadth: 0.34, flare: 1.75, bead: 0.26, rate: 52, spread: 0.94, grid: 3.5 },
    },
    mist: {
      about: 'A cool, broad shade dissolves into a fine drizzle behind misted glass.',
      colors: ['#7ecbff', '#5065a7', '#acfff3', '#f4feff'],
      params: { grid: 6, bead: 0.16, breadth: 0.57, blur: 0.15, rate: 18 }, speed: 0.7,
    },
    festival: {
      about: 'A crimson festival lantern shows a few large beads after the rain stops.',
      colors: ['#ff473c', '#941b54', '#ffba42', '#fff2ae'],
      params: { ribs: 6, grid: 3, bead: 0.24, spread: 0.69 }, parts: { rain: { off: true } },
    },
    lightningFlash: {
      about: 'A cold electric-white lightning flash blooms behind heavy rain streaks and glinting wet beads.',
      colors: ['#ebf5ff', '#2f63c9', '#a8dcff', '#ffffff'],
      params: { breadth: 0.59, blur: 0.15, grid: 5.2, bead: 0.16, spread: 0.95, flare: 1.75, rate: 64, ripple: 0.23 },
      speed: 1.25, glow: 1.35, intensity: 1.1,
      parts: { droplets: { size: 1.2 }, rain: { size: 1.15 } },
    },
  },
  build(fx) {
    const { breadth, ribs, blur, grid, bead, spread, flare, rate, ripple } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const motion = (fx as typeof fx & { reduced?: boolean }).reduced ? 0.12 : 1;
    const close = { size: keys([0, 1], [0.32, 0.86], [0.78, 0]) };
    const size = 2.12 * k;
    // Place the defocused bloom behind a multi-slice 3D lantern drum, with the wet glass ripples and beads forward in z.
    fx.shape(rainyBloom, {
      name: 'bloom', size, dur: 2, pos: [0, 0, -0.52 * k], facing: 'upright',
      color: 'primary', color2: 'accent', glow: 0.7,
      p: { spread, motion }, close,
    });
    const lanternP = { grid, bead, motion, breadth, ribs, blur };
    for (const [zf, rf] of [[-0.34, 0.86], [-0.26, 0.96], [-0.1, 0.96], [-0.02, 0.86]] as const) {
      fx.shape(paperLantern, {
        name: 'lantern', size: size * rf, dur: 2, pos: [0, 0, zf * k], facing: 'upright',
        color: 'secondary', color2: 'secondary', color3: 'primary',
        p: lanternP, close,
      });
    }
    fx.shape(paperLantern, {
      name: 'lantern', size, dur: 2, pos: [0, 0, -0.18 * k], facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'core',
      p: lanternP, close,
    });
    fx.shape(rainOnGlass, {
      name: 'rain', size, dur: 2, pos: [0, 0, 0.36 * k], facing: 'upright',
      color: 'accent', color2: 'core',
      p: { rate: Math.sqrt(rate) * k, radius: ripple, motion }, close,
    });
    fx.shape(lampBeads, {
      name: 'droplets', size, dur: 2, pos: [0, 0, 0.42 * k], facing: 'upright',
      color: 'secondary', color2: 'accent', color3: 'core',
      p: { grid, bead, motion, flare }, close,
    });
    fx.sound('rain', { loop: true });
  },
});
