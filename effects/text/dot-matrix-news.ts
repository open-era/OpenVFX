import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { newsLamps, newsPanel, newsRail } from '../../shapes/dot-matrix-news.ts';

// One base-32 digit per scan line; bit 4 is the leftmost diode.
const letters: Record<string, string> = {
  A: 'EHHVHHH', B: 'UHHUHHU', C: 'FGGGGGF', D: 'UHHHHHU', E: 'VGGUGGV',
  F: 'VGGUGGG', G: 'FGGNHHE', H: 'HHHVHHH', I: 'E44444E', J: '71111HE', K: 'HIKOKIH',
  L: 'GGGGGGV', M: 'HRLLHHH', N: 'HHPLJHH', O: 'EHHHHHE', P: 'UHHUGGG', Q: 'EHHHLIF',
  R: 'UHHUKIH', S: 'FGGE11U', T: 'V444444', U: 'HHHHHHE', V: 'HHHHHA4', W: 'HHHLLLA',
  X: 'HHA4AHH', Y: 'HHA4444', Z: 'V1248GV',
  '0': 'EHJLPHE', '1': '4C4444E', '2': 'EH1248V', '3': 'U11E11U', '4': '26AIV22',
  '5': 'VGGU11U', '6': 'EGGUHHE', '7': 'V124888', '8': 'EHHEHHE', '9': 'EHHF11E',
  ' ': '0000000', '.': '0000044', ':': '0440440', '!': '4444404', '?': 'EH12404',
  '/': '112448G', '+': '004V400', '-': '000V000', '%': 'OP248J3', '>': '8421248',
  '<': '1248421', '#': '0AVAVA0', ',': '0000048', '•': '004E400',
};

// Build the circular shift register once. Each frame reads only the two words
// for the current column, no matter how long the bulletin is.
function build(fx: Fx) {
  const { columns, pitch, radius, padding, bevel, segments, rail, passes } = fx.p as
    Record<'columns' | 'pitch' | 'radius' | 'padding' | 'bevel' | 'segments' | 'rail' | 'passes', number>;
  const span = Math.round(columns / 2) * 2;
  const unit = pitch * Math.sqrt(fx.intensity);
  const w = (span / 2 + padding) * unit;
  const h = (3.5 + padding) * unit;
  const calm = fx.reduced === true;
  const phase = fx.rand.next();
  const label = fx.label.trim().replace(/\s+/g, ' ');
  const text = Array.from(label.toUpperCase());
  const caption = text.some(ch => !letters[ch]) || (calm && text.length * 6 > span);
  const headline = caption || !label ? 'NEWS•LIVE' : calm ? `${text.join('')}•NEWS` : `NEWS•${text.join('')}`;
  const tape = Array.from(`${headline}•`);
  const period = tape.length * 6;
  const advance = (u: number) => calm ? 0 : Math.floor(u * period * Math.round(passes));
  const data: Record<string, (u: number) => number> = {};
  for (let y = 0; y < 7; y++) {
    const words: number[] = [];
    let register = 0;
    for (let i = period + 19; i >= 0; i--) {
      const glyph = letters[tape[Math.floor(i / 6) % tape.length]!]!;
      const x = i % 6;
      const bit = x === 5 ? 0 : (parseInt(glyph[y]!, 32) >> (4 - x)) & 1;
      register = ((register << 1) | bit) & ((1 << 21) - 1);
      if (i < period) words[i] = register;
    }
    data[`a${y}`] = u => words[advance(u) % period]!;
    data[`b${y}`] = u => words[(advance(u) + 21) % period]!;
  }

  const close = { size: keys([0, 1], [0.15, 0.96], [0.68, 0], [1, 0]) };
  fx.shape(newsPanel, {
    name: 'bezel', size: [w * 1.06, h * 1.17], color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0, p: { span, pad: padding, bevel }, close,
  });
  fx.shape(newsLamps, {
    name: 'headline', size: [span * unit * 0.54, 4.2 * unit], color: 'primary', color2: 'accent', color3: 'core',
    glow: 0.42, p: { ...data, span, radius }, close,
  });
  for (const side of [-1, 1]) {
    fx.shape(newsRail, {
      name: 'rails', pos: [0, side * (3.5 + padding * 0.49) * unit], size: [span * unit * 0.56, padding * unit * 0.50],
      color: 'secondary', color2: 'accent', color3: 'core', glow: 0.25,
      p: { count: Math.round(segments), weight: rail, phase: u => phase + side * (calm ? 0 : u) },
      close: { size: keys([0, 1], [0.33, 0], [1, 0]) },
    });
  }
  // Keep scripts outside this alphabet legible in the host's own typeface.
  if (caption) {
    fx.text({ name: 'headline', text: label, color: 'primary', pos: [0, -h - 3.3 * unit],
      size: Math.min(4.5 * unit, 1.5 * w / text.length), close });
  }
  fx.sound('pop', { volume: 0.18 });
}

export default defineEffect({
  id: 'text.dot-matrix-news', title: 'Dot-matrix news ticker', category: 'text',
  use: 'Place at the foot of a scoreboard to scroll a news bulletin in LED capitals, with other scripts captioned below.',
  find: {
    en: ['scrolling dotted news text', 'dot matrix news ticker', 'LED headline crawl', 'moving marquee letters', 'scrolling bulletin'],
    zh: ['点阵新闻滚动字幕', '跑马灯文字', '发光点阵字', '新闻快讯横幅'],
  },
  kind: 'glyph', objects: ['bezel'], needs: ['text'], events: ['ui.ready'],
  timing: 'loop', duration: 6, release: 0.45, extent: 3.3, extentMax: 4.6,
  params: {
    columns: { default: 36, min: 28, max: 42, about: 'Number of visible lamp columns, in pairs.' },
    pitch: { default: 0.16, min: 0.12, max: 0.19, about: 'Space between neighboring lamps in effect units.' },
    radius: { default: 0.39, min: 0.3, max: 0.47, about: 'Radius of each lit dot as a fraction of its cell.' },
    padding: { default: 1.7, min: 1.25, max: 2.6, about: 'Depth of the border in rows of lamps.' },
    bevel: { default: 1, min: 0.3, max: 2.2, about: 'Diagonal cut at each end of the bezel in lamp pitches.' },
    segments: { default: 22, min: 8, max: 38, about: 'Number of signal bars in each rail.' },
    rail: { default: 0.76, min: 0.42, max: 1, about: 'Thickness of the two signal rails.' },
    passes: { default: 1, min: 1, max: 3, about: 'Whole bulletin passes per six-second cycle.' },
  },
  variants: {
    breaking: { about: 'Large close-set red and amber lamps run a double-speed alert.',
      colors: ['#ff502c', '#831830', '#ffdc58'], params: { radius: 0.46, columns: 30, passes: 2, rail: 1 } },
    terminal: { about: 'Fine green phosphor dots run across a wide display without signal rails.',
      colors: ['#5dff87', '#13664a', '#c7ff75'], params: { columns: 42, radius: 0.32, padding: 1.3 }, parts: { rails: { off: true } } },
    compact: { about: 'A short ticker with a deep chamfered surround fits a small score panel.',
      params: { columns: 28, pitch: 0.13, segments: 9, bevel: 2.1, padding: 2.45 } },
  },
  build, reduced: build,
});
