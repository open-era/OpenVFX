import { clamp01, defineEffect, keys, type Fx } from '../../core/index.ts';
import { dryingPuddle } from '../../shapes/drying-puddle.ts';

type Control = 'radius' | 'depth' | 'count' | 'width' | 'roughness' | 'dryTime' | 'shine';

function dry(fx: Fx<Control>, calm: boolean) {
  const p = fx.p;
  const reach = p.radius * Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const level = (u: number) => {
    const t = clamp01(u / p.dryTime);
    return 0.79 - 0.84 * t * (0.56 + 0.44 * t);
  };
  const basin = {
    size: [reach, reach * p.depth] as const, dur: fx.duration, space: 'ground' as const, glow: 0,
  };
  const shore = { phase, level, bend: p.roughness };
  const wet = keys([0, 1], [p.dryTime * 0.84, 1], [p.dryTime, 0]);
  fx.shape(dryingPuddle, {
    ...basin, name: 'residue', color: 'core', color2: 'accent', color3: 'secondary',
    alpha: keys([0, 1], [0.78, 1], [0.94, 0]),
    p: {
      ...shore, layer: 0, bands: Math.round(p.count), thickness: p.width,
      wear: keys([0, 0.12], [0.73, 0.2], [0.84, 0.48], [0.95, 1.1]),
    },
  });
  fx.shape(dryingPuddle, {
    ...basin, name: 'water', color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: wet, p: { ...shore, layer: 1 },
  });
  fx.shape(dryingPuddle, {
    ...basin, name: 'reflections', color: 'core', color2: 'primary',
    alpha: wet, p: { ...shore, layer: 2, shine: p.shine, drift: (u) => calm ? 0 : 0.055 * Math.sin(7 * u + phase) },
  });
  fx.sound('pop', { volume: 0.15, pitch: 0.78, at: fx.duration * p.dryTime * 0.95 });
}

export default defineEffect({
  id: 'water.drying-puddle',
  title: 'Drying puddle leaving pale rings',
  category: 'water',
  use: 'Place at the centre of a shallow spill as it evaporates, leaving mineral rings on the ground.',
  find: {
    en: ['drying puddle leaving pale rings', 'evaporating pool', 'water receding', 'mineral tide marks', 'dried water stain'],
    zh: ['水洼干涸留下浅色圆环', '积水蒸发', '水渍干了', '水迹收缩', '盐渍圈'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 3.2, extent: 2.35, extentMax: 3.1,
  kind: 'creep', objects: [], elemental: true,
  params: {
    radius: { default: 2.45, min: 1.55, max: 3.2, about: 'Half span of the basin in ground units.' },
    depth: { default: 0.64, min: 0.42, max: 0.94, about: 'Front to back reach relative to the span.' },
    count: { default: 3, min: 1, max: 4, about: 'Number of shorelines that collect a mineral deposit.' },
    width: { default: 0.048, min: 0.026, max: 0.08, about: 'Thickness of the crust along each old shore.' },
    roughness: { default: 0.11, min: 0.035, max: 0.15, about: 'How far the bank bends into coves and lobes.' },
    dryTime: { default: 0.68, min: 0.48, max: 0.78, about: 'Fraction of the play before the last water disappears.' },
    shine: { default: 0.068, min: 0.035, max: 0.11, about: 'Breadth of the sky reflections on the water.' },
  },
  variants: {
    singleRing: {
      about: 'A shrinking rain puddle leaves one wide pale ring on the pavement.',
      params: { count: 1, width: 0.078, roughness: 0.075, dryTime: 0.76 },
      colors: { primary: '#60bed8', secondary: '#26648d', accent: '#b1d9de', core: '#fbf6df' },
    },
    saltPan: {
      about: 'A broad briny pool dries quickly into four chalky salt terraces.',
      params: { count: 4, depth: 0.85, dryTime: 0.51, width: 0.061, roughness: 0.06 },
      colors: { primary: '#58d9bf', secondary: '#267679', accent: '#e5b989', core: '#fff5df' },
    },
    muddyRut: {
      about: 'A long muddy wheel rut drains slowly and leaves two uneven ochre stains.',
      params: { depth: 0.43, count: 2, roughness: 0.146, shine: 0.041 }, speed: 0.8,
      colors: { primary: '#c69661', secondary: '#71452e', accent: '#d9ab69', core: '#f6ddb0' },
    },
    milkFilm: {
      about: 'An opaque off-white milk spill shrinks and dries into a broad matte milk film.',
      params: { count: 1, width: 0.08, roughness: 0.035, depth: 0.72, dryTime: 0.78 },
      colors: { primary: '#f0e9db', secondary: '#c2b8a4', accent: '#ddd3bf', core: '#fcf8ee' },
      parts: { reflections: { off: true } },
    },
    mudStain: {
      about: 'A round mud puddle dries inward in three smooth concentric rings, leaving a dark earthy stain.',
      params: { depth: 0.94, count: 3, width: 0.078, roughness: 0.05, dryTime: 0.61, shine: 0.035 },
      colors: { primary: '#6a4c30', secondary: '#3d2a1b', accent: '#8f6f4b', core: '#b0906a' },
    },
  },
  build: (fx) => dry(fx, false),
  reduced: (fx) => dry(fx, true),
});
