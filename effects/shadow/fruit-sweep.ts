import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { orchardApple, orchardShade, orchardSheet } from '../../shapes/fruit-sweep.ts';

type Control = 'size' | 'radius' | 'width' | 'slope' | 'softness' | 'count' | 'bend' | 'crossing' | 'depth';

function sweep(fx: Fx<Control>, calm: boolean) {
  const { size, radius, width, slope, softness, bend, crossing, depth } = fx.p;
  const count = Math.round(fx.p.count);
  const span = size * Math.sqrt(fx.intensity);
  const reach = 0.95 + depth * Math.abs(slope) + width * (0.5 + 0.82 * (count - 1)) + softness;
  const scale = (u: number) => span * ease.smooth(clamp01(u / 0.14)) * ease.smooth(clamp01((0.97 - u) / 0.16));
  const center = (u: number) => {
    const t = clamp01((u - 0.49) / crossing + 0.5);
    return (1.45 * t + 0.55 * ease.smooth(t) - 1) * (calm ? 0.23 : reach);
  };
  const common = { dur: fx.duration, glow: 0 };
  fx.shape(orchardSheet, {
    ...common, name: 'sheet', size: scale, color: 'core', color2: 'secondary', color3: 'primary',
    p: { depth, margin: 0.055 },
  });
  for (const j of [0, -1, 1]) {
    const r = radius * (1 - 0.15 * Math.abs(j));
    const tilt = fx.rand.range(-0.12, 0.12) - j * 0.14;
    fx.shape(orchardApple, {
      ...common, name: 'apples', size: u => r * scale(u) / 0.6,
      pos: u => [j * 0.55 * scale(u), (0.065 * Math.abs(j) - 0.115 + r * 0.267) * scale(u)],
      rot: tilt, color: j === 0 ? 'primary' : j < 0 ? 'accent' : 'secondary',
      color2: j > 0 ? 'accent' : 'secondary', color3: 'core',
      p: { tilt, side: j > 0 ? -1 : 1, leaf: fx.rand.range(0.84, 1.06) },
    });
  }
  fx.shape(orchardShade, {
    ...common, name: 'shadow', size: scale, color: 'secondary', color2: 'primary', color3: 'accent',
    p: { depth, radius, width, slope, softness, bend, center, count, shade: fx.recoloured('shadow', true) ? 0.85 : 0.17 },
  });
  fx.sound('whoosh', { at: (0.49 - 0.31 * crossing) * fx.duration, volume: 0.12, pitch: 0.64 });
}

export default defineEffect({
  id: 'shadow.fruit-sweep',
  title: 'Moving shadow across fruit',
  category: 'shadow',
  kind: 'shadow',
  objects: ['sheet', 'apples'],
  use: 'Center on a fruit display to cast a passing strip of shade across three apples on a sheet of paper.',
  find: {
    en: ['moving shadow across fruit', 'shade passing over apples', 'fruit stand cast shadow', 'sunlight on apple skins'],
    zh: ['阴影掠过水果', '苹果上的移动阴影', '水果摊投影', '果皮上的光影'],
  },
  events: ['weather.thunder'],
  timing: 'once',
  duration: 3.6,
  extent: 3,
  extentMax: 4,
  params: {
    size: { default: 3, min: 1.8, max: 4, about: 'Half span of the whole display.' },
    radius: { default: 0.29, min: 0.22, max: 0.32, about: 'Apple radius as a fraction of the display span.' },
    width: { default: 0.52, min: 0.18, max: 0.74, about: 'Width of each strip of shade.' },
    slope: { default: -0.34, min: -0.72, max: 0.72, about: 'Horizontal lean of the shadows from bottom to top.' },
    softness: { default: 0.085, min: 0.012, max: 0.16, about: 'Width of the penumbra on the paper.' },
    count: { default: 1, min: 1, max: 3, about: 'Number of parallel bars in the passing shadow.' },
    bend: { default: 0.13, min: 0, max: 0.24, about: 'How far shade wraps around each apple, 0 for a flat projection.' },
    crossing: { default: 0.82, min: 0.56, max: 1, about: 'Fraction of the play taken by the crossing.' },
    depth: { default: 0.63, min: 0.55, max: 0.85, about: 'Half height of the paper and the cast shadow.' },
  },
  variants: {
    flatSheet: {
      about: 'Two slanting shadows slide over an empty flat sheet of cream paper.',
      parts: { apples: { off: true } }, colors: { core: '#fff4cc', secondary: '#957459', primary: '#c67d43' },
      params: { count: 2, width: 0.32, slope: 0.53, bend: 0, depth: 0.73 },
    },
    darkBar: {
      about: 'A single dark upright bar crosses the scene without the fruit or paper.',
      parts: { apples: { off: true }, sheet: { off: true }, shadow: { colors: ['#465776', '#22283d', '#7183a4'] } },
      params: { width: 0.36, slope: 0, bend: 0, softness: 0.018, depth: 0.84 },
    },
    orchard: {
      about: 'Three narrow bands of shade drift slowly over red, yellow and green apples.',
      colors: ['#ef4333', '#8dca44', '#ffb222', '#fff2ca'], speed: 0.74,
      params: { count: 3, width: 0.23, slope: -0.6, radius: 0.32, softness: 0.04 },
    },
    canopyShade: {
      about: 'Several hard-edged bands of tree canopy shade slide across a bare countertop.',
      parts: { apples: { off: true }, sheet: { off: true }, shadow: { colors: ['#3d4e43', '#202b24', '#62786a'] } },
      params: { count: 3, width: 0.56, slope: 0.38, softness: 0.012, bend: 0, depth: 0.83 },
    },
  },
  build(fx) { sweep(fx, false); },
  reduced(fx) { sweep(fx, true); },
});
