import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { riverCloud, riverView } from '../../shapes/river-cloud.ts';

type Param = 'radius' | 'distance' | 'light' | 'flow' | 'lanes' | 'height' | 'skyline' | 'wisps';

function passage(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.22 : 1;
  const roll = (u: number) => TAU * u * motion;
  const drift = (u: number) => p.distance * motion * (u - 0.5);
  const height = (u: number) => p.height + 0.08 * Math.sin(roll(u));
  const swell = keys([0, 0], [0.08, 0.78], [0.19, 1], [0.75, 1], [0.95, 0]);
  const width = 3.5;
  fx.shape(riverView, {
    name: 'river', pos: u => [drift(u) * (1 - swell(u)), -0.84],
    size: [u => width * swell(u), u => 1.55 * swell(u)],
    color: 'primary', color2: 'secondary', color3: 'core',
    p: { drift: u => drift(u) / width, flow: u => u * p.flow * motion, lanes: Math.round(p.lanes), skyline: p.skyline },
  });
  const body = (u: number) => p.radius * swell(u) * (0.8 + 0.2 * k);
  fx.shape(riverCloud, {
    name: 'cloud', pos: u => [drift(u), height(u)], size: [u => 1.28 * body(u), body],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.18,
    p: { roll, light: p.light },
  });
  for (let i = 0; i < Math.max(1, Math.round(p.wisps * k)); i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const offset = fx.rand.next();
    const y = fx.rand.next() * 0.68 - 0.34;
    const size = (u: number) => body(u) * (0.12 + offset * 0.13);
    fx.shape(riverCloud, {
      name: 'wisps', size: [size, u => size(u) * 0.55],
      pos: u => [drift(u) + side * body(u) * (0.78 + 0.13 * offset) - motion * u * 0.18, height(u) + y * body(u)],
      color: 'accent', color2: 'secondary', color3: 'core',
      p: { roll, light: p.light },
    });
  }
  fx.sound('whoosh', { volume: 0.17, pitch: 0.65 });
}

export default defineEffect({
  id: 'weather.river-cloud',
  title: 'Lit cloud drifting downstream',
  category: 'weather',
  use: 'Centre over a river reach as a level opens to carry a luminous cloud and its rippled reflection downstream.',
  find: {
    en: ['lit cloud drifting downstream', 'glowing cloud over river', 'sunlit vapor moving with the current'],
    zh: ['顺流飘动的发光云', '江面云影', '河上彩云'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: 4,
  extent: 3.6,
  extentMax: 4.5,
  kind: 'fog',
  objects: [],
  params: {
    radius: { default: 1.88, min: 1.32, max: 2.22, about: 'Size of the billowing cloud in units.' },
    distance: { default: 3.55, min: 1.9, max: 4.6, about: 'Distance travelled along the river in units.' },
    light: { default: 1, min: 0.55, max: 1.65, about: 'Breadth of the illuminated rim and heart.' },
    flow: { default: 1.7, min: 0.65, max: 3.2, about: 'How quickly the reflected streaks move downstream.' },
    lanes: { default: 7, min: 4, max: 10, about: 'Number of ripples across the water.' },
    height: { default: 0.85, min: 0.45, max: 1.5, about: 'Altitude of the cloud above the origin.' },
    skyline: { default: 0, min: 0, max: 1, about: 'Height of buildings on the riverbank, 0 for none.' },
    wisps: { default: 4, min: 2, max: 7, about: 'Number of loose wisps around the cloud.' },
  },
  variants: {
    city: {
      about: 'Amber light drifts across a violet city skyline and glitters in the harbour.',
      colors: ['#fa8e46', '#482677', '#fff59d'], params: { skyline: 1, height: 1.43, radius: 1.58 },
      parts: { river: { colors: ['#6955ba', '#33244c', '#ffbd69'] } },
    },
    moonrise: {
      about: 'A small silver cloud floats high over a slow blue river.',
      colors: ['#6dadff', '#203884', '#e9fcff'], speed: 0.74,
      params: { radius: 1.34, flow: 0.75, height: 1.35, wisps: 2, lanes: 4 },
    },
    lowMist: {
      about: 'A broad bank of jade mist skims the rapids.',
      colors: ['#3bdeaf', '#126c85', '#ceffc4'],
      params: { radius: 2.18, height: 0.47, flow: 3, distance: 2.1, lanes: 9, wisps: 6 },
    },
    aurora: {
      about: 'Emerald and violet northern lights glow high over a dark river whose ripples mirror them.',
      colors: ['#46f5a0', '#1e1660', '#b7fff0'],
      speed: 0.8,
      params: { radius: 2.12, height: 1.5, light: 1.55, flow: 1, lanes: 10, wisps: 5, distance: 3.2 },
      parts: { river: { colors: ['#27d29a', '#061a33', '#b6f4ff'] } },
    },
    pondReflection: {
      about: 'A luminous cloud hangs low over broken jade ponds, its reflection gliding from one pool to the next.',
      colors: ['#8ff5e0', '#14556b', '#fff3b0'], speed: 0.74,
      params: { radius: 1.62, height: 1.02, lanes: 4, flow: 0.75, wisps: 2, distance: 3.1, light: 1.3 },
      parts: {
        river: { colors: ['#2c8d78', '#0b2f3d', '#fff3b0'], stretch: [1.05, 0.92] },
      },
    },
    moonVeil: {
      about: 'A low pale veil of river mist creeps across the water and hides the reflected moon.',
      colors: ['#d6e3ef', '#26375e', '#f8fcff'], speed: 0.62,
      params: { radius: 2.22, height: 0.45, flow: 0.7, lanes: 4, wisps: 7, distance: 4.2, light: 1.1 },
      parts: {
        river: { colors: ['#2a4a86', '#0b1736', '#ffeeb8'] },
        cloud: { offset: [0, -1.05], opacity: 0.8, stretch: [1.18, 0.74] },
        wisps: { offset: [0, -0.8] },
      },
    },
  },
  build(fx) { passage(fx, false); },
  reduced(fx) { passage(fx, true); },
});
