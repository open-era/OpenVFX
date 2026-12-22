import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { poolCrest, poolConstellation, poolTiles } from '../../shapes/pool-constellation.ts';

type Params = 'radius' | 'cells' | 'stars' | 'ripple' | 'rings' | 'glints' | 'thick';

/** One expanding ripple crossing the tiled pool floor; the constellation lights up star by star. */
function pave(fx: Fx<Params>, calm: boolean): void {
  const { radius, cells, stars, ripple, rings, glints, thick } = fx.p;
  const size = radius * Math.sqrt(fx.intensity);
  const breadth = 0.24;
  // Wavefront radius in the pool's own coordinates: fast out of the centre, slowing near the rim.
  const front = calm ? 0.56 : (u: number): number => {
    const t = Math.min(1, Math.max(0, u / 0.9));
    return 0.05 + 1.09 * (1 - (1 - t) ** 1.7);
  };
  const wave = calm ? ripple * 0.35 : ripple;
  const calmP = calm ? 1 : 0;

  // Pool floor tiles, an object the ripple passes over.
  fx.shape(poolTiles, {
    name: 'tiles', space: 'ground', size, dur: fx.duration,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.16,
    alpha: keys([0, 0], [0.08, 1], [0.74, 0.96], [0.94, 0]),
    p: { front, breadth, wave, rings, cells: Math.round(cells), calm: calmP },
  });

  // Constellation of stars and connecting lines lying on the water over the tiles.
  fx.shape(poolConstellation, {
    name: 'constellation', space: 'ground', size, dur: fx.duration,
    pos: [0, 0, 0.02],
    color: 'core', color2: 'accent', glow: 0.86,
    alpha: keys([0, 0], [0.12, 1], [0.78, 1], [0.95, 0]),
    p: { front, breadth, wave: wave * 1.12, rings, stars: Math.round(stars), thick, calm: calmP },
  });

  // The ripple crest and its trailing ring.
  fx.shape(poolCrest, {
    name: 'crest', space: 'ground', size, dur: fx.duration,
    pos: [0, 0, 0.035],
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.62,
    alpha: keys([0, 0], [0.06, 1], [0.7, 0.9], [0.9, 0]),
    p: { front, breadth, wave, rings, thick, echo: 0.5, calm: calmP },
  });

  // Twinkling star glints lifting off the water surface above the floor, at varied heights.
  fx.sprites({
    name: 'glints', space: 'ground', sprite: 'flare',
    count: Math.max(0, glints) * fx.intensity, emit: 1.05, life: [0.35, 0.8],
    from: { shape: 'disc', r: size * 0.72 }, speed: calm ? [0, 0] : [0.05, 0.24], drag: 2,
    size: [0.06, 0.13], sizeOver: keys([0, 0.35], [0.3, 1], [0.72, 0.8], [1, 0.12]),
    alphaOver: keys([0, 0], [0.16, 1], [0.62, 0.85], [1, 0]),
    spin: calm ? 0 : [-0.8, 0.8], color: ['core', 'accent', 'primary'], glow: 1,
    depthOffset: (p) => 0.04 + p.r[3] * 0.42,
  });

  // The ripple lights the pool floor as it passes.
  fx.light({
    name: 'crest', pos: [0, 0.55, 0], color: 'primary', radius: size * 2.2 + 0.8,
    intensity: (u) => 0.7 * Math.sqrt(fx.intensity)
      * (calm ? 0.55 : 0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, u / 0.92))),
  });

  fx.sound('water', { volume: 0.34 });
  fx.sound('shimmer', { at: 0.28, volume: 0.22, pitch: 1.12 });
}

export default defineEffect({
  id: 'light.pool-constellations',
  title: 'Constellation ripple across pool tiles',
  category: 'light',
  use: 'Center on a tiled pool floor when a ripple should sweep across it and light a constellation of stars and connecting lines on the tiles.',
  find: {
    en: ['constellations ripple across pool tiles', 'constellation pattern on pool floor', 'star map in pool water', 'pool tile ripple with stars', 'underwater constellation tiles'],
    zh: ['星座在水池瓷砖上荡漾', '泳池瓷砖星座波纹', '池底星座图', '水下星光地砖', '水池波光星座'],
  },
  events: ['water.splash', 'level.start'],
  timing: 'once', duration: 2.4, extent: 2.6, extentMax: 3.6,
  elemental: true, kind: 'wave', objects: ['tiles'],
  params: {
    radius: { default: 2.6, min: 1.6, max: 3.6, about: 'Half-width of the tiled pool floor in world units.' },
    cells: { default: 8, min: 4, max: 12, about: 'Pool tiles across the diameter of the floor, rounded to a whole number.' },
    stars: { default: 7, min: 4, max: 8, about: 'Stars joined into the constellation figure, rounded to a whole number.' },
    ripple: { default: 0.05, min: 0, max: 0.11, about: 'How deeply the water ripple bends the tiles and the constellation; 0 keeps them straight and still.' },
    rings: { default: 4, min: 2, max: 7, about: 'Number of bands in the passing ripple across the pool.' },
    glints: { default: 24, min: 0, max: 48, about: 'Twinkling star glints lifting off the pool surface; 0 for none.' },
    thick: { default: 1, min: 0.5, max: 2, about: 'Thickness of the constellation lines and star points.' },
  },
  variants: {
    moonlit: {
      about: 'A quiet midnight-blue pool with a large slow ripple and bright glints drifting over the tiles.',
      colors: ['#9fc8ff', '#22357a', '#c8a6ff', '#f4fbff'],
      speed: 0.75,
      params: { radius: 2.9, cells: 8, stars: 8, ripple: 0.045, rings: 5, glints: 32, thick: 1.15 },
    },
    shallowPool: {
      about: 'A small bright shallow pool with chunky tiles, a tight ripple and many little sparkles.',
      colors: ['#56f2e0', '#127a99', '#ffe680', '#ffffff'],
      params: { radius: 2.0, cells: 5, stars: 6, ripple: 0.085, rings: 3, glints: 36, thick: 1.35 },
    },
    deepWater: {
      about: 'A wide deep-indigo basin with fine tiles and several slow heavy ripple bands.',
      colors: ['#5b8cff', '#14205c', '#9c6bff', '#e8f0ff'],
      speed: 0.65,
      params: { radius: 3.3, cells: 11, stars: 7, ripple: 0.04, rings: 6, glints: 14, thick: 0.8 },
    },
    golden: {
      about: 'A warm sunset pool with amber and rose tiles and a few quiet glints.',
      colors: ['#ffd66b', '#c0542a', '#ff8fb1', '#fff5d0'],
      params: { radius: 2.6, cells: 8, stars: 8, ripple: 0.065, rings: 4, glints: 16, thick: 1 },
    },
  },
  build(fx) {
    pave(fx, false);
  },
  reduced(fx) {
    pave(fx, true);
  },
});
