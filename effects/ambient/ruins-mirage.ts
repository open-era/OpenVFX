import { defineEffect, keys, TAU } from '../../core/index.ts';
import { ruinedArcade } from '../../shapes/ruins-mirage.ts';

export default defineEffect({
  id: 'ambient.ruins-mirage',
  title: 'Heat mirage of distant ruins',
  category: 'ambient',
  use: 'Place on a hot horizon to show distant broken arches doubled by a wavering inverted image in the air below.',
  find: {
    en: ['heat shimmer doubling distant ruins', 'desert mirage', 'shimmering ruined arches', 'double image of ancient columns', 'inferior mirage', 'heat haze on the horizon'],
    zh: ['热浪中重影的远方遗迹', '沙漠海市蜃楼', '古代石柱倒影', '地平线热浪', '废墟幻影'],
  },
  events: ['ambient.dust', 'weather.fog'],
  timing: 'loop', duration: 4, release: 0.8,
  extent: 2.5, extentMax: 3.4,
  kind: 'shimmer', objects: ['ruins'],
  params: {
    span: { default: 2.5, min: 1.7, max: 3.4, about: 'Half width of the shimmering horizon in units.' },
    height: { default: 1.62, min: 1.1, max: 2, about: 'Height of the standing ruins above the horizon.' },
    depth: { default: 0.73, min: 0.45, max: 0.98, about: 'Height of the inverted image relative to the skyline.' },
    shimmer: { default: 0.042, min: 0.012, max: 0.073, about: 'Sideways displacement of the refracted stone.' },
    bands: { default: 7, min: 3, max: 11, about: 'Number of thermal bands crossing the image.' },
    cycles: { default: 3, min: 1, max: 5, about: 'Heat waves passing in each four-second period.' },
    gap: { default: 0.051, min: 0.024, max: 0.076, about: 'Clearance of each image from the hot line of air.' },
    glints: { default: 5, min: 2, max: 9, about: 'Number of slivers of sky caught between the two images.' },
  },
  variants: {
    saltFlat: { about: 'A wide pale mirage barely clears the flat salt crust.', colors: ['#f3d9ae', '#92644d', '#b3f4ff'], params: { span: 3.25, height: 1.23, depth: 0.49, glints: 8 } },
    highNoon: { about: 'Fast, dense ripples tear a tall ochre skyline into golden strips.', colors: ['#ffbc53', '#893c32', '#ffe698'], params: { height: 1.88, shimmer: 0.065, cycles: 5, bands: 9 } },
    stillAir: { about: 'A narrow, near-perfect blue double hangs in the last heat of dusk.', colors: ['#9994ff', '#474580', '#82ebff'], params: { span: 1.87, depth: 0.97, shimmer: 0.014, cycles: 1, bands: 3, glints: 2 } },
  },
  build(fx) {
    const { span, height, depth, shimmer, bands, cycles, gap, glints } = fx.p as Record<
      'span' | 'height' | 'depth' | 'shimmer' | 'bands' | 'cycles' | 'gap' | 'glints', number>;
    const power = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const rate = fx.reduced ? 0 : TAU * Math.round(cycles);
    const wave = shimmer * (fx.reduced ? 0.3 : 1);
    const width = span * power;
    const rise = height * power;
    const vanish = keys([0, 1], [0.24, 0.88], [0.52, 0.37], [0.69, 0]);
    const melt = keys([0, 1], [0.22, 0.71], [0.54, 0]);
    for (const image of [1, 0]) {
      fx.shape(ruinedArcade, {
        name: image ? 'mirage' : 'ruins', size: [width, rise * (image ? depth : 1)],
        color: image ? 'accent' : 'primary', color2: 'secondary', color3: image ? 'primary' : 'accent',
        p: { image, phase: u => phase + rate * u, wave, bands, gap },
        glow: image ? 0.12 : 0, close: { size: image ? melt : vanish },
      });
    }

    // The thin bright boundary survives even when the game supplies the skyline.
    const count = Math.round(glints);
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.5) / count - 0.5) * 1.55;
      const y = fx.rand.range(-0.63, 0.63) * gap;
      const offset = fx.rand.angle();
      const length = Math.min(0.32, 1.25 / count) * fx.rand.range(0.72, 1.08);
      fx.ribbon({
        name: 'heatLine', segments: 16,
        path: (s, u) => [width * (x + length * (s - 0.5) + 0.035 * Math.sin(offset + rate * u)),
          rise * (y + 0.009 * Math.sin(offset + 5 * s - rate * u))],
        width: u => rise * (0.02 + 0.007 * Math.sin(offset + rate * u)), taper: s => Math.sin(Math.PI * s),
        color: ['primary', 'core', 'accent'], glow: 0.6, close: { size: melt, alpha: melt },
      });
    }
    fx.sound('rise', { volume: 0.13 });
  },
});
