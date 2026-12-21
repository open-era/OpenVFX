import { defineEffect, ease } from '../../core/index.ts';
import { jellyRosette, splitBark } from '../../shapes/jelly-fungus.ts';

const smooth = (t: number) => ease.inOut(Math.max(0, Math.min(1, t)));
const duration = 3.6;

export default defineEffect({
  id: 'ambient.jelly-fungus',
  title: 'Jelly fungus spreading on bark',
  category: 'ambient',
  use: 'Place at the middle of a fallen branch to show a flush of wet jelly fungus spreading along the grain.',
  find: {
    en: ['orange jelly clusters spreading bark', 'jelly fungus growing on wood', 'witches butter', 'amber fungal bloom', 'wet tree fungus'],
    zh: ['橙色胶质菌在树皮上蔓延', '金耳菌丛', '朽木上的胶冻菌', '树皮真菌生长'],
  },
  events: ['spawn'],
  timing: 'once', duration, extent: 2.38, extentMax: 3.05,
  kind: 'growth', objects: ['bark'],
  params: {
    span: { default: 2.18, min: 1.65, max: 2.75, about: 'Half length of the strip of bark.' },
    breadth: { default: 0.94, min: 0.68, max: 1.22, about: 'Half width of the bark and distance between bud rows.' },
    grain: { default: 6.5, min: 3, max: 10, about: 'Number of bark ridges per half width.' },
    count: { default: 6, min: 3, max: 9, about: 'Number of spreading colonies.' },
    radius: { default: 0.56, min: 0.32, max: 0.68, about: 'Radius of a mature cluster in units.' },
    spread: { default: 1.55, min: 0.65, max: 1.95, about: 'Seconds for growth to travel between the outermost colonies.' },
    curl: { default: 0.68, min: 0.12, max: 1.05, about: 'Depth of the folds in each jelly cup.' },
    gloss: { default: 1, min: 0.32, max: 1.55, about: 'Strength of the wet reflections on the lobes.' },
  },
  variants: {
    orange: { about: 'Tangerine jelly with honey rims colonises dark chestnut bark.',
      colors: ['#ff8616', '#be390c', '#ffca36', '#fff8be'], parts: { bark: { colors: ['#c48d5f', '#59321f', '#e8b275'] } },
      params: { radius: 0.54, count: 7, gloss: 1.25 } },
    lemon: { about: 'Small lemon yellow tufts race along a narrow twig.',
      colors: ['#ffdb31', '#bd6810', '#fff374', '#ffffe0'], params: { count: 9, radius: 0.33, breadth: 0.71, spread: 0.76 } },
    woodEar: { about: 'A few large copper ears unfold slowly from deeply ridged wood.',
      colors: ['#d06836', '#5d1912', '#ffad63', '#ffe7bf'], params: { count: 3, radius: 0.63, curl: 1, grain: 4, spread: 1.88 } },
  },
  build(fx) {
    const { span, breadth, grain, count, radius, spread, curl, gloss } = fx.p as Record<
      'span' | 'breadth' | 'grain' | 'count' | 'radius' | 'spread' | 'curl' | 'gloss', number>;
    const n = Math.round(count);
    const tilt = fx.rand.range(0.32, 0.52);
    const phase = fx.rand.range(0, 6.28);
    const grainSize = (u: number) => smooth(u / 0.094) * smooth((0.973 - u) / 0.14);
    fx.shape(splitBark, {
      name: 'bark', rot: tilt, dur: duration,
      size: [u => span * grainSize(u), u => breadth * grainSize(u)],
      color: 'secondary', color2: fx.recoloured('bark') ? 'accent' : 'gold', color3: 'primary', glow: 0,
      p: { grain, phase, knot: fx.rand.range(0.21, 0.53) },
    });

    // Roots stay fixed in bark coordinates. The first buds open a little ahead of each main colony.
    for (let i = 0; i < n; i++) {
      const progress = i / (n - 1);
      const x = (progress - 0.5) * 1.32 + fx.rand.range(-0.036, 0.036);
      const side = i % 2 ? 1 : -1;
      const crowd = Math.max(0, (n - 6) / 3);
      const y = 0.09 * Math.sin(4.3 * x + phase) - 0.055 * Math.sin(8 * x) + side * (fx.rand.range(0.09, 0.29) + 0.16 * crowd);
      const start = 0.26 + spread * progress;
      const scale = radius * (1 - 0.14 * crowd) * fx.rand.range(0.8, 1.14) * Math.pow(fx.intensity, 0.26);
      for (const bud of (n > 6 && i % 2 ? [false] : [true, false])) {
        const name = bud ? 'buds' : 'cups';
        const dx = span * x + (bud ? 0.17 * scale : 0);
        const dy = breadth * y - (bud ? side * scale * 0.83 : 0);
        const at = start + (bud ? fx.rand.range(-0.08, 0.12) : 0.04);
        const dur = 3.03 + 0.17 * progress - at;
        const open = (u: number) => smooth(u * dur / (bud ? 0.32 : 0.56));
        const r = scale * (bud ? 0.41 : 1);
        const turn = fx.rand.range(-0.45, 0.45);
        fx.shape(jellyRosette, {
          name, at, dur, pos: [dx * Math.cos(tilt) - dy * Math.sin(tilt), dx * Math.sin(tilt) + dy * Math.cos(tilt)],
          size: u => r * open(u) * smooth((1 - u) * dur / 0.48), rot: turn,
          color: fx.recoloured(name) ? (bud || i % 2 ? 'accent' : 'primary') : 'gold',
          color2: fx.recoloured(name) ? 'secondary' : 'bad', color3: 'core', glow: 0,
          p: { phase: fx.rand.range(0, 6.28), curl, gloss, open, lobes: bud ? 2 + fx.rand.int(2) : 6 },
        });
      }
      if (i % 2 === 0) fx.sound('pop', { at: start + 0.26, volume: 0.14, pitch: 0.83 + progress * 0.51 });
    }
  },
});
