import { defineEffect, keys } from '../../core/index.ts';
import { dragonflyEyes } from '../../shapes/dragonfly-eye-facets.ts';

export default defineEffect({
  id: 'nature.dragonfly-eye-facets',
  title: 'Flickering dragonfly eye facets',
  category: 'nature',
  use: 'Place at the centre of a dragonfly head for a close-up of light flickering across its compound eyes.',
  find: {
    en: ['flickering dragonfly eye facets', 'compound eye glints', 'insect eyes shimmering', 'iridescent ommatidia'],
    zh: ['蜻蜓复眼闪烁', '昆虫复眼反光', '蜻蜓眼睛', '六角小眼闪光'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 3, release: 0.5,
  extent: 1.65, extentMax: 2.25, elemental: true,
  kind: 'glints', objects: ['face', 'eyes'],
  params: {
    radius: { default: 1.65, min: 1.1, max: 2.25, about: 'Half span of the head including room for the outer rims.' },
    height: { default: 0.56, min: 0.44, max: 0.69, about: 'Height of each eye dome relative to the head width.' },
    facets: { default: 6, min: 3, max: 10, about: 'Number of central lens pitches per eye radius before the rows curve away.' },
    seam: { default: 0.064, min: 0.018, max: 0.16, about: 'Width of the shaded seam between neighbouring lenses.' },
    flicker: { default: 5, min: 2, max: 8, about: 'Light pulses per facet in one three-second cycle, rounded to whole beats.' },
    scatter: { default: 0.6, min: 0.22, max: 1, about: 'Share of lenses catching light outside the moving reflection.' },
    shine: { default: 0.18, min: 0.08, max: 0.28, about: 'Size of the paired sky reflections on each dome.' },
  },
  variants: {
    pond: { about: 'Fine turquoise lenses with a slow silver reflection for a resting dragonfly.', colors: ['#1cc8ae', '#174578', '#88f589', '#dcffff'], params: { facets: 9, flicker: 2, scatter: 0.35 } },
    ember: { about: 'Large amber facets flash in quick succession when the insect is alert.', colors: ['#ff8e26', '#92224e', '#ffda42', '#fffbd4'], params: { facets: 4, flicker: 8, height: 0.63 } },
    twilight: { about: 'Round violet eyes pick up broad reflections in the last light of day.', colors: ['#805fe4', '#2c285f', '#fd7dc5', '#fbe5ff'], params: { height: 0.45, shine: 0.27, seam: 0.12, scatter: 0.26 } },
  },
  build(fx) {
    const { radius, height, facets, seam, flicker, scatter, shine } = fx.p as Record<
      'radius' | 'height' | 'facets' | 'seam' | 'flicker' | 'scatter' | 'shine', number>;
    const phase = fx.rand.next() * Math.PI * 2;
    const shared = {
      height, pitch: facets * (fx.look.theme.pixel > 0 ? 0.69 : 1), seam, phase, shine, scatter,
      reflection: fx.look.backdrop === 'light' ? 2.6 : 1,
      turn: (u: number) => 2 * Math.PI * u,
      beats: fx.reduced ? 1 : Math.round(flicker), motion: fx.reduced ? 0.14 : 1,
    };
    const size = radius * Math.sqrt(fx.intensity);
    const spec = {
      facing: 'upright' as const,
      size,
      close: { size: keys([0, 1], [0.22, 0.88], [0.62, 0.18], [0.8, 0]) },
    };
    // Recess the chitin head behind tightly stacked upright eye domes so the compound eyes bulge smoothly in 3D.
    for (const z of [-0.095, -0.072, -0.049, -0.026]) {
      fx.shape(dragonflyEyes, { ...spec, pos: [0, 0, z * size], name: 'face', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { ...shared, layer: 0 } });
    }
    for (const z of [-0.012, 0.002, 0.016, 0.03, 0.044, 0.058]) {
      fx.shape(dragonflyEyes, { ...spec, pos: [0, 0, z * size], name: 'eyes', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { ...shared, layer: 1 } });
    }
    fx.shape(dragonflyEyes, { ...spec, pos: [0, 0, 0.068 * size], name: 'glints', color: 'accent', color2: 'primary', color3: 'core', glow: 0.36, p: { ...shared, layer: 2 } });
    fx.shape(dragonflyEyes, { ...spec, pos: [0, 0, 0.078 * size], name: 'reflections', color: 'primary', color2: 'core', glow: 0.22, p: { ...shared, layer: 3 } });
    fx.sound('pop', { volume: 0.12, pitch: 1.6 });
  },
});
