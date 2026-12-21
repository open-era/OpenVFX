import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { silkHem, silkPrisms, silkSash } from '../../shapes/silk-rainbows.ts';

const FIELDS = ['span', 'width', 'gust', 'flutterFreq', 'sway', 'twist', 'count', 'jewel', 'motes', 'trim'] as const;

function build(fx: Fx) {
  const p = fx.p as Record<(typeof FIELDS)[number], number>;
  const calm = fx.reduced ? 0.22 : 1;
  const phase = fx.rand.next();
  const span = p.span * Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.18, 0.96], [0.62, 0.2], [0.8, 0]) };
  const cloth = {
    width: p.width, gust: p.gust * calm, flutterFreq: p.flutterFreq,
    sway: p.sway * calm, phase, calm, twist: p.twist,
  };
  fx.shape(silkSash, {
    name: 'silk', size: span, close, color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.06, p: cloth,
  });
  fx.shape(silkHem, {
    name: 'hem', size: span, close, color: 'core', color2: 'accent', color3: 'primary',
    glow: 0.3, p: { ...cloth, trim: p.trim },
  });
  fx.shape(silkPrisms, {
    name: 'rainbows', size: span, close, color: 'accent', color2: 'core', color3: 'primary',
    glow: 0.55, p: { ...cloth, count: Math.round(p.count), jewel: p.jewel },
  });
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: p.motes * fx.intensity, life: [0.7, 1.0],
    from: { shape: 'disc', r: p.span * 0.55, at: [0, 0] },
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: p.span * 0.55 }, dragZ: 0.6, flowZ: 0.05 },
    dir: Math.PI / 2, spread: 0.9, speed: [0.06, 0.4], gravity: -0.06, drag: 0.7,
    wobble: { amp: 0.06, freq: 2 },
    size: [0.06, 0.1], sizeOver: keys([0, 0.2], [0.35, 1], [1, 0.4]),
    alphaOver: keys([0, 0], [0.16, 1], [0.55, 0.85], [1, 0]),
    color: ['accent', 'core', 'primary'], glow: 0.95,
    close: { size: keys([0, 1], [0.2, 0.9], [0.7, 0]) },
  });
  fx.sound('sparkle', { loop: true, volume: 0.22 });
}

export default defineEffect({
  id: 'ambient.silk-rainbows',
  title: 'Tiny rainbows on moving silk',
  category: 'ambient',
  use: 'Place at the centre of a floating silk scarf or enchanted drape so tiny prismatic rainbows flare across its folds as they ripple.',
  find: {
    en: ['tiny rainbows on moving silk', 'prismatic flecks on flowing fabric', 'rainbow glints on drifting silk', 'spectral sheen on rippling cloth', 'iridescent specks on a sash'],
    zh: ['飘动丝绸上的小彩虹', '丝绸上的彩虹光斑', '流动丝带的虹彩', '织物上的细小棱彩'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: 4,
  release: 0.6,
  extent: 2.2,
  extentMax: 2.8,
  kind: 'strips',
  objects: ['silk', 'hem'],
  elemental: true,
  params: {
    span: { default: 2.2, min: 1.65, max: 2.8, about: 'Half-size of the whole sash and the spread of its loose motes.' },
    width: { default: 0.34, min: 0.26, max: 0.44, about: 'Half-width of the silk sash across its folds.' },
    gust: { default: 0.13, min: 0.05, max: 0.2, about: 'Amplitude of the billows rolling along the silk.' },
    flutterFreq: { default: 2.2, min: 1.2, max: 3.2, about: 'Number of travelling waves that ripple along the sash.' },
    sway: { default: 0.08, min: 0.02, max: 0.12, about: 'Sideways drift of the whole sash from its centre.' },
    twist: { default: 0.75, min: 0.35, max: 1.15, about: 'How many satin fold ridges cross the length of the silk.' },
    count: { default: 6, min: 4, max: 10, about: 'Columns of tiny rainbow flecks scattered along the silk.' },
    jewel: { default: 0.05, min: 0.028, max: 0.075, about: 'Size of each tiny rainbow fleck.' },
    motes: { default: 10, min: 3, max: 18, about: 'Loose rainbow motes shed from the silk per second.' },
    trim: { default: 0.02, min: 0.01, max: 0.032, about: 'Width of the luminous hem stitched along the edges.' },
  },
  variants: {
    moonVeil: {
      about: 'A broad, slow silver sash with sparse cool flecks for a moonlit scene.',
      colors: ['#a9b8ff', '#4a2f86', '#e4f5ff'], speed: 0.75,
      params: { width: 0.42, gust: 0.09, sway: 0.06, flutterFreq: 1.5, count: 5, jewel: 0.055, motes: 5, trim: 0.024, twist: 0.6 },
    },
    prismRain: {
      about: 'A quick, narrow sash crowded with fast flashing prism flecks for a lively magic moment.',
      colors: ['#ff6f91', '#7a2ea8', '#ffe066'], speed: 1.25,
      params: { width: 0.28, gust: 0.19, sway: 0.11, flutterFreq: 3.0, count: 10, jewel: 0.065, motes: 16, trim: 0.012, twist: 1.05 },
    },
    quietSheer: {
      about: 'A small, nearly still sheer sash with a few faint specks for a quiet background.',
      colors: ['#9fb7c9', '#36425e', '#f2fbff'], speed: 0.6,
      params: { span: 1.7, width: 0.27, gust: 0.06, sway: 0.03, flutterFreq: 1.3, count: 4, jewel: 0.032, motes: 3, trim: 0.012, twist: 0.4 },
    },
  },
  build,
  reduced: build,
});
