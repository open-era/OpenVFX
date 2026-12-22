import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { printingPlate, wipedInk } from '../../shapes/ink-plate-wipe.ts';

export default defineEffect({
  id: 'liquid.ink-plate-wipe',
  title: 'Ink wiped across a metal plate',
  category: 'liquid',
  use: 'Place at the centre of a printing plate as a single pass spreads a thin film of ink from left to right.',
  find: {
    en: ['ink wiped across metal plate', 'smear printing ink on steel', 'thin ink film', 'streaky ink wipe', 'inking an etching plate'],
    zh: ['油墨擦过金属板', '涂抹印刷油墨', '钢板上的薄墨层', '铜版上墨'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2, extent: 2.2, extentMax: 2.85,
  kind: 'sweep', objects: ['plate'],
  params: {
    radius: { default: 2.15, min: 1.4, max: 2.8, about: 'Half the length of the plate and its ink pass.' },
    depth: { default: 0.68, min: 0.48, max: 0.88, about: 'Depth of the plate in proportion to its length.' },
    spread: { default: 0.52, min: 0.24, max: 0.63, about: 'Width of the ink swath across the face of the plate.' },
    speed: { default: 1, min: 0.78, max: 1.65, about: 'Speed of the wiping pass before the ink rests.' },
    count: { default: 21, min: 8, max: 42, about: 'Number of fine drag lines across the width of the wipe.' },
    pressure: { default: 0.66, min: 0.22, max: 1, about: 'How completely ink fills the gaps between drag lines.' },
    bend: { default: 0.09, min: 0.015, max: 0.17, about: 'Bow of the stroke as the wiping hand turns.' },
    polish: { default: 0.72, min: 0.18, max: 1, about: 'Strength of the reflected bands on brushed metal.' },
  },
  variants: {
    dryBrush: { about: 'A quick, narrow pass skips over the metal and leaves coarse streaks.', params: { spread: 0.29, pressure: 0.24, count: 11, speed: 1.48, bend: 0.15 } },
    fullCoat: { about: 'A slow, firm pass lays a broad solid film over a deep plate.', params: { depth: 0.86, pressure: 1, spread: 0.63, speed: 0.8, bend: 0.025 } },
    vermilion: { about: 'Red printmaking ink sweeps across a narrow strip of polished metal.', parts: { film: { colors: '#bd241a' }, sheen: { colors: '#ff8561' } }, params: { depth: 0.51, polish: 1, count: 34, spread: 0.57 } },
  },
  build(fx) {
    const { radius, depth, spread, speed, count, pressure, bend, polish } = fx.p as Record<
      'radius' | 'depth' | 'spread' | 'speed' | 'count' | 'pressure' | 'bend' | 'polish', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const seed = fx.rand.range(1, 18);
    const calm = fx.reduced;
    const close = keys([0, 1], [0.74, 1], [0.81, 0.9], [0.93, 0.12], [0.97, 0], [1, 0]);
    const size = (u: number) => r * ease.outCubic(clamp01(u * 9)) * close(u);
    const scale = (u: number) => size(u) / r;
    const face = { size: [size, (u: number) => depth * size(u)] as const, space: 'ground' as const, dur: fx.duration, glow: 0 };
    const travel = (u: number) => {
      const t = clamp01((u - 0.075) * speed / 0.49);
      const pass = t * t * (3 - 2 * t);
      return calm ? 0.69 + 0.31 * pass : pass;
    };
    const plateTint = fx.recoloured('plate') ? 1 : 0;
    for (const h of [0, 0.022, 0.044, 0.066, 0.088, 0.11] as const) {
      fx.shape(printingPlate, {
        ...face, name: 'plate', pos: (u) => [0, 0, h * scale(u)], color: 'accent', color2: 'primary', color3: 'core',
        p: { polish, seed, tint: plateTint, travel },
      });
    }
    const stroke = { seed, travel, spread, count, pressure, bend };
    fx.shape(wipedInk, {
      ...face, name: 'film', pos: (u) => [0, 0, 0.128 * scale(u)], color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...stroke, tint: fx.recoloured('film') ? 1 : 0, sheen: 0 },
    });
    fx.shape(wipedInk, {
      ...face, name: 'sheen', pos: (u) => [0, 0, 0.144 * scale(u)], color: 'primary', color2: 'accent', color3: 'core',
      p: { ...stroke, tint: fx.recoloured('sheen') ? 1 : 0, sheen: 1 },
    });
    fx.sound('hit', { at: 0.16, volume: 0.12, pitch: 0.68 });
  },
});
