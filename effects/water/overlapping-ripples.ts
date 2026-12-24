import { defineEffect, keys } from '../../core/index.ts';
import { crossingRipples } from '../../shapes/crossing-ripples.ts';

function ripples(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { radius, spacing, depth, width, stagger, travel, film, flecks, echo } = fx.p as Record<'radius' | 'spacing' | 'depth' | 'width' | 'stagger' | 'travel' | 'film' | 'flecks' | 'echo', number>;
  const box = radius + spacing + width * 3.5;
  const size = box * Math.sqrt(fx.intensity);
  const wave = {
    spacing: spacing / box, depth, lag: stagger, travel, film, flecks, calm: calm ? 1 : 0,
  };
  const main = { ...wave, radius: radius / box, width: width / box };
  const dur = 1.8 - echo;
  const alpha = keys([0, 1], [0.72, 1], [0.92, 0], [1, 0]);
  fx.shape(crossingRipples, {
    name: 'crests', space: 'ground', dur, size, alpha, glow: 0.62,
    color: 'secondary', color2: 'primary', color3: 'core', p: { ...main, mode: 0 },
  });
  fx.shape(crossingRipples, {
    name: 'echoes', space: 'ground', at: echo, dur, size, alpha, glow: 0.48,
    color: 'secondary', color2: 'accent', color3: 'primary',
    p: { ...wave, radius: radius * 0.72 / box, width: width * 0.72 / box, mode: 1 },
  });
  fx.shape(crossingRipples, {
    name: 'glints', space: 'ground', dur, size, alpha, glow: 0.85,
    color: 'accent', color2: 'core', color3: 'core', p: { ...main, mode: 2 },
  });
  fx.sound('splash' as Parameters<typeof fx.sound>[0], { volume: 0.42 });
}

export default defineEffect({
  id: 'water.overlapping-ripples',
  title: 'Overlapping glowing water rings',
  category: 'water',
  use: 'Play between three nearby drops on a pool to light the crossings of their expanding ripples.',
  find: {
    en: ['overlapping water rings glow', 'intersecting luminous ripples', 'rain rings on a pond', 'water wave interference'],
    zh: ['重叠发光水波纹', '雨滴涟漪交错', '水面光环干涉', '池塘波纹'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 1.8, extent: 2.42, extentMax: 3.23,
  kind: 'rings', objects: [], elemental: true,
  params: {
    radius: { default: 1.52, min: 1.22, max: 1.95, about: 'Reach of each leading wave in world units.' },
    spacing: { default: 0.62, min: 0.38, max: 0.85, about: 'Distance from the splash cluster centre to each drop.' },
    depth: { default: 0.68, min: 0.42, max: 1, about: 'Depth of the water plane, from shallow ellipses to circles.' },
    width: { default: 0.08, min: 0.055, max: 0.12, about: 'Thickness of the illuminated wave crests.' },
    stagger: { default: 0.065, min: 0.02, max: 0.13, about: 'Fraction of the wave lifetime between adjacent drops.' },
    travel: { default: 1.75, min: 1.2, max: 2.6, about: 'How strongly the wave rushes outward before slowing.' },
    film: { default: 0.12, min: 0, max: 1, about: 'Strength of the reflective skin inside each ring, 0 for none.' },
    flecks: { default: 6, min: 3, max: 11, about: 'Frequency of little glints along each moving crest.' },
    echo: { default: 0.24, min: 0.12, max: 0.4, about: 'Seconds before the trailing rings start.' },
  },
  variants: {
    membrane: {
      about: 'Round light rings pass through each other on a taut violet membrane.',
      colors: ['#bb96ff', '#5144b7', '#6befff', '#fff7ff'],
      params: { depth: 1, film: 0.92, flecks: 3, stagger: 0.025, echo: 0.16, spacing: 0.51 },
    },
    drizzle: {
      about: 'Fine fast ripples skip across a wide patch of shallow water.',
      speed: 1.32, params: { depth: 0.49, radius: 1.32, width: 0.056, spacing: 0.77, stagger: 0.11, flecks: 10 },
    },
    moonPool: {
      about: 'Broad slow swells shimmer in blue and gold beneath a moonlit spring.',
      speed: 0.78, colors: ['#7eeaff', '#155897', '#ffc672', '#fffce1'],
      params: { width: 0.112, radius: 1.84, depth: 0.81, echo: 0.36, travel: 2.2 },
    },
    shadowRain: {
      about: 'Dark indigo loops glow at their crossings while thin silver rain glints streak across them.',
      speed: 1.16, colors: ['#31587f', '#0c1424', '#b6ecff', '#f0fdff'],
      params: { depth: 0.68, width: 0.068, flecks: 11, stagger: 0.04, travel: 2.3, film: 0.15, echo: 0.18, radius: 1.66 },
    },
    tarRain: {
      about: 'Small dark rings dimple a glossy black tar surface where cold raindrops strike.',
      speed: 0.88, glow: 0.5,
      colors: ['#5a544a', '#1c1a17', '#8a8170', '#cfc7b2'],
      parts: { echoes: { off: true } },
      params: { radius: 1.24, spacing: 0.48, depth: 1, width: 0.068, stagger: 0.05, travel: 1.35, film: 0.95, flecks: 6, echo: 0.18 },
    },
    mossDrizzle: {
      about: 'Fine rapid green raindrops light up small glowing rings across a bed of moss.',
      speed: 1.38, glow: 1.45,
      colors: ['#9dff6b', '#1f6b32', '#e2ffb0', '#fffbe0'],
      params: { radius: 1.42, spacing: 0.42, depth: 0.55, width: 0.062, stagger: 0.12, travel: 2, film: 0.22, flecks: 11, echo: 0.15 },
    },
    starCross: {
      about: 'Three near-simultaneous ripples cross in a bright white-gold six-pointed star on dark water.',
      speed: 0.9, glow: 2, intensity: 1.4,
      colors: ['#0f3a61', '#030a17', '#ffd98a', '#ffffff'],
      parts: { echoes: { off: true }, glints: { off: true } },
      params: { radius: 1.4, spacing: 0.7, depth: 1, width: 0.055, stagger: 0.02, travel: 2.5, film: 0, flecks: 3, echo: 0.12 },
    },
  },
  build(fx) { ripples(fx, false); },
  reduced(fx) { ripples(fx, true); },
});
