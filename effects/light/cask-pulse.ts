import { defineEffect, keys, TAU } from '../../core/index.ts';
import { cooperage, caskShafts, caskSpill } from '../../shapes/cask-pulse.ts';

export default defineEffect({
  id: 'light.cask-pulse',
  title: 'Wooden cask pulsing warm light',
  category: 'light',
  use: 'Centre on a hidden cache to show warm light breathing through the seams of a wooden barrel.',
  find: {
    en: ['wooden cask pulsing warm light', 'glowing barrel', 'light leaking through staves', 'pulsing cellar keg'],
    zh: ['木桶脉动暖光', '发光的酒桶', '木板缝隙透光', '藏宝桶光晕'],
  },
  events: ['objective'],
  timing: 'loop', duration: 2, release: 0.6,
  extent: 2.08, extentMax: 2.86,
  kind: 'glow', objects: ['cask'],
  params: {
    size: { default: 1.37, min: 0.92, max: 1.63, about: 'Scale of the wooden vessel in units.' },
    boards: { default: 7, min: 5, max: 11, about: 'Number of staves across the rounded front.' },
    bow: { default: 0.13, min: 0.06, max: 0.21, about: 'Extra breadth of the cask around its middle.' },
    band: { default: 0.078, min: 0.047, max: 0.125, about: 'Half-width of each riveted hoop.' },
    seam: { default: 0.018, min: 0.009, max: 0.033, about: 'Width of the light leaking between boards.' },
    radius: { default: 2.06, min: 1.65, max: 2.85, about: 'Reach of the spreading light in units.' },
    depth: { default: 0.83, min: 0.35, max: 1, about: 'How far the glow recedes between pulses.' },
    beats: { default: 1, min: 1, max: 3, about: 'Whole pulses per two seconds.' },
    rays: { default: 13, min: 7, max: 21, about: 'Number of shafts radiating through the haze.' },
  },
  variants: {
    warmSpread: {
      about: 'Spread a slow wash of amber light across the scene without a visible source.',
      parts: { cask: { off: true }, shafts: { off: true } },
      colors: ['#ffab43', '#e8601f', '#ffe1a0', '#fff5d5'],
      params: { depth: 1, radius: 2.58 }, speed: 0.72,
    },
    smuggler: {
      about: 'A squat rum barrel with a quick double pulse of green contraband light.',
      colors: ['#55eab2', '#234770', '#9affc9', '#f4ffba'],
      params: { bow: 0.2, band: 0.11, boards: 5, beats: 2, rays: 8 }, stretch: [1, 0.82],
    },
    emberKeg: {
      about: 'A small powder keg warning of danger with rapid red pulses and narrow hoops.',
      colors: ['#f35221', '#6c1833', '#ffa435', '#fff2bf'],
      params: { size: 1.05, beats: 3, band: 0.05, seam: 0.032, radius: 1.75, rays: 18 },
    },
    breathingPocket: {
      about: 'A soft, round pouch that slowly swells and dims while light breathes through its glowing seams.',
      parts: { shafts: { off: true } },
      colors: ['#ffbe73', '#e08570', '#ffeeb0', '#fffaf0'],
      params: { bow: 0.21, boards: 9, band: 0.047, seam: 0.033, depth: 0.95, radius: 1.8, beats: 1, size: 1.22 },
      speed: 0.7, stretch: [1.06, 0.9],
    },
  },
  build(fx) {
    const { size, boards, bow, band, seam, radius, depth, beats, rays } = fx.p as Record<
      'size' | 'boards' | 'bow' | 'band' | 'seam' | 'radius' | 'depth' | 'beats' | 'rays', number>;
    const grain = fx.rand.next() * 32;
    const phase = fx.rand.angle();
    const cycles = fx.reduced ? 1 : Math.round(beats);
    const swing = fx.reduced ? depth * 0.28 : depth;
    const pulse = (u: number) => 1 - swing * (0.5 + 0.5 * Math.cos(TAU * cycles * u));
    const spread = (u: number) => pulse(u - 0.08 / cycles);
    const reach = radius * (0.85 + 0.15 * Math.sqrt(fx.intensity));
    const dim = keys([0, 1], [0.35, 0], [1, 0]);
    const close = { size: keys([0, 1], [0.18, 0.94], [0.76, 0], [1, 0]), p: { pulse: dim } };
    const extinguish = { size: dim, p: { pulse: dim } };
    const flat = fx.look.solid > 0;
    const bright = fx.look.backdrop === 'light';
    const hot = fx.recoloured('cask') ? 'accent' : bright ? 'gold' : 'core';
    fx.shape(caskSpill, {
      name: 'spill', size: u => reach * (0.48 + 0.52 * spread(u)),
      color: fx.recoloured('spill') ? 'secondary' : 'gold', color2: 'core', color3: 'accent', glow: flat ? 0 : 0.6,
      p: { pulse: spread }, close: extinguish,
    });
    fx.shape(caskShafts, {
      name: 'shafts', size: u => reach * (0.56 + 0.44 * pulse(u)),
      color: fx.recoloured('shafts') ? 'accent' : 'gold', color2: 'accent', glow: flat ? 0 : 0.78,
      p: { count: Math.round(rays), pulse, phase }, close: extinguish,
    });
    fx.shape(cooperage, {
      name: 'cask', size, color: 'gold', color2: 'secondary', color3: hot, glow: 0,
      p: { boards: Math.round(boards), bow, band, seam, pulse, grain, patina: fx.recoloured('cask') ? 1 : 0.26 }, close,
    });
    fx.light({ name: 'spill', radius: reach, color: 'gold', intensity: u => fx.intensity * spread(u) });
    fx.sound('sparkle', { volume: 0.13, pitch: 0.66 });
  },
});
