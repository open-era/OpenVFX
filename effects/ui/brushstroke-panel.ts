import { defineEffect } from '../../core/index.ts';
import { brushstrokePanel } from '../../shapes/brushstroke-panel.ts';

export default defineEffect({
  id: 'ui.brushstroke-panel',
  title: 'Brushstrokes revealing a colorful panel',
  category: 'ui',
  use: 'Center on an unlocked destination to paint in its sunset postcard one brushstroke at a time.',
  find: {
    en: ['brushstrokes revealing colorful panel', 'painted postcard reveal', 'dry brush landscape wipe', 'paint swipe reward card'],
    zh: ['笔刷逐笔显现彩色面板', '油彩山水明信片', '画笔涂抹揭幕', '彩绘奖励卡片'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 2.4,
  extent: 2.2,
  extentMax: 2.8,
  kind: 'sweep',
  objects: ['postcard'],
  params: {
    width: { default: 2.2, min: 1.6, max: 2.8, about: 'Half span of the painted card including stray drops.' },
    height: { default: 0.55, min: 0.43, max: 0.71, about: 'Height of the paper relative to its width.' },
    count: { default: 4, min: 3, max: 6, about: 'Number of alternating passes of the brush.' },
    rake: { default: 0.09, min: -0.22, max: 0.22, about: 'Slope of the brush passes across the landscape.' },
    tooth: { default: 0.1, min: 0.04, max: 0.15, about: 'Length of the split bristle marks at each tip.' },
    reveal: { default: 1.32, min: 0.88, max: 1.62, about: 'Seconds to complete the painted image before it rests.' },
    sun: { default: 0.16, min: 0.09, max: 0.23, about: 'Radius of the sun over the lake relative to the card span.' },
  },
  variants: {
    sunrise: { about: 'Three wide strokes lay down a peach sunrise above violet hills.', colors: ['#ff8961', '#542057', '#ffe08b'], params: { count: 3, height: 0.48, sun: 0.22 } },
    moonlight: { about: 'Fine slanting strokes uncover a small moon and a midnight lake.', colors: ['#407fcd', '#172255', '#b1fff4'], params: { count: 6, rake: -0.18, sun: 0.1, reveal: 1.6 } },
    stamp: { about: 'A compact square souvenir appears quickly with rough edges and no stray drops.', params: { width: 1.62, height: 0.71, tooth: 0.15, reveal: 0.9 }, parts: { flecks: { off: true } } },
  },
  build(fx) {
    const { width, height, count, rake, tooth, reveal, sun } = fx.p;
    const rows = Math.round(count);
    const span = width * Math.sqrt(fx.intensity);
    const dur = 2.28;
    const paint = {
      rows, height, rake, tooth, sun,
      travel: (u: number) => u * dur * rows / reveal,
      clear: (u: number) => Math.max(0, (u * dur - 1.78) / 0.47),
    };
    const size = (u: number) => span * Math.min(1, (1 - u) * 18);
    // The card stands in space tilted back like a propped postcard; the wet paint rides on its face and the stray
    // drops spring off it toward the viewer.
    const lean: [number, number, number] = [0, 0.22, 0.975];
    fx.shape(brushstrokePanel, {
      name: 'postcard', dur, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      facing: lean, pos: [0, 0, 0],
      p: { ...paint, layer: 0 },
    });
    fx.shape(brushstrokePanel, {
      name: 'wetPaint', dur, size, color: 'accent', color2: 'primary', color3: 'core', glow: 0,
      facing: lean, pos: u => [0, 0, 0.018 * size(u)],
      p: { ...paint, layer: 1 },
    });
    fx.shape(brushstrokePanel, {
      name: 'flecks', dur, size, color: 'primary', color2: 'accent', glow: 0,
      facing: lean, pos: u => [0, 0, (0.05 + 0.08 * Math.min(1, u * dur / reveal)) * size(u)],
      p: { ...paint, layer: 2 },
    });
    fx.sound('whoosh');
  },
});
