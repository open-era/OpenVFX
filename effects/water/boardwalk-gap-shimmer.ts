import { defineEffect, keys } from '../../core/index.ts';
import { boardwalk } from '../../shapes/boardwalk-gap-shimmer.ts';

export default defineEffect({
  id: 'water.boardwalk-gap-shimmer',
  title: 'Water shimmer through boardwalk gaps',
  category: 'water',
  use: 'Centre on a stretch of pier to see rippling water between its planks, or hide the boards to use your own deck.',
  find: {
    en: ['water shimmer through boardwalk gaps', 'glittering waves between dock planks', 'sun glints under a pier', 'water showing through deck slats'],
    zh: ['栈道缝隙里的水光', '码头木板间的波光', '木桥下闪烁的水面'],
  },
  timing: 'loop', duration: 4, release: 0.6,
  events: ['ambient.fireflies'], elemental: true,
  extent: 2.5, extentMax: 3.2, kind: 'glow', objects: ['boards'],
  params: {
    span: { default: 2.5, min: 1.6, max: 3.2, about: 'Half length of the planks in ground units.' },
    depth: { default: 0.76, min: 0.54, max: 1, about: 'Depth of the boardwalk relative to its span.' },
    count: { default: 5, min: 3, max: 7, about: 'Number of boards across the water.' },
    gap: { default: 0.32, min: 0.15, max: 0.4, about: 'Fraction of the board spacing left open to the water.' },
    ripples: { default: 6, min: 3, max: 10, about: 'Number of wavelets along a plank.' },
    speed: { default: 2, min: 1, max: 4, about: 'Whole wave cycles per loop.' },
    gleam: { default: 0.75, min: 0.3, max: 1.2, about: 'Breadth of sunlight caught on a crest.' },
  },
  variants: {
    oldPier: { about: 'Three broad weathered boards frame slow swells in wide openings.', params: { count: 3, gap: 0.37, speed: 1, ripples: 3 }, parts: { boards: { colors: ['#523729', '#ba875a', '#ffcf94'] } } },
    moonlit: { about: 'A long, narrow pier catches cool slivers of moonlight on quiet water.', colors: ['#409bd2', '#23294e', '#83e6fe', '#e4fbff'], params: { depth: 0.55, gap: 0.19, speed: 1, gleam: 0.42 } },
    sunChop: { about: 'Short bright wavelets race beneath closely spaced slats in windy sunshine.', params: { count: 7, depth: 0.96, speed: 4, ripples: 9, gleam: 1.1 }, colors: ['#12bebd', '#17536c', '#aaffde', '#fff8be'] },
  },
  build(fx) {
    const { span, depth, count, gap, ripples, speed, gleam } = fx.p as Record<
      'span' | 'depth' | 'count' | 'gap' | 'ripples' | 'speed' | 'gleam', number>;
    const radius = span * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, Math.PI * 2);
    const cycles = fx.reduced ? 0 : Math.round(speed);
    const ground = {
      space: 'ground' as const, size: [radius, radius * depth] as const,
      close: { size: keys([0, 1], [0.18, 0.94], [0.76, 0]) },
    };
    // All three passes sample the same ground coordinates. A hidden plank layer
    // never uncovers extra water, and even a strong wind cannot blow a gleam onto wood.
    const mask = { boards: Math.round(count), gap, ripples, gleam, phase,
      tide: (u: number) => phase + u * Math.PI * 2 * cycles };
    fx.shape(boardwalk, { ...ground, name: 'water', color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...mask, pass: 0 } });
    fx.shape(boardwalk, { ...ground, name: 'glints', color: 'accent', color2: 'core', color3: 'primary',
      p: { ...mask, pass: 1 }, glow: 0.48 });
    fx.shape(boardwalk, { ...ground, name: 'boards', color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...mask, pass: 2 } });
    fx.sound('rain', { loop: true, volume: 0.09, pitch: 0.68 });
  },
});
