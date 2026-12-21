import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { seedBowl, seedGlint, seedHeap } from '../../shapes/seed-bowl-glint.ts';

type Params =
  | 'count'
  | 'bowlSize'
  | 'seedSize'
  | 'mouth'
  | 'glintSize'
  | 'twinkle'
  | 'lampArc'
  | 'grain'
  | 'glow'
  | 'shimmer'
  | 'lift';

/** 3 s is a whole number of drawings in both 12 fps (pixel) and 15 fps (toon) stepped themes. */
const PERIOD = 3;
const RELEASE = 0.6;
/** All three shapes are drawn in one square quad of this half-size at bowlSize 1. */
const QUAD = 2.2;

/** Shared by the normal and reduced-motion builds so parts, colours and sounds never drift apart. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { count, bowlSize, seedSize, mouth, glintSize, twinkle, lampArc, grain, glow, shimmer, lift } = fx.p as Record<
    Params,
    number
  >;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const n = Math.max(4, Math.min(8, Math.round(count)));
  const quad = QUAD * bowlSize * k;
  // Standing parts close by shrinking shut: no flat-theme ghost is left behind, and all are gone before the release ends.
  const shut = keys([0, 1], [0.5, 0.96], [0.88, 0], [1, 0]);
  const closeShape = { size: shut };
  const rising = calm ? 0 : lift;

  fx.shape(seedBowl, {
    name: 'bowl', size: quad, color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.12 : 0,
    p: { mouth, grain, glow, shimmer, lampArc }, close: closeShape,
  });
  fx.shape(seedHeap, {
    name: 'seeds', size: quad, color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.06 : 0,
    p: { count: n, mouth, seedSize, lift: rising }, close: closeShape,
  });
  fx.shape(seedGlint, {
    name: 'glints', size: quad, color: 'core', color2: 'accent', color3: 'primary', glow: soft ? 0.85 : 0.3,
    p: {
      count: n, mouth, seedSize, lift: rising, glintSize,
      twinkle: calm ? Math.min(twinkle, 1.5) : twinkle, lampArc, glow, shimmer,
    },
    close: closeShape,
  });

  // Small warm motes lifting off the seeds: buoyant (negative gravity), so the game's gravity, wind and lift reach them.
  const liftScale = calm ? 0.65 : 1;
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: (6 + 18 * shimmer) * fx.intensity * (calm ? 0.5 : 1),
    life: [0.6, 1.0], from: { shape: 'disc', r: 0.42 * bowlSize * k },
    dir: Math.PI / 2, spread: 0.6,
    speed: [(0.25 + 0.45 * lift) * bowlSize * k * liftScale, (0.5 + 0.9 * lift) * bowlSize * k * liftScale],
    gravity: -(0.3 + 0.5 * lift) * bowlSize, drag: 0.9,
    size: [0.055 * bowlSize * k, 0.095 * bowlSize * k], aspect: [1.0, 1.35], rot: [0, TAU],
    sizeOver: ramp(1, 0.3, ease.out), alphaOver: fade(0.15, 0.55),
    color: ['core', 'accent', 'primary'], glow: 0.9,
    close: { size: (u: number) => Math.max(0, 1 - 3 * u) },
  });

  fx.sound('shimmer', { loop: true, volume: 0.18 });
  fx.sound('chime', { at: 0.9, volume: 0.11, pitch: 1.32 });
}

export default defineEffect({
  id: 'ambient.seed-bowl-glint',
  title: 'Glinting seeds in a wooden bowl',
  category: 'ambient',
  use: 'Centre on a carved wooden bowl of resting game seeds when a passing lamp light should glint across each seed and show the grain round its rim.',
  find: {
    en: [
      'mancala seeds glint in bowl',
      'glinting game seeds in a wooden bowl',
      'shallow bowl of resting seeds',
      'seed bowl glint',
      'carved wooden bowl full of seeds',
      'resting seeds sparkling under a lamp',
    ],
    zh: ['播棋种子在碗中闪光', '木碗里的游戏种子反光', '浅碗中静止的种子闪烁'],
  },
  events: ['ambient.fireflies'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.24,
  extent: 1.75,
  extentMax: 2.3,
  kind: 'glints',
  objects: ['bowl', 'seeds'],
  source: 'chess-strategy/seed-count-wooden-bowl-glow',
  params: {
    count: { default: 7, min: 4, max: 8, about: 'How many game seeds rest in the bowl.' },
    bowlSize: { default: 1, min: 0.78, max: 1.3, about: 'Size of the bowl and everything in it.' },
    seedSize: { default: 1, min: 0.75, max: 1.28, about: 'Size of each game seed.' },
    mouth: { default: 1, min: 0.72, max: 1.28, about: 'How open the oval mouth of the bowl looks toward the viewer.' },
    glintSize: { default: 1, min: 0.55, max: 1.5, about: 'Reach of the star glint on each seed.' },
    twinkle: { default: 2.0, min: 1, max: 6, about: 'Briefness of each seed glint, higher for a shorter flash.' },
    lampArc: { default: 0.55, min: 0.28, max: 0.95, about: 'Share of the rim the lamp highlights as it sweeps around.' },
    grain: { default: 1, min: 0.25, max: 1.6, about: 'Contrast of the wood grain carved around the rim.' },
    glow: { default: 0.45, min: 0, max: 1, about: 'Warm glow rising from the seeds in the bowl, 0 for none.' },
    shimmer: { default: 0.35, min: 0.12, max: 1, about: 'Strength of the shimmering light and rising motes over the seeds.' },
    lift: { default: 0, min: 0, max: 1, about: 'How far the seeds lift and hover out of the bowl, 0 for resting seeds.' },
  },
  variants: {
    rising: {
      about: 'Seeds lift and hover shimmering out of the bowl with a bright warm glow, for a rising store pit.',
      colors: ['#ffd47a', '#b85c24', '#fff0b8'],
      speed: 0.9,
      params: { lift: 1, shimmer: 0.95, glow: 0.9, twinkle: 1.9, glintSize: 1.2, seedSize: 1.05, count: 8 },
    },
    pearl: {
      about: 'Pale pearl seeds sit in a narrow-lipped bowl with quick, sharp glints.',
      colors: ['#e9e4ff', '#534a78', '#fff8d8'],
      params: { count: 8, mouth: 0.82, twinkle: 4.4, glintSize: 1.15, seedSize: 1.12, grain: 0.55, lampArc: 0.42 },
    },
    walnut: {
      about: 'A broad walnut bowl holds a few large seeds under a wide amber band of lamplight.',
      colors: ['#d18a3d', '#6b3418', '#ffd276'],
      params: { count: 5, seedSize: 1.24, twinkle: 1.7, lampArc: 0.86, grain: 1.55, bowlSize: 1.14 },
    },
    mini: {
      about: 'A small quick bowl of tiny seeds with fast bright glints for a tabletop prop.',
      scale: 0.72, speed: 1.3,
      params: { count: 5, seedSize: 0.86, mouth: 1.16, twinkle: 3.4, glintSize: 1.25, shimmer: 0.55, glow: 0.6 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
