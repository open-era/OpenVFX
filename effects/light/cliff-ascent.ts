import { defineEffect, keys } from '../../core/index.ts';
import { cliffAscent } from '../../shapes/cliff-ascent.ts';

type Builder = Parameters<typeof defineEffect>[0]['build'];

function climb(fx: Parameters<Builder>[0], calm: boolean) {
  const { radius, count, breadth, relief, bloom, pace } = fx.p as Record<'radius' | 'count' | 'breadth' | 'relief' | 'bloom' | 'pace', number>;
  const bands = Math.round(count);
  const scale = radius * Math.sqrt(fx.intensity);
  const size = keys([0, 0], [0.05, scale * 0.86], [0.09, scale], [0.86, scale], [0.95, scale * 0.22], [0.98, 0], [1, 0]);
  const shift = fx.rand.range(0, 0.7);
  const phase = (u: number) => calm
    ? 0.04 * Math.sin(2 * Math.PI * u)
    : 1.95 * (u + pace * Math.sin(2 * Math.PI * u) / (2 * Math.PI));
  const surface = { count: bands, breadth, relief, phase, shift, bloom };
  const slope: readonly [number, number, number] = [0, 0.4, 1];
  // Stack tight receding rock slices behind the front escarpment face so the cliff reads as a solid sloping mass in 3D.
  const backSlices: readonly number[] = [-0.36, -0.32, -0.28, -0.24, -0.2, -0.16, -0.12, -0.08, -0.04];
  for (const dz of backSlices) {
    fx.shape(cliffAscent, {
      name: 'cliff', pos: [0, 0, dz * scale], facing: slope, size,
      color: 'secondary', color2: 'secondary', glow: 0,
      p: { ...surface, part: 0 }, dur: 3,
    });
  }
  fx.shape(cliffAscent, {
    name: 'cliff', pos: [0, 0, 0], facing: slope, size,
    color: 'secondary', color2: 'accent', glow: 0,
    p: { ...surface, part: 0 }, dur: 3,
  });
  fx.shape(cliffAscent, {
    name: 'bands', pos: [0, 0, 0.018 * scale], facing: slope, size,
    color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.54,
    p: { ...surface, part: 1 }, dur: 3,
  });
  fx.shape(cliffAscent, {
    name: 'crests', pos: [0, 0, 0.034 * scale], facing: slope, size,
    color: 'primary', color2: 'core', glow: 0.86,
    p: { ...surface, part: 2 }, dur: 3,
  });
  fx.sound('hit');
}

export default defineEffect({
  id: 'light.cliff-ascent',
  title: 'Climbing light bands on a cliff',
  category: 'light',
  use: 'Place at the centre of a rock face to mark a climbable route with rising bands of light.',
  find: {
    en: ['climbing light bands on cliff', 'upward light sweep on rock face', 'glowing ledges', 'climbable wall highlight'],
    zh: ['沿峭壁上升的光带', '岩壁攀爬提示', '山崖流光', '向上扫光'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 3,
  extent: 2.5,
  extentMax: 3.3,
  elemental: true,
  kind: 'sweep',
  objects: ['cliff'],
  params: {
    radius: { default: 2.5, min: 1.7, max: 3.3, about: 'Half size of the outcrop and its light field.' },
    count: { default: 3, min: 2, max: 5, about: 'Number of bands passing each ridge per cycle.' },
    breadth: { default: 0.15, min: 0.08, max: 0.22, about: 'Depth of the coloured wake under each bright crest.' },
    relief: { default: 1, min: 0.3, max: 1.55, about: 'How far the light folds around projecting rock.' },
    bloom: { default: 1, min: 0.5, max: 1.6, about: 'Spread of reflected light and the size of ridge glints.' },
    pace: { default: 0.32, min: -0.65, max: 0.7, about: 'Accelerate near mid-climb or linger there at positive values.' },
  },
  variants: {
    sunrise: { about: 'Two broad, slow amber washes for a dawn reveal.', colors: ['#ffcb5a', '#602856', '#ff7336'], speed: 0.65, params: { count: 2, breadth: 0.22 } },
    survey: { about: 'Fine cyan scan lines sweep rapidly over an existing wall.', objects: false, colors: ['#40ffe1', '#3269ed', '#26baff'], speed: 1.4, params: { count: 5, breadth: 0.09, relief: 0.45 } },
    geode: { about: 'Violet facets catch sharp pink highlights on a deeply folded crag.', colors: ['#ff7bbc', '#422698', '#aa58ff'], params: { relief: 1.55, bloom: 1.55, count: 4, radius: 2.1 } },
  },
  build(fx) { climb(fx, false); },
  reduced(fx) { climb(fx, true); },
});
