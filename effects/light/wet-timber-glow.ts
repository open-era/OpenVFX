import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, ShapeSpec } from '../../core/index.ts';
import { wetTimber } from '../../shapes/wet-timber-glow.ts';

type Param = 'length' | 'depth' | 'boards' | 'bow' | 'spread' | 'grain' | 'beadSize';

function illuminate(fx: Fx<Param>, calm: boolean) {
  const { length, depth, boards, bow, spread, grain, beadSize } = fx.p;
  const scale = Math.sqrt(fx.intensity);
  const shared: ShapeSpec = {
    space: 'ground',
    size: [length * scale, depth * scale], color: 'primary',
    close: { size: keys([0, 1], [0.22, 0.9], [0.74, 0]) },
  };
  const p = { boards: Math.round(boards), bow, spread, grain, beadSize, travel: calm ? 0.14 : 1 };
  // Lay the wet planks flat on the ground as a thick timber slab, with sheen and water beads lifted proud above the top face.
  for (let i = 0; i < 10; i++) {
    fx.shape(wetTimber, {
      ...shared, name: 'planks', pos: [0, 0, (0.02 + i * 0.025) * scale], color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...p, pass: 0 }, glow: 0,
    });
  }
  fx.shape(wetTimber, {
    ...shared, name: 'sheen', pos: [0, 0, 0.265 * scale], color2: 'accent', color3: 'secondary',
    p: { ...p, pass: 1 }, glow: 0.45,
  });
  fx.shape(wetTimber, {
    ...shared, name: 'droplets', pos: [0, 0, 0.3 * scale], color2: 'accent', color3: 'core',
    p: { ...p, pass: 2 }, glow: 0.7,
  });
  fx.sound('rain', { volume: 0.1, loop: true });
}

export default defineEffect({
  id: 'light.wet-timber-glow',
  title: 'Glow along wet wood',
  category: 'light',
  use: 'Center on rain-soaked planks to send light along the grain and catch beads of water.',
  find: {
    en: ['blue glow along wet wood', 'moonlight on rain soaked timber', 'wet plank shimmer', 'light sweeping a wooden deck'],
    zh: ['湿木板上的蓝光', '潮湿甲板反光', '木纹流光', '船身水珠闪光'],
  },
  events: ['weather.rain'],
  timing: 'loop',
  duration: 3,
  release: 0.58,
  extent: 2.4,
  extentMax: 3.1,
  kind: 'sweep',
  objects: ['planks'],
  params: {
    length: { default: 2.4, min: 1.65, max: 3.1, about: 'Half the length of the illuminated timber in units.' },
    depth: { default: 1.14, min: 0.76, max: 1.55, about: 'Half the height of the planked surface in units.' },
    boards: { default: 3, min: 2, max: 5, about: 'Number of parallel boards carrying the glow.' },
    bow: { default: 0.1, min: 0, max: 0.68, about: 'Curvature and taper of the boards, with zero for a straight deck.' },
    spread: { default: 0.54, min: 0.26, max: 0.86, about: 'Width of the rolling light as a fraction of the half length.' },
    grain: { default: 4.5, min: 2, max: 8, about: 'Number of rippling grain lines across each plank.' },
    beadSize: { default: 1, min: 0.5, max: 1.5, about: 'Size of the water beads that catch the passing light.' },
  },
  variants: {
    rollingHull: {
      about: 'A blue wave rolls along the curved planking of a wooden hull.',
      colors: ['#188dff', '#152859', '#55ecff', '#e0ffff'],
      params: { bow: 0.66, boards: 4, depth: 1.45, spread: 0.38 },
    },
    lantern: {
      about: 'A broad amber reflection drifts slowly over two dock boards.',
      colors: ['#ff9335', '#652615', '#ffd270', '#fff6c8'],
      speed: 0.62, params: { boards: 2, spread: 0.82, bow: 0 },
    },
    rainGlints: {
      about: 'A narrow glint catches large raindrops over an existing wooden surface.',
      parts: { planks: { off: true } },
      params: { beadSize: 1.45, spread: 0.32, grain: 7 }, speed: 1.4,
    },
    poleGlints: {
      about: 'Successive glints climb up a wet upright timber pole as droplets catch the rising light.',
      colors: ['#6fd8ff', '#0f2c44', '#e8fbff', '#ffffff'],
      speed: 1.35,
      parts: {
        planks: { rotation: -Math.PI / 2, stretch: [1, 0.6] },
        sheen: { rotation: -Math.PI / 2, stretch: [1, 0.6] },
        droplets: { rotation: -Math.PI / 2, stretch: [1, 0.6] },
      },
      params: { boards: 2, bow: 0, depth: 0.76, length: 2.75, spread: 0.3, grain: 7, beadSize: 1.35 },
    },
    curledPlank: {
      about: 'A rain-soaked board bows and curls its ends upward while pale light creeps along the wet grain.',
      colors: ['#b08f6b', '#33251b', '#8fe4ff', '#ffffff'],
      speed: 0.72,
      params: { boards: 2, bow: 0.68, depth: 1.4, length: 2.75, spread: 0.28, grain: 5.5, beadSize: 1.4 },
    },
  },
  build(fx) { illuminate(fx, false); },
  reduced(fx) { illuminate(fx, true); },
});
