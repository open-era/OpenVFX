import { defineEffect, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dewBeads, dewLetters } from '../../shapes/dew-beads.ts';

type Controls = 'height' | 'spacing' | 'beads' | 'bead' | 'glint' | 'twinkles' | 'mist';

const TAU = 2 * Math.PI;
// Widest span a long label shrinks to fit, leaving room in the frame for the beads and mist.
const FIT_SPAN = 3.5;
const DEFAULT_HEIGHT = 1.18;

// Rows of a 5 by 7 hand-drawn bitmap alphabet, top row first, left pixel first. Used to choose the lit cells a
// dew bead rests on; the letters themselves are drawn by the host's own font.
function bits(...rows: string[]): readonly number[] {
  return rows.map(row => {
    let mask = 0;
    for (let i = 0; i < row.length; i++) if (row[i] === '1') mask |= 1 << i;
    return mask;
  });
}

const FONT: Record<string, readonly number[]> = {
  A: bits('01110', '10001', '10001', '11111', '10001', '10001', '10001'),
  B: bits('11110', '10001', '10001', '11110', '10001', '10001', '11110'),
  C: bits('01110', '10001', '10000', '10000', '10000', '10001', '01110'),
  D: bits('11110', '10001', '10001', '10001', '10001', '10001', '11110'),
  E: bits('11111', '10000', '10000', '11110', '10000', '10000', '11111'),
  F: bits('11111', '10000', '10000', '11110', '10000', '10000', '10000'),
  G: bits('01110', '10001', '10000', '10111', '10001', '10001', '01110'),
  H: bits('10001', '10001', '10001', '11111', '10001', '10001', '10001'),
  I: bits('01110', '00100', '00100', '00100', '00100', '00100', '01110'),
  J: bits('00111', '00010', '00010', '00010', '00010', '10010', '01100'),
  K: bits('10001', '10010', '10100', '11000', '10100', '10010', '10001'),
  L: bits('10000', '10000', '10000', '10000', '10000', '10000', '11111'),
  M: bits('10001', '11011', '10101', '10101', '10001', '10001', '10001'),
  N: bits('10001', '11001', '10101', '10011', '10001', '10001', '10001'),
  O: bits('01110', '10001', '10001', '10001', '10001', '10001', '01110'),
  P: bits('11110', '10001', '10001', '11110', '10000', '10000', '10000'),
  Q: bits('01110', '10001', '10001', '10001', '10101', '10010', '01101'),
  R: bits('11110', '10001', '10001', '11110', '10100', '10010', '10001'),
  S: bits('01111', '10000', '10000', '01110', '00001', '00001', '11110'),
  T: bits('11111', '00100', '00100', '00100', '00100', '00100', '00100'),
  U: bits('10001', '10001', '10001', '10001', '10001', '10001', '01110'),
  V: bits('10001', '10001', '10001', '10001', '10001', '01010', '00100'),
  W: bits('10001', '10001', '10001', '10101', '10101', '11011', '10001'),
  X: bits('10001', '10001', '01010', '00100', '01010', '10001', '10001'),
  Y: bits('10001', '10001', '01010', '00100', '00100', '00100', '00100'),
  Z: bits('11111', '00001', '00010', '00100', '01000', '10000', '11111'),
  '0': bits('01110', '10001', '10011', '10101', '11001', '10001', '01110'),
  '1': bits('00100', '01100', '00100', '00100', '00100', '00100', '01110'),
  '2': bits('01110', '10001', '00001', '00010', '00100', '01000', '11111'),
  '3': bits('11110', '00001', '00001', '01110', '00001', '00001', '11110'),
  '4': bits('00010', '00110', '01010', '10010', '11111', '00010', '00010'),
  '5': bits('11111', '10000', '10000', '11110', '00001', '00001', '11110'),
  '6': bits('01110', '10000', '10000', '11110', '10001', '10001', '01110'),
  '7': bits('11111', '00001', '00010', '00100', '01000', '01000', '01000'),
  '8': bits('01110', '10001', '10001', '01110', '10001', '10001', '01110'),
  '9': bits('01110', '10001', '10001', '01111', '00001', '00001', '01110'),
  '+': bits('00000', '00100', '00100', '11111', '00100', '00100', '00000'),
  '-': bits('00000', '00000', '00000', '11111', '00000', '00000', '00000'),
  '!': bits('00100', '00100', '00100', '00100', '00100', '00000', '00100'),
  '?': bits('01110', '10001', '00001', '00010', '00100', '00000', '00100'),
  '.': bits('00000', '00000', '00000', '00000', '00000', '00110', '00110'),
  ':': bits('00000', '00110', '00110', '00000', '00110', '00110', '00000'),
  '/': bits('00001', '00010', '00010', '00100', '01000', '01000', '10000'),
};

