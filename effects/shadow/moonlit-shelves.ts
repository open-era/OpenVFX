import { defineEffect, type Fx } from '../../core/index.ts';
import { lunarPane, shelfCast, wallShelf } from '../../shapes/moonlit-shelves.ts';

type Control = 'span' | 'spacing' | 'reach' | 'slant' | 'travel' | 'softness' | 'moon' | 'books';

function smooth(x: number) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

function build(fx: Fx<Control>) {
  const { span, spacing, reach, slant, travel, softness, moon, books } = fx.p as Record<Control, number>;
  const phase = fx.rand.range(0, 5);
  const drift = fx.rand.range(-0.035, 0.035);
  const progress = (u: number) => smooth((u - 0.045) / travel);
  const sweep = (u: number) => fx.reduced ? 0.62 + 0.16 * progress(u) : progress(u);
  const length = (u: number) => reach * (0.17 + 0.83 * sweep(u));
  const lean = (u: number) => slant + drift + 0.15 * sweep(u);
  const radius = 2.6 * Math.sqrt(fx.intensity);
  const size = (u: number) => radius * smooth(u / 0.105) * smooth((0.963 - u) / 0.145);
  const pane = { phase, moon, drift: (u: number) => drift + 0.09 * sweep(u) };
  fx.shape(lunarPane, { name: 'moonlight', size, glow: 0, color: 'primary', color2: 'secondary', color3: 'accent', p: pane });
  fx.shape(lunarPane, { name: 'crescent', size, glow: 0.25, color: 'core', color2: 'primary', color3: 'accent', p: { ...pane, sky: 1 } });

  // Project each plank from its lower lip. The two braces keep their feet on the wall.
  for (const side of [1, -1]) {
    const board = { side, span, spacing };
    fx.shape(shelfCast, { name: 'shadows', size, glow: 0, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...board, length, lean, softness, drift: pane.drift } });
    fx.shape(wallShelf, { name: 'shelves', size, glow: 0, color: 'secondary', color2: 'primary', color3: 'core', p: board });
    fx.shape(wallShelf, { name: 'books', size, glow: 0, color: 'accent', color2: 'secondary', color3: 'core',
      p: { ...board, count: Math.round(books), phase: phase + side } });
  }
  fx.sound('sweep', { at: 0.18, pitch: 0.55, volume: 0.1 });
}

export default defineEffect({
  id: 'shadow.moonlit-shelves', title: 'Moonlit shelf shadows stretching slowly', category: 'shadow',
  kind: 'shadow', objects: ['shelves', 'books'],
  use: 'Place between two wall shelves to mark the passing night as their shadows creep down the wall.',
  find: {
    en: ['moonlit shelf shadows stretching slowly', 'lengthening bookshelf shadows', 'moonlight on library shelves', 'slow wall shadow time lapse', 'night falling in a study'],
    zh: ['月光下缓缓拉长的书架影子', '置物架投影', '月光照进书房', '书架的影子渐渐变长'],
  },
  events: ['level.start'], timing: 'once', duration: 5.6, extent: 2.6,
  params: {
    span: { default: 0.54, min: 0.37, max: 0.61, about: 'Half width of each plank in window radii.' },
    spacing: { default: 0.56, min: 0.48, max: 0.66, about: 'Vertical gap between the planks in window radii.' },
    reach: { default: 0.44, min: 0.23, max: 0.52, about: 'Final downward reach of each shadow in window radii.' },
    slant: { default: 0.46, min: 0.06, max: 0.67, about: 'Sideways travel for each unit of downward travel.' },
    travel: { default: 0.8, min: 0.45, max: 0.91, about: 'Share of the night spent lengthening the shadows.' },
    softness: { default: 0.045, min: 0.012, max: 0.09, about: 'Width of the soft fringe at the far edge of each shadow.' },
    moon: { default: 0.135, min: 0.073, max: 0.165, about: 'Radius of the crescent above the shelves.' },
    books: { default: 4, min: 1, max: 6, about: 'Number of bound volumes on each shelf.' },
  },
  variants: {
    midnight: { about: 'A small ice-blue moon sends long, crisp shadows across a packed library.',
      colors: ['#7ba5e6', '#323467', '#aee8ff'], params: { moon: 0.08, books: 6, reach: 0.51, softness: 0.015 } },
    harvest: { about: 'A large amber crescent lights two short shelves with soft shadows.',
      colors: ['#eb935f', '#633b69', '#ffda8c'], params: { span: 0.4, moon: 0.165, slant: 0.13, softness: 0.085, books: 2 } },
    bareBoards: { about: 'Empty planks cast steep, short shadows through a break in the clouds.',
      parts: { books: { off: true } }, speed: 1.35, params: { reach: 0.26, spacing: 0.48, span: 0.6, slant: 0.1 } },
  },
  build, reduced: build,
});
