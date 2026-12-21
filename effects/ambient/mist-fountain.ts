import { defineEffect, fade, keys } from '../../core/index.ts';
import { mistFountain } from '../../shapes/ambient-mist-fountain.ts';

function fountain(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { height, spread, blanket, depth, pulse, count, grain } = fx.p as Record<'height' | 'spread' | 'blanket' | 'depth' | 'pulse' | 'count' | 'grain', number>;
  const k = Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.24, 0.75], [0.72, 0], [1, 0]) };
  const beat = calm ? pulse * 0.16 : pulse;
  const drift = calm ? 0.16 : 0.86;
  fx.shape(mistFountain, {
    name: 'groundMist', size: blanket * k, dur: 4, close,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.18,
    p: { bank: 1, breadth: depth, drift, opacity: 0.81 },
  });
  fx.shape(mistFountain, {
    name: 'plume', size: height * k, dur: 4, close,
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0.36,
    p: { breadth: spread, beat, drift, opacity: 0.97 },
  });
  const throwHeight = height * (calm ? 0.67 : 1);
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: count * fx.intensity, life: [0.78, 1],
    dir: Math.PI / 2, speed: [throwHeight * 2.26, throwHeight * 2.74], spread: spread * 0.76,
    gravity: throwHeight * 4.96, size: [grain * 0.7, grain * 1.2],
    sizeOver: keys([0, 0.18], [0.3, 0.84], [0.72, 1], [1, 0]), alphaOver: fade(0.09, 0.33),
    glow: 0.85, color: ['primary', 'core', 'accent'], close: { size: keys([0, 1], [0.35, 0], [1, 0]) },
  });
  fx.sound('whoosh', { loop: true, volume: 0.16, pitch: 1.22 });
}

export default defineEffect({
  id: 'ambient.mist-fountain',
  title: 'Pulsing mist fountain',
  category: 'ambient',
  use: 'Place at a spring or vent to send luminous motes through rhythmic fans of mist that curl back into a low fog bank.',
  find: {
    en: ['pulsing mist fountain motes', 'breathing vapor jet', 'mist plume with floating lights', 'sparkling fog fountain', 'ambient mist'],
    zh: ['脉动雾泉微粒', '雾气喷泉', '闪光水雾', '起伏雾柱', '地面薄雾'],
  },
  events: ['weather.fog'],
  timing: 'loop', duration: 4, release: 0.86,
  // Both shader quads are rooted at the vent, below the preview centre.
  extent: 3.76, extentMax: 4.51, center: [0, 0.86],
  elemental: true, kind: 'vapour', objects: [],
  params: {
    height: { default: 2.9, min: 1.9, max: 3.65, about: 'Reach of the rising mist and the motes it carries.' },
    spread: { default: 0.32, min: 0.17, max: 0.43, about: 'How far the crown fans out before curling back.' },
    blanket: { default: 2.08, min: 1.25, max: 3.25, about: 'Half width of the low drifting mist bank.' },
    depth: { default: 0.16, min: 0.09, max: 0.31, about: 'Thickness of the ground mist relative to its width.' },
    pulse: { default: 0.57, min: 0.12, max: 0.82, about: 'Depth of each swell in the fountain.' },
    count: { default: 24, min: 9, max: 46, about: 'Number of glistening motes released per second.' },
    grain: { default: 0.084, min: 0.053, max: 0.135, about: 'Radius of individual light motes.' },
  },
  variants: {
    mist: {
      about: 'A slow silver mist bank drifts over the ground without the fountain or motes.',
      colors: ['#b8ccd2', '#6482a0', '#e1e9ec'], speed: 0.45, params: { blanket: 3.2, depth: 0.28 },
      parts: { plume: { off: true }, motes: { off: true } },
    },
    moonSpring: {
      about: 'A tall narrow blue spring exhales large floating pearls in a quiet cavern.',
      colors: ['#63d4ff', '#3555ad', '#baffff'], speed: 0.7,
      params: { spread: 0.18, height: 3.5, blanket: 1.5, pulse: 0.28, grain: 0.128, count: 13 },
    },
    pollen: {
      about: 'A short golden spray scatters a dense fan of pollen above a mossy patch.',
      colors: ['#efbd55', '#ab6423', '#fff696'], speed: 1.3,
      params: { spread: 0.43, height: 2, blanket: 1.6, pulse: 0.76, count: 44, grain: 0.065 },
    },
    seedSpray: {
      about: 'Pale sunlit droplets of a cool blue fountain carry big soft cream seeds on the breeze.',
      colors: ['#d4ecff', '#2e7fc4', '#ffe9b8'], speed: 0.85, glow: 1.15,
      params: { spread: 0.4, height: 2.7, blanket: 1.7, pulse: 0.5, count: 32, grain: 0.135 },
    },
  },
  build(fx) { fountain(fx, false); },
  reduced(fx) { fountain(fx, true); },
});