function widthOf(ch: string): number {
  if (ch === ' ') return 0.36;
  if (ch in FONT) return ch === 'M' || ch === 'W' ? 0.92 : 0.7;
  return 1.0;
}

// Centres of the lit cells of a glyph, in letter-cell coordinates (x right, y up, 6 by 8 cells around the origin).
function litCells(rows: readonly number[]): [number, number][] {
  const cells: [number, number][] = [];
  rows.forEach((mask, r) => {
    for (let c = 0; c < 5; c++) if ((mask >> c) & 1) cells.push([c - 2, 3 - r]);
  });
  return cells;
}

// Any script the alphabet does not cover (for example CJK) gets beads seeded across the character's own box.
const WIDE_CELLS: [number, number][] = Array.from({ length: 51 }, (_, k): [number, number] =>
  k < 35 ? [k % 5 - 2, 3 - Math.floor(k / 5)] : [(k - 35) % 4 - 1.5, Math.floor((k - 35) / 4) - 1.5]);

// x,y hundredths of a cell packed into one number, safely exact in 32-bit float.
function pack(x: number, y: number): number {
  return Math.round((x + 10) * 100) * 2048 + Math.round((y + 10) * 100);
}

function glyphParams(rows: readonly number[]): Record<string, number> {
  return { r0: rows[0]!, r1: rows[1]!, r2: rows[2]!, r3: rows[3]!, r4: rows[4]!, r5: rows[5]!, r6: rows[6]! };
}

const closeSize = (u: number) => Math.max(0, 1 - (u / 0.42) ** 2);

function word(calm: boolean) {
  return (fx: Fx<Controls>) => {
    const { height, spacing, beads, bead, glint, twinkles, mist } = fx.p as Record<Controls, number>;
    const raw = Array.from(fx.label.trim() || 'DEW');
    const chars = raw.length > 0 ? raw : ['D', 'E', 'W'];
    const n = chars.length;
    const widths = chars.map(widthOf);
    const natural = (heights: number) => widths.reduce((sum, w) => sum + w * heights, 0) +
      chars.slice(1).reduce((sum, _, i) => sum + 0.5 * (widths[i]! + widths[i + 1]!) * spacing * heights, 0);
    // A long label shrinks by the factor that fits it at the default height, so height still scales it.
    const h = height * Math.min(1, FIT_SPAN / natural(DEFAULT_HEIGHT));
    const total = natural(h);
    const c = h / 7;
    const quadW = 3.8 * c, quadH = 4.8 * c;
    const y0 = 0.06 * h;
    const phase = fx.rand.range(0, 1);
    const sway = calm ? 0 : 0.032 * h;
    const cycles = calm ? 1 : Math.max(1, Math.round(twinkles));

    // Where each character sits along the line.
    const xs: number[] = [];
    let cursor = -total / 2;
    for (let i = 0; i < n; i++) {
      const w = widths[i]! * h;
      xs.push(cursor + w / 2);
      cursor += w + (i + 1 < n ? 0.5 * (widths[i]! + widths[i + 1]!) * spacing * h : 0);
    }
    const bob = (i: number) => (u: number) => y0 + sway * Math.sin(TAU * (u + phase + i * 0.11));
    const count = Math.round(beads);

    // Dew mist drifting up off the whole word: real 3D motes in a box in front of and behind the letters.
    fx.field({
      name: 'mist', sprite: 'mote', rate: mist * fx.intensity, life: [1, 1.5],
      from3d: { shape: 'box', w: Math.min(Math.max(0.9, total + 0.35), 3.45), h: h * 1.15, d: 0.9 },
      dir: Math.PI / 2, spread: 1.0, tilt: 0.55, speed: [0.03, 0.12],
      gravity: -0.18, drag: 1.0, size: [0.045, 0.095], sizeOver: fade(0.18, 0.35),
      alphaOver: fade(0.15, 0.4), color: ['accent', 'primary', 'secondary'], glow: 0.85,
      close: { size: closeSize },
    });

    // The letters: wet glyphs from the bitmap alphabet, or the host font when the label uses a script it lacks.
    for (let i = 0; i < n; i++) {
      const ch = chars[i]!;
      if (ch !== ' ') {
        const rows = FONT[ch.toUpperCase()];
        if (rows) {
          fx.shape(dewLetters, {
            name: 'letters', pos: u => [xs[i]!, bob(i)(u)], size: [quadW, quadH],
            color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.3,
            close: { size: closeSize }, p: glyphParams(rows),
          });
        } else {
          fx.text({
            name: 'letters', text: ch, pos: u => [xs[i]!, bob(i)(u)], size: h * 1.05,
            color: 'primary', close: { size: closeSize },
          });
        }
      }
    }

    // Dew beads resting on each character's strokes.
    for (let i = 0; i < n; i++) {
      const ch = chars[i]!;
      if (ch !== ' ') {
        const cells = (FONT[ch.toUpperCase()] ? litCells(FONT[ch.toUpperCase()]!) : WIDE_CELLS);
        const picks: [number, number][] = [];
        const seen = new Set<number>();
        let tries = 0;
        while (picks.length < Math.min(8, Math.max(1, count)) && picks.length < cells.length && tries < 80) {
          const k = Math.min(cells.length - 1, Math.floor(fx.rand.range(0, cells.length)));
          if (!seen.has(k)) {
            seen.add(k);
            const cell = cells[k]!;
            const jx = fx.rand.range(-0.18, 0.18), jy = fx.rand.range(-0.18, 0.18);
            const rr = bead * fx.rand.range(0.72, 1.12);
            const f = fx.rand.range(0, 1);
            picks.push([pack(cell[0] + jx, cell[1] + jy), pack(rr, f)]);
          }
          tries++;
        }
        for (let g = 0; g < picks.length; g += 4) {
          const group = picks.slice(g, g + 4);
          const p: Record<string, number> = { glint, cycles };
          for (let j = 0; j < 4; j++) {
            const slot = group[j];
            p[`q${j}`] = slot ? slot[0] : 0;
            if (slot) {
              const ix = Math.floor(slot[1] / 2048), iy = slot[1] - ix * 2048;
              p[`r${j}`] = ix * 0.01 - 10;
              p[`f${j}`] = iy * 0.01 - 10;
            } else {
              p[`r${j}`] = 0;
              p[`f${j}`] = 0;
            }
          }
          fx.shape(dewBeads, {
            name: 'beads', pos: u => [xs[i]!, bob(i)(u)], size: [quadW, quadH],
            color: 'secondary', color2: 'accent', color3: 'accent', glow: 0.55,
            close: { size: closeSize }, p,
          });
        }
      }
    }

    fx.sound('sparkle', { at: 0.04, volume: 0.16, pitch: 1.2 });
    fx.sound('drip', { at: 1.45, volume: 0.1, pitch: 1.42 });
  };
}

