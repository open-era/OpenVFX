import { defineEffect, keys } from '../../core/index.ts';
import { soupCup, soupSurface, soupWave } from '../../shapes/soup-cup-ripples.ts';

export default defineEffect({
  id: 'liquid.soup-cup-ripples',
  title: 'Widening rings in a soup cup',
  category: 'liquid',
  use: 'Place at the centre of the soup when a drop or a tremor sends rings across a cup of broth.',
  find: {
    en: ['soup cup widening rings', 'ripples in broth', 'soup surface tremor', 'mug liquid ripple'],
    zh: ['汤杯中的涟漪', '汤面波纹扩散', '杯中同心波', '汤水震动'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2,
  extent: 1.68, extentMax: 2.22,
  kind: 'rings', objects: ['cup', 'broth'],
  params: {
    radius: { default: 0.96, min: 0.65, max: 1.28, about: 'Radius of the exposed soup in world units.' },
    tilt: { default: 0.57, min: 0.4, max: 0.78, about: 'Apparent depth of the opening relative to its width.' },
    depth: { default: 0.38, min: 0.25, max: 0.55, about: 'Depth of the ceramic belly below the lip.' },
    count: { default: 3, min: 1, max: 4, about: 'Number of successively weaker wave fronts.' },
    width: { default: 0.046, min: 0.022, max: 0.065, about: 'Thickness of the reflected band on each wave.' },
    travel: { default: 1.05, min: 0.82, max: 1.3, about: 'Seconds for the first wave to reach the rim.' },
    garnish: { default: 6, min: 0, max: 8, about: 'Slices and cubes floating in the soup, 0 for none.' },
  },
  variants: {
    lightRing: {
      about: 'A single broad ring of light spreads across a dark cup with a clear surface.',
      colors: ['#28547e', '#132039', '#49c9de', '#ffffdc'],
      params: { count: 1, width: 0.055, travel: 1.3, garnish: 0, tilt: 0.69 },
      parts: { rings: { blend: 'add' } },
    },
    chowder: {
      about: 'A squat red crock of creamy soup rocks in two slow waves.',
      colors: ['#d14530', '#703137', '#ffbf69', '#fff9cc'],
      params: { depth: 0.27, count: 2, travel: 1.22, garnish: 8, width: 0.048 },
    },
    tea: {
      about: 'Four fine ripples run across clear tea in a tall jade cup.',
      colors: ['#4ab899', '#12464b', '#d39a47', '#feffd1'],
      params: { depth: 0.52, tilt: 0.44, count: 4, width: 0.024, garnish: 0, travel: 0.85 },
    },
  },
  build(fx) {
    const { radius, tilt, depth, count, width, travel, garnish } = fx.p as Record<
      'radius' | 'tilt' | 'depth' | 'count' | 'width' | 'travel' | 'garnish', number>;
    const phase = fx.rand.range(0, Math.PI * 2);
    const reflection = fx.rand.range(-1.23, -0.42);
    const reach = radius / 0.593 * Math.sqrt(fx.intensity);
    const size = keys([0, reach * 0.72], [0.065, reach], [0.79, reach], [0.87, reach * 0.84], [0.96, 0]);
    const handleSlices = [-0.05, -0.025, 0];
    for (const zf of handleSlices) {
      fx.shape(soupCup, {
        name: 'cup', size, facing: 'upright',
        pos: u => [0, 0, zf * 0.5 * size(u)],
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        p: { tilt, depth, part: 2 },
      });
    }
    const shellSlices = [-0.20, -0.155, -0.11, -0.065, -0.02, 0.025];
    for (const zf of shellSlices) {
      fx.shape(soupCup, {
        name: 'cup', size, facing: 'upright',
        pos: u => [0, 0, zf * 0.5 * size(u)],
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        p: { tilt, depth, part: 3 },
      });
    }
    fx.shape(soupCup, {
      name: 'cup', size, facing: 'upright',
      pos: u => [0, 0, 0.07 * 0.5 * size(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { tilt, depth, part: 1 },
    });
    fx.shape(soupSurface, {
      name: 'broth', size, facing: 'upright',
      pos: u => [0, 0, 0.085 * 0.5 * size(u)],
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { tilt, phase, flecks: Math.round(garnish), drift: fx.reduced ? 0 : 0.023 },
    });
    const waves = fx.reduced ? 1 : Math.round(count);
    const span = waves === 1 ? Math.min(1.45, travel * 1.18) : travel * (1 - 0.112 * (waves - 2));
    const delay = Math.min(0.24, (1.45 - span) / Math.max(1, waves - 1));
    for (let i = 0; i < waves; i++) {
      // Keep the reflected ridge and its trough narrower than the space to the next wave.
      const weight = (1 - 0.1 * i) * Math.min(width, waves === 1 ? width : 0.218 * delay / span);
      fx.shape(soupWave, {
        name: 'rings', at: 0.13 + i * delay, dur: span, size: reach, facing: 'upright',
        pos: u => [0, 0, (0.10 + 0.035 * (waves - 1 - i) + 0.06 * u) * 0.5 * reach],
        color: 'core', color2: 'secondary', color3: 'accent', glow: 0.16,
        p: {
          tilt, phase: reflection + 0.13 * i,
          front: u => fx.reduced ? 0.25 + 0.2 * u : 0.048 + 0.508 * u * (1.32 - 0.32 * u),
          band: u => weight * (1 - 0.39 * u),
          strength: keys([0, 0], [0.07, 1], [0.78, 1], [0.98, 0]),
        },
      });
    }
    fx.sound('splash', { at: 0.13, volume: 0.18 });
  },
});
