import { defineEffect, keys, TAU } from '../../core/index.ts';
import { rockSpectrum } from '../../shapes/rock-spectrum.ts';

export default defineEffect({
  id: 'light.rock-spectrum',
  title: 'Rainbow light on rock',
  category: 'light',
  use: 'Place at the centre of a crag where refracted sunlight drifts across the stone, or hide the rock to use your own scenery.',
  find: {
    en: ['rainbow light bands on rock', 'prismatic sunlight on stone', 'spectrum cast on a cliff', 'rainbow across a boulder', 'refracted cave light'],
    zh: ['岩石上的彩虹光带', '石壁上的七彩光谱', '棱镜折射光', '山洞彩光'],
  },
  events: ['ambient.dust'],
  kind: 'lightcast', objects: ['stone'],
  timing: 'loop', duration: 4, release: 0.6, extent: 2.3, extentMax: 3.25,
  params: {
    radius: { default: 2.3, min: 1.3, max: 3.25, about: 'Half span of the crag and the light it catches.' },
    breadth: { default: 0.43, min: 0.22, max: 0.72, about: 'Full breadth of the coloured fan relative to the rock radius.' },
    slope: { default: 0.34, min: -0.58, max: 0.68, about: 'Rise across the face for each unit to the right.' },
    travel: { default: 0.19, min: 0.035, max: 0.35, about: 'Distance the sunlight sways from the middle of the rock.' },
    relief: { default: 0.85, min: 0.25, max: 1.45, about: 'Depth of the ledges that deflect the cast light.' },
    grain: { default: 8, min: 4, max: 16, about: 'Number of mineral patches per unit of the normalised face.' },
    focus: { default: 0.62, min: 0.12, max: 1, about: 'Sharpness of the split between neighbouring colours.' },
  },
  variants: {
    ravine: { about: 'A narrow beam falls steeply across a deeply fractured cliff.', params: { slope: -0.52, breadth: 0.25, relief: 1.4, focus: 0.95 } },
    mist: { about: 'A broad, soft spectrum hangs nearly still in waterfall mist.', params: { breadth: 0.7, travel: 0.05, slope: 0.08, focus: 0.15 }, speed: 0.6 },
    moonstone: { about: 'A small blue and violet reflection moves over fine-grained stone.', colors: ['#5acfef', '#5441b2', '#ead3ff'], params: { radius: 1.55, grain: 15, slope: 0.6 } },
    sunSweep: {
      about: 'A warm golden shaft of sunlight sweeps steeply across a solid crag.',
      colors: ['#fff9e0', '#ffc94d', '#ff9a3c'],
      params: { slope: 0.52, breadth: 0.32, travel: 0.34, relief: 1.1, grain: 10, focus: 0.78 },
      speed: 0.8, glow: 1.25,
    },
  },
  build(fx) {
    const { radius, breadth, slope, travel, relief, grain, focus } = fx.p as Record<
      'radius' | 'breadth' | 'slope' | 'travel' | 'relief' | 'grain' | 'focus', number>;
    const phase = fx.rand.next() * TAU;
    const surface = fx.rand.next() * 12;
    const motion = fx.reduced ? 0.1 : 1;
    const size = radius * Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.16, 0.94], [0.63, 0.14], [0.8, 0]) };
    const p = {
      surface, grain, relief, slope, breadth, focus,
      drift: (u: number) => motion * travel * Math.sin(u * TAU + phase),
      glint: (u: number) => 0.45 + motion * 0.38 * Math.sin(2 * TAU * u + phase),
    };
    const slices: readonly [number, number][] = [
      [-0.21, 0.89],
      [-0.18, 0.93],
      [-0.15, 0.96],
      [-0.12, 0.98],
      [-0.09, 0.992],
      [-0.06, 1],
      [-0.03, 1],
      [0, 1],
    ];
    for (const [depth, scale] of slices) {
      fx.shape(rockSpectrum, {
        name: 'stone', facing: 'upright', pos: [0, 0, depth * size], size: size * scale, close,
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
        p: { ...p, layer: 0, tint: fx.recoloured('stone') ? 1 : 0 },
      });
    }
    fx.shape(rockSpectrum, {
      name: 'spectrum', facing: 'upright', pos: [0, 0, 0.012 * size], size, close,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.14,
      p: { ...p, layer: 1, tint: fx.recoloured('spectrum') ? 1 : 0 },
    });
    fx.shape(rockSpectrum, {
      name: 'mica', facing: 'upright', pos: [0, 0, 0.024 * size], size, close,
      color: 'accent', color2: 'primary', color3: 'core', glow: 0.5,
      p: { ...p, layer: 2 },
    });
    fx.sound('shimmer', { volume: 0.16 });
  },
});
