import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { glow, disc } from '../../shapes/basic.ts';
import { meadowLantern, meadowRays, meadowSpill, meadowTufts } from '../../shapes/light-pale-lantern-field.ts';

export default defineEffect({
  id: 'light.pale-lantern-field',
  title: 'Pale lantern glow across a field',
  category: 'light',
  use: 'Play at the foot of a lantern to reveal a patch of meadow as the wick catches and slowly dims.',
  find: {
    en: ['pale lantern glow across field', 'lamplight spreading through grass', 'meadow lantern', 'soft pool of light on a pasture'],
    zh: ['田野上的淡淡灯光', '提灯照亮草地', '草丛中扩散的微光', '牧场灯火'],
  },
  events: ['checkpoint'],
  timing: 'once', duration: 2.8,
  extent: 3.45, extentMax: 4.7,
  kind: 'glow', objects: ['grass', 'lantern'],
  params: {
    radius: { default: 3.25, min: 2.3, max: 4.45, about: 'How far the light travels to either side.' },
    depth: { default: 1.22, min: 0.74, max: 1.78, about: 'Front to back reach of the lit ground.' },
    lampSize: { default: 1.07, min: 0.74, max: 1.35, about: 'Size of the lantern and the flame inside it.' },
    halo: { default: 1.58, min: 0.98, max: 2.15, about: 'Radius of the pearly haze around the wick.' },
    height: { default: 0.65, min: 0.38, max: 0.92, about: 'Length of the grass catching the light.' },
    count: { default: 21, min: 11, max: 32, about: 'Number of tufts across the front of the field.' },
    spreadTime: { default: 0.45, min: 0.23, max: 0.63, about: 'Fraction of the play before the glow reaches the farthest blades.' },
  },
  variants: {
    harvest: { about: 'Fill a broad field of tall stalks with warm evening light.',
      colors: ['#ffcf75', '#844227', '#f9a644', '#fff6cb'], params: { height: 0.89, radius: 4.4, count: 29, spreadTime: 0.59 } },
    frost: { about: 'Let icy silver light skim a thin strip of frozen pasture.',
      colors: ['#9adedf', '#304e8a', '#bfd6ff', '#f4ffff'], params: { depth: 0.76, height: 0.41, halo: 2.08 }, speed: 0.78 },
    trailMarker: { about: 'Light a small patch of grass quickly with a large violet path marker.',
      colors: ['#c399ff', '#593195', '#ff93ce'], params: { radius: 2.32, lampSize: 1.33, count: 12, spreadTime: 0.24 }, speed: 1.3 },
    hearthYard: { about: 'Warm hearth light spreads across the short grass of a yard.',
      colors: ['#ff932e', '#853018', '#ff6e21', '#ffe19a'], speed: 0.86,
      params: { radius: 3.45, depth: 1.48, height: 0.5, count: 22, halo: 1.75, spreadTime: 0.6 },
      parts: { lantern: { off: true }, wick: { off: true }, pool: { size: 1.34 },
        grass: { colors: ['#492518', '#bd6025', '#ffbd64'] } } },
  },
  build(fx) {
    const { radius, depth, lampSize, halo, height, count, spreadTime } = fx.p as Record<
      'radius' | 'depth' | 'lampSize' | 'halo' | 'height' | 'count' | 'spreadTime', number>;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const phase = fx.rand.range(0, 6.28);
    const flame = (u: number) => 1 + 0.055 * Math.sin(16 * u + phase) + 0.024 * Math.sin(37 * u);
    const lamp = keys([0, 0], [0.09, 1], [0.8, 1], [0.94, 0]);
    const light = keys([0, 0], [0.14, 1], [0.62, 1], [0.91, 0]);
    const front = (u: number) => ease.out(clamp01((u - 0.045) / spreadTime)) * ease.smooth(clamp01((0.89 - u) / 0.25));
    const wick = (u: number) => lampSize * k * lamp(u);
    const aura = (u: number) => halo * k * light(u) * flame(u);
    const layer = { dur: fx.duration };
    fx.shape(meadowSpill, {
      ...layer, name: 'pool', space: 'ground', size: [u => radius * k * front(u), u => depth * k * Math.sqrt(front(u))],
      color: 'secondary', color2: 'primary', color3: 'core', glow: flat ? 0 : 0.46,
      p: { ripple: 0.12 },
    });
    for (const row of [0, 1]) {
      fx.shape(meadowTufts, {
        ...layer, name: 'grass', space: 'ground', pos: [0, k * depth * (row ? -0.4 : 0.64)],
        size: [radius * k * (row ? 1 : 0.87), u => height * k * (row ? 1.42 : 1.24) * light(u)],
        color: 'secondary', color2: 'accent', color3: 'core', glow: 0.14,
        p: { row, count: Math.round(count * (row ? 1 : 0.82)), front, sway: u => 0.086 * Math.sin(8 * u + phase + row) },
      });
    }
    const centre = (u: number) => [0, 0.67 * wick(u)] as const;
    if (flat) {
      fx.shape(meadowRays, { ...layer, name: 'haze', pos: centre, size: aura, color: 'accent', color2: 'core',
        p: { reach: flame } });
    } else {
      fx.shape(glow, { ...layer, name: 'haze', pos: centre, size: aura, color: 'accent', glow: 0.68 });
    }
    fx.shape(meadowLantern, {
      ...layer, name: 'lantern', pos: u => [0, 0.8 * wick(u)], size: [u => wick(u) * 0.79, wick],
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0.06, p: { heat: flame },
    });
    fx.shape(disc, {
      ...layer, name: 'wick', pos: u => [0, 0.57 * wick(u)],
      size: [u => 0.36 * wick(u) * light(u), u => 0.65 * wick(u) * light(u) * flame(u)],
      color: 'primary', color2: fx.recoloured('wick', true) ? 'primary' : 'core', glow: 0.86,
      p: { radius: 0.46, hole: -0.2, bloom: 0.55 },
    });
    fx.sound('sparkle', { at: 0.12, volume: 0.2, pitch: 0.73 });
  },
});
