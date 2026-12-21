import { defineEffect, keys } from '../../core/index.ts';
import { dustyMetal, sunCatch } from '../../shapes/dusty-metal-glint.ts';

export default defineEffect({
  id: 'light.dusty-metal-glint',
  title: 'Dusty metal glint in sunlight',
  category: 'light',
  use: 'Center on a weathered metal fitting when a shaft of sunlight catches its exposed edge.',
  find: {
    en: ['dusty metal glint in sunlight', 'sun catching scratched steel', 'dust specks on a shining metal rim', 'weathered brass plate reflection'],
    zh: ['阳光下蒙尘的金属闪光', '旧钢板反光', '金属边缘闪亮', '光线中的尘埃'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: 1.24,
  extent: 1.5,
  extentMax: 1.9,
  kind: 'sweep',
  objects: ['metal'],
  params: {
    radius: { default: 1.4, min: 0.94, max: 1.75, about: 'Scale of the metal surface and the light crossing it.' },
    height: { default: 0.3, min: 0.21, max: 0.4, about: 'Half-height of the brushed face relative to its size.' },
    beam: { default: 0.26, min: 0.14, max: 0.44, about: 'Width of the sunlight across the metal grain.' },
    reach: { default: 0.43, min: 0.25, max: 0.54, about: 'Length of the rays at the brightest nick.' },
    sweep: { default: 0.68, min: 0.47, max: 0.82, about: 'Seconds for sunlight to travel across the plate.' },
    grit: { default: 0.55, min: 0.15, max: 0.92, about: 'Fraction of the brushed surface speckled with settled dust.' },
    count: { default: 32, min: 12, max: 56, about: 'Number of loose dust grains picked out by the sun.' },
    grainSize: { default: 0.048, min: 0.032, max: 0.072, about: 'Radius of the larger drifting flecks.' },
  },
  variants: {
    brass: { about: 'A broad afternoon gleam on tarnished brass with heavy dust.', colors: ['#efae44', '#663719', '#ffe28c', '#fffad8'], params: { grit: 0.9, beam: 0.4, count: 50, sweep: 0.82 } },
    steel: { about: 'A narrow cold streak skims a nearly clean steel lip.', colors: ['#85b7d4', '#25394e', '#c8eeff', '#ffffff'], params: { height: 0.22, sweep: 0.48, beam: 0.15, count: 13, grit: 0.18 } },
    ember: { about: 'Low red sunset picks out a short flare through coarse rust dust.', colors: ['#f57238', '#60263e', '#ffb264', '#fff3ca'], params: { reach: 0.26, grainSize: 0.068, height: 0.38, radius: 1.05 } },
    pumpShaft: { about: 'Warm low sunlight slides slowly along a long polished pump rod.', colors: ['#a8b0b2', '#2c3034', '#ffd27d', '#fff8e6'], speed: 0.88, params: { height: 0.21, radius: 1.6, beam: 0.2, reach: 0.3, sweep: 0.82, grit: 0.15, count: 12, grainSize: 0.034 } },
  },
  build(fx) {
    const { radius, height, beam, reach, sweep, grit, count, grainSize } = fx.p;
    const size = radius * Math.sqrt(fx.intensity);
    const base = { height, beam, grit, span: 0.84 };
    const open = keys([0, 0], [0.11, size], [(0.14 + sweep) / 1.15, size], [0.91, 0.6 * size], [1, 0]);
    fx.shape(dustyMetal, {
      name: 'metal', dur: 1.15, size: open, color: 'secondary', color2: 'primary', color3: 'accent',
      p: base, glow: 0,
    });
    fx.shape(dustyMetal, {
      name: 'sunbeam', at: 0.13, dur: sweep, size, color: 'primary', color2: 'accent', color3: 'core',
      p: { ...base, shine: 1, travel: u => 2.48 * u - 1.24 }, glow: 0.62,
    });
    // A nick flashes only as the tilted band crosses that exact point on the lip.
    for (const [x, side, weight] of [[-0.48, -1, 0.46], [0.14, 1, 1], [0.51, -1, 0.54]] as const) {
      const y = side * (height - 0.02);
      const peak = 0.13 + sweep * (0.5 + (x - 0.39 * y) / 2.48);
      const life = sweep * (0.22 + 0.23 * weight);
      const len = reach * weight;
      fx.shape(sunCatch, {
        name: 'glints', at: peak - life * 0.35, dur: life, size,
        color: 'primary', color2: 'accent', color3: 'core', glow: 0.85,
        p: { x: 0.985 * x - 0.172 * y, y: 0.985 * y + 0.172 * x,
          width: 0.135, reach: keys([0, 0.001], [0.35, len], [0.56, len * 0.78], [1, 0.001]) },
      });
    }
    fx.sprites({
      name: 'dust', sprite: 'mote', count: count * fx.intensity, at: 0.025, emit: 0.46,
      speed: [1.25 * size, 2.4 * size], dir: 1.48, spread: 3.5, drag: 2.85,
      gravity: -0.85, life: [0.46, 0.69], size: [grainSize * 0.5, grainSize * (fx.look.solid > 0 ? 0.85 : 1.25)],
      sizeOver: keys([0, 0], [0.42, 1], [0.74, 0.85], [1, 0]),
      color: ['primary', 'accent', 'core'], glow: 0.36,
    });
    fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: 0.13 + sweep * 0.51, volume: 0.24, pitch: 1.36 });
  },
});
