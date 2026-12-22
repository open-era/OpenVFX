import { defineEffect, fade, fall, keys } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { pineRoad, pineWeave } from '../../shapes/pine-boughs-weaving.ts';

type Params = 'count' | 'boughWidth' | 'weave' | 'lean' | 'needleLength' | 'needleDensity' | 'falling' | 'cycles' | 'fallingSize';

/** Half-size in units of the square the shape shaders are written in (their uv -1..1 maps onto this square). */
const Q = 4;
/** Scale handed to the ink helper so a bough outline is about 0.02 units wide in the ink themes. */
const INK = 5.6;

function weaveAcross(fx: Fx<Params>, calm: boolean): void {
  const { count, boughWidth, weave, lean, needleLength, needleDensity, falling, cycles, fallingSize } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(3, Math.round(count));
  const swings = Math.max(1, Math.round(cycles));
  const q = Q * k;
  const seed = fx.rand.next();
  const motion = calm ? 0.25 : 1;
  const travel = (u: number) => (calm ? 1 : swings) * u;
  const closeShape = { size: keys([0, 1], [0.5, 0], [1, 0]) };
  const shared = {
    count: n, width: boughWidth / Q, weave: (weave * motion) / Q, lean: lean / Q,
    needle: needleLength, density: needleDensity, travel, ink: INK, seed,
  };
  // 3D-first: the road lies on the floor, and the two drawn bough layers stand upright over it in
  // space. The wood leans back across the lane and turns slightly; the needle sprays stand just
  // behind it on a differently turned upright plane, so the two read as separate depths as the
  // camera turns. The falling needles scatter through depth. Flat 2D hosts ignore z and facing,
  // so the 2D sheet keeps the same position, size, colour and timing.
  const boughFacing: [number, number, number] = [0.08, 0.38, 1];
  const sprigFacing: [number, number, number] = [-0.04, 0.33, 1];
  const boughZ = 2.13 * k;
  const sprigZ = 2.17 * k;
  const needleDepth = (p: Readonly<Particle>): number => (p.r[3] - 0.5) * 2.4 * k + (p.u - 0.5) * 0.5 * k;

  fx.shape(pineRoad, {
    name: 'road', space: 'ground', size: q, close: closeShape, color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
  });
  // Needle sprays lie under the wood, so every sprig rises from behind its bough's edge.
  fx.shape(pineWeave, {
    name: 'sprigs', size: q, close: closeShape, color: 'primary', color2: 'accent', color3: 'core', glow: 0.1,
    pos: [0, 0, sprigZ], facing: sprigFacing,
    p: { ...shared, mode: 1 },
  });
  fx.shape(pineWeave, {
    name: 'boughs', size: q, close: closeShape, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.12,
    pos: [0, 0, boughZ], facing: boughFacing,
    p: { ...shared, mode: 0 },
  });
  fx.sprites({
    name: 'needles', sprite: 'spark', rate: falling * fx.intensity, life: 1.5,
    from: { shape: 'box', w: 5.4 * k, h: 1.8 * k, at: [0, 1.3 * k] },
    dir: -Math.PI / 2, spread: 1.5, speed: [0.15, 0.85], gravity: 2.4 * k, drag: 0.8,
    depthOffset: needleDepth,
    size: [0.045 * k * fallingSize, 0.08 * k * fallingSize], aspect: [2.2, 3.4],
    rot: [0, Math.PI], spin: [-2.2, 2.2], color: ['core', 'accent', 'primary'],
    alphaOver: fade(0.06, 0.28), sizeOver: fall(0.72), glow: 0.3,
    close: { size: keys([0, 1], [0.45, 0], [1, 0]) },
  });
  fx.sound('wind', { loop: true, pitch: 0.92, volume: 0.22 });
}

export default defineEffect({
  id: 'ambient.pine-boughs-weaving',
  title: 'Pine boughs weave across road',
  category: 'ambient',
  use: 'Play over a road while pine boughs stretch across the lane, weaving over and under each other and shedding loose needles.',
  find: {
    en: ['pine branches weaving across road', 'pine boughs interlaced over a lane', 'evergreen branches braided across the street', 'winter pine canopy over the road', 'needles falling across a road'],
    zh: ['松枝横过马路交织', '松树枝编织穿过道路', '松枝在路面上交错', '公路上的松枝', '松针飘落公路上'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 3, attack: 0.25, release: 0.65,
  extent: 3.8, kind: 'strips', objects: ['road'],
  params: {
    count: { default: 6, min: 4, max: 8, about: 'Number of pine boughs weaving across the road.' },
    boughWidth: { default: 0.32, min: 0.2, max: 0.4, about: 'Thickness of each bough at its root.' },
    weave: { default: 0.6, min: 0.18, max: 0.66, about: 'Sideways swing of each bough as it weaves across the lane.' },
    lean: { default: 0.54, min: 0.18, max: 0.56, about: 'How far a bough slants across the road from root to tip.' },
    needleLength: { default: 1, min: 0.5, max: 1.15, about: 'Length of the needle sprays growing along each bough.' },
    needleDensity: { default: 22, min: 12, max: 34, about: 'Needle sprays along each side of a bough.' },
    falling: { default: 18, min: 6, max: 42, about: 'Loose pine needles drifting down per second.' },
    cycles: { default: 2, min: 1, max: 3, about: 'Whole weaving swings in each three-second loop.' },
    fallingSize: { default: 1, min: 0.7, max: 1.45, about: 'Size of the loose needles drifting down.' },
  },
  variants: {
    overgrown: {
      about: 'A dense green lattice of eight thick boughs with heavy needle sprays.',
      colors: { primary: '#2f9a5e', secondary: '#154a3a', accent: '#9be05c', core: '#f2ffe4' },
      params: { count: 8, boughWidth: 0.39, needleLength: 1.1, needleDensity: 32, weave: 0.6, lean: 0.42 },
    },
    snowDusted: {
      about: 'A sparse pale weave in slow motion, with thick frosty needles settling across the road.',
      colors: { primary: '#7fb6d9', secondary: '#2a4b75', accent: '#e6f7ff', core: '#ffffff' },
      speed: 0.8,
      params: { count: 4, boughWidth: 0.21, weave: 0.22, lean: 0.26, needleLength: 0.6, needleDensity: 14, falling: 40, fallingSize: 1.3 },
    },
    windy: {
      about: 'A fast gusting weave of thin boughs swinging wide and shedding a stream of needles.',
      colors: { primary: '#6fd6c8', secondary: '#1f5c6e', accent: '#f0e27a', core: '#fffbe8' },
      params: { weave: 0.66, lean: 0.2, cycles: 3, count: 5, boughWidth: 0.2, needleLength: 0.75, falling: 34, fallingSize: 0.85 },
    },
    duskWeave: {
      about: 'A slow violet dusk weave with few loose needles and one wide, lazy swing.',
      colors: { primary: '#8a5fc7', secondary: '#3b2359', accent: '#f2956a', core: '#ffe9c9' },
      speed: 0.7,
      params: { cycles: 1, weave: 0.2, lean: 0.3, count: 6, falling: 10 },
    },
  },
  build(fx) {
    weaveAcross(fx, fx.reduced === true);
  },
  reduced(fx) {
    weaveAcross(fx, true);
  },
});
