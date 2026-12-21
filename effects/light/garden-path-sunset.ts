import { defineEffect, ease } from '../../core/index.ts';
import { gardenDusk } from '../../shapes/garden-path-sunset.ts';

export default defineEffect({
  id: 'light.garden-path-sunset',
  title: 'Sunset dimming along a garden walkway',
  category: 'light', kind: 'sweep', objects: ['paving', 'leafBeds'],
  use: 'Centre on a garden walk at dusk, with the far end pointing away from the viewer, as shade overtakes the stones.',
  find: {
    en: ['sunset dimming along garden walkway', 'fading evening light on a garden path', 'last sunlight on paving stones', 'creeping shade at dusk', 'receding golden hour light'],
    zh: ['花园小径夕阳渐暗', '石板路落日余晖', '黄昏树影', '步道日光消退'],
  },
  events: ['level.start'], timing: 'once', duration: 4, extent: 3.2, extentMax: 4,
  params: {
    length: { default: 3.2, min: 2.3, max: 4, about: 'Half-length of the walk in world units.' },
    width: { default: 1, min: 0.62, max: 1.24, about: 'Width of the paving between the planted borders.' },
    bend: { default: 0.15, min: -0.2, max: 0.22, about: 'Sideways curve of the path towards its far end.' },
    rows: { default: 8, min: 5, max: 12, about: 'Number of courses of split flagstones.' },
    spread: { default: 0.86, min: 0.4, max: 1.18, about: 'Breadth of each clump of leaves alongside the stones.' },
    slant: { default: 0.36, min: -0.65, max: 0.7, about: 'Angle of the shadows crossing the path.' },
    linger: { default: 0.13, min: 0.03, max: 0.4, about: 'Share of the evening before the first stones fall into shade.' },
    softness: { default: 0.22, min: 0.08, max: 0.42, about: 'Width of the twilight band between sun and shade.' },
  },
  variants: {
    roseArbour: {
      about: 'Pink sunset lingers over a narrow winding path edged by thick planting.',
      colors: ['#ff925e', '#623559', '#ed6899', '#ffe2a4'], speed: 0.78,
      params: { width: 0.72, bend: -0.19, spread: 1.16, linger: 0.35, rows: 11 },
    },
    courtyard: {
      about: 'A hard diagonal shadow crosses five broad courses of straight paving.',
      params: { rows: 5, bend: 0, width: 1.22, slant: -0.61, softness: 0.09, spread: 0.46 }, speed: 1.25,
    },
    blueHour: {
      about: 'A cool silver reflection fades slowly down a long lane after sundown.',
      colors: ['#88c8ff', '#302c68', '#7b77df', '#e0f7ff'], speed: 0.66,
      params: { length: 4, width: 0.82, rows: 10, softness: 0.4, slant: 0.08 },
    },
    beachStones: {
      about: 'Warm low sunset fades across broad wet beach stones with no planting at the edges.',
      colors: ['#ffb167', '#5b5f72', '#ffb08a', '#fff0c9'], speed: 0.8,
      params: { length: 3.6, width: 1.24, bend: 0, rows: 5, slant: 0.1, linger: 0.28, softness: 0.3 },
      parts: { leafBeds: { off: true } },
    },
  },
  build(fx) {
    const { length, width, bend, rows, spread, slant, linger, softness } = fx.p as Record<
      'length' | 'width' | 'bend' | 'rows' | 'spread' | 'slant' | 'linger' | 'softness', number>;
    const phase = fx.rand.range(1, 35);
    const k = Math.sqrt(fx.intensity);
    const progress = (u: number) => ease.smooth(Math.min(1, Math.max(0, (u - linger) / (0.94 - linger))));
    const fade = (u: number) => ease.smooth(Math.max(0, Math.min(1, (0.96 - u) / 0.15)));
    const p = { breadth: width, bend, rows: Math.round(rows), spread, slant, softness, phase, progress };
    const ground = {
      space: 'ground' as const, size: [3.2 * k, length * k] as const,
      alpha: (u: number) => fx.look.solid > 0 ? (u < 0.94 ? 1 : 0) : fade(u),
    };
    fx.shape(gardenDusk, { ...ground, name: 'paving', color: 'secondary', color2: 'primary', color3: 'accent',
      glow: 0, p: { ...p, layer: 0 } });
    const tint = fx.recoloured('sunlight');
    fx.shape(gardenDusk, { ...ground, name: 'sunlight', color: tint ? 'primary' : 'gold',
      color2: tint ? 'secondary' : 'gold', color3: tint ? 'accent' : 'core', glow: 0.42, p: { ...p, layer: 1 } });
    fx.shape(gardenDusk, { ...ground, name: 'leafBeds', color: 'secondary', color2: 'accent',
      color3: fx.recoloured('leafBeds') ? 'primary' : 'gold', glow: 0, p: { ...p, layer: 2 } });
    fx.light({ name: 'sunlight', space: 'ground', pos: [0, length * 0.48 * k], radius: 2.4 * width * k,
      color: tint ? 'primary' : 'gold', intensity: u => 0.68 * fx.intensity * (1 - progress(u)) });
    fx.sound('sparkle', { volume: 0.1, pitch: 0.62 });
  },
});
