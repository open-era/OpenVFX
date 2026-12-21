import { clamp01, defineEffect, fade, keys } from '../../core/index.ts';
import { rinseCrest, rinseStamp } from '../../shapes/flower-print-rinse.ts';

// Centre, two large corner stamps and two smaller counterprints.
const impressions = [
  [0, 0, 0.424], [-0.48, 0.34, 0.283], [0.47, -0.37, 0.287],
  [0.40, 0.43, 0.215], [-0.42, -0.43, 0.219],
] as const;

export default defineEffect({
  id: 'liquid.flower-print-rinse',
  title: 'Flower prints washing away',
  category: 'liquid',
  use: 'Centre on a patch of floral block prints as a wave strips the dye from the surface and carries it away.',
  find: {
    en: ['orange flower prints washing away', 'water rinsing off flower stamps', 'floral pattern dissolving in water', 'wave erasing blossom imprints', 'petal ink washing off'],
    zh: ['橙色花朵印迹被水冲走', '冲掉花朵印花', '花纹遇水溶解', '水波洗去花印', '花瓣染料冲散'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2.6, extent: 2.65, extentMax: 3.6,
  kind: 'sweep', objects: [], elemental: true,
  params: {
    radius: { default: 2.6, min: 1.8, max: 3.5, about: 'Half span of the printed patch in scene units.' },
    count: { default: 5, min: 2, max: 5, about: 'Number of flower impressions washed off the surface.' },
    petals: { default: 5, min: 4, max: 8, about: 'Petals cut into each flower stamp.' },
    stamp: { default: 1, min: 0.73, max: 1.08, about: 'Size of each print relative to the spacing of the pattern.' },
    soak: { default: 0.38, min: 0.18, max: 0.68, about: 'Seconds the pattern stays dry before the rinse starts.' },
    bleed: { default: 0.31, min: 0.13, max: 0.42, about: 'Length of wet dye streaks as a fraction of the patch radius.' },
    width: { default: 0.079, min: 0.045, max: 0.128, about: 'Thickness of the rippling waterline relative to the patch radius.' },
    bend: { default: 0.88, min: 0.25, max: 1.34, about: 'Depth of the scallops on the moving edge of the wash.' },
  },
  variants: {
    marigold: {
      about: 'A turquoise wash lifts orange marigold prints from a festival path.',
      colors: ['#ff801b', '#bd390f', '#ffcc44'], params: { petals: 7, bleed: 0.4 },
      parts: { waterline: { colors: ['#52cace', '#1389ae', '#dcfffb'] } },
    },
    springRain: {
      about: 'A slow fine trickle erases three pale pink blossoms.',
      colors: ['#fa8dac', '#a13268', '#ffe2aa'], speed: 0.8, params: { count: 3, width: 0.049, bend: 0.45 },
    },
    flood: {
      about: 'A broad rushing tide breaks up four blue four-petal prints.',
      colors: ['#428fe9', '#48388e', '#71edde'], speed: 1.36, params: { petals: 4, count: 4, soak: 0.19, width: 0.126, bend: 1.23 },
    },
  },
  build(fx) {
    const { radius, count, petals, stamp, soak, bleed, width, bend } = fx.p as Record<
      'radius' | 'count' | 'petals' | 'stamp' | 'soak' | 'bleed' | 'width' | 'bend', number>;
    const scale = radius * Math.sqrt(fx.intensity);
    const dur = 2.55;
    const travel = dur - soak;
    const front = (u: number) => -1.09 + 2.65 * clamp01((dur * u - soak) / travel);
    const size = keys([0, 1], [0.9, 1], [0.985, 0], [1, 0]);
    const ripple = bend * (fx.reduced ? 0.35 : 1);
    for (let i = 0; i < Math.round(count); i++) {
      const [x, y, base] = impressions[i]!;
      const r = base * stamp;
      const turn = fx.rand.range(-0.65, 0.65);
      const pos = [x * scale, y * scale] as const;
      fx.shape(rinseStamp, {
        name: 'prints', space: 'ground', pos, dur, size: u => scale * r * 1.32 * size(u),
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { x, y, radius: r, petals: Math.round(petals), turn, front, bend: ripple, bleed },
      });
      // Detach flecks as the lip passes the upstream half of each flower.
      const at = soak + travel * (1.09 + x - 0.35*r + 0.23*y*y) / 2.65;
      fx.sprites({
        name: 'dye', space: 'ground', sprite: 'mote', at, emit: travel * r * 0.42,
        count: Math.round(36 * r * fx.intensity), from: { shape: 'disc', at: pos, r: r * scale * 0.59 },
        dir: 0, spread: 0.59 * ripple, speed: [0.19*scale, (fx.reduced ? 0.28 : 0.72)*scale], drag: 1.6,
        life: [0.28, 0.54], size: [0.014*scale, 0.031*scale], aspect: [1.25, 2.6], rot: 0,
        color: ['primary', 'accent', 'secondary'], glow: 0, alphaOver: fade(0.15, 0.52), sizeOver: u => 1-u*u,
      });
    }
    fx.shape(rinseCrest, {
      name: 'waterline', space: 'ground', dur, size: u => scale * size(u),
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0, p: { front, bend: ripple, width },
    });
    fx.sound('rain', { at: soak, volume: 0.29, pitch: 1.15 });
  },
});
