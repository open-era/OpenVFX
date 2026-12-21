import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { doorstepWater } from '../../shapes/doorway-puddle.ts';

type Params = 'radius' | 'depth' | 'breeze' | 'waves' | 'opening' | 'drift' | 'clouds' | 'shine';

function water(fx: Fx<Params>, calm: boolean) {
  const { radius, depth, breeze, waves, opening, drift, clouds, shine } = fx.p;
  const size = radius * Math.sqrt(fx.intensity);
  fx.sound('whoosh', { volume: 0.06 + breeze });
  const spec = {
    size: [size, size * depth] as const, space: 'ground' as const, glow: 0,
    close: { size: keys([0, 1], [0.3, 0.76], [0.74, 0], [1, 0]) },
  };
  const surface = {
    breeze: breeze * (calm ? 0.16 : 1), waves, opening, drift, clouds, shine,
    cycles: calm ? 1 : 3,
  };
  fx.shape(doorstepWater, {
    ...spec, name: 'pool', color: 'secondary', color2: 'primary', color3: 'accent',
    p: { ...surface, pass: 0 },
  });
  fx.shape(doorstepWater, {
    ...spec, name: 'reflection', color: 'accent', color2: 'secondary', color3: 'core',
    p: { ...surface, pass: 1 },
  });
  fx.shape(doorstepWater, {
    ...spec, name: 'ripples', color: 'core', color2: 'primary',
    p: { ...surface, pass: 2 },
  });
}

export default defineEffect({
  id: 'ambient.doorway-puddle',
  title: 'Breeze on a doorway puddle',
  category: 'ambient',
  use: 'Place at the foot of a doorway after rain to catch its light in windblown water.',
  find: {
    en: ['breeze rippling doorway puddle', 'wind on wet doorstep', 'reflected open door', 'rippling cloud reflection in puddle'],
    zh: ['门前积水', '微风吹皱水面', '门口倒影', '水洼中的云影'],
  },
  events: ['weather.rain'],
  timing: 'loop', duration: 4, release: 0.6,
  extent: 2.5, extentMax: 3.4,
  kind: 'reflect', objects: [],
  params: {
    radius: { default: 2.5, min: 1.5, max: 3.4, about: 'Half width of the wet patch in world units.' },
    depth: { default: 0.61, min: 0.4, max: 0.92, about: 'Reach of the water towards the viewer relative to its width.' },
    breeze: { default: 0.065, min: 0.012, max: 0.13, about: 'How far each crest bends the mirrored image.' },
    waves: { default: 6, min: 3, max: 10, about: 'Number of wind ripples across the water.' },
    opening: { default: 0.32, min: 0.21, max: 0.46, about: 'Half width of the reflected doorway or patch of open sky.' },
    drift: { default: -0.04, min: -0.28, max: 0.28, about: 'Horizontal position of the reflection.' },
    clouds: { default: 0, min: 0, max: 1, about: 'Share of the reflection filled with clouds, from a clear doorway at zero to open sky at one.' },
    shine: { default: 0.46, min: 0.15, max: 0.85, about: 'Length and thickness of the glints on the wave crests.' },
  },
  variants: {
    cloudReflection: {
      about: 'A bank of pale clouds drifts across a blue puddle in the open.',
      params: { clouds: 1, opening: 0.43, depth: 0.73, breeze: 0.045, waves: 5 },
      colors: ['#439fce', '#214379', '#bce5ff', '#fffde8'],
    },
    wetSandSky: {
      about: 'Pale clouds drift across a thin blue sheen on wet golden sand.',
      params: { radius: 2.92, depth: 0.45, clouds: 1, opening: 0.43, drift: -0.025, breeze: 0.026, waves: 5, shine: 0.21 },
      colors: ['#dbbc8b', '#987357', '#83b7da', '#aaeaff'], speed: 0.72,
    },
    porchLight: {
      about: 'A narrow golden doorway shines in a quiet pool at dusk.',
      params: { waves: 3, breeze: 0.024, opening: 0.24, drift: 0.17, depth: 0.8 },
      colors: ['#6c639c', '#2a214b', '#ffb549', '#fff3bc'], speed: 0.65,
    },
    gust: {
      about: 'A strong draught breaks a wide reflection into many short streaks.',
      params: { breeze: 0.12, waves: 9, shine: 0.72, opening: 0.42, depth: 0.51 }, speed: 1.2,
    },
    lamplightFlicker: {
      about: 'Warm lamplight shivers in broken golden streaks across a dark wet floor.',
      params: { radius: 2.8, depth: 0.78, breeze: 0.122, waves: 9, opening: 0.3, drift: 0.05, shine: 0.82 },
      colors: ['#4b3322', '#1a100b', '#ffb13b', '#fff3c0'], speed: 1.5,
    },
  },
  build(fx) { water(fx, false); },
  reduced(fx) { water(fx, true); },
});
