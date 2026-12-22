import { defineEffect, ease, fall } from '../../core/index.ts';
import { splash } from '../../shapes/matter.ts';
import { dryingFilm, fallingPearl } from '../../shapes/heavy-drops-drying.ts';

export default defineEffect({
  id: 'water.heavy-drops-drying',
  title: 'Heavy drops splashing and drying',
  category: 'water',
  use: 'Place at ground level where the last fat drops of a shower splash and the wet patches dry out.',
  find: {
    en: ['heavy drops splashing and drying', 'fat raindrops', 'puddle drying up', 'wet splat evaporating', 'water drops hitting the ground'],
    zh: ['大雨滴落地溅起水花后干涸', '水滴飞溅', '水渍蒸发', '水洼干涸'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 2.28,
  elemental: true,
  extent: 1.86,
  extentMax: 2.45,
  center: [0, 0.73],
  kind: 'drops',
  objects: [],
  params: {
    radius: { default: 0.33, min: 0.21, max: 0.43, about: 'Size of each incoming drop.' },
    height: { default: 1.86, min: 0.86, max: 2.42, about: 'Height from which the drops arrive.' },
    spacing: { default: 0.96, min: 0.64, max: 1.22, about: 'Distance from the central impact to each side splash.' },
    crown: { default: 0.84, min: 0.5, max: 1.1, about: 'Reach of the raised lip of each splash.' },
    count: { default: 8, min: 3, max: 15, about: 'Number of fine beads thrown off a splash.' },
    pool: { default: 0.96, min: 0.55, max: 1.32, about: 'Spread of the water film before it dries.' },
    drying: { default: 1.18, min: 0.7, max: 1.38, about: 'Seconds from each impact until the last wet spot disappears.' },
  },
  variants: {
    drizzle: { about: 'Small, widely separated drops dry almost as soon as they land.', params: { radius: 0.21, crown: 0.53, spacing: 1.15, pool: 0.58, count: 4, drying: 0.76 }, speed: 1.15 },
    downpour: { about: 'Large close impacts throw dense spray above a single spreading puddle.', params: { radius: 0.42, crown: 1.06, spacing: 0.69, pool: 1.28, count: 14, drying: 1.37 } },
    ink: { about: 'Slow violet ink blots spread low and soak into the surface without fine mist.', colors: ['#965adf', '#342268', '#efb0fd'], speed: 0.8, params: { height: 1.1, crown: 0.55, pool: 1.14 }, parts: { spray: { off: true } } },
    paperStain: { about: 'Raindrop stains soak across paper and fade away without splashing.', colors: ['#84999f', '#52626b', '#a7b8be', '#d9e3e7'], speed: 0.82, params: { radius: 0.25, pool: 1.1, drying: 1.38 }, parts: { crowns: { off: true }, spray: { off: true } } },
    morningDew: { about: 'Small pale dew beads settle softly on cool stone and linger as they dry in dawn light.', colors: ['#86c4e8', '#456a82', '#ffd27a', '#f2fbff'], speed: 0.7, params: { radius: 0.22, height: 0.92, spacing: 0.74, crown: 0.5, count: 6, pool: 0.6, drying: 1.38 }, parts: { crowns: { off: true } } },
  },
  build(fx) {
    const { radius, height, spacing, crown, count, pool, drying } = fx.p as Record<'radius' | 'height' | 'spacing' | 'crown' | 'count' | 'pool' | 'drying', number>;
    const k = Math.sqrt(fx.intensity);
    const landings = [[-1, 0.21, 0.32, 0.81], [1, 0.28, 0.53, 0.72], [0, 0, 0.78, 1]] as const;
    for (const [side, depth, at, weight] of landings) {
      const x = side * spacing * k;
      const y = depth * k;
      const size = weight * k;
      const flight = 0.32;
      // The head and its timed impact share a fixed path; free spray takes the wind.
      fx.shape(fallingPearl, {
        name: 'drops', at: at - flight, dur: flight,
        pos: u => [x, y + height * size * (1 - u * u) + radius * size * 0.52],
        size: u => radius * size * Math.min(1, u * 7) * (1 + 0.16 * u),
        color: 'primary', color2: 'accent', color3: 'core', p: { pull: u => 0.2 + 0.62 * u },
      });
      fx.shape(dryingFilm, {
        name: 'puddles', space: 'ground', at, dur: drying, pos: [x, y],
        size: u => pool * size * ease.outCubic(Math.min(1, u * 5)) * (1 - Math.pow(u, 5)),
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.12,
        p: { dry: u => Math.pow(Math.max(0, (u - 0.37) / 0.63), 1.4), wave: u => Math.min(1, u * 3.4) },
      });
      const lipSize = (u: number) => crown * size * (0.74 + 0.26 * ease.outCubic(u)) * (1 - u ** 5);
      fx.shape(splash, {
        name: 'crowns', at, dur: 0.39, pos: u => [x, y + 0.66 * lipSize(u)],
        size: lipSize,
        color: 'accent', color2: 'primary', color3: 'core', p: { age: u => u }, glow: 0.28,
      });
      if (side === 0) fx.sprites({
        name: 'spray', at, count: count * fx.intensity,
        sprite: 'mote', life: [0.29, 0.44], dir: Math.PI / 2, spread: 1.78,
        speed: [3.3 * size, 5.1 * size], gravity: 18 * size, size: [0.05 * size, 0.087 * size],
        sizeOver: fall(0.35), color: ['core', 'accent', 'primary'], glow: 0.4,
      });
      fx.sound('hit', { at });
    }
  },
});
