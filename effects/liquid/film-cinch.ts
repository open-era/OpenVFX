import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { filmCinch } from '../../shapes/film-cinch.ts';

const duration = 1.8;

export default defineEffect({
  id: 'liquid.film-cinch', title: 'Thin film tightening into a seam', category: 'liquid',
  use: 'Place on a wet surface where a loose membrane pulls taut and seals along a narrow line.',
  find: {
    en: ['thin film tightening into seam', 'wet membrane cinching shut', 'liquid skin drawing tight', 'capillary seam seal', 'shrinking film into a line'],
    zh: ['薄膜收紧成缝', '液膜收拢成线', '水膜绷紧', '薄膜封口', '液膜收缩合缝'],
  },
  events: ['water.splash'], timing: 'once', duration,
  extent: 2, extentMax: 2.6, kind: 'deform', objects: [],
  params: {
    span: { default: 1.95, min: 1.25, max: 2.55, about: 'Half length of the film along the seam.' },
    breadth: { default: 1.42, min: 0.84, max: 1.85, about: 'Depth of the loose film on the surface.' },
    tighten: { default: 0.54, min: 0.34, max: 0.66, about: 'Fraction of the play spent drawing the edges together.' },
    gauge: { default: 0.064, min: 0.04, max: 0.115, about: 'Radius of the sealed ridge relative to the film depth.' },
    ripple: { default: 0.115, min: 0.025, max: 0.2, about: 'Bend in the slack membrane before it straightens.' },
    fringes: { default: 2.3, min: 1, max: 4, about: 'Density of iridescent reflection bands in the sheet.' },
    gloss: { default: 1, min: 0.4, max: 1.8, about: 'Breadth of the glint sliding over the film.' },
    beads: { default: 12, min: 0, max: 26, about: 'Droplets squeezed out at the pinch; 0 for none.' },
  },
  variants: {
    clingWrap: { about: 'A long clear sheet snaps into a fine straight crease.',
      params: { span: 2.45, breadth: 1.16, tighten: 0.35, gauge: 0.045, ripple: 0.03, beads: 0 }, colors: ['#6ccddd', '#295e93', '#d6f6ff'] },
    oilSlick: { about: 'A broad oily skin draws in slowly with rippling bands of colour.',
      params: { breadth: 1.82, tighten: 0.64, ripple: 0.19, fringes: 3.7, gloss: 1.6 }, colors: ['#387eaf', '#50287d', '#eea569', '#88ffde'] },
    gelSeal: { about: 'A short thick gel seam squeezes out a spray of beads.',
      params: { span: 1.4, gauge: 0.112, beads: 25, fringes: 1.25, gloss: 0.62 }, colors: ['#50db97', '#145966', '#dafa63'] },
  },
  build(fx) {
    const { span, breadth, tighten, gauge, ripple, fringes, gloss, beads } = fx.p as Record<
      'span' | 'breadth' | 'tighten' | 'gauge' | 'ripple' | 'fringes' | 'gloss' | 'beads', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced === true;
    const phase = fx.rand.angle();
    const rot = fx.rand.range(0.09, 0.19);
    const opening = keys([0, 0], [0.06, 0.88], [0.13, 1], [0.79, 1], [0.87, 0.76], [0.96, 0]);
    const pull = (u: number) => (calm ? 0.26 : 0) + (calm ? 0.77 : 1.03) * clamp01((u - 0.09) / tighten);
    const width = (u: number) => k * span * opening(u) ** 2 * (0.91 + 0.09 * pull(u));
    const thin = keys([0, 1], [0.75, 1], [0.87, 0.78], [0.96, 0.6]);
    const depth = (u: number) => k * breadth * Math.sqrt(opening(u)) * thin(u) * (calm ? 0.72 : 1);
    const surface = { dur: duration, space: 'ground' as const, size: [width, depth] as const, rot };
    const p = { pull, phase, gauge, ripple: ripple * (calm ? 0.35 : 1), fringes, gloss };
    fx.shape(filmCinch, { ...surface, name: 'film', color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, layer: 0 } });
    fx.shape(filmCinch, { ...surface, name: 'reflections', color: 'core', color2: 'accent', color3: 'primary', p: { ...p, layer: 1 }, glow: 0.28 });
    fx.shape(filmCinch, { ...surface, name: 'seam', color: 'primary', color2: 'secondary', color3: 'core', p: { ...p, layer: 2 }, glow: 0.12 });

    // Spray only from the newly joined middle, leaving the free ends intact.
    const pinch = duration * (0.09 + 0.51 * tighten);
    fx.field({ name: 'beads', space: 'ground', at: pinch, emit: 0.18 * tighten, count: Math.round(beads * fx.intensity),
      from3d: { shape: 'sphere', r: 0.085 * k },
      sprite: 'mote', size: [0.034 * k, 0.07 * k], life: [0.22, 0.44], speed: [(calm ? 0.35 : 0.85) * k, (calm ? 0.68 : 2.2) * k],
      gravityZ: -3.8 * k, drag: 1.8, sizeOver: u => 1 - ease.in(u), color: ['core', 'accent', 'primary'], glow: 0.38 });
    fx.sound('sweep', { at: 0.14, volume: 0.14, pitch: 1.34 });
    fx.sound('pop', { at: pinch, volume: 0.11, pitch: 1.6 });
  },
});
