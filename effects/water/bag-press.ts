import { defineEffect, ease, keys } from '../../core/index.ts';
import { waterPouch } from '../../shapes/bag-press.ts';

export default defineEffect({
  id: 'water.bag-press', category: 'water', title: 'Water bag pressing waves',
  use: 'Play at the centre of a water pouch when a touch depresses its skin and sends ripples to the sealed edges.',
  find: {
    en: ['water bag pressing waves', 'press water pouch', 'squeeze liquid bag', 'water pillow ripples', 'soft bladder slosh'],
    zh: ['按压水袋波纹', '挤压水袋', '水枕晃动', '水袋涟漪'],
  },
  events: ['hit.light'], timing: 'once', duration: 1.6, elemental: true,
  extent: 2.1, extentMax: 2.7, kind: 'wave', objects: ['pouch'],
  params: {
    radius: { default: 2, min: 1.4, max: 2.55, about: 'Half span of the pouch including the end seals.' },
    depth: { default: 0.63, min: 0.46, max: 0.75, about: 'Front to back reach relative to the span.' },
    pressure: { default: 0.82, min: 0.32, max: 1, about: 'Depth of the thumbprint and swell at the seams.' },
    contact: { default: 0.16, min: 0.09, max: 0.23, about: 'Radius of the depressed patch as a fraction of the span.' },
    speed: { default: 1.02, min: 0.78, max: 1.4, about: 'Speed of the travelling crests and their return from the seals.' },
    spacing: { default: 0.29, min: 0.21, max: 0.42, about: 'Distance between crests in pouch radii.' },
    count: { default: 16, min: 6, max: 32, about: 'Air beads displaced by the press.' },
  },
  variants: {
    thumbTap: { about: 'A quick, narrow poke sends close ripples across a small pouch.', speed: 1.35, params: { radius: 1.48, contact: 0.095, spacing: 0.22, count: 8 } },
    fullPalm: { about: 'A broad, deep press flattens a large cushion and pushes out a slow swell.', speed: 0.78, params: { radius: 2.5, depth: 0.74, pressure: 1, contact: 0.23, spacing: 0.41, speed: 0.8 } },
    gelPack: { about: 'A long cold pack flexes gently with just a few bubbles trapped under the film.', colors: ['#41c8cb', '#155494', '#7593ff', '#e5fff9'], params: { depth: 0.46, pressure: 0.43, speed: 0.8, count: 6 }, speed: 0.72 },
  },
  build(fx) {
    const { radius, depth, pressure, contact, speed, spacing, count } = fx.p as Record<
      'radius' | 'depth' | 'pressure' | 'contact' | 'speed' | 'spacing' | 'count', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const force = pressure * (fx.reduced ? 0.46 : 1);
    const x = fx.rand.range(-0.18, 0.18);
    const y = fx.rand.range(-0.07, 0.07);
    const press = keys([0, 0], [0.09, 0.12], [0.21, force], [0.32, force * 0.92], [0.46, 0], [0.56, force * 0.19], [0.71, 0]);
    const size = (u: number) => r * ease.outCubic(Math.min(1, 0.14 + u * 10)) * ease.smooth(Math.max(0, Math.min(1, (0.95 - u) / 0.24)));
    const base = { space: 'ground', dur: fx.duration, size, glow: 0 } as const;
    const surface = { depth, contact, press, x, y, spacing,
      front: (u: number) => (u - 0.09) * speed * (fx.reduced ? 1.5 : 2.35),
      strength: (u: number) => force * ease.smooth(Math.min(1, u * 6)) * (1 - ease.smooth(Math.min(1, Math.max(0, (u - 0.31) / 0.49)))),
    };
    fx.shape(waterPouch, { ...base, name: 'pouch', color: 'secondary', color2: 'accent', color3: 'core', p: { ...surface, layer: 0 } });
    fx.shape(waterPouch, { ...base, name: 'water', color: 'primary', color2: 'secondary', color3: 'accent', p: { ...surface, layer: 1 } });
    fx.shape(waterPouch, { ...base, name: 'ripples', color: 'core', color2: 'accent', color3: 'secondary', p: { ...surface, layer: 2 } });
    const travel = r * force * Math.min(1.48, (depth - 0.1 - contact * 0.92) * 2.85);
    fx.field({
      name: 'bubbles', space: 'ground', sprite: 'mote', at: 0.21, emit: 0.23, count: count * fx.intensity,
      from3d: { shape: 'sphere', r: contact * r * 0.92, at: [x * r, y * r, 0.09 * r] },
      life: [0.38, 0.69], speed: [0.44 * travel, travel], drag: 2.35, dragZ: 9,
      size: [0.014 * r, 0.034 * r], sizeOver: keys([0, 0], [0.16, 1], [0.65, 0.84], [1, 0]),
      color: ['secondary', 'core', 'primary'], glow: 0.12,
    });
    fx.sound('splash', { at: 0.2, volume: 0.32 * pressure, pitch: 1.16 });
    fx.sound('bubble', { at: 0.57, volume: 0.25 * pressure, pitch: 0.84 });
  },
});
