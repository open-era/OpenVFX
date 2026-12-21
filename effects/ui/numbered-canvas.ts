import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { numberedCanvas } from '../../shapes/numbered-canvas.ts';

const ASPECT = 0.72;
const QUAD = 1.1;
const LEAD = 0.22;
const APPEAR = 0.26;
const OPEN_DUR = 0.16;
const EXIT_AT = 2.26;
const EXIT_DUR = 0.32;

/** Cell centres and pitch in canvas-normalised units (half-width 1), matching the shape's ncCell. */
function grid(count: number, cols: number) {
  const rows = Math.ceil(count / cols);
  const pitch = 2 * Math.min(0.905 / cols, (ASPECT - 0.08) / rows);
  const cells: { x: number; y: number; i: number }[] = [];
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / cols);
    const col = i - row * cols;
    const inRow = Math.min(cols, count - row * cols);
    cells.push({ x: (col + 0.5 - inRow * 0.5) * pitch, y: (rows * 0.5 - row - 0.5) * pitch, i });
  }
  return { rows, pitch, cells };
}

export default defineEffect({
  id: 'ui.numbered-canvas',
  title: 'Numbered squares appearing on canvas',
  category: 'ui',
  use: 'Place over a flat canvas, chart or board when a numbered grid of squares should appear on it one at a time.',
  find: {
    en: ['numbered squares appearing on canvas', 'numbers pop onto a flat canvas', 'numbered squares appear in sequence', 'painted number tiles on canvas', 'count squares on a canvas'],
    zh: ['画布上依次出现编号方块', '编号方格出现在画布上', '画布数字方块逐个出现', '平面画布计数方块', '编号方块绘制'],
  },
  events: ['ui.confirm', 'checkpoint'],
  kind: 'hud', objects: ['canvas'],
  timing: 'once', duration: 2.75, extent: 2.9, extentMax: 3.4,
  params: {
    count: { default: 6, min: 3, max: 9, about: 'Number of numbered squares that appear on the canvas.' },
    cols: { default: 3, min: 2, max: 4, about: 'Number of columns the squares are arranged in.' },
    start: { default: 1, min: 0, max: 9, about: 'Number printed on the first square, wrapping after nine.' },
    gap: { default: 0.14, min: 0.06, max: 0.24, about: 'Space between neighbouring squares as a share of their spacing.' },
    bevel: { default: 0.09, min: 0, max: 0.24, about: 'Chamfer cut on each square corner as a share of its half-side; 0 for sharp square corners.' },
    glyph: { default: 0.86, min: 0.62, max: 1.04, about: 'Height of each numeral relative to its square.' },
    sequence: { default: 0.95, min: 0.28, max: 1.55, about: 'Seconds from the first square appearing to the last.' },
    flecks: { default: 3, min: 1, max: 6, about: 'Paint flecks flicked off each square as it appears.' },
    weave: { default: 0.55, min: 0.15, max: 1, about: 'Strength of the canvas fabric weave.' },
    width: { default: 2.4, min: 1.8, max: 2.95, about: 'Half-width of the canvas in game units.' },
  },
  variants: {
    chalkboard: { about: 'A dark slate canvas with pale chalk squares and wide gaps for a classroom count.', colors: ['#f4efdc', '#5d6b66', '#ffd166'], params: { count: 9, cols: 3, gap: 0.17, bevel: 0.04, glyph: 0.94, sequence: 1.15, weave: 0.35 } },
    poster: { about: 'Four bold coral poster squares stamp down fast on an indigo sheet.', colors: ['#ff5a3c', '#2b1a4d', '#ffe066'], params: { count: 4, cols: 2, gap: 0.09, bevel: 0.16, glyph: 0.98, sequence: 0.55, width: 2.2 } },
    blueprint: { about: 'Eight fine cyan blueprint squares line up on a wide dark blue sheet.', colors: ['#4dd7ff', '#123a7a', '#a9f6ff'], params: { count: 8, cols: 4, gap: 0.2, bevel: 0.02, glyph: 0.74, sequence: 1.3, width: 2.65, weave: 0.85 } },
    quickCount: { about: 'Six small quick amber squares for a fast tally that clears in a blink.', colors: ['#ffc649', '#7b3a12', '#fff6c4'], scale: 0.82, speed: 1.25, params: { count: 6, cols: 3, sequence: 0.42, gap: 0.12, flecks: 3 } },
  },
  build(fx) {
    const { count, cols, start, gap, bevel, glyph, sequence, flecks, weave, width } = fx.p as Record<
      'count' | 'cols' | 'start' | 'gap' | 'bevel' | 'glyph' | 'sequence' | 'flecks' | 'weave' | 'width', number>;
    const n = Math.max(1, Math.round(count));
    const c = Math.max(1, Math.round(cols));
    const duration = fx.duration;
    const open = (t: number) => ease.outCubic(clamp01(t / OPEN_DUR));
    const shut = (t: number) => 1 - ease.inCubic(clamp01((t - EXIT_AT) / EXIT_DUR));
    const scale = (u: number) => width * QUAD * open(u * duration) * shut(u * duration);
    const shared = {
      count: n, cols: c, start: Math.round(start), gap, bevel, glyph, sequence, weave,
      lead: LEAD, appear: APPEAR, aspect: ASPECT,
    };
    fx.shape(numberedCanvas, {
      name: 'canvas', dur: duration, size: scale, color: 'secondary', color2: 'primary', color3: 'accent',
      glow: 0, p: { ...shared, layer: 0 },
    });
    fx.shape(numberedCanvas, {
      name: 'rings', dur: duration, size: scale, color: 'core', color2: 'accent', color3: 'primary',
      glow: 0.32, p: { ...shared, layer: 3 },
    });
    fx.shape(numberedCanvas, {
      name: 'squares', dur: duration, size: scale, color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0.18, p: { ...shared, layer: 1 },
    });
    fx.shape(numberedCanvas, {
      name: 'numbers', dur: duration, size: scale, color: 'accent', color2: 'secondary', color3: 'core',
      glow: 0.2, p: { ...shared, layer: 2 },
    });
    const { pitch, cells } = grid(n, c);
    const side = 2 * pitch * 0.5 * (1 - gap) * width * 0.82;
    const step = n > 1 ? sequence / (n - 1) : 0;
    const burst = Math.max(1, Math.round(Math.round(flecks) * fx.intensity));
    for (const cell of cells) {
      fx.sprites({
        name: 'flecks', at: LEAD + cell.i * step + 0.035, dur: 0.7,
        sprite: 'mote', count: burst, life: [0.26, 0.46],
        from: { shape: 'box', w: side, h: side, at: [cell.x * width, cell.y * width] },
        speed: [0.9, 2.4], gravity: 2.8, drag: 2.6, size: [0.045, 0.085], aspect: [1, 1.7],
        rot: [0, TAU], spin: [-5, 5], color: ['accent', 'primary', 'core'], glow: 0.45,
        sizeOver: (u: number) => 0.55 + 0.45 * (1 - u),
        alphaOver: (u: number) => Math.min(1, u / 0.1) * Math.pow(1 - u, 1.6),
      });
    }
    fx.sound('tick', { volume: 0.35 });
    fx.sound('chime', { at: LEAD + sequence, volume: 0.32 });
  },
});
