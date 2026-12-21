import { defineEffect, keys } from '../../core/index.ts';
import { numberPad } from '../../shapes/numbered-floor-tiles.ts';

export default defineEffect({
  id: 'light.numbered-floor-tiles', title: 'Lit numbers on floor squares', category: 'light',
  use: 'Place at the centre of a floor puzzle to light up its numbered stepping tiles in sequence.',
  find: {
    en: ['lit numbers on floor squares', 'numbered floor tiles', 'glowing digit stepping pads', 'light up puzzle floor', 'illuminated number grid'],
    zh: ['地面发光数字方格', '数字地砖', '发光数字踏板', '解谜地板', '数字灯阵'],
  },
  events: ['objective'], kind: 'lamprow', objects: ['tiles'], elemental: true,
  timing: 'loop', duration: 4, release: 0.48, extent: 2.6, extentMax: 3.6,
  params: {
    radius: { default: 2.6, min: 1.7, max: 3.6, about: 'Half the width of the illuminated floor.' },
    rows: { default: 3, min: 1, max: 3, about: 'Number of rows of three squares.' },
    start: { default: 1, min: 0, max: 9, about: 'First digit in the sequence, wrapping after nine.' },
    gap: { default: 0.075, min: 0.035, max: 0.2, about: 'Space between adjacent plates as a fraction of their pitch.' },
    glyph: { default: 1.1, min: 0.82, max: 1.22, about: 'Height of the digit in each illuminated frame.' },
    trail: { default: 1.9, min: 0.85, max: 2.9, about: 'How many tile intervals the light takes to cool.' },
    tilt: { default: 0.12, min: 0, max: 0.23, about: 'Foreshortening of the far row, with 0 for a top-down grid.' },
  },
  variants: {
    crossing: { about: 'A single line of three amber stepping stones across a gap.', colors: ['#ffa626', '#702843', '#fff493'], params: { rows: 1, gap: 0.18, tilt: 0.04 } },
    keypad: { about: 'A tightly spaced top-down keypad with oversized digits.', params: { tilt: 0, gap: 0.04, glyph: 1.22, radius: 2.1 } },
    duet: { about: 'Two banks of violet dance pads with a quick, narrow chase.', colors: ['#ad76ff', '#34187a', '#ff80cc'], speed: 1.35, params: { rows: 2, start: 4, trail: 1, tilt: 0.19 } },
    pointer: { about: 'A single line of dark bronze engraved digits, each picked out alone by a travelling lamp.', colors: ['#ffb43c', '#1a1512', '#8a6630'], speed: 0.85, params: { rows: 1, gap: 0.09, glyph: 1.18, trail: 0.85, tilt: 0.05, radius: 2.4 } },
  },
  build(fx) {
    const { radius, rows, start, gap, glyph, trail, tilt } = fx.p as Record<'radius' | 'rows' | 'start' | 'gap' | 'glyph' | 'trail' | 'tilt', number>;
    const offset = fx.rand.range(0, 1);
    const phase = (u: number) => offset + (fx.reduced ? 0 : u);
    const p = { rows: Math.round(rows), start: Math.round(start), gap, glyph, trail, tilt, phase };
    const close = { size: keys([0, 1], [0.09, 1], [0.52, 0.18], [0.67, 0]) };
    const common = { size: radius, space: 'ground', close } as const;
    fx.shape(numberPad, { ...common, name: 'tiles', color: 'secondary', color2: 'primary', color3: 'accent', p: { ...p, layer: 0 } });
    fx.shape(numberPad, { ...common, name: 'rims', color: 'primary', color2: 'accent', color3: 'core', glow: 0.42 * fx.look.edge, p: { ...p, layer: 1 } });
    fx.shape(numberPad, { ...common, name: 'digits', color: 'accent', color2: 'core', color3: 'primary', glow: 0.52 * fx.look.edge, p: { ...p, layer: 2 } });
    fx.sound('rise', { volume: 0.32 });
    fx.sound('pop', { when: 'stop', volume: 0.23 });
  },
});
