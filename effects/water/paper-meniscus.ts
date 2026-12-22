import { defineEffect, keys, TAU } from '../../core/index.ts';
import { paperMeniscus } from '../../shapes/paper-meniscus.ts';

export default defineEffect({
  id: 'water.paper-meniscus',
  title: 'Bright meniscus around floating paper',
  category: 'water',
  use: 'Play at the centre of a floating note when it touches water and stop when it sinks or is picked up.',
  find: {
    en: ['bright meniscus around floating paper', 'surface tension around a wet note', 'page drifting on water', 'glinting waterline around a sheet'],
    zh: ['漂浮纸张周围的明亮弯月面', '水面上的纸条', '纸边水面张力', '浮纸边缘波光'],
  },
  events: ['water.splash'],
  timing: 'loop', duration: 3, release: 0.55,
  elemental: true, extent: 2.2, extentMax: 3,
  kind: 'reflect', objects: ['paper'],
  params: {
    radius: { default: 1.1, min: 0.7, max: 1.45, about: 'Half the width of the sheet in world units.' },
    depth: { default: 0.32, min: 0.21, max: 0.41, about: 'Front to back depth of the paper relative to its width.' },
    fold: { default: 0.16, min: 0.08, max: 0.25, about: 'Size of the turned corner of the note.' },
    lip: { default: 0.072, min: 0.042, max: 0.1, about: 'Width of the raised band of water at the paper edge.' },
    reach: { default: 0.24, min: 0.14, max: 0.29, about: 'Distance the departing wavelets travel before they break up.' },
    waves: { default: 2, min: 1, max: 3, about: 'Number of wave intervals across the wake.' },
    rock: { default: 0.08, min: 0.02, max: 0.18, about: 'Angle in radians that the sheet rocks to either side.' },
  },
  variants: {
    receipt: { about: 'A narrow slip on still water with a single slow ripple.', speed: 0.65, params: { depth: 0.21, waves: 1, fold: 0.09, rock: 0.03 } },
    stormLetter: { about: 'A broad letter tossed on tightly spaced waves.', params: { depth: 0.4, fold: 0.24, waves: 3, rock: 0.17, lip: 0.095 }, speed: 1.35 },
    moonlit: { about: 'A small blue note with a silver edge in a moonlit pool.', colors: ['#62cfff', '#244582', '#92ede8', '#f8fcff'], params: { radius: 0.78, reach: 0.29, lip: 0.085 } },
    pondLeaf: {
      about: 'A broad green leaf-like sheet ringed by a wide bright waterline and one soft wake.',
      colors: ['#63d9ff', '#15607c', '#c8fff0', '#f5fffd'],
      speed: 0.85,
      glow: 1.15,
      params: { radius: 0.95, depth: 0.4, fold: 0.08, lip: 0.1, reach: 0.22, waves: 1, rock: 0.04 },
      parts: { paper: { colors: ['#7cc163', '#4e9e49', '#b7e07a'] } },
    },
    inwardRipple: {
      about: 'Ripples converge inward from the open water and fold back onto the wet paper edges.',
      reverse: true,
      speed: 0.9,
      params: { depth: 0.34, fold: 0.16, lip: 0.086, reach: 0.29, waves: 2, rock: 0.05 },
    },
  },
  build(fx) {
    const { radius, depth, fold, lip, reach, waves, rock } = fx.p as Record<
      'radius' | 'depth' | 'fold' | 'lip' | 'reach' | 'waves' | 'rock', number>;
    const start = fx.rand.next() * TAU;
    const tilt = -0.32 + 0.23 * fx.rand.next();
    const phase = (u: number) => start + u * TAU;
    const size = radius * Math.sqrt(fx.intensity) / 0.52;
    const common = {
      space: 'ground' as const, size,
      rot: (u: number) => tilt + rock * Math.sin(phase(u)),
      pos: (u: number): [number, number] => [size * 0.045 * Math.cos(phase(u)), size * 0.024 * Math.sin(2 * phase(u))],
      close: { size: keys([0, 1], [0.18, 0.92], [0.58, 0.28], [0.74, 0]) },
    };
    const edge = { phase, depth, fold, lip, reach, waves };
    fx.shape(paperMeniscus, { ...common, name: 'ripples', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...edge, layer: 0 } });
    fx.shape(paperMeniscus, { ...common, name: 'meniscus', color: 'primary', color2: 'secondary', color3: 'core',
      p: { ...edge, layer: 1 }, glow: 0.28 });
    fx.shape(paperMeniscus, { ...common, name: 'paper', color: 'core', color2: 'accent', color3: 'secondary',
      p: { ...edge, layer: 2 } });
    fx.sound('rain', { loop: true, volume: 0.07 });
  },
});
