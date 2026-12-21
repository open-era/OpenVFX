import { defineEffect, ease } from '../../core/index.ts';
import { dewPetal } from '../../shapes/dew-petal.ts';

function phase(u: number, start: number, end: number) {
  return ease.smooth(Math.max(0, Math.min(1, (u - start) / (end - start))));
}

export default defineEffect({
  id: 'water.dew-petals',
  title: 'Water droplets forming petals',
  category: 'water',
  use: 'Play at the feet of a cleansed character as scattered dew gathers into a flower on the ground.',
  find: {
    en: ['water droplets forming petals', 'dew blossom', 'drops gather into a flower', 'liquid lotus bloom'],
    zh: ['水滴凝成花瓣', '露珠聚成花朵', '水莲绽放', '水珠开花'],
  },
  events: ['debuff.clear', 'water.splash'],
  timing: 'once', duration: 1.65, extent: 2.25, extentMax: 3.1,
  kind: 'drops', objects: [], elemental: true,
  params: {
    petals: { default: 6, min: 4, max: 9, about: 'Number of large drops that join the flower.' },
    radius: { default: 1.52, min: 1.05, max: 1.96, about: 'Distance from the heart to the open petal tips.' },
    fullness: { default: 0.89, min: 0.58, max: 1.08, about: 'Width of the petals relative to the space between them.' },
    gather: { default: 0.37, min: 0.23, max: 0.51, about: 'Share of the play spent gathering the drops.' },
    curl: { default: 0.54, min: -0.95, max: 1.08, about: 'Signed turn in radians as the droplets spiral inward.' },
    bead: { default: 0.16, min: 0.1, max: 0.22, about: 'Starting drop radius as a fraction of the open flower radius.' },
    spray: { default: 22, min: 8, max: 44, about: 'Number of tiny drops released from the heart as it opens.' },
  },
  variants: {
    clover: { about: 'Four wide, close-set leaves for a small luck charm.', params: { petals: 4, radius: 1.15, fullness: 1.07, curl: -0.4 }, colors: ['#41dbae', '#137c89', '#ddff94'] },
    lotus: { about: 'A large, slow bloom of slender pink petals for a sanctuary.', params: { petals: 9, fullness: 0.71, radius: 1.88, gather: 0.48 }, colors: ['#ff92c8', '#8c4eb5', '#ffd993'], speed: 0.78 },
    quickSplash: { about: 'Fat beads snap into a tight blue flower and scatter spray on contact.', params: { petals: 5, gather: 0.24, bead: 0.21, spray: 42, curl: 0.93 }, speed: 1.42, colors: ['#50dfff', '#354dcb', '#91ffee'] },
  },
  build(fx) {
    const { petals, radius, fullness, gather, curl, bead, spray } = fx.p as Record<'petals' | 'radius' | 'fullness' | 'gather' | 'curl' | 'bead' | 'spray', number>;
    const n = Math.round(petals);
    const R = radius * Math.sqrt(fx.intensity);
    const start = fx.rand.angle();
    const travel = fx.reduced ? 0.18 : 1;
    const breadth = R * fullness * Math.sin(Math.PI / n) * 0.61;
    for (let i = 0; i < n; i++) {
      const angle = start + i * 2 * Math.PI / n;
      const lag = fx.rand.range(0, 0.075);
      const distance = fx.rand.range(0.19, 0.66) * travel;
      const drift = fx.rand.range(-0.51, 0.51) * Math.PI / n;
      const satellite = fx.rand.range(0.12, 0.49) * travel;
      const reach = R * fx.rand.range(0.96, 1.04);
      const drop = bead * R * fx.rand.range(0.83, 1.13);
      const gatherIn = (u: number) => phase(u, lag, gather + lag);
      const bloom = (u: number) => phase(u, gather - 0.105 + lag, gather + 0.115 + lag);
      const part = (u: number) => phase(u, 0.68 + lag, 0.96);
      const stretch = (u: number) => bloom(u) * (1 - part(u));
      const turn = (u: number) => angle + (drift - curl) * travel * (1 - gatherIn(u)) + 0.14 * travel * part(u);
      const scale = (u: number) => phase(u, lag * 0.7, 0.115 + lag) * (1 - phase(u, 0.77 + lag, 0.965));
      // The free end stays broad. The other end draws a narrow neck right up to the centre bead.
      fx.shape(dewPetal, {
        name: 'petals', space: 'ground', rot: turn,
        pos: u => {
          const r = reach * (0.55 + distance * (1 - gatherIn(u)) + 0.29 * travel * part(u));
          return [r * Math.cos(turn(u)), r * Math.sin(turn(u))];
        },
        size: [u => scale(u) * (drop + (0.53 * reach - drop) * stretch(u)),
          u => scale(u) * (drop + (breadth - drop) * stretch(u))],
        color: 'primary', color2: 'secondary', color3: 'core',
        p: { pinch: stretch, gleam: gatherIn },
      });
      // Leave space between the petals; three satellite beads mark the thirds of the bloom.
      if (Math.floor(3 * (i + 1) / n) !== Math.floor(3 * i / n)) {
        fx.shape(dewPetal, {
          name: 'dewdrops', space: 'ground',
          pos: u => {
            const a = turn(u) + Math.PI / n;
            const r = reach * (0.72 + satellite * (1 - gatherIn(u)) + 0.26 * travel * part(u));
            return [r * Math.cos(a), r * Math.sin(a)];
          },
          size: u => drop * 0.52 * scale(u) * (1 - 0.2 * stretch(u)),
          color: 'accent', color2: 'primary', color3: 'core',
        });
      }
    }
    const opening = fx.duration * (gather + 0.08);
    fx.field({
      name: 'spray', at: opening, count: spray * fx.intensity, emit: 0.08, life: [0.31, 0.55],
      from3d: { shape: 'sphere', at: [0, 0.06 * R, 0], r: 0.13 * R },
      speed: [1.6 * R * travel, 3.2 * R * travel], drag: 1.4, gravity: 2.6 * R,
      size: [0.029 * R, 0.058 * R], sizeOver: u => 1 - u * u,
      sprite: 'mote', color: ['core', 'accent', 'primary'], glow: 0.35,
    });
    fx.shape(dewPetal, {
      name: 'heart', space: 'ground',
      size: u => R * phase(u, 0, 0.18) * (0.11 + 0.135 * phase(u, gather - 0.08, gather + 0.1)) * (1 - phase(u, 0.72, 0.96)),
      color: 'accent', color2: 'secondary', color3: 'core', p: { gleam: u => 1 - u },
    });
    fx.sound('pop', { at: 0.09, volume: 0.23, pitch: 1.34 });
    fx.sound('sparkle', { at: opening, volume: 0.36, pitch: 1.08 });
  },
});
