import { bump, defineEffect, fade, fall, keys } from '../../core/index.ts';
import { inkThread, paperSheet, penNib } from '../../shapes/ambient-letters-diaries.ts';

// One writing stroke per period: the nib is set down at the left, drags the thread across the paper at the feed
// rate, and then the line is blotted away from its start while the nib lifts, so every period begins on a clean sheet.
const PERIOD = 4;
const SET_DOWN = 0.25; // when the nib touches the paper
const WIPE_AT = 3.2; // when the line starts to be blotted away
const WIPE_END = 3.95;

export default defineEffect({
  id: 'ambient.letters-diaries',
  title: 'Ink thread from a nib',
  category: 'ambient',
  kind: 'trace',
  objects: ['paper', 'nib'],
  source: 'letters-diaries/ink-thread-from-nib',
  use: 'A fountain pen writes a glossy line across a sheet of paper, over and over, until the game stops it. Place it where a letter, a diary page or a signature is being written.',
  find: {
    en: ['ink line', 'fountain pen', 'handwriting', 'nib', 'writing a letter', 'diary', 'signature', 'ink trail', 'calligraphy'],
    zh: ['钢笔墨线', '手写', '写信', '日记', '签名', '书法', '墨迹'],
  },
  events: ['objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: 0.5,
  extent: 2.4,
  // The longest line, the tallest wave and the nib that leans out past the paper's right end.
  extentMax: 3.4,
  params: {
    feedRate: { default: 1.3, min: 0.7, max: 2.6, about: 'How fast the nib travels, in units a second; a slow pen does not finish its line before it is blotted away.' },
    nibWidth: { default: 0.12, min: 0.05, max: 0.25, about: 'Width of the ink thread, in units.' },
    reservoir: { default: 0.55, min: 0.3, max: 1, about: 'How far along the line the ink lasts before it thins into dashes; 1 for a pen that never runs low.' },
    sheen: { default: 0.7, min: 0, max: 1, about: 'How glossy and wet the ink looks; 0 for matte ink.' },
    waviness: { default: 0.3, min: 0.05, max: 0.55, about: 'How high the handwriting rises and falls, in units.' },
    waves: { default: 2, min: 1, max: 4, about: 'How many times the line rises and falls across the page.' },
    lineLength: { default: 3, min: 2.2, max: 4.4, about: 'Length of the line, in units; the paper grows with it.' },
    spatter: { default: 6, min: 0, max: 20, about: 'Ink droplets flicked off the nib each second; 0 for none.' },
    glints: { default: 3, min: 0, max: 10, about: 'Glints of light that twinkle on the wet ink each second; 0 for none.' },
  },
  variants: {
    crimson: {
      about: 'Deep red ink with a bright wet shine, for a warning, a vow or a love letter.',
      colors: ['#d11f3a', '#7a0f2a', '#ffd7c9'], params: { sheen: 1, glints: 6 },
    },
    broad: {
      about: 'A broad calligraphy nib: a thick, calm, glossy stroke with gentle waves and few droplets.',
      params: { nibWidth: 0.24, waviness: 0.15, waves: 1, sheen: 1, spatter: 2, reservoir: 0.8 },
    },
    scrawl: {
      about: 'A hurried, spiky scrawl with a thin nib, many droplets and ink that runs out early.',
      params: { feedRate: 2.4, nibWidth: 0.07, waviness: 0.5, waves: 4, spatter: 16, reservoir: 0.35, sheen: 0.3 }, speed: 1.1,
    },
    lowInk: {
      about: 'The pen is nearly dry: the thread breaks into dashes almost at once and loses its shine.',
      colors: ['#46506b', '#2a2f45', '#c9d1e8'], params: { reservoir: 0.3, sheen: 0.15, nibWidth: 0.1, spatter: 0 },
    },
    tape: {
      about: 'A long, thin, nearly straight ink line drawn steadily along a cream paper strip, like a recorder trace on paper tape.',
      colors: ['#1d2b4d', '#3b4a73', '#efe3c2'],
      params: { lineLength: 4.4, waviness: 0.05, waves: 1, nibWidth: 0.1, reservoir: 1, feedRate: 1.8, spatter: 0, glints: 1, sheen: 0.4 },
    },
    pulledThread: {
      about: 'A bright gold thread pulls from left to right with a slight ripple along its length.',
      colors: ['#ffe35a', '#bb640c', '#fff3a0'],
      parts: { paper: { off: true }, nib: { off: true } },
      params: { lineLength: 4.4, feedRate: 2.6, nibWidth: 0.17, waviness: 0.1, waves: 1, reservoir: 1, sheen: 1, spatter: 0, glints: 0 },
    },
    inkOnly: {
      about: 'Only the ink thread and its droplets, with no paper and no pen, to write over a page the game already draws.',
      parts: { paper: { off: true }, nib: { off: true } }, params: { nibWidth: 0.2, spatter: 14, glints: 6 },
    },
    highlighter: {
      about: 'A broad yellow highlighter sweeps along the ruled page, tracking the wavy handwriting line from end to end.',
      colors: ['#ffe600', '#8a6c00', '#eadfbc', '#fff6a8'],
      parts: { nib: { off: true } },
      params: { nibWidth: 0.25, sheen: 0.3, reservoir: 1, waviness: 0.34, waves: 2, lineLength: 4.4, feedRate: 2, spatter: 0, glints: 0 },
    },
  },
  build(fx) {
    const flat = fx.look.solid > 0;
    const len = fx.p.lineLength;
    const half = len / 2;
    const amp = fx.p.waviness;
    const hw = half + 0.4;
    const hh = amp + 0.75;
    const feed = fx.p.feedRate;
    const k = (fx.p.waves * Math.PI) / half;
    const wave = (x: number): number => amp * (Math.sin(k * x) + 0.35 * Math.sin(2.3 * k * x + 1));
    // How far along the line (0..1) the nib has got at layer time u, and where the blotting has got.
    const headAt = (u: number): number => Math.max(0, Math.min(1, (feed * (u * PERIOD - SET_DOWN)) / len));
    const tailAt = (u: number): number => {
      const t = Math.max(0, Math.min(1, (u * PERIOD - WIPE_AT) / (WIPE_END - WIPE_AT)));
      return Math.min(headAt(u), t * t * (3 - 2 * t));
    };

    fx.shape(paperSheet, {
      name: 'paper', space: 'ground', size: hw, color: 'accent', color2: 'secondary', alpha: 1,
      p: { hw, hh, corner: 0.14, rules: 4, shrink: 1 },
      close: { p: { shrink: keys([0, 1], [0.7, 0]) }, alpha: fall(0.6) },
    });

    fx.shape(inkThread, {
      name: 'ink', space: 'ground', size: hw, color: 'primary', color2: 'core', color3: 'secondary', alpha: 1,
      p: {
        head: headAt, tail: tailAt, run: fx.p.reservoir, width: fx.p.nibWidth, sheen: fx.p.sheen,
        amp, waves: fx.p.waves, half, span: hw,
      },
      close: { p: { width: fall(0) }, alpha: fall(0.4) },
    });

    // The nib rides the head of the line, tip on the ink, and lifts away when the line is blotted.
    fx.shape(penNib, {
      name: 'nib', space: 'ground', size: 0.9, color: 'accent', color2: 'core', alpha: keys([0, 0], [0.04, 1], [0.8, 1], [0.9, 0]),
      pos: (u) => {
        const x = -half + headAt(u) * len;
        const lift = Math.max(0, (u * PERIOD - WIPE_AT) / 0.5);
        return [x + 0.5 * lift, wave(x) + 0.3 * lift];
      },
      p: { ang: 0.95, len: 0.9, span: 0.9 },
      close: { size: fall(0), alpha: fall(0.3) },
    });

    // Droplets flicked off the pen near the line, and glints on the wet ink.
    const area = { shape: 'box', w: len, h: 2 * amp + 0.3 } as const;
    fx.sprites({
      name: 'spatter', sprite: 'mote', rate: fx.p.spatter * fx.intensity, life: [0.3, 0.7], from: area,
      speed: [0.2, 0.9], drag: 2, gravity: 0.6, size: [0.03, 0.07], sizeOver: fall(0.3),
      color: ['primary', 'secondary'], glow: 0.5, close: { size: fall(0) },
    });
    fx.sprites({
      name: 'glints', sprite: 'flare', rate: fx.p.glints * fx.intensity, life: [0.3, 0.6], from: area, speed: 0,
      size: [0.06, 0.12], sizeOver: bump(0.4), alphaOver: flat ? fade(0, 0) : bump(0.4), spin: [-2, 2],
      color: ['core', 'accent'], glow: 1, close: { size: fall(0) },
    });

    fx.sound('sweep', { loop: true, volume: 0.35 });
  },
});
