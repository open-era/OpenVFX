import { defineEffect, fall } from '../../core/index.ts';
import { thermalGlaze } from '../../shapes/thermal-glaze.ts';

export default defineEffect({
  id: 'light.heat-reveal-tiles',
  title: 'Heat reveal colour tiles',
  category: 'light',
  use: 'Centre on a heated puzzle panel to reveal a hidden mosaic as the ceramic squares warm up.',
  find: {
    en: ['heat reveal colour tiles', 'heat sensitive color tiles', 'thermochromic mosaic', 'thermal puzzle grid', 'heat activated ceramic glaze', 'temperature colour change'],
    zh: ['遇热显色方砖', '热敏变色瓷砖', '加热显色', '温变马赛克', '热感解谜方格'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 2,
  extent: 1.65,
  extentMax: 2.2,
  elemental: true,
  kind: 'wave',
  objects: ['tiles'],
  params: {
    radius: { default: 1.6, min: 1, max: 2.15, about: 'Half-width of the ceramic panel including its margin.' },
    rings: { default: 3, min: 1, max: 5, about: 'Rows of tiles on either side of the central square.' },
    grout: { default: 0.096, min: 0.045, max: 0.26, about: 'Gap between squares as a fraction of their pitch.' },
    corner: { default: 0.22, min: 0.04, max: 0.8, about: 'How round the corners of each glazed tile are.' },
    travel: { default: 0.42, min: 0.21, max: 0.51, about: 'Fraction of the play the heat takes to reach the outer tiles.' },
    band: { default: 0.085, min: 0.042, max: 0.15, about: 'Width of the glowing edge where the pigment develops.' },
    curl: { default: 0.052, min: 0.016, max: 0.09, about: 'Sideways bend in the three heat ripples over the panel.' },
  },
  variants: {
    kiln: { about: 'Large terracotta tiles fire rapidly from burgundy to amber in a kiln.', colors: ['#ff742c', '#7e1942', '#ffcf43'], params: { rings: 2, band: 0.135, travel: 0.28 }, speed: 1.25 },
    blueprint: { about: 'A fine grid slowly uncovers a cold blue pattern for a scanner puzzle.', colors: ['#2cbcf3', '#2b378e', '#51ffe3'], params: { rings: 5, corner: 0.055, grout: 0.055, travel: 0.5 }, parts: { ripples: { off: true } } },
    candy: { about: 'Widely spaced rounded buttons reveal a pink and lemon motif for a matching game.', colors: ['#fa5195', '#804acc', '#ffe069'], params: { corner: 0.76, grout: 0.23, rings: 2 }, scale: 0.8 },
    sonarCavity: { about: 'A cyan sonar sweep crosses pale floor tiles and uncovers a black cavity in place of the mosaic.', colors: ['#9beef8', '#c2e9ef', '#0a3140'], params: { rings: 4, grout: 0.13, corner: 0.3, band: 0.07, travel: 0.46 }, parts: { pigment: { colors: ['#01060b', '#123a4a', '#071c26'] }, ripples: { colors: ['#7df7ff', '#e6feff', '#0e6f8b'] } }, speed: 0.9, glow: 1.5 },
  },
  build(fx) {
    const { radius, rings, grout, corner, travel, band, curl } = fx.p as Record<'radius' | 'rings' | 'grout' | 'corner' | 'travel' | 'band' | 'curl', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const p = { cells: 2 * Math.round(rings) + 1, grout, corner, travel, band };
    const size = (u: number) => r * fall(0.945)(u);
    const rearSlices = [-0.15, -0.12, -0.09, -0.06, -0.03];
    rearSlices.forEach((z, k) => {
      fx.shape(thermalGlaze, {
        name: 'tiles', size, pos: [0, 0, r * z], facing: 'upright',
        color: 'dark', color2: k < 2 ? 'dark' : 'secondary', color3: 'dark', glow: 0, p: { ...p, stage: 0 },
      });
    });
    fx.shape(thermalGlaze, { name: 'tiles', size, pos: [0, 0, 0], facing: 'upright', color: 'secondary', color2: 'primary', color3: 'accent', p: { ...p, stage: 0 } });
    fx.shape(thermalGlaze, { name: 'pigment', size, pos: [0, 0, r * 0.022], facing: 'upright', color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, stage: 1 } });
    fx.shape(thermalGlaze, { name: 'heat', size, pos: [0, 0, r * 0.04], facing: 'upright', color: 'core', color2: 'primary', glow: 0.65, p: { ...p, stage: 2 } });

    const phase = Math.PI * 0.5;
    for (let i = -1; i <= 1; i++) {
      const height = i === 0 ? 0.72 : 0.55;
      fx.ribbon({
        name: 'ripples', at: 0.3 + 0.09 * Math.abs(i), dur: 0.95, color: ['primary', 'core', 'accent'],
        path: (s, u) => [
          r * (i * 0.23 + curl * Math.sin(phase + s * 8 - u * 5 + i)),
          r * (s * height + u * 0.26 - 0.18),
          r * (0.14 + 0.07 * Math.cos(s * 6 - u * 4 + i * 1.4)),
        ],
        width: u => r * 0.077 * Math.sin(Math.PI * u), taper: s => Math.sin(Math.PI * s), glow: 0.45,
      });
    }
    fx.sound('hit', { at: 0.19 });
  },
});
