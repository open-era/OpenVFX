import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { puddleLight } from '../../shapes/puddle-light.ts';

type Controls = 'radius' | 'count' | 'width' | 'spacing' | 'depth' | 'chop' | 'current';

function ripple(fx: Fx<Controls>, calm: boolean) {
  const { radius, count, width, spacing, depth, chop, current } = fx.p;
  const reach = radius * Math.sqrt(fx.intensity);
  const waves = calm ? 2 : Math.round(count);
  const phase = fx.rand.next() * 12;
  const flat = fx.look.solid > 0;
  const span = spacing * (waves - 1);
  for (let i = 0; i < waves; i++) {
    const at = i * spacing;
    const dur = 1.55 - span + (span - at) * 0.55;
    const size = reach * (1 - i * (calm ? 0.32 : 0.125));
    const common = {
      at, dur, space: 'ground' as const,
      size: [size, size * depth] as const,
      pos: (u: number) => [reach * current * u * (calm ? 0.2 : 1), 0] as const,
      alpha: flat
        ? keys([0, 1], [0.68, 1], [0.85, 0])
        : keys([0, 0.3], [0.08, 1], [0.48, 0.95], [0.85, 0]),
    };
    const p = {
      phase, chop,
      radius: (u: number) => calm ? 0.59 + 0.13 * u : 0.06 + 0.81 * (1 - (1 - u) ** 1.55),
      width: keys([0, 0.012], [0.13, width * (flat ? 1.22 : 1)], [0.53, width * (flat ? 1.04 : 0.85)], [0.94, 0]),
      erosion: keys([0, 0], [0.48, 0.04], [0.85, 1.2]),
    };
    fx.shape(puddleLight, {
      ...common, name: i ? 'echoes' : 'wave', glow: 0.38,
      color: 'primary', color2: 'secondary', color3: 'accent', p,
    });
    fx.shape(puddleLight, {
      ...common, name: 'reflections', glow: 0.85,
      color: 'core', color2: 'accent', p: { ...p, glints: 1 },
    });
  }
  fx.sound('pop', { volume: 0.24, pitch: 1.48 });
  fx.sound('sparkle', { at: spacing, volume: 0.13, pitch: 1.16 });
}

export default defineEffect({
  id: 'light.puddle-ripples',
  title: 'Light ripples on wet ground',
  category: 'light',
  use: 'Place at a drop or step in a wet yard to send ripples of reflected light across shallow water.',
  find: {
    en: ['expanding light ripples wet yard', 'puddle reflections', 'shimmering water rings', 'rain on wet pavement'],
    zh: ['湿地光波', '积水涟漪', '水面反光', '雨滴波纹'],
  },
  events: ['water.splash', 'footstep'],
  timing: 'once',
  duration: 1.55,
  extent: 2.5,
  extentMax: 4.2,
  kind: 'rings',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 2.6, min: 1.6, max: 3.6, about: 'Sets the reach of the leading wave.' },
    count: { default: 3, min: 2, max: 4, about: 'Number of ripples in the train.' },
    width: { default: 0.075, min: 0.046, max: 0.113, about: 'Thickness of the reflecting crests.' },
    spacing: { default: 0.19, min: 0.13, max: 0.26, about: 'Seconds between successive crests.' },
    depth: { default: 0.57, min: 0.38, max: 1, about: 'Depth of the water plane, with 1 for an overhead view.' },
    chop: { default: 0.48, min: 0.08, max: 1, about: 'How rough the water is along the wave fronts.' },
    current: { default: 0, min: -0.26, max: 0.26, about: 'Drift along the surface as a fraction of reach, with 0 for still water.' },
  },
  variants: {
    creek: {
      about: 'Bright turquoise rings travel downstream across a rippling creek.',
      colors: ['#48eeff', '#1874ca', '#94ffd3', '#f2ffff'],
      params: { current: 0.25, count: 4, chop: 0.95, depth: 0.72, width: 0.091 },
    },
    lamplight: {
      about: 'Wide golden arcs catch the low reflection of a courtyard lamp.',
      colors: ['#ffb551', '#df571c', '#ffdf78'], speed: 0.8,
      params: { count: 2, depth: 0.41, width: 0.11, spacing: 0.25 },
    },
    raindrop: {
      about: 'A small, quick set of fine circles for rain seen from above.',
      scale: 0.68, speed: 1.5,
      params: { depth: 1, width: 0.052, chop: 0.12, spacing: 0.14 },
    },
    thickeningSyrup: {
      about: 'Broad, shallow ripples slow and fade as amber syrup thickens.',
      colors: ['#bb6829', '#692412', '#e8a449', '#ffda95'], speed: 0.52, glow: 0.06,
      params: { radius: 2.3, count: 3, width: 0.11, spacing: 0.145, depth: 0.4, chop: 0.18, current: 0.045 },
    },
    condensation: {
      about: 'Pale icy glints bead and pool slowly around the base of a cold bottle.',
      colors: ['#e8feff', '#4aa8e8', '#b8f4ff', '#ffffff'], speed: 0.46, scale: 0.75, glow: 0.9,
      params: { radius: 1.65, count: 3, width: 0.046, spacing: 0.135, depth: 1, chop: 1, current: 0 },
    },
  },
  build(fx) { ripple(fx, false); },
  reduced(fx) { ripple(fx, true); },
});
