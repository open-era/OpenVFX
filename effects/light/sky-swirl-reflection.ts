import { defineEffect, keys } from '../../core/index.ts';
import { skyMirror } from '../../shapes/sky-swirl-reflection.ts';

export default defineEffect({
  id: 'light.sky-swirl-reflection',
  title: 'Faint sky swirl reflection',
  category: 'light',
  use: 'Place on still water to reflect a curl of high clouds and starlight broken into wavering horizontal slivers.',
  find: {
    en: ['faint sky swirl reflection', 'swirling clouds mirrored on water', 'night sky in a puddle', 'rippling starlight', 'lake sky reflection'],
    zh: ['微弱的天空漩涡倒影', '水面云旋倒影', '湖面星光', '水洼里的夜空'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 6, release: 0.8,
  extent: 2.7, extentMax: 3.8,
  kind: 'reflect', objects: [], elemental: true,
  params: {
    radius: { default: 2.7, min: 1.5, max: 3.8, about: 'Half-width of the reflected sky in world units.' },
    depth: { default: 0.56, min: 0.36, max: 0.8, about: 'Depth of the reflected patch relative to its width.' },
    curl: { default: 5.7, min: 3.6, max: 8.2, about: 'Radians the cloud banks wind from the centre to the edge.' },
    breadth: { default: 1, min: 0.65, max: 1.4, about: 'Breadth of the two winding cloud banks.' },
    ripples: { default: 9, min: 5, max: 14, about: 'Number of ripple crests crossing the reflection.' },
    chop: { default: 0.055, min: 0.012, max: 0.11, about: 'Sideways displacement of the image at each wave.' },
    drift: { default: 0.46, min: 0.12, max: 0.95, about: 'Angular travel of the clouds with each passing swell.' },
    starlight: { default: 1, min: 0.65, max: 1.55, about: 'Length of the glints below each reflected star.' },
  },
  variants: {
    dusk: {
      about: 'A long copper and lilac reflection stretches across a quiet lake at sunset.',
      colors: ['#ec965f', '#56498a', '#ffcb9c', '#fff3c7'], speed: 0.65,
      params: { depth: 0.37, chop: 0.02, curl: 3.8, breadth: 1.35, ripples: 6 },
    },
    starPool: {
      about: 'A small round pool catches a tight curl of blue sky and bright, long star glints.',
      colors: ['#6092e1', '#373572', '#8ee8ff', '#fffbe6'],
      params: { radius: 1.8, depth: 0.79, curl: 7.6, starlight: 1.55, breadth: 0.72 },
    },
    windy: {
      about: 'Wind breaks the reflected clouds into fast, closely spaced strips on open water.',
      speed: 1.45, params: { radius: 3.3, chop: 0.1, ripples: 13, drift: 0.88, depth: 0.48 },
      parts: { stars: { off: true } },
    },
    polishedFloor: {
      about: 'Broad pale clouds drift smoothly across a polished floor as if mirrored in a pane of glass.',
      colors: ['#b4c6de', '#3a4763', '#eef3fa', '#fff2cf'], speed: 0.8,
      params: { radius: 3.1, depth: 0.72, curl: 3.7, breadth: 1.35, ripples: 5, chop: 0.012, drift: 0.5, starlight: 0.7 },
    },
    stillStars: {
      about: 'A calm dark pool of still water holds only gently twinkling star glints, with its clouds and ripples smoothed away.',
      colors: ['#1d4a8a', '#0a1430', '#b8e4ff', '#fffaf0'], speed: 0.9,
      params: { radius: 2.8, depth: 0.62, curl: 3.6, breadth: 1.4, ripples: 5, chop: 0.012, drift: 0.12, starlight: 1.3 },
      parts: { sky: { opacity: 0.12 }, clouds: { off: true } },
    },
  },
  build(fx) {
    const { radius, depth, curl, breadth, ripples, chop, drift, starlight } = fx.p as Record<
      'radius' | 'depth' | 'curl' | 'breadth' | 'ripples' | 'chop' | 'drift' | 'starlight', number
    >;
    const p = { depth, curl, breadth, ripples, chop, drift, starlight,
      phase: fx.rand.range(0, 6.283185), motion: fx.reduced ? 0.055 : 1 };
    const patch = {
      space: 'ground' as const, size: radius * Math.sqrt(fx.intensity), dur: fx.duration,
      close: { size: keys([0, 1], [0.2, 0.85], [0.55, 0.24], [0.8, 0], [1, 0]) },
    };
    fx.shape(skyMirror, { ...patch, name: 'sky', color: 'secondary', color2: 'primary', color3: 'accent',
      glow: 0.04, p: { ...p, layer: 0 } });
    fx.shape(skyMirror, { ...patch, name: 'clouds', color: 'primary', color2: 'accent', color3: 'secondary',
      glow: 0.12, p: { ...p, layer: 1 } });
    fx.shape(skyMirror, { ...patch, name: 'stars', color: 'core', color2: 'accent', color3: 'primary',
      glow: 0.32, p: { ...p, layer: 2 } });
    fx.sound('splash', { loop: true, volume: 0.055, pitch: 0.7 });
  },
});
