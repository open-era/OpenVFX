import { defineEffect } from '../../core/index.ts';
import { shoreSlush } from '../../shapes/shore-slush.ts';

export default defineEffect({
  id: 'water.drying-shoreline-slush-band',
  title: 'Drying shoreline slush band',
  category: 'water',
  use: 'Lay along the high-water mark of a winter beach as the wash drains away and stranded ice dries to flecks.',
  find: {
    en: ['drying shoreline slush band', 'receding icy surf', 'beach slush drying out', 'melting ice fringe', 'winter tide line'],
    zh: ['岸边冰沙带干涸', '冰水退潮', '海滩碎冰消融', '融化的冰泥', '冬季潮线'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 3.2, extent: 2.6, extentMax: 3.6,
  kind: 'creep', objects: [], elemental: true,
  params: {
    reach: { default: 2.6, min: 1.7, max: 3.6, about: 'Half span of the wash along the strand in world units.' },
    depth: { default: 1, min: 0.65, max: 1.45, about: 'Breadth of the wet shore and stranded ice across the tide line.' },
    bend: { default: 1, min: 0.25, max: 1.7, about: 'Curvature of the shallow bays along the waterline.' },
    grains: { default: 14, min: 8, max: 23, about: 'Number of ice granules per half span before the slush breaks up.' },
    packing: { default: 1, min: 0.66, max: 1.2, about: 'Size of the frozen fragments relative to the spaces between them.' },
    retreat: { default: 1, min: 0.72, max: 1.65, about: 'Distance the water withdraws from the ice ridge.' },
    drying: { default: 1, min: 0.63, max: 1.65, about: 'Drying curve exponent, with larger values holding the wet stage longer.' },
  },
  variants: {
    brashIce: { about: 'Large plates collect on a broad, slow-draining strand.', params: { depth: 1.38, grains: 8, packing: 1.16, drying: 1.46 }, speed: 0.8 },
    fineSleet: { about: 'A narrow seam of fine sleet dries quickly at the edge of a puddle.', params: { depth: 0.68, reach: 1.9, grains: 21, bend: 0.44, drying: 0.72 }, speed: 1.3 },
    ebbTide: { about: 'A long scalloped wave draws back sharply from loose ice on a tidal flat.', params: { reach: 3.4, bend: 1.6, retreat: 1.6, packing: 0.74 } },
    goldenBands: { about: 'Broad golden strips unfurl one after another along a long, narrow stretch of sand.', colors: ['#ffd700', '#d99a00', '#ffc43a'], params: { reach: 3.4, depth: 0.7, bend: 0.75, grains: 8, packing: 1.18, retreat: 1.55, drying: 1.65 }, speed: 0.8 },
  },
  build(fx) {
    const { reach, depth, bend, grains, packing, retreat, drying } = fx.p as Record<
      'reach' | 'depth' | 'bend' | 'grains' | 'packing' | 'retreat' | 'drying', number>;
    const salt = fx.rand.range(1, 9);
    const size = reach * Math.sqrt(fx.intensity);
    const coast = { salt, depth, bend, grains, packing, retreat };
    const dry = (u: number) => 0.86 * Math.pow(u, drying) + 0.36 * Math.pow(u, 7);
    const finish = (u: number) => Math.min(1, Math.max(0, (0.99 - u) * 12));
    fx.shape(shoreSlush, {
      name: 'backwash', space: 'ground', size, dur: 3.2, color: 'secondary', color2: 'primary', color3: 'core',
      p: { ...coast, layer: 0, dry }, alpha: finish, glow: 0,
    });
    fx.shape(shoreSlush, {
      name: 'slush', space: 'ground', size, dur: 3.2, color: 'primary', color2: 'accent', color3: 'core',
      p: { ...coast, layer: 1, dry }, alpha: finish, glow: 0,
    });
    fx.shape(shoreSlush, {
      name: 'iceGrains', space: 'ground', size, dur: 3.2, color: 'core', color2: 'accent',
      p: { ...coast, layer: 2, dry }, alpha: finish, glow: 0.08,
    });
    fx.sound('splash', { volume: 0.24, pitch: 0.84 });
  },
});
