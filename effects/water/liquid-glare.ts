import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, ShapeSpec } from '../../core/index.ts';
import { liquidGlare } from '../../shapes/liquid-glare.ts';

type Params = 'radius' | 'depth' | 'ripples' | 'chop' | 'tilt' | 'width' | 'travel';

function reflect(fx: Fx<Params>, calm: boolean) {
  const { radius, depth, ripples, chop, tilt, width, travel } = fx.p;
  const phase = fx.rand.range(0, 6.28);
  const cycle = (u: number) => 2 * Math.PI * u;
  const shared: ShapeSpec = {
    dur: fx.duration, space: 'ground', facing: 'floor', color: 'primary', size: radius * Math.sqrt(fx.intensity),
    glow: 0, close: { size: keys([0, 1], [0.24, 0.95], [0.77, 0.16], [0.93, 0]) },
  };
  const surface = {
    depth, ripples, chop, width, phase,
    angle: (u: number) => tilt * Math.sin(cycle(u)) * (calm ? 0.08 : 1),
    wave: (u: number) => calm ? 0.3 * Math.sin(cycle(u)) : cycle(u),
    x: (u: number) => travel * (calm ? 0.08 : 1) * Math.sin(cycle(u) - 0.7),
  };
  for (const zOff of [0.01, 0.036]) {
    fx.shape(liquidGlare, {
      ...shared, pos: [0, 0, zOff], name: 'pool', color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...surface, layer: 0 },
    });
  }
  fx.shape(liquidGlare, {
    ...shared, pos: [0, 0, 0.062], name: 'crests', color: 'accent', color2: 'primary', color3: 'core',
    p: { ...surface, layer: 1 },
  });
  fx.shape(liquidGlare, {
    ...shared, pos: [0, 0, 0.088], name: 'glare', color: 'primary', color2: 'accent',
    color3: fx.recoloured('glare') ? 'core' : 'light',
    p: { ...surface, layer: 2, specular: fx.recoloured('glare') ? 0 : 1 }, glow: 0.25,
  });
  fx.light({
    name: 'glare', color: 'accent', pos: [0, 0],
    radius: radius * Math.sqrt(fx.intensity) * 1.4, intensity: 0.38,
    close: { alpha: keys([0, 1], [0.5, 0]) },
  });
  fx.sound('sparkle', { at: 0.7 * fx.duration / (2 * Math.PI), volume: 0.22 });
}

export default defineEffect({
  id: 'water.liquid-glare',
  title: 'Liquid glare',
  category: 'water',
  use: 'Place this moving white reflection at the centre of a pool of liquid catching the sun.',
  find: {
    en: ['bright white glare on liquid', 'sun glitter on water', 'rippling specular highlight', 'shimmering puddle'],
    zh: ['液面白色强光', '水面波光粼粼', '液体反光', '水洼高光'],
  },
  events: [],
  timing: 'loop',
  duration: 4,
  release: 0.45,
  extent: 1.7,
  extentMax: 2.6,
  kind: 'reflect',
  objects: [],
  params: {
    radius: { default: 1.7, min: 0.9, max: 2.6, about: 'Set the radius of the pool.' },
    depth: { default: 0.55, min: 0.32, max: 0.84, about: 'Open up the surface towards a top view.' },
    ripples: { default: 7, min: 3, max: 11, about: 'Set how many wave crests cross the light.' },
    chop: { default: 0.72, min: 0.1, max: 1.2, about: 'Bend the reflection with the waves.' },
    tilt: { default: 0.09, min: 0.01, max: 0.56, about: 'Set how far the surface rocks in radians.' },
    width: { default: 0.23, min: 0.11, max: 0.55, about: 'Widen the column of reflected light.' },
    travel: { default: 0.34, min: 0.05, max: 0.53, about: 'Set the distance swept by the reflection each cycle.' },
  },
  variants: {
    rippleSpecks: {
      about: 'Small points of reflected light ripple across a water surface.',
      colors: ['#174266', '#061c3c', '#e0fbff', '#ffffff'],
      params: { radius: 1.24, depth: 0.74, ripples: 11, chop: 1.2, width: 0.32, tilt: 0.03, travel: 0.12 },
      parts: { glare: { off: true } },
    },
    milkTilt: {
      about: 'Rock a broad white gradient across a smooth surface for a bowl of milk.',
      colors: ['#e2e9f7', '#8295ae', '#ffffff', '#ffffff'],
      params: { tilt: 0.54, width: 0.52, depth: 0.72, chop: 0.12, ripples: 3, travel: 0.49 },
      parts: { crests: { off: true } },
    },
    sunset: {
      about: 'Draw a narrow path of gold over shallow amber water at sunset.',
      colors: ['#f38350', '#823558', '#ffca75', '#fffae1'],
      params: { depth: 0.34, width: 0.13, ripples: 10, travel: 0.09 },
    },
    quicksilver: {
      about: 'Use a restless round puddle of silver for spilled liquid metal.',
      colors: ['#679abd', '#19254a', '#bbdff9', '#ffffff'],
      params: { radius: 1.1, depth: 0.82, chop: 1.15, ripples: 5, width: 0.41 },
      speed: 1.6,
    },
  },
  build(fx) { reflect(fx, false); },
  reduced(fx) { reflect(fx, true); },
});
