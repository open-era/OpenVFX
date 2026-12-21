import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { wordBeads } from '../../shapes/word-beads.ts';

// Stroke centres on a 7 by 11 grid. A dot separates pen lifts; a is the baseline.
const strokes: Record<string, string> = {
  A: '0a032040636a.0666', B: '0a004061634505.4567694a0a',
  C: '61402003072a4a69', D: '0a003062684a0a', E: '60000a6a.0555',
  F: '60000a.0555', G: '62402002082a4a686535', H: '000a.606a.0565',
  I: '1050.303a.1a5a', J: '2060684a2a08', K: '000a.60056a', L: '000a6a',
  M: '0a0035606a', N: '0a006a60', O: '204062684a2a080220', P: '0a004062644606',
  Q: '204062684a2a080220.376a', R: '0a004062634505.356a',
  S: '6140200203155566684a2a09', T: '0060.303a', U: '00082a4a6860',
  V: '00063a6660', W: '000a356a60', X: '006a.600a', Y: '003560.353a',
  Z: '00600a6a', '0': '204062684a2a080220.0862', '1': '12303a.1a5a',
  '2': '0220406264080a6a', '3': '0060355566684a0a', '4': '505a.500767',
  '5': '6000054567684a2a09', '6': '503004082a4a68664505', '7': '00602a',
  '8': '204062634515030220.154566684a2a080615', '9': '6646260402204062684a1a',
  '+': '0565.3238', '-': '0565', '?': '02204062633537.3a', '!': '3036.3a',
};

function stencil(path: string) {
  const rows = Array<number>(13).fill(0);
  for (const stroke of path.split('.')) {
    let x = 0, y = 0;
    for (let i = 0; i < stroke.length; i += 2) {
      const a = Number(stroke[i]), b = parseInt(stroke[i + 1]!, 11);
      const steps = i === 0 ? 1 : Math.max(1, Math.abs(a - x), Math.abs(b - y));
      for (let j = 1; j <= steps; j++) {
        const bit = 7 << Math.round(x + (a - x) * j / steps);
        const top = Math.round(y + (b - y) * j / steps);
        for (let k = top; k < top + 3; k++) rows[k] = rows[k]! | bit;
      }
      x = a; y = b;
    }
  }
  const masks: Record<string, number> = {};
  rows.forEach((row, y) => {
    const inside = row & (row << 1) & (row >> 1) & (rows[y - 1] ?? 0) & (rows[y + 1] ?? 0);
    masks[`r${y}`] = (row ^ inside) + inside * 512;
  });
  return masks;
}

