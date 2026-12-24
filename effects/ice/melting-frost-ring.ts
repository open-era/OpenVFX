import { defineEffect, keys } from '../../core/index.ts';
import { ironPanel, thawingRime, meltBeads } from '../../shapes/ice-melting-frost-ring.ts';

export default defineEffect({
  id: 'ice.melting-frost-ring',
  title: 'Melting frost ring on iron',
  category: 'ice',
  use: 'Place over a frozen mechanism as its icy seal melts and the iron underneath shows through.',
  find: {
    en: ['melting frost ring on iron', 'thaw frozen metal', 'ice circle dissolving', 'rime turns to water beads'],
    zh: ['铁板上的霜环融化', '金属解冻', '冰圈化成水珠'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: 2.2,
  extent: 1.6,
  extentMax: 2.1,
  kind: 'creep',
  objects: ['iron'],
  elemental: true,
  params: {
    radius: { default: 1.55, min: 1, max: 2.05, about: 'Half size of the iron plate and its seal.' },
    width: { default: 0.13, min: 0.08, max: 0.18, about: 'Thickness of the crust at full frost.' },
    points: { default: 18, min: 6, max: 32, about: 'Number of crystal points or flower petals.' },
    thaw: { default: 0.32, min: 0.2, max: 0.48, about: 'Fraction of the play before melting starts.' },
    drops: { default: 16, min: 8, max: 26, about: 'Number of pools that collect along the rim.' },
    beadSize: { default: 0.08, min: 0.05, max: 0.12, about: 'Size of the largest beads of meltwater.' },
    petal: { default: 0, min: 0, max: 1, about: 'Rounded petal length before thawing, 0 for a plain ring.' },
  },
  variants: {
    shrinkingIceCircles: {
      about: 'A frost rim splits into blue circles that shrink in place on frozen ground.',
      colors: { primary: '#62ccf4', secondary: '#185ca8', accent: '#94e6ff', core: '#ffffff' },
      parts: { iron: { off: true } },
      speed: 0.6, params: { radius: 1.9, points: 32, width: 0.08, drops: 8, beadSize: 0.12, thaw: 0.2 },
    },
    whiteFlower: {
      about: 'White petals melt outwards into a frost ring for a winter blossom spell.',
      parts: { iron: { off: true } },
      colors: { primary: '#d9f3ff', secondary: '#244e9a', accent: '#3574bc', core: '#ffffff' },
      params: { petal: 1, points: 8, width: 0.095, drops: 11, thaw: 0.46 },
    },
    blackIce: {
      about: 'A thick slow thaw with deep blue ice and a handful of heavy water drops.',
      colors: ['#409ecd', '#1a294a', '#7ca8d9'],
      speed: 0.78, params: { drops: 9, beadSize: 0.12, width: 0.18, points: 12 },
    },
    flashThaw: {
      about: 'A thin crust breaks quickly into a fine spray of beads on a warm surface.',
      speed: 1.6, params: { drops: 25, beadSize: 0.055, points: 30, width: 0.08, thaw: 0.21 },
    },
    soapFoamRings: {
      about: 'Pale soap foam rings thin and clear away on their own, suds sliding off leather.',
      colors: { primary: '#ecfcff', secondary: '#2f7f9a', accent: '#8fd8ea', core: '#ffffff' },
      parts: { iron: { off: true } },
      speed: 0.85,
      params: { points: 26, width: 0.18, drops: 22, beadSize: 0.06, thaw: 0.26 },
    },
    frozenSteelFracture: {
      about: 'Wide spiky frost crystals crack and shatter off a cold steel plate with no meltwater.',
      colors: { primary: '#cfe9ff', secondary: '#405064', accent: '#8fb3cf', core: '#eef8ff' },
      parts: { water: { off: true } },
      speed: 1.4,
      params: { radius: 1.85, width: 0.18, points: 22, thaw: 0.2, drops: 8, beadSize: 0.05 },
    },
  },
  build(fx) {
    const { radius, points, width, thaw, drops, beadSize, petal } = fx.p;
    const size = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.next() * Math.PI * 2;
    const dur = 2.2;
    const melt = keys([thaw, 0], [0.79, 1]);
    const base = { space: 'ground', dur, glow: 0 } as const;
    fx.shape(ironPanel, {
      ...base, name: 'iron', color: 'secondary', color2: 'accent', color3: 'core',
      p: { neutral: fx.recoloured('iron') ? 0 : 0.72 },
      size: keys([0, size * 0.85], [0.08, size], [0.8, size], [0.93, size * 0.35], [0.985, 0]),
    });
    fx.shape(meltBeads, {
      ...base, name: 'water', color: 'primary', color2: 'secondary', color3: 'core',
      size: keys([0.84, size], [0.86, 0]),
      p: { drops: Math.round(drops), bead: beadSize, phase, melt, dry: keys([0.68, 0], [0.84, 1]) },
    });
    fx.shape(thawingRime, {
      ...base, name: 'frost', color: 'primary', color2: 'accent', color3: 'core',
      size: keys([0.79, size], [0.82, 0]),
      p: {
        points: Math.round(points), width, phase, melt, petal, bloom: keys([0, 0], [0.1, 1]),
        shine: fx.look.backdrop === 'light' ? 1.45 - petal * 0.65 : 1,
      },
    });
    fx.sound('sparkle', { volume: 0.32, pitch: 1.35 });
    fx.sound('pop', { at: thaw * dur + 0.26, volume: 0.22, pitch: 1.45 });
  },
});
