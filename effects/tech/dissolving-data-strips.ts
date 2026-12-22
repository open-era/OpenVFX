import { defineEffect, fade, keys } from '../../core/index.ts';
import { dataTape } from '../../shapes/tech-dissolving-data-strips.ts';

export default defineEffect({
  id: 'tech.dissolving-data-strips',
  title: 'Dissolving data strips',
  category: 'tech',
  kind: 'strips',
  objects: [],
  use: 'Centre on a deleted file or vanishing hologram to erase bowed strips of binary code into loose bits from left to right.',
  find: {
    en: ['dissolving data strips', 'binary ribbons', 'digital erasure', 'code disintegration', 'delete hologram', 'fragmenting data tapes'],
    zh: ['数据条消散', '二进制丝带', '数字抹除', '代码碎裂', '全息消解'],
  },
  events: ['ui.ready'],
  timing: 'once',
  duration: 1.5,
  extent: 2.25,
  extentMax: 3.05,
  elemental: true,
  params: {
    rows: { default: 6, min: 3, max: 9, about: 'Number of stacked data strips, rounded to whole rows.' },
    length: { default: 1.95, min: 1.25, max: 2.65, about: 'Half-length of the longest strip in units.' },
    height: { default: 1.42, min: 0.94, max: 1.82, about: 'Half-height of the stack in units.' },
    thickness: { default: 0.72, min: 0.46, max: 0.86, about: 'Fraction of each row occupied by the printed tape.' },
    digits: { default: 15, min: 8, max: 22, about: 'Number of binary digits across a full strip.' },
    bow: { default: 0.34, min: 0.03, max: 0.65, about: 'Depth of the bend across the strips in units.' },
    stagger: { default: 0.22, min: 0.04, max: 0.4, about: 'Fraction of the erase cycle separating the first and last read heads.' },
    fragments: { default: 45, min: 12, max: 90, about: 'Number of bits shed across the moving erase front.' },
  },
  variants: {
    purge: {
      about: 'Three chunky red warning strips disappear in a quick purge.',
      colors: ['#ff4936', '#a92154', '#ffcf64'], speed: 1.35,
      params: { rows: 3, digits: 9, height: 0.98, stagger: 0.08, thickness: 0.84 },
    },
    terminal: {
      about: 'A tall bank of tightly packed green readouts clears one line at a time.',
      colors: ['#09aa76', '#15568a', '#a1f65b'],
      params: { rows: 9, digits: 21, height: 1.8, bow: 0.05, stagger: 0.39, fragments: 18 },
    },
    unravel: {
      about: 'Long violet ribbons bow deeply and scatter a cloud of bright fragments in slow motion.',
      colors: ['#8a62ff', '#5236ad', '#ffabec'], speed: 0.75,
      params: { length: 2.5, rows: 4, thickness: 0.56, bow: 0.64, fragments: 86 },
    },
  },
  build(fx) {
    const { rows, length, height, thickness, digits, bow, stagger, fragments } = fx.p;
    const count = Math.round(rows);
    const quad = Math.max(length + 0.09, height + bow * 0.56 + 0.08);
    const dur = 1.35;
    const layout = {
      rows: count, pitch: 2 * height / (quad * count), span: length / quad,
      fillRatio: thickness, cells: Math.round(digits), bow: bow / quad, lag: stagger,
    };
    const glow = fx.look.edge > 0.2 ? Math.min(1, Math.sqrt(fx.intensity) * 0.65) : 0;
    fx.shape(dataTape, {
      name: 'strips', facing: 'upright', pos: [0, 0, -0.024 * quad], dur, size: quad, color: 'secondary', color2: 'primary', color3: 'accent',
      glow: 0.24 * glow, p: { ...layout, pass: 0 },
    });
    fx.shape(dataTape, {
      name: 'digits', facing: 'upright', pos: [0, 0, 0.004 * quad], dur, size: quad, color: 'accent', color2: 'core', color3: 'primary',
      glow, p: { ...layout, pass: 1 },
    });
    fx.shape(dataTape, {
      name: 'readHeads', facing: 'upright', pos: [0, 0, 0.032 * quad], dur, size: quad, color: 'accent', color2: 'primary', color3: 'core',
      glow, p: { ...layout, pass: 2 },
    });

    // Each short burst comes from a later column; the debris trails the cut.
    for (let i = 0; i < 6; i += 1) {
      const f = (i + 0.5) / 6;
      const x = length * (f * 1.64 - 0.82);
      const time = dur * (0.08 + 0.45 * stagger + f * (0.77 - stagger));
      const size = fx.rand.range(0.082, 0.115) / Math.sqrt(fx.look.chunk);
      fx.sprites({
        name: 'looseBits', sprite: 'shard', at: time, emit: 0.1,
        count: fragments * fx.intensity / 6, life: [0.19, Math.min(0.37, 1.32 - time)],
        from: { shape: 'box', w: length * 0.19, h: height * 1.76, at: [x, 0] },
        depthOffset: (pt) => 0.08 * quad + (pt.r[3]! - 0.5) * 0.85 * quad,
        dir: Math.PI, spread: 1.32, speed: [0.65, 1.85], drag: 2.8, gravity: -1.2,
        rot: 0, size: [size, size * 1.48], aspect: [1, 2.15],
        sizeOver: keys([0, 0.55], [0.16, 1], [0.52, 0.83], [1, 0]), alphaOver: fade(0.12, 0.38),
        color: ['core', 'accent', 'primary'], glow,
      });
    }
    fx.sound('sweep', { at: 0.07, pitch: 1.48, volume: 0.42 });
    fx.sound('whoosh', { at: 0.61, pitch: 1.72, volume: 0.23 });
  },
});
