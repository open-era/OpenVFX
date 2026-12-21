import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { spiralGrain } from '../../shapes/spiral-grain.ts';

export default defineEffect({
  id: 'ambient.wood-grain-spiral',
  title: 'Wood grain spiral distortion',
  category: 'ambient',
  use: 'Play over a knot in a wooden floor when the grain twists inward under a spell and then springs back.',
  find: {
    en: ['wood grain spiral distortion', 'wood fibres twisting around a knot', 'warping floorboards', 'spiralling timber grain', 'swirling wood knot'],
    zh: ['木纹螺旋扭曲', '木纹围绕木节旋转', '木地板变形', '木纹漩涡'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 2.6,
  extent: 2.25,
  extentMax: 2.8,
  kind: 'deform',
  objects: [],
  params: {
    radius: { default: 2.1, min: 1.45, max: 2.65, about: 'Half length of the patch along the floor.' },
    rows: { default: 4.7, min: 3, max: 6.4, about: 'Growth lines per unit of the normalised grain field.' },
    twist: { default: 5.3, min: 2.6, max: 6.6, about: 'Peak turn of the knot in radians.' },
    reach: { default: 0.72, min: 0.52, max: 0.82, about: 'Fraction of the radius caught in the spiral.' },
    knot: { default: 0.125, min: 0.075, max: 0.18, about: 'Size of the eye relative to the grain patch.' },
    wave: { default: 0.046, min: 0.008, max: 0.086, about: 'Natural waviness of the undisturbed grain.' },
    weight: { default: 0.33, min: 0.2, max: 0.46, about: 'Thickness of each raised growth line.' },
    peak: { default: 0.53, min: 0.36, max: 0.68, about: 'Fraction of the play at which the knot finishes winding up.' },
  },
  variants: {
    walnut: {
      about: 'Dark walnut draws fine caramel threads into a tight central knot.',
      colors: ['#99502b', '#3e1b18', '#edab66'], params: { rows: 6.3, knot: 0.09, reach: 0.57, weight: 0.23 },
    },
    pine: {
      about: 'Wide honey pine bands roll slowly around a large resin eye.',
      colors: ['#e7ac5f', '#87421b', '#ffe5a2'], params: { rows: 3.4, knot: 0.17, twist: 3.7, peak: 0.65 }, speed: 0.8,
    },
    haunted: {
      about: 'A sudden deep green twist pulls almost the entire surface into the knot.',
      colors: ['#238879', '#13283b', '#b5ffbd'], params: { reach: 0.82, twist: 6.6, peak: 0.37, wave: 0.073 },
    },
  },
  build(fx) {
    const { radius, rows, twist, reach, knot, wave, weight, peak } = fx.p as Record<
      'radius' | 'rows' | 'twist' | 'reach' | 'knot' | 'wave' | 'weight' | 'peak', number>;
    const length = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 6.28);
    const rot = fx.rand.range(-0.14, 0.14);
    const span = keys([0, 0], [0.08, 0.85], [0.16, 1], [0.77, 1], [0.94, 0]);
    const size = (u: number) => length * ease.smooth(clamp01((0.91 - u) / 0.13));
    const angle = (u: number) => {
      const wind = ease.smooth(clamp01((u - 0.1) / (peak - 0.1)));
      const relax = ease.smooth(clamp01((u - peak - 0.06) / (0.89 - peak)));
      return twist * (fx.reduced ? 0.65 + 0.06 * wind : wind * (1 - 0.91 * relax));
    };
    for (const [pass, name] of ['heartwood', 'fibres', 'knot'].entries()) {
      fx.shape(spiralGrain, {
        name, space: 'ground', dur: fx.duration, rot, size: [size, u => 0.78 * size(u)],
        color: pass === 0 ? 'primary' : 'accent', color2: pass === 1 ? 'primary' : 'secondary',
        color3: pass === 0 ? 'secondary' : 'core', glow: 0,
        p: { pass, phase, angle, reach, rows, knot, wave, span, weight },
      });
    }
    fx.sound('hit', { at: 0.12, pitch: 0.56, volume: 0.12 });
  },
});
