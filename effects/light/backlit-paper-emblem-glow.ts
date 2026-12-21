import { defineEffect, keys } from '../../core/index.ts';
import { foldedVellum, paperBloom, petalSeal } from '../../shapes/backlit-paper-emblem.ts';

export default defineEffect({
  id: 'light.backlit-paper-emblem-glow',
  title: 'Backlit paper emblem glow',
  category: 'light',
  use: 'Centre on an achievement or secret letter to reveal a flower seal as light shines through the paper.',
  find: {
    en: ['backlit paper emblem glow', 'illuminated vellum seal', 'light through paper', 'flower crest on parchment'],
    zh: ['纸上徽章背光', '透光花纹', '纸张印章发光', '背光纸徽'],
  },
  events: ['achievement', 'ui.ready'],
  timing: 'once',
  elemental: true,
  duration: 1.8,
  extent: 1.83,
  extentMax: 2.7,
  kind: 'lightcast',
  objects: ['paper'],
  params: {
    radius: { default: 1.14, min: 0.8, max: 1.42, about: 'Half-size of the paper and proportionate lighting.' },
    spread: { default: 1.55, min: 1.36, max: 1.88, about: 'Reach of the light beyond the paper.' },
    peak: { default: 0.32, min: 0.17, max: 0.61, about: 'Fraction of the reveal before the backlight peaks.' },
    fold: { default: 0.38, min: 0.18, max: 0.53, about: 'Depth of the turned corner.' },
    grain: { default: 0.24, min: 0.05, max: 0.47, about: 'Contrast of the paper fibres and roughness of the cut.' },
    crest: { default: 0.74, min: 0.53, max: 0.83, about: 'Size of the seal relative to the paper.' },
    petals: { default: 6, min: 4, max: 10, about: 'Number of petals in the flower seal.' },
  },
  variants: {
    sun: {
      about: 'A broad gold corona shines behind a many-pointed award seal.',
      colors: ['#f09628', '#833219', '#ffde68', '#fffbd3'],
      params: { petals: 10, spread: 1.85, crest: 0.82 },
    },
    clover: {
      about: 'A small green four-leaf stamp lights up quickly for a lucky find.',
      colors: ['#5cbd97', '#19564e', '#c1f487', '#edffca'],
      params: { petals: 4, crest: 0.58, peak: 0.19, radius: 0.9 },
    },
    relic: {
      about: 'A worn violet manuscript warms up slowly as a hidden message appears.',
      colors: ['#946fb6', '#382652', '#f998b8', '#ffecc3'],
      params: { grain: 0.46, fold: 0.52, peak: 0.59, petals: 5 },
    },
    ricePaper: {
      about: 'A soft warm bloom spreads through plain pale rice paper with no seal stamped on it.',
      colors: ['#eddab4', '#c4ad88', '#fbf5e7', '#fffdf7'],
      params: { radius: 1.32, spread: 1.86, peak: 0.28, fold: 0.19, grain: 0.12 },
      parts: { seal: { off: true } },
      glow: 1.5,
    },
  },
  build(fx) {
    const { radius, spread, peak, fold, grain, crest, petals } = fx.p;
    const size = radius * Math.sqrt(fx.intensity);
    const open = keys([0, 0], [0.08, 0.82], [0.15, 1], [0.69, 1], [0.8, 0.91], [0.94, 0]);
    const power = keys([0, 0.3], [peak, 1], [0.73, 0.74], [1, 0.2]);
    const rot = fx.rand.range(-0.13, 0.13);
    const sheet = { dur: fx.duration, rot };
    fx.shape(paperBloom, {
      ...sheet, name: 'backlight', size: u => size * open(u) * spread,
      color: 'core', color2: 'primary', glow: 0.78, p: { power: u => 0.76 + power(u) * 0.45 },
    });
    fx.shape(foldedVellum, {
      ...sheet, name: 'paper', glow: 0, size: u => size * open(u),
      color: 'accent', color2: 'secondary', color3: 'core', p: { power, fold, grain },
    });
    fx.shape(petalSeal, {
      ...sheet, name: 'seal', glow: 0, size: u => size * open(u) * crest,
      color: 'secondary', color2: 'primary', color3: 'core',
      p: { petals: Math.round(petals), power, breadth: u => 0.45 + power(u) },
    });
    fx.sound('sparkle', { at: peak * fx.duration, volume: 0.38, pitch: 1.18 });
  },
});