export default defineEffect({
  id: 'text.dew-sparkle-letters',
  title: 'Sparkling dew on letters',
  category: 'text',
  use: 'Play over a title, menu word or score to let dew beads settle on its letters and flash in the morning light.',
  find: {
    en: ['sparkling dew on letters', 'dew drops glistening on a word', 'wet dewy lettering with twinkling beads',
      'morning moisture sparkling over text', 'glistening droplets resting on letters'],
    zh: ['字母上的闪亮露珠', '露水点缀的文字', '晨露闪烁的字母', '晶莹露珠覆盖的字', '带露珠的闪亮文字'],
  },
  events: ['weather.rain'],
  timing: 'loop', duration: 3, release: 0.6,
  extent: 1.95, extentMax: 2.85,
  needs: ['text'], kind: 'glyph', objects: [],
  params: {
    height: { default: DEFAULT_HEIGHT, min: 0.85, max: 1.45, about: 'Cap height of the letters in units; a long label shrinks to fit.' },
    spacing: { default: 1.28, min: 1, max: 1.75, about: 'Space between neighbouring letters, as a share of their own width.' },
    beads: { default: 6, min: 1, max: 8, about: 'Dew beads resting on each letter.' },
    bead: { default: 0.6, min: 0.42, max: 0.78, about: 'Radius of a dew bead, as a share of one letter cell.' },
    glint: { default: 1.35, min: 0.5, max: 2, about: 'Length of the four-point star gleam on each bead.' },
    twinkles: { default: 2, min: 1, max: 4, about: 'Star gleams each bead gives in one cycle.' },
    mist: { default: 14, min: 4, max: 24, about: 'Dew mist motes drifting off the letters per second.' },
  },
  variants: {
    morning: {
      about: 'Cool dawn blues with beads gleaming softly across the word.',
      colors: ['#8fe6ff', '#2a6fb8', '#fff0a8', '#f4fdff'],
      params: { beads: 6, bead: 0.58, glint: 1.4, twinkles: 2 }, speed: 0.88,
    },
    heavy: {
      about: 'Large heavy beads crowd every letter and flash bright star gleams.',
      colors: ['#d6fff2', '#1f7a86', '#ffe37a', '#ffffff'],
      params: { height: 1.3, beads: 8, bead: 0.76, glint: 1.8, twinkles: 3, mist: 16 }, speed: 1.14,
    },
    misty: {
      about: 'A fine drifting mist surrounds slender letters with slower, smaller beads.',
      colors: ['#b9ffe9', '#1d6f63', '#e8fffb', '#f8fffd'],
      params: { spacing: 1.55, beads: 4, bead: 0.55, glint: 1.05, twinkles: 1, mist: 22 }, speed: 0.8,
    },
  },
  build: word(false),
  reduced: word(true),
});
