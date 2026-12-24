import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { barkRunoff } from '../../shapes/bark-runoff.ts';

type Controls = 'height' | 'girth' | 'coverage' | 'speed' | 'channels' | 'bend' | 'gloss';

function build(fx: Fx<Controls>) {
  const { height, girth, coverage, speed, channels, bend, gloss } = fx.p as Record<Controls, number>;
  const radius = height * Math.sqrt(fx.intensity);
  const w = radius * girth;
  const phase = fx.rand.next();
  const turns = fx.reduced ? 1 : Math.round(speed);
  const surface = {
    phase, coverage, bend, gloss, channels: Math.round(channels),
    travel: (u: number) => u * turns,
    ripple: fx.reduced ? 0.24 : 1,
  };
  const shared = {
    dur: 4, size: [w, radius] as const, glow: 0, facing: 'upright' as const,
    close: { size: keys([0, 1], [0.18, 0.94], [0.6, 0.3], [0.89, 0], [1, 0]) },
  };
  const tinted = fx.recoloured('tree');
  for (const zf of [-0.19, -0.145, -0.1, -0.055, -0.01, 0.035]) {
    fx.shape(barkRunoff, {
      ...shared, pos: [0, 0, zf * w], name: 'tree', color: tinted ? 'secondary' : 'gold', color2: tinted ? 'primary' : 'bad', color3: 'accent',
      p: { phase, pass: 0, natural: tinted ? 0 : 1 },
    });
  }
  for (const zf of [0.06, 0.09]) {
    fx.shape(barkRunoff, {
      ...shared, pos: [0, 0, zf * w], name: 'film', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...surface, pass: 1 },
    });
  }
  fx.shape(barkRunoff, {
    ...shared, pos: [0, 0, 0.118 * w], name: 'glints', color: 'core', color2: 'primary', color3: 'accent',
    p: { ...surface, pass: 2 },
  });
  fx.sound('rain', { loop: true, volume: 0.22 });
}

export default defineEffect({
  id: 'water.bark-runoff', category: 'water', title: 'Flowing water film on tree bark',
  use: 'Centre on a rain-soaked tree trunk to show a thin sheet of water parting at a knot and running down to the roots.',
  find: {
    en: ['flowing water film on tree', 'rainwater running down bark', 'wet tree trunk', 'stemflow', 'rivulets on wood'],
    zh: ['树干上的流动水膜', '雨水沿树皮流下', '树干径流', '湿树皮', '树根流水'],
  },
  events: ['weather.rain', 'weather.storm'], timing: 'loop', duration: 4, release: 0.6,
  extent: 2.6, extentMax: 3.6, kind: 'liquid', objects: ['tree'], elemental: true,
  params: {
    height: { default: 2.6, min: 1.8, max: 3.4, about: 'Half height of the fork and exposed roots in units.' },
    girth: { default: 0.83, min: 0.6, max: 1, about: 'Width of the tree and its wet face relative to height.' },
    coverage: { default: 0.64, min: 0.32, max: 0.88, about: 'Share of the trunk covered by the moving sheet.' },
    speed: { default: 3, min: 1, max: 5, about: 'Number of ripple cycles passing each knot per loop.' },
    channels: { default: 5, min: 3, max: 8, about: 'Number of bright rivulets cut into the film.' },
    bend: { default: 0.12, min: 0.03, max: 0.24, about: 'Sideways meander of the film across the grain.' },
    gloss: { default: 1, min: 0.5, max: 1.6, about: 'Breadth of the reflected streaks and waterline.' },
  },
  variants: {
    drizzle: { about: 'A slim slow trickle winds across a wide trunk after a shower.',
      params: { girth: 0.98, coverage: 0.33, speed: 1, channels: 3, bend: 0.21, gloss: 0.75 } },
    downpour: { about: 'Fast silver ripples cover almost the whole trunk during a storm.',
      params: { coverage: 0.87, channels: 8, speed: 5, bend: 0.05, gloss: 1.45 }, speed: 1.2 },
    sap: { about: 'Thick honey-coloured sap slides slowly down a slender tree.',
      params: { girth: 0.65, coverage: 0.48, speed: 1, channels: 3, gloss: 1.35 }, speed: 0.6,
      parts: { film: { colors: ['#e99027', '#954613', '#ffcb48'] }, glints: { colors: '#ffe994' } } },
    beads: { about: 'Single bright drops bead and slide along the bark ridges instead of a continuous sheet.',
      params: { girth: 0.86, coverage: 0.88, speed: 1, channels: 8, bend: 0.24, gloss: 1.6 },
      parts: { film: { off: true }, glints: { colors: ['#eaf7ff', '#bfe6ff', '#7fc8ff'] } } },
    snowSap: { about: 'Thick amber sap creeps down frost-white bark to the snow-covered roots.',
      params: { girth: 0.72, coverage: 0.56, speed: 1, channels: 3, bend: 0.16 }, speed: 0.7,
      parts: { tree: { colors: ['#f6fbff', '#d8ecfa', '#b4d6ee'] }, film: { colors: ['#d27a18', '#81380a', '#ffcf4d'] }, glints: { off: true } } },
    mudbrick: { about: 'Muddy rainwater runs down ready-made gullies in a sun-dried mudbrick wall.',
      params: { girth: 1, coverage: 0.58, speed: 2, channels: 8, bend: 0.05, gloss: 1.2 }, speed: 0.85,
      parts: { tree: { colors: ['#c9a074', '#966b43', '#e3c69d'] }, film: { colors: ['#7c5a38', '#442e18', '#ad885a'] }, glints: { colors: '#eae4d2' } } },
  },
  build, reduced: build,
});
