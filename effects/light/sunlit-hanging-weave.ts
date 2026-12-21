import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { hangingSheet, sunGlints, sunRim, sunSweep, wovenCords } from '../../shapes/sunlit-hanging-strips.ts';

type Controls = 'span' | 'cords' | 'folds' | 'weave' | 'band' | 'slant' | 'fray' | 'travel' | 'motes' | 'sparkle';

/** One builder for the full and the calm reduced-motion version, sharing the same sheet and light. */
function make(calm: boolean) {
  return function build(fx: Fx<Controls>): void {
    const { span, cords, folds, weave, band, slant, fray, travel, motes, sparkle } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, Math.PI * 2);
    const off = fx.rand.range(0, 4);
    const lean = fx.rand.range(-0.04, 0.04);
    const size = span * k;
    const slantUse = slant + lean;
    const reach = 0.88 + band + Math.abs(slantUse) * 0.86 + 0.08;
    const sweep = (u: number): number => {
      if (calm) return reach * 0.36 * (2 * ease.smooth(u) - 1);
      const t = clamp01((u - (1 - travel) / 2) / travel);
      return reach * (2 * ease.inOut(t) - 1);
    };
    const vis = keys([0, 1], [0.86, 1], [0.96, 0], [1, 0]);
    const shared = { cords, folds, weave, band, slant: slantUse, fray, sweep, sparkle, phase, off };
    const sunRole = fx.recoloured('sunlight') ? 'primary' : 'gold';
    const sunRole2 = fx.recoloured('sunlight') ? 'accent' : 'core';
    const rimRole = fx.recoloured('rim') ? 'primary' : 'gold';

    fx.shape(hangingSheet, {
      name: 'sheet', size, alpha: vis, p: shared, glow: 0,
      color: 'secondary', color2: 'primary', color3: 'accent',
    });
    fx.shape(wovenCords, {
      name: 'weave', size, alpha: vis, p: shared, glow: 0.06,
      color: 'primary', color2: 'secondary', color3: 'accent',
    });
    fx.shape(sunSweep, {
      name: 'sunlight', size, alpha: vis, p: shared, glow: 0.34,
      color: sunRole, color2: sunRole2, color3: 'core',
    });
    fx.shape(sunGlints, {
      name: 'glints', size, alpha: vis, p: shared, glow: 0.82,
      color: 'core', color2: 'accent', color3: 'primary',
    });
    fx.shape(sunRim, {
      name: 'rim', size, alpha: vis, p: shared, glow: 0.7,
      color: rimRole, color2: 'core', color3: 'accent',
    });
    fx.sprites({
      name: 'motes', sprite: 'mote', count: Math.round(motes * fx.intensity), emit: 1.25, at: 0.12,
      from: { shape: 'box', w: 1.42 * span, h: 1.05 * span, at: [0, 0.06 * span] },
      dir: Math.PI / 2, spread: 0.85, speed: [0.05, 0.32], gravity: -0.5, drag: 0.7,
      life: [0.5, 1.05], size: [0.06, 0.115], aspect: [1, 1.5], spin: [-1.4, 1.4],
      color: ['core', 'accent', 'primary'], alphaOver: fade(0.14, 0.3), glow: 1,
    });
    fx.sound('sweep', { volume: 0.14, pitch: 0.72 });
    fx.sound('sparkle', { at: 0.95, volume: 0.1, pitch: 1.05 });
  };
}

export default defineEffect({
  id: 'light.sunlit-hanging-weave',
  title: 'Sunlight sliding across hanging strips',
  category: 'light',
  use: 'Centre on a hanging woven sheet or blind to sweep a band of sunlight across its cords during a reveal.',
  find: {
    en: ['sunlight sliding across hanging strips', 'sun sweep across woven curtain', 'moving sunbeam on hanging cloth', 'slanted light across hanging tapestry', 'sunlight reveal on woven blind'],
    zh: ['阳光滑过悬挂的编织条', '光束扫过垂挂的织物', '阳光掠过挂帘', '斜阳照过编织布'],
  },
  events: ['chest.open', 'reward.big'],
  timing: 'once',
  duration: 2.7,
  extent: 2.15,
  extentMax: 3.1,
  kind: 'sweep',
  objects: ['sheet', 'weave'],
  params: {
    span: { default: 2.3, min: 1.7, max: 3.1, about: 'Half-size of the hanging sheet in world units.' },
    cords: { default: 9, min: 0, max: 16, about: 'Vertical woven cords across the sheet; 0 for a smooth plain sheet with no cords.' },
    folds: { default: 2.4, min: 0.8, max: 5, about: 'Number of soft hanging folds creasing the sheet.' },
    weave: { default: 8, min: 4, max: 14, about: 'Number of horizontal weft rows crossing the cords.' },
    band: { default: 0.42, min: 0.18, max: 0.85, about: 'Half-width of the sliding sunlight band relative to the sheet.' },
    slant: { default: 0.32, min: -0.7, max: 0.95, about: 'Diagonal slant of the sunlight band, leaning up to the right.' },
    fray: { default: 0.25, min: 0, max: 1, about: 'Raggedness of the hem and sides: 0 for a clean hem, 1 for a torn sheet with holes.' },
    travel: { default: 0.78, min: 0.42, max: 0.96, about: 'Fraction of the play the sun takes to cross the sheet.' },
    motes: { default: 18, min: 0, max: 36, about: 'Dust motes drifting in the light, 0 for none.' },
    sparkle: { default: 0.55, min: 0.15, max: 1, about: 'Share of weave crossings that catch a sharp sun glint.' },
  },
  variants: {
    tornPaper: {
      about: 'A sunlit band slides over a ragged sheet of torn cream paper and lights its torn edges and holes.',
      colors: ['#f2c879', '#a2734a', '#ffe7b0', '#fffaf0'],
      params: { cords: 0, fray: 1, folds: 1.4, band: 0.5, slant: 0.55, sparkle: 0.25, motes: 7, travel: 0.66 },
    },
    braidedCords: {
      about: 'A narrow bar of evening sun glides across a row of thick braided cords in plum and coral.',
      colors: ['#ffb347', '#5a2f4f', '#ff7e5f', '#fff3c4'],
      params: { cords: 6, weave: 4, folds: 1.6, band: 0.32, slant: 0.55, sparkle: 0.72, fray: 0.42, travel: 0.6 },
    },
    moonlit: {
      about: 'A cool silver shaft drifts slowly over a wide, finely woven blue curtain.',
      colors: ['#8fd8ff', '#2c3a78', '#c4b5ff', '#f4fbff'],
      params: { cords: 14, weave: 12, folds: 3.2, band: 0.55, slant: 0.2, sparkle: 0.35, fray: 0.08, motes: 8, travel: 0.92 },
    },
    lowSunWash: {
      about: 'A broad low wash of amber sun sweeps quickly across a coarse blind at a steep angle.',
      colors: ['#ffcf6b', '#8a5a2b', '#ffedd0', '#ffffff'],
      params: { band: 0.82, slant: 0.85, cords: 8, weave: 5, folds: 1.2, sparkle: 0.5, fray: 0.3, travel: 0.9 },
    },
  },
  build: make(false),
  reduced: make(true),
});
