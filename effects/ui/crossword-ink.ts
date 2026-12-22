import { defineEffect, ease, fall } from '../../core/index.ts';
import { crosswordLetter, crosswordSquare } from '../../shapes/crossword-ink.ts';

const cells = [[-1, 0], [0, 0], [1, 0], [0, 1], [0, -1]] as const;
const clamp = (x: number) => Math.max(0, Math.min(1, x));

export default defineEffect({
  id: 'ui.crossword-ink',
  title: 'Ink letters filling puzzle squares',
  category: 'ui',
  use: 'Play at the shared N of a solved crossword pair to write INK across and ANT down in wet ink.',
  find: {
    en: ['ink letters filling puzzle squares', 'crossword answer reveal', 'handwritten letters in tiles', 'word puzzle solved', 'ink filling a crossword grid'],
    zh: ['墨水逐格写入字母', '填字游戏答案揭晓', '手写字母填入方格', '拼字谜解开'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 2.6,
  extent: 2.15,
  extentMax: 2.95,
  kind: 'glyph',
  objects: ['squares'],
  params: {
    cell: { default: 0.62, min: 0.45, max: 0.78, about: 'Half the width of each paper square, including its rim.' },
    spacing: { default: 2.01, min: 1.93, max: 2.36, about: 'Distance between square centres in half-cell widths.' },
    border: { default: 0.105, min: 0.055, max: 0.18, about: 'Width of the rule around each answer square.' },
    weight: { default: 0.114, min: 0.079, max: 0.15, about: 'Nib radius as a fraction of the square half-width.' },
    stagger: { default: 0.26, min: 0.12, max: 0.32, about: 'Seconds between the starts of successive letters.' },
    writing: { default: 0.33, min: 0.2, max: 0.47, about: 'Seconds to write one capital before its ink dries.' },
    slant: { default: 0.075, min: -0.14, max: 0.22, about: 'Lean of the written strokes, positive for a forward italic.' },
    flecks: { default: 8, min: 3, max: 14, about: 'Ink droplets shaken off when the two answers meet at the shared letter.' },
  },
  variants: {
    newsprint: { about: 'A close grid with fine upright type and blue-black ink on warm paper.', colors: { primary: '#49617c', secondary: '#142036', accent: '#ac9274', core: '#fff1d3' }, params: { weight: 0.088, slant: 0, spacing: 1.93, flecks: 3 } },
    broadNib: { about: 'A broad plum nib writes large, leisurely capitals with a pronounced lean.', colors: { primary: '#ab3976', secondary: '#411434', accent: '#fa944b', core: '#ffecd6' }, params: { cell: 0.73, writing: 0.46, slant: 0.21, weight: 0.146, stagger: 0.32, flecks: 9 } },
    quickHint: { about: 'Small separated squares fill almost together for a quick hint without splatter.', params: { cell: 0.47, spacing: 2.32, stagger: 0.13, writing: 0.22, border: 0.16 }, speed: 1.35, parts: { flecks: { off: true } } },
    crayon: { about: 'Fat bright wax strokes in gold and hot pink scribble across dark navy paper with chunky violet and yellow rims.', colors: ['#ff3d6e', '#ffc21a', '#a35cff', '#1b2540'], parts: { flecks: { colors: ['#ff3d6e', '#ffc21a', '#35c8ff', '#a35cff'] } }, params: { cell: 0.72, weight: 0.15, border: 0.15, writing: 0.2, stagger: 0.21, slant: 0, flecks: 12 } },
  },
  build(fx) {
    const { cell, spacing, border, weight, stagger, writing, slant, flecks } = fx.p as Record<'cell' | 'spacing' | 'border' | 'weight' | 'stagger' | 'writing' | 'slant' | 'flecks', number>;
    const r = cell * Math.sqrt(fx.intensity);
    for (let i = 0; i < cells.length; i++) {
      const [x, y] = cells[i]!;
      const pos: [number, number] = [x * r * spacing, y * r * spacing];
      const start = 0.2 + i * stagger;
      const end = 2.22 + i * 0.06;
      const appear = i * 0.025;
      const shrink = (time: number) => ease.outCubic(clamp((end - time) / 0.35));
      const lean = slant;
      fx.shape(crosswordSquare, {
        name: 'squares', pos, at: appear, dur: end - appear, glow: 0,
        size: u => 1.22 * r * ease.outCubic(clamp(u * (end - appear) / 0.19)) * shrink(appear + u * (end - appear)),
        color: 'core', color2: 'secondary', color3: 'accent',
        p: { border, clue: i === 3 ? 1 : i === 0 ? 2 : 0, wet: u => Math.max(0, 1 - Math.abs(appear + u * (end - appear) - start - writing / 2) / writing) },
      });
      fx.shape(crosswordLetter, {
        name: 'letters', pos, at: start, dur: end - start, glow: 0,
        size: u => r * shrink(start + u * (end - start)),
        color: 'secondary', color2: 'primary', color3: 'core',
        p: { letter: i, pen: u => Math.min(1.5, u * (end - start) / writing), weight, slant: lean, pooling: 0.54 },
      });
      if (i === 1) fx.sprites({
        name: 'flecks', sprite: 'mote', at: start + writing, count: flecks * fx.intensity,
        from: { shape: 'disc', r: 0.09 * r },
        life: [0.18, 0.34], speed: [2.6 * r, 5.2 * r], gravity: 5, drag: 3,
        size: [0.055 * r, 0.118 * r], sizeOver: fall(0.24), color: ['primary', 'accent', 'secondary'], glow: 0,
      });
    }
    fx.sound('hit', { at: 0.2 + 4 * stagger + writing, volume: 0.24 });
  },
});
