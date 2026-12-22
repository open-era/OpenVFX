import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { fieldVeil, tillage, wingShade } from '../../shapes/furrow-flyover.ts';

export default defineEffect({
  id: 'shadow.furrow-flyover',
  category: 'shadow', title: 'Plane shadow over misty furrows',
  kind: 'shadow', objects: ['furrows'],
  use: 'Center on a ploughed field as a low plane casts its shadow through drifting banks of mist.',
  find: {
    en: ['plane shadow mist over furrows', 'airplane shadow crossing plowed farmland', 'low flyover in morning fog', 'aircraft silhouette skimming misty crop rows'],
    zh: ['飞机影子掠过雾中田垄', '农田低空飞过的机影', '薄雾笼罩的犁沟', '飞机阴影扫过田间晨雾'],
  },
  events: ['weather.thunder'], timing: 'once', duration: 3.8, extent: 3.6, extentMax: 4.8,
  params: {
    radius: { default: 3.6, min: 2.4, max: 4.8, about: 'Half width of the flyover area in ground units.' },
    rows: { default: 8, min: 5, max: 12, about: 'Number of furrows across the center of the field.' },
    ridge: { default: 0.68, min: 0.12, max: 1, about: 'Relief of the soil banks and the bend they put in the passing shadow.' },
    span: { default: 0.52, min: 0.34, max: 0.64, about: 'Wingspan as a fraction of the field width.' },
    slope: { default: 0.23, min: -0.45, max: 0.48, about: 'Slope of the flight path from left to right.' },
    crossing: { default: 0.79, min: 0.48, max: 0.91, about: 'Fraction of the play occupied by the crossing.' },
    softness: { default: 0.035, min: 0.008, max: 0.072, about: 'Width of the penumbra in soft styles.' },
    mist: { default: 0.52, min: 0.26, max: 0.8, about: 'Thickness of the two drifting fog banks.' },
    drift: { default: 0.61, min: 0.15, max: 1.25, about: 'Distance the near mist blows in field radii.' },
  },
  variants: {
    cropDuster: { about: 'A broad, sharp shadow races low over widely spaced ridges.',
      speed: 1.24, params: { rows: 5, slope: -0.16, span: 0.63, mist: 0.29, crossing: 0.59, softness: 0.012 } },
    dawnFog: { about: 'A slow pass through pale ribbons of dawn fog over ochre soil.',
      speed: 0.78, params: { mist: 0.79, drift: 0.27, slope: 0.42, crossing: 0.9 },
      parts: { furrows: { colors: ['#c4814e', '#532f35', '#ffdc8c'] }, mist: { colors: ['#ffead7', '#b8aed1', '#fff7dd'] } } },
    highPass: { about: 'A small distant plane crosses fine rows at a steep descending angle.',
      params: { rows: 12, slope: -0.44, span: 0.35, ridge: 0.23, softness: 0.051, drift: 1.15 } },
    gliderHills: { about: 'A long-winged glider shadow stretches slowly across high rolling hill ridges.',
      speed: 0.8,
      params: { rows: 6, ridge: 1, span: 0.64, slope: 0.29, crossing: 0.89, softness: 0.02, mist: 0.33, drift: 0.7 } },
  },
  build(fx) {
    const { radius, rows, ridge, span, slope, crossing, softness, mist, drift } = fx.p as Record<
      'radius' | 'rows' | 'ridge' | 'span' | 'slope' | 'crossing' | 'softness' | 'mist' | 'drift', number>;
    const seed = fx.rand.range(0.2, 12);
    const extent = radius * Math.sqrt(fx.intensity);
    const open = (u: number) => ease.smooth(clamp01(u / 0.14)) * ease.smooth(clamp01((0.965 - u) / 0.16));
    // In reduced motion uncover the static layers together, without sliding the ridges.
    const reveal = (u: number) => fx.reduced ? open(u) * 1.54 - 0.09 : 1.5;
    const ground = { space: 'ground' as const, dur: fx.duration, glow: 0,
      size: (u: number) => extent * (fx.reduced ? Math.min(1, open(u) * 20) : open(u)) };
    const relief = { rows: Math.round(rows), seed, ridge, reveal };
    const travel = (u: number) => {
      const t = clamp01((u - 0.49) / crossing + 0.5);
      return fx.reduced ? 0 : (t - 0.5) * (2.12 + 1.42 * span);
    };
    const breeze = fx.reduced ? 0 : drift;
    fx.shape(tillage, { ...ground, name: 'furrows', color: fx.recoloured('furrows') ? 'primary' : 'gold',
      color2: 'secondary', color3: 'accent', p: { ...relief, calm: fx.reduced ? 1 : 0 } });
    fx.shape(fieldVeil, { ...ground, name: 'mist', color: 'secondary', color2: 'primary', color3: 'core',
      p: { calm: fx.reduced ? 1 : 0, reveal, seed, bank: 0.29, depth: mist, shift: u => (u - 0.5) * breeze * 0.65 } });
    fx.shape(wingShade, { ...ground, name: 'shadow', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...relief, x: travel, slope, span, softness, tone: fx.recoloured('shadow', true) ? 1 : 0.1 } });
    fx.shape(fieldVeil, { ...ground, name: 'mist', color: 'primary', color2: 'accent', color3: 'core',
      p: { calm: fx.reduced ? 1 : 0, reveal, seed: seed + 7.2, bank: -0.405, depth: mist * 0.78, shift: u => (u - 0.5) * breeze } });
    fx.sound('whoosh', { at: fx.duration * (0.49 - 0.24 * crossing), volume: 0.29, pitch: 0.58 });
  },
});
