import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { petalPrint, printHeart, printPaper } from '../../shapes/flower-print.ts';

export default defineEffect({
  id: 'liquid.flower-print',
  title: 'Flower print soaking into paper',
  category: 'liquid',
  use: 'Place on a journal page or card when a pressed flower leaves a wet imprint that bleeds along the paper fibres.',
  find: {
    en: ['flower print soaking into paper', 'floral ink stamp', 'bleeding petal edges', 'watercolour blossom imprint', 'pressed flower stain'],
    zh: ['花朵印迹渗入纸张', '花瓣边缘晕染', '花卉印章', '水彩花印', '压花拓印'],
  },
  events: ['ui.confirm', 'ui.select'],
  timing: 'once', duration: 2.4, extent: 1.85, extentMax: 2.55,
  kind: 'creep', objects: ['paper'], elemental: true,
  params: {
    radius: { default: 1.72, min: 1.1, max: 2.3, about: 'Scale of the flower and its paper in scene units.' },
    petals: { default: 5, min: 4, max: 9, about: 'Number of petals on the flower stamp.' },
    breadth: { default: 0.94, min: 0.62, max: 1.1, about: 'Width of each petal relative to its sector.' },
    notch: { default: 0.075, min: 0.01, max: 0.13, about: 'Depth of the cleft at the tip of each petal.' },
    bleed: { default: 0.078, min: 0.025, max: 0.105, about: 'Distance the wet pigment wicks beyond the print.' },
    soakTime: { default: 1.15, min: 0.42, max: 1.65, about: 'Seconds for the wet fringe to saturate the fibres.' },
    heart: { default: 0.31, min: 0.23, max: 0.42, about: 'Span of the pollen head relative to the print.' },
    grain: { default: 0.55, min: 0.15, max: 1, about: 'Contrast of the fine grain and laid lines in the paper.' },
  },
  variants: {
    cherry: { about: 'A pink five-petal seal with deep notches and a slender rim for a spring letter.', colors: ['#f683ab', '#a22656', '#ffa758'], params: { notch: 0.13, bleed: 0.035, breadth: 1.06 } },
    cornflower: { about: 'A narrow blue star of nine petals for a botanical notebook.', colors: ['#6496f5', '#342269', '#b479f8'], params: { petals: 9, breadth: 0.69, heart: 0.24, notch: 0.025 } },
    wetPoppy: { about: 'Four broad red lobes leak a heavy wash into damp paper.', colors: ['#fa6645', '#932033', '#ffc437'], params: { petals: 4, breadth: 1.08, bleed: 0.105, soakTime: 1.6, heart: 0.4 } },
    marbledInk: {
      about: 'A slow indigo ink blossom with bright turquoise veins and a wet speckled halo that unfurl slowly into the paper.',
      colors: ['#1c3a8c', '#0b1638', '#48d2c8'],
      speed: 0.8,
      params: { radius: 1.86, petals: 6, breadth: 1, notch: 0.05, bleed: 0.105, soakTime: 1.65, heart: 0.33, grain: 0.72 },
      parts: { bleed: { delay: 0.1 } },
    },
  },
  build(fx) {
    const { radius, petals, breadth, notch, bleed, soakTime, heart, grain } = fx.p as Record<
      'radius' | 'petals' | 'breadth' | 'notch' | 'bleed' | 'soakTime' | 'heart' | 'grain', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const rot = fx.rand.range(-0.53, 0.53);
    const count = Math.round(petals);
    const life = 2.28;
    const exit = keys([0, 1], [0.77, 1], [0.85, 0.88], [0.98, 0], [1, 0]);
    const press = (u: number) => ease.outCubic(clamp01((u * life - 0.1) / 0.52));
    const wet = (u: number) => Math.sqrt(clamp01((u * life - 0.26) / soakTime));
    const body = (u: number) => size * exit(u);
    fx.shape(printPaper, {
      name: 'paper', space: 'ground', pos: [0, 0, 0], dur: life,
      size: u => body(u) * ease.outCubic(clamp01(u * 14)),
      rot: fx.rand.range(-0.065, 0.065), color: fx.recoloured('paper', true) ? 'primary' : 'core',
      color2: 'secondary', color3: 'accent', glow: 0, p: { grain },
    });
    const stamp = { petals: count, breadth, notch, press, wet, bleed };
    fx.shape(petalPrint, {
      name: 'bleed', space: 'ground', pos: [0, 0, 0.005], dur: life, size: body, rot,
      color: 'accent', color2: 'primary', color3: 'secondary',
      glow: 0, p: { ...stamp, fringe: 1 },
    });
    fx.shape(petalPrint, {
      name: 'petals', space: 'ground', pos: [0, 0, 0.01], dur: life, size: body, rot,
      color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0, p: { ...stamp, fringe: 0 },
    });
    fx.shape(printHeart, {
      name: 'pollen', space: 'ground', pos: [0, 0, 0.015], dur: life,
      size: u => body(u) * heart * ease.outCubic(clamp01((u * life - 0.12) / 0.26)),
      rot: rot + Math.PI / (2 * count), color: 'accent', color2: 'primary', color3: 'secondary',
      glow: 0, p: { rays: 2 * count },
    });
    fx.sound('hit', { at: 0.1, volume: 0.24, pitch: 0.74 });
  },
});
