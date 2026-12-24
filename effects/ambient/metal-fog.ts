import { defineEffect, fade, keys, ramp } from '../../core/index.ts';
import { chilledPlate } from '../../shapes/chilled-plate.ts';

export default defineEffect({
  id: 'ambient.metal-fog',
  title: 'Pale fog lifting off metal',
  category: 'ambient',
  use: 'Place at the centre of a chilled steel plate as condensation lifts from its surface.',
  find: {
    en: ['pale fog lifting off metal', 'cold steel mist', 'vapor rising from a metal plate', 'condensation steaming off steel'],
    zh: ['金属表面升起白雾', '钢板冷雾', '金属上的水汽', '冷凝雾飘起'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2.6,
  extent: 1.86, extentMax: 2.47, center: [0, 0.38],
  kind: 'vapour', objects: ['plate'],
  params: {
    width: { default: 1.48, min: 0.92, max: 1.95, about: 'Half width of the metal and its emitting surface.' },
    depth: { default: 0.18, min: 0.13, max: 0.27, about: 'Depth of the plate relative to its width.' },
    count: { default: 38, min: 17, max: 64, about: 'Number of overlapping clouds that peel off the plate.' },
    radius: { default: 0.31, min: 0.18, max: 0.41, about: 'Radius of the expanding fog curls.' },
    buoyancy: { default: 1.35, min: 0.72, max: 1.76, about: 'Upward acceleration of the fog and suspended filings.' },
    drift: { default: 0.13, min: 0.03, max: 0.29, about: 'Sideways drift as the fog clears the surface.' },
    emission: { default: 0.94, min: 0.48, max: 1.12, about: 'Seconds over which the surface releases its fog.' },
    filings: { default: 10, min: 4, max: 56, about: 'Number of tiny metallic flecks carried aloft.' },
  },
  variants: {
    metalSpecks: {
      about: 'Tiny silver filings lift clear of the metal without any accompanying mist.',
      parts: { fog: { off: true }, veil: { off: true }, filings: { brightness: 1.25 } },
      colors: ['#90a7bd', '#384962', '#d6e6ed', '#ffffff'], params: { filings: 52, drift: 0.23, buoyancy: 1.68 },
    },
    deepFreeze: {
      about: 'A thick, low blanket of icy vapour spills across a wide frozen panel.',
      colors: ['#88d6ec', '#305595', '#acfaff', '#ebffff'], params: { width: 1.85, count: 60, radius: 0.4, buoyancy: 0.76 },
    },
    hotBrass: {
      about: 'A brief wisp of steam rises from a narrow piece of hot brass.',
      colors: ['#d28a42', '#703529', '#ffda86', '#fff4cd'], params: { width: 1.05, depth: 0.25, emission: 0.54, count: 23, buoyancy: 1.72 },
      speed: 1.3,
    },
    hotPlate: {
      about: 'Fast, curling white steam lifts off a wide heated metal plate.',
      colors: ['#b85a35', '#57271f', '#ffc880', '#fff9ee'],
      parts: { filings: { off: true }, fog: { size: 1.2, brightness: 1.1 }, veil: { size: 1.15 } },
      params: { width: 1.86, depth: 0.21, count: 34, radius: 0.4, buoyancy: 1.76, drift: 0.29, emission: 0.95 },
      speed: 1.15,
    },
  },
  build(fx) {
    const p = fx.p;
    const k = Math.sqrt(fx.intensity);
    const w = p.width * k;
    const flat = fx.look.solid > 0;
    fx.shape(chilledPlate, {
      name: 'plate', dur: 2.47, size: w, color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0, alpha: fade(0.06, 0.29), p: { depth: p.depth, sweep: ramp(-0.17, 0.28) },
    });
    const spread = w * 0.48 + p.drift * k;
    fx.sprites({
      name: 'veil', sprite: 'puff',count: p.count * fx.intensity * 0.6, emit: p.emission,
      life: [0.66, 1.1], gravity: -p.buoyancy * 0.72 * k, dir: 0, speed: [-spread, spread], spread: 0,
      size: [p.radius * 0.4 * k, p.radius * 0.75 * k], aspect: [1.7, 2.5], rot: 0,
      alpha: flat ? 0.48 : 0.33, alphaOver: fade(0.18, 0.45), sizeOver: keys([0, 0.4], [0.45, 1], [1, 0.45]),
      color: ['secondary', 'accent', 'primary'], glow: 0,
    });
    fx.sprites({
      name: 'fog', sprite: 'puff',at: 0.07, count: p.count * fx.intensity, emit: p.emission,
      life: [1.04, 1.38], gravity: -p.buoyancy * k, dir: 0, speed: [-spread, spread + p.drift * k], spread: 0,
      size: [p.radius * 0.58 * k, p.radius * k], aspect: [1.1, 1.75], rot: [-0.48, 0.48],
      alpha: flat ? 0.53 : 0.39, alphaOver: fade(0.25, 0.48), sizeOver: keys([0, 0.25], [0.58, 1.12], [1, 0.63]),
      color: ['primary', 'core', 'core', 'accent'], glow: 0,
    });
    fx.sprites({
      name: 'filings', sprite: 'shard',at: 0.13, count: p.filings * fx.intensity, emit: p.emission,
      life: [0.85, 1.26], gravity: -p.buoyancy * 1.32 * k, dir: 0, speed: [-spread, spread], spread: 0,
      size: [0.032 * k, 0.061 * k], aspect: [1.1, 1.85], rot: [-2, 2], spin: [-5, 5],
      alphaOver: fade(0.15, 0.64), sizeOver: keys([0, 0.4], [0.35, 1], [0.8, 0.78], [1, 0]),
      color: ['secondary', 'core', 'accent', 'core', 'primary'], glow: 0.12,
    });
    fx.sound('hiss' as Parameters<typeof fx.sound>[0]);
  },
});
