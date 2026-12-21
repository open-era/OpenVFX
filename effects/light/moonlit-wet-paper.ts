import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dampSurface } from '../../shapes/moonlit-wet-paper.ts';

type Controls = 'size' | 'tilt' | 'rounding' | 'wetness' | 'moon' | 'ripples' | 'crossing';

function reflect(fx: Fx<Controls>, calm: boolean) {
  const { size, tilt, rounding, wetness, moon, ripples, crossing } = fx.p;
  const reach = size * Math.sqrt(fx.intensity);
  const reveal = keys([0, 0], [0.08, 0.76], [0.19, 1], [0.69, 1], [0.83, 0.72], [0.96, 0]);
  const sweep = keys([0, -0.52], [crossing, 0], [0.94, 0.54]);
  const wet = keys([0, 0.36], [0.25, 0.92], [0.48, 1], [0.85, 0.84], [1, 0.62]);
  const shared = { dur: fx.duration, size: (u: number) => reach * reveal(u), rot: tilt, space: 'ground' as const };
  const material = {
    grain: fx.rand.range(1, 19), rounding, ripples, moon,
    water: (u: number) => wetness * wet(u),
    drift: (u: number) => sweep(u) * (calm ? 0.14 : 1),
    shimmer: calm ? 0.15 : 1,
  };
  fx.shape(dampSurface, {
    ...shared, pos: [0, 0, 0.008], name: 'sheet', color: 'primary', color2: 'secondary', color3: 'core',
    p: { ...material, layer: 0 }, glow: 0,
  });
  fx.shape(dampSurface, {
    ...shared, pos: [0, 0, 0.028], name: 'water', color: 'secondary', color2: 'primary', color3: 'accent',
    p: { ...material, layer: 1 }, glow: 0,
  });
  fx.shape(dampSurface, {
    ...shared, pos: [0, 0, 0.052], name: 'reflection', color: 'primary', color2: 'accent', color3: 'core',
    p: { ...material, layer: 2 }, glow: 0.18,
  });
  fx.sound('sparkle', { at: crossing * fx.duration, pitch: 0.82, volume: 0.22 });
}

export default defineEffect({
  id: 'light.moonlit-wet-paper',
  title: 'Moonlit wet paper shine',
  category: 'light',
  use: 'Centre this reflection on a damp letter or map as it catches the moonlight.',
  find: {
    en: ['moonlit wet paper shine', 'moon reflection on damp parchment', 'glistening soaked letter', 'wet paper sheen'],
    zh: ['月光下的湿纸反光', '浸湿的信纸', '纸上月影'],
  },
  events: ['item.drop', 'ui.confirm'],
  timing: 'once',
  duration: 2,
  extent: 2,
  extentMax: 2.6,
  kind: 'sweep',
  objects: ['sheet'],
  params: {
    size: { default: 1.9, min: 1.2, max: 2.5, about: 'Half the drawing area in units.' },
    tilt: { default: -0.14, min: -0.38, max: 0.38, about: 'Rotation of the wet surface in radians.' },
    rounding: { default: 0.025, min: 0.01, max: 0.53, about: 'Round the folded paper into a smooth stone.' },
    wetness: { default: 0.91, min: 0.66, max: 1.12, about: 'How far the water spreads across the surface.' },
    moon: { default: 0.22, min: 0.13, max: 0.34, about: 'Radius of the reflected moon relative to the surface.' },
    ripples: { default: 9, min: 5, max: 16, about: 'Number of ripple crests that break up the reflected light.' },
    crossing: { default: 0.43, min: 0.28, max: 0.65, about: 'Fraction of the play when the moon passes the middle.' },
  },
  variants: {
    jade: {
      about: 'Soft green light rolls across a polished piece of rain-wet jade.',
      colors: { primary: '#51cfa2', secondary: '#08605d', accent: '#a0efbc', core: '#edfff1' },
      params: { rounding: 0.53, tilt: 0.19, ripples: 5, moon: 0.32, wetness: 1.08 }, speed: 0.8,
    },
    lantern: {
      about: 'A small warm reflection glides quickly across a damp note by lantern light.',
      colors: ['#e88b43', '#71372e', '#ffc567', '#fff3bc'],
      params: { moon: 0.14, tilt: 0.32, wetness: 0.7, crossing: 0.32 }, speed: 1.3,
    },
    flood: {
      about: 'A broad pool shivers with fine ripples on a letter caught in the rain.',
      params: { moon: 0.31, ripples: 16, wetness: 1.12, tilt: -0.34, crossing: 0.59 },
    },
  },
  build: fx => reflect(fx, false),
  reduced: fx => reflect(fx, true),
});
