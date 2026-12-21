import { defineEffect, keys } from '../../core/index.ts';
import { clayBed, clayChannels, oilWell } from '../../shapes/clay-oil-seep.ts';

export default defineEffect({
  id: 'earth.clay-oil-seep', category: 'earth', title: 'Oil seeping into clay grooves',
  use: 'Play at the point where a drop of oil lands on scored clay and soaks along the cuts.',
  find: {
    en: ['oil seeping into clay grooves', 'oil wicking along carved channels', 'oily stain spreading in clay', 'capillary flow through furrows'],
    zh: ['油渗入黏土凹槽', '油沿陶土刻痕扩散', '沟槽毛细渗流'],
  },
  timing: 'once', duration: 2.8, extent: 2.1, extentMax: 2.65,
  events: ['hit.light'], kind: 'creep', objects: ['clay', 'grooves'], elemental: true,
  params: {
    radius: { default: 2, min: 1.3, max: 2.55, about: 'Half-size of the clay work surface in world units.' },
    rows: { default: 3, min: 2, max: 5, about: 'Number of lateral cuts connected by the central channel.' },
    gauge: { default: 0.067, min: 0.041, max: 0.079, about: 'Half-width of a gouge as a fraction of the clay radius.' },
    bend: { default: 0.078, min: 0.018, max: 0.113, about: 'How far the scored lines wander from straight.' },
    grain: { default: 0.69, min: 0.16, max: 1, about: 'Roughness of the dry clay and its chipped border.' },
    speed: { default: 1, min: 0.72, max: 1.58, about: 'Rate at which the liquid creeps from the centre to each end.' },
    pool: { default: 0.214, min: 0.15, max: 0.31, about: 'Size of the initial oil bead relative to the clay radius.' },
    gloss: { default: 0.92, min: 0.32, max: 1.4, about: 'Strength of reflections in the meniscus and wet tracks.' },
  },
  variants: {
    terracotta: { about: 'Dark linseed oil fills broad cuts on a rough red earthenware tile.',
      colors: ['#df8956', '#71372c', '#ffc687', '#fff4cc'], params: { rows: 2, gauge: 0.078, grain: 1, speed: 0.8, pool: 0.29 } },
    fineComb: { about: 'A quick film threads five close, nearly straight comb marks.',
      params: { rows: 5, gauge: 0.043, bend: 0.021, speed: 1.5, pool: 0.16, grain: 0.24 } },
    pitch: { about: 'A heavy, slow bead settles in deep winding tracks on pale stoneware.',
      colors: ['#f4daa5', '#443341', '#bf7b4f', '#ffeccb'], params: { speed: 0.72, bend: 0.112, pool: 0.31, gloss: 0.57, rows: 4 } },
    gelComb: { about: 'Five straight comb furrows on smooth pale gel slowly fill and close over with a glossy film.',
      colors: ['#b4efe0', '#3f9184', '#f4fffb', '#ffffff'],
      params: { rows: 5, gauge: 0.041, bend: 0.018, grain: 0.16, speed: 0.9, pool: 0.15, gloss: 1.4, radius: 2.2 } },
  },
  build(fx) {
    const { radius, rows, gauge, bend, grain, speed, pool, gloss } = fx.p as Record<
      'radius' | 'rows' | 'gauge' | 'bend' | 'grain' | 'speed' | 'pool' | 'gloss', number>;
    const salt = fx.rand.range(0.1, 7.8);
    const rot = fx.rand.range(-0.105, 0.105);
    const reach = radius * Math.sqrt(fx.intensity);
    const envelope = keys([0, 0], [0.1, 1], [0.78, 1], [0.89, 0.68], [0.965, 0], [1, 0]);
    const size = (u: number) => reach * envelope(u);
    const common = { space: 'ground' as const, dur: 2.8, size, rot, glow: 0 };
    const cuts = { rows: Math.round(rows), gauge, bend, salt };
    const progress = (u: number) => {
      const t = Math.min(1, Math.max(0, (u - 0.13) * speed / 0.63));
      return fx.reduced ? 0.58 + 0.83*t : 1.42*t*(1.12-0.12*t);
    };
    const drain = keys([0, 0], [0.075, 0], [0.145, 1], [0.25, 0.93], [0.63, 0.54], [0.83, 0.33], [0.95, 0], [1, 0]);
    fx.shape(clayBed, { ...common, name: 'clay', color: 'primary', color2: 'secondary', color3: 'accent', p: { grain, salt } });
    fx.shape(clayChannels, { ...common, name: 'grooves', color: 'secondary', color2: 'primary', color3: 'accent', p: cuts });
    fx.shape(clayChannels, { ...common, name: 'oil', color: 'secondary', color2: 'accent', color3: 'core',
      p: { ...cuts, wet: 1, progress, gloss } });
    fx.shape(oilWell, { ...common, name: 'pool', size: u => size(u)*pool*drain(u),
      color: 'secondary', color2: 'accent', color3: 'core', p: { gloss, salt } });
    fx.sound('hit', { at: 0.29, volume: 0.19, pitch: 0.63 });
  },
});
