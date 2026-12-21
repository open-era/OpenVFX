import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { accordionPaper } from '../../shapes/accordion-paper.ts';

export default defineEffect({
  id: 'ambient.paper-accordion-unfold', category: 'ambient', title: 'Paper unfolding crease by crease',
  use: 'Place at the centre of a folded letter or map to open one panel at a time until the sheet lies flat.',
  find: {
    en: ['paper unfolding crease by crease', 'accordion folded paper opening', 'unfold a letter one panel at a time', 'map folds opening in sequence', 'flatten a pleated sheet'],
    zh: ['纸张沿折痕逐次展开', '手风琴折纸展开', '一折一折打开信纸', '折叠地图逐页摊平'],
  },
  kind: 'deform', objects: ['paper', 'edges'], events: ['ui.select'],
  timing: 'once', duration: 2.4, extent: 2.35, extentMax: 3,
  params: {
    span: { default: 2.35, min: 1.6, max: 3, about: 'Size of the unfolded sheet and its shadow in units.' },
    panels: { default: 4, min: 3, max: 6, about: 'Number of equal panels in the folded packet.' },
    depth: { default: 0.46, min: 0.27, max: 0.56, about: 'Half the length of each crease relative to span.' },
    lift: { default: 0.57, min: 0.28, max: 0.79, about: 'Height of the turning edge relative to panel width in the projection.' },
    skew: { default: 0.21, min: 0.07, max: 0.29, about: 'Sideways slant of the folds across the tabletop.' },
    opening: { default: 0.62, min: 0.42, max: 0.73, about: 'Fraction of the play devoted to turning the panels.' },
    score: { default: 0.016, min: 0.008, max: 0.032, about: 'Width of the pressed ridges relative to span.' },
  },
  variants: {
    letter: { about: 'A small ivory letter opens in two quick turns.', colors: ['#e2bf9d', '#866044', '#fff5d9'],
      params: { panels: 3, span: 1.78, depth: 0.56, opening: 0.47, score: 0.009 } },
    trailMap: { about: 'A wide ochre map spreads slowly from a deeply creased stack.', colors: ['#d49d50', '#714339', '#ffeab6'],
      params: { panels: 6, depth: 0.36, span: 2.92, opening: 0.72, score: 0.022 }, speed: 0.84 },
    ticket: { about: 'A narrow strip of blue paper flicks open with a high turn.', colors: ['#599bd0', '#334477', '#e3fcff'],
      params: { depth: 0.27, skew: 0.09, lift: 0.76, panels: 5 }, speed: 1.3 },
  },
  build(fx) {
    const { span, panels, depth, lift, skew, opening, score } = fx.p as Record<
      'span' | 'panels' | 'depth' | 'lift' | 'skew' | 'opening' | 'score', number>;
    const count = Math.round(panels);
    const calm = fx.reduced;
    const grain = fx.rand.range(1, 36);
    const rot = fx.rand.range(-0.16, -0.045);
    const scale = span * Math.sqrt(fx.intensity);
    const size = (u: number) => scale * ease.outCubic(clamp01(u / 0.105)) * ease.smooth(clamp01((0.963 - u) / 0.17));
    // A closed packet travels with the active leaf. At contact the next hinge takes its place.
    const turn = (u: number) => {
      const progress = clamp01((u - 0.065) / opening);
      const turns = (count - 1) * progress;
      if (calm) return count - 2 + 0.58 + 0.42 * ease.smooth(progress);
      return Math.floor(turns) + ease.smooth(clamp01((turns % 1) / 0.91));
    };
    const p = { panels: count, depth, turn, lift, skew, score, grain };
    const sheet = { space: 'ground' as const, size, rot, glow: 0, dur: fx.duration };
    fx.shape(accordionPaper, { ...sheet, name: 'shadow', color: 'dark', p: { ...p, layer: 0 } });
    fx.shape(accordionPaper, { ...sheet, name: 'paper', color: 'primary', color2: 'secondary',
      color3: fx.recoloured('paper') ? 'accent' : 'core', p: { ...p, layer: 1 } });
    fx.shape(accordionPaper, { ...sheet, name: 'creases', color: 'secondary', color2: 'accent', p: { ...p, layer: 2 } });
    fx.shape(accordionPaper, { ...sheet, name: 'edges', color: 'primary', color2: 'core', p: { ...p, layer: 3 } });
    for (let i = 0; i < count - 1; i++) {
      const at = fx.duration * (0.065 + opening * (i + 0.28) / (count - 1));
      fx.sound('whoosh', { at, volume: 0.11, pitch: 1.32 + i * 0.08 });
    }
  },
});
