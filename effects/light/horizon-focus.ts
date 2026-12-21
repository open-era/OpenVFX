import { defineEffect } from '../../core/index.ts';
import { focusSeam, horizonRidges, horizonSun, seaGlitter } from '../../shapes/horizon-focus.ts';

function smooth(a: number, b: number, u: number) {
  const t = Math.min(1, Math.max(0, (u - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'light.horizon-focus', title: 'Horizon sharpening into focus', category: 'light',
  use: 'Place on the distant waterline as a lookout brings a hazy coastline into focus.',
  find: {
    en: ['horizon sharpening into focus', 'sea horizon focus pull', 'distant shore coming into focus', 'blurry sunset clears', 'coastal skyline sharpens'],
    zh: ['地平线逐渐清晰', '海平线对焦', '远山从模糊到清晰', '落日海面聚焦'],
  },
  events: ['level.start'], timing: 'once', duration: 2, extent: 3.2, extentMax: 4.2,
  kind: 'glow', objects: ['sun', 'headlands', 'reflection'], elemental: true,
  params: {
    span: { default: 3.2, min: 2, max: 4.2, about: 'Half-width of the view across the bay.' },
    blur: { default: 0.145, min: 0.065, max: 0.21, about: 'Initial spread of light around the horizon.' },
    lock: { default: 0.52, min: 0.32, max: 0.67, about: 'Fraction of the play before the distant shore becomes sharp.' },
    sun: { default: 0.205, min: 0.115, max: 0.29, about: 'Sun radius as a share of the half-width.' },
    rise: { default: 0.31, min: 0.16, max: 0.48, about: 'Height of the mountains above the waterline.' },
    rows: { default: 7, min: 3, max: 10, about: 'Number of broken bands in the reflection.' },
    depth: { default: 0.35, min: 0.23, max: 0.49, about: 'Reach of reflected sunlight toward the viewer.' },
    weight: { default: 0.019, min: 0.011, max: 0.036, about: 'Thickness of the focused line of light.' },
  },
  variants: {
    afterglow: { about: 'A broad amber sun hangs above low purple islands as the view clears slowly.',
      colors: ['#ff9352', '#723267', '#ffca6a', '#fff2ac'], params: { sun: 0.28, rise: 0.17, lock: 0.66 }, speed: 0.8 },
    fjord: { about: 'High blue headlands frame a small pale sun and a long silver reflection.',
      colors: ['#5eace2', '#233577', '#a0ebff', '#f2ffff'], params: { rise: 0.47, sun: 0.13, rows: 9, depth: 0.48 } },
    openSea: { about: 'The open sea snaps into focus quickly without land on either side.',
      parts: { headlands: { off: true } }, params: { lock: 0.33, span: 4, weight: 0.032, rows: 4 }, speed: 1.32 },
  },
  build(fx) {
    const { span, blur, lock, sun, rise, rows, depth, weight } = fx.p as Record<
      'span' | 'blur' | 'lock' | 'sun' | 'rise' | 'rows' | 'depth' | 'weight', number>;
    const center = fx.rand.range(-0.135, 0.135);
    const phase = fx.rand.range(1, 31);
    const radius = span * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const defocus = (u: number) => blur * (calm ? 0.55 : 1) * (1 - smooth(0.085, lock, u));
    const gleam = (u: number) => calm ? 0 : smooth(lock - 0.09, lock, u) * (1 - smooth(lock, lock + 0.14, u));
    const size = (u: number) => radius * (1 - smooth(0.78, 0.975, u));
    const height = (u: number) => size(u) * (1 - smooth(0.71, 0.925, u));
    const alpha = (u: number) => smooth(0, 0.09, u) * (1 - smooth(0.79, 0.95, u));
    const view = { dur: 2, size: [size, height] as const, alpha, glow: 0 };
    // Layered seascape diorama: sun far back, two headland planes receding behind the waterline, reflection on the water plane.
    fx.shape(horizonSun, { ...view, name: 'sun', pos: [0, 0, -1.05], facing: 'upright',
      color: 'accent', color2: 'core', color3: 'primary',
      p: { center, sun, blur: defocus } });
    fx.shape(horizonRidges, { ...view, name: 'headlands', pos: [0, 0, -0.62], facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { center, phase, rise, blur: defocus, layer: 1 } });
    fx.shape(horizonRidges, { ...view, name: 'headlands', pos: [0, 0, -0.24], facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { center, phase, rise, blur: defocus, layer: 2 } });
    fx.shape(seaGlitter, { ...view, name: 'reflection', space: 'ground', pos: [0, 0, 0.02],
      color: 'accent', color2: 'primary', color3: 'secondary',
      p: { center, phase, rows: Math.round(rows), depth, blur: u => defocus(u * 0.92) } });
    fx.shape(focusSeam, { ...view, name: 'horizon', space: 'ground', pos: [0, 0, 0.03], size: [size, size],
      color: 'primary', color2: 'core', color3: 'secondary',
      p: { center, weight: u => weight * (1 + 0.58 * gleam(u)), gleam, blur: defocus } });
    fx.sound('whoosh', { at: 0.06, volume: 0.14, pitch: 0.76 });
    fx.sound('sparkle', { at: 2 * lock, volume: 0.22, pitch: 1.18 });
  },
});