export default defineEffect({
  id: 'text.dotted-word-reveal', title: 'Dotted word reveal', category: 'text',
  use: 'Centre on a missing answer and pass a short word as text to trace its capital letters in dots above the blanks.',
  find: {
    en: ['missing word dotted outline reveal', 'dotted letter contours', 'fill in the blank hint', 'hidden answer appears dot by dot', 'spelling puzzle clue'],
    zh: ['缺失单词点状轮廓浮现', '字母点阵描边', '填空提示', '拼字谜底揭晓'],
  },
  events: ['ui.confirm'], needs: ['text'], kind: 'glyph', objects: [],
  timing: 'once', duration: 2.4, extent: 3.2, extentMax: 4.3,
  params: {
    height: { default: 1.62, min: 1.18, max: 2.12, about: 'Cap height before a long answer is fitted to the line.' },
    spacing: { default: 2.3, min: 1.4, max: 4.2, about: 'Clear columns between adjacent letters.' },
    dot: { default: 0.445, min: 0.33, max: 0.485, about: 'Radius of an outline bead in grid steps.' },
    sweep: { default: 0.44, min: 0.25, max: 0.6, about: 'Fraction of the play spent tracing the answer.' },
    inlay: { default: 0.38, min: 0, max: 0.87, about: 'Relative size of the inner dots after the trace, 0 for none.' },
    rule: { default: 0.083, min: 0.044, max: 0.14, about: 'Thickness of the blank under each letter in cap heights.' },
    drop: { default: 0.19, min: 0.1, max: 0.36, about: 'Gap below each letter before its blank in cap heights.' },
  },
  variants: {
    clue: { about: 'A slow outline leaves hollow letters for a first hint.', params: { sweep: 0.6, dot: 0.33, inlay: 0, spacing: 3.8 }, colors: ['#77daf7', '#4976ce', '#9effdc'] },
    jackpot: { about: 'Gold bulbs fill in rapidly over heavy bars for a solved puzzle.', params: { dot: 0.45, inlay: 0.84, sweep: 0.26, rule: 0.13 }, colors: ['#ffbd32', '#ed6534', '#fff4ad'] },
    pocket: { about: 'A compact answer fits a small slot without the travelling pointer.', scale: 0.74, speed: 1.28, params: { spacing: 1.6, drop: 0.12 }, parts: { pointer: { off: true } } },
  },
  build(fx) {
    const { height, spacing, dot, sweep, inlay, rule, drop } = fx.p as Record<'height' | 'spacing' | 'dot' | 'sweep' | 'inlay' | 'rule' | 'drop', number>;
    const word = fx.label.trim() || 'CLUE';
    const chars = Array.from(word);
    const custom = chars.length <= 12 && chars.every(c => c === ' ' || !!strokes[c.toUpperCase()]);
    const n = Math.min(12, chars.length);
    const pitch = 9 + spacing;
    const unit = height / 13 * Math.min(1.34, 45 / (pitch * n)) * Math.sqrt(fx.intensity);
    const h = 13 * unit, advance = pitch * unit;
    const y = h * (drop + rule) * 0.5;
    const base = y - h * (0.5 + drop);
    const calm = !!fx.reduced;
    const finish = 0.055 + sweep;
    const fade = (u: number) => 1 - ease.smooth(clamp01((u - 0.78) / 0.17));
    const phase = fx.rand.range(0.87, 1.12);
    const position = (i: number) => (i - (n - 1) * 0.5) * advance;
    const slots = Array.from({ length: n }, (_, i) => i).filter(i => chars.length !== n || chars[i] !== ' ');
    for (const i of slots) {
      const c = chars[i]!;
      const x = position(i);
      const start = 0.055 + (calm ? 0 : sweep * 0.67 * i / Math.max(1, n - 1));
      const span = sweep * (calm || n === 1 ? 1 : 0.33);
      const width = 4.55 * unit;
      const size = fx.rand.range(0.95, 1.045);
      const trace = (u: number) => clamp01((u - start) / span);
      const lineEnd = 0.95;
      const open = (u: number) => ease.outCubic(clamp01((u * lineEnd - 0.035 * i / n) / 0.105)) * fade(u * lineEnd);
      fx.ribbon({ name: 'blanks', dur: fx.duration * lineEnd, segments: 8, color: ['secondary', 'primary', 'secondary'],
        path: (s, u) => [x + (s * 2 - 1) * width * open(u), base],
        width: u => h * rule * open(u), taper: s => 0.64 + 0.36 * Math.sin(Math.PI * s),
      });
      fx.ribbon({ name: 'ticks', dur: fx.duration * lineEnd, segments: 6, color: 'accent',
        path: (s, u) => [x + (s * 2 - 1) * width * (0.15 + 0.65 * trace(u * lineEnd)) * open(u), base + 0.32 * h * rule],
        width: u => 0.38 * h * rule * open(u),
      });
      const masks = custom ? stencil(strokes[c.toUpperCase()]!) :
        Object.fromEntries(Array.from({ length: 13 }, (_, row) => [`r${row}`, row === 0 || row === 12 ? 511 : 257]));
      fx.shape(wordBeads, {
        name: 'letters', pos: u => [x, base + (y - base) * fade(u)], size: u => 7.5 * unit * fade(u),
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.16, alpha: u => fx.look.solid ? 1 : fade(u),
        p: { ...masks, dot: dot * size,
          front: u => calm ? 18 * ease.outCubic(clamp01(u / 0.14)) : 18 * trace(u),
          inlay: u => inlay * ease.smooth(clamp01((u - finish) / 0.12)),
        },
      });
      // Keep native glyphs inside their dotted blanks when there is no stencil.
      if (!custom) {
        const run = chars.slice(Math.floor(i * chars.length / n), Math.floor((i + 1) * chars.length / n));
        fx.text({ name: 'letters', text: run.join(''), color: 'primary', pos: u => [x, base + (y - base) * fade(u)],
          size: u => 6.6 * unit / run.length * ease.outCubic(trace(u)) * fade(u),
        });
      }
    }
    if (!calm) fx.shape(disc, { name: 'pointer', at: 0.055 * fx.duration, dur: sweep * fx.duration,
      pos: u => [(u - 0.5) * (advance * (n - 1) + 8 * unit), base - 1.55 * unit],
      size: u => unit * phase * 2.1 * Math.sin(Math.PI * u) ** 0.45,
      color: 'accent', color2: 'core', glow: 0.42, p: { radius: 0.49, hole: -0.1, bloom: 0.42 },
    });
    fx.sound('pop', { at: finish * fx.duration, pitch: 1.38, volume: 0.22 });
  },
});
