import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cairnCascade, cairnGlints, cairnPool, cairnStones } from '../../shapes/gold-shimmer-cairn.ts';

type Params =
  | 'cairnSize'
  | 'stones'
  | 'stoneWidth'
  | 'stoneRound'
  | 'cascadeWidth'
  | 'trail'
  | 'glints'
  | 'flecks'
  | 'poolSize';

const DOWN = -Math.PI / 2;
const PERIOD = 2;
const OPEN = 0.22;
const RELEASE = 0.55;

/** Closing scale curve: shrinks everything cleanly to nothing well before the release ends. */
function closeShrink(e: number): number {
  return 1 - ease.in(clamp01(e / 0.68));
}

/** Shared builder for the normal and reduced-motion plays. In reduced motion (`calm`) the shimmer rests as a steady breathing sheen on the stones with static twinkles and no falling flecks. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const scale = p.cairnSize;
  const widthMul = p.stoneWidth;
  const stones = Math.round(p.stones);
  const round = p.stoneRound;
  const band = p.cascadeWidth;
  const trail = p.trail;
  const glintCount = Math.round(p.glints);
  const fleckCount = Math.round(p.flecks);
  const pool = p.poolSize;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.3;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  const H = 1.22 * scale * (0.92 + 0.08 * k);
  const W = H * 0.84 * widthMul;

  // The cascade front: starts above the top stone, spills down to the base, then leaves the bottom cleanly.
  const sweep = (u: number): number => {
    if (calm) return 0.0;
    const t = clamp01((u - 0.02) / 0.9);
    return 1.4 - 2.8 * Math.pow(t, 1.25);
  };
  // The warm ground pool swells as the cascade reaches the base.
  const pulse = (u: number): number =>
    calm ? 0.5 + 0.25 * Math.cos(TAU * u) : keys([0, 0.2], [0.42, 0.26], [0.75, 1], [0.88, 0.62], [1, 0.2])(u);
  const lit = calm ? (u: number): number => 0.75 + 0.25 * Math.cos(TAU * u) : 1;

  const closeBody = { size: closeShrink };
  const closeFast = { size: keys([0, 0.65], [1, 0]) };

  // ---- 1. Ground glow: the warm pool of light gathered around the cairn's base, under the stones ----
  fx.shape(cairnPool, {
    name: 'groundGlow',
    space: 'ground',
    pos: [0, -0.80 * H],
    size: [0.9 * W, 0.36 * W],
    color: 'accent',
    color2: 'gold',
    color3: 'core',
    glow: soft ? 0.72 : 0,
    p: { pulse, radius: 0.68 * pool, bloom: soft ? 0.86 + 0.14 * pool : 1 },
    close: closeBody,
  });

  // ---- 2. Cairn: the stacked river stones that catch the passing golden shimmer ----
  fx.shape(cairnStones, {
    name: 'cairn',
    size: [W, H],
    color: 'secondary',
    color2: 'primary',
    color3: 'gold',
    glow: soft ? 0.12 : 0,
    p: { stones, round, sweep, band, trail, pulse, lit, bloom: 1 },
    close: closeBody,
  });

  // ---- 3. Shimmer: the golden cascade crest and its rivulet trails, spilling top stone to base ----
  fx.shape(cairnCascade, {
    name: 'shimmer',
    size: [W, H],
    color: 'gold',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.92 : 0.18,
    p: { sweep, band, trail, width: 1, lit },
    close: closeBody,
  });

  // ---- 4. Glints: twinkling four-point stars riding the shimmer front ----
  fx.shape(cairnGlints, {
    name: 'glints',
    size: [W, H],
    color: 'gold',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.9 : 0.15,
    p: { sweep, count: glintCount, spread: calm ? 1.3 : 0.42, size: 1, lit: 1 },
    close: closeBody,
  });

  // ---- 5. Flecks: gold dust tumbling down off each tier the cascade crosses under real gravity ----
  const sz = 0.8 + 0.2 * scale;
  const fleckSize: readonly [number, number] = [0.042 * sz, 0.072 * sz];
  const fleckSizeOver = flat
    ? keys([0, 0.22], [0.34, 1], [0.72, 0.56], [1, 0])
    : keys([0, 0.2], [0.25, 1], [0.76, 0.66], [1, 0]);
  const fleckAlpha = fade(0.06, 0.42);
  if (!calm && fleckCount > 0) {
    fx.sprites({
      name: 'flecks',
      sprite: 'spark',
      at: 0.06,
      count: Math.max(1, Math.round(fleckCount * 0.58)) * k,
      emit: 0.26,
      life: [0.4, 2 / 3],
      from: { shape: 'box', w: 0.82 * W, h: 0.08 * W, at: [0, 0.58 * H] },
      dir: DOWN,
      spread: 1.5,
      speed: [0.08 * scale, 0.42 * scale],
      gravity: 1.5 * scale,
      drag: 0.35,
      wobble: { amp: 0.04 * scale, freq: 1.8 },
      size: fleckSize,
      aspect: pix ? 1 : [1.2, 2.0],
      rot: 'velocity',
      sizeOver: fleckSizeOver,
      alphaOver: fleckAlpha,
      color: ['gold', 'core', 'gold'],
      glow: soft ? 0.88 : 0.15,
      close: closeFast,
    });
    fx.sprites({
      name: 'flecks',
      sprite: 'spark',
      at: 0.78,
      count: Math.max(1, Math.round(fleckCount * 0.42)) * k,
      emit: 0.2,
      life: [0.4, 2 / 3],
      from: { shape: 'box', w: 0.95 * W, h: 0.1 * W, at: [0, 0.05 * H] },
      dir: DOWN,
      spread: 1.6,
      speed: [0.08 * scale, 0.38 * scale],
      gravity: 1.5 * scale,
      drag: 0.35,
      wobble: { amp: 0.04 * scale, freq: 1.8 },
      size: fleckSize,
      aspect: pix ? 1 : [1.2, 2.0],
      rot: 'velocity',
      sizeOver: fleckSizeOver,
      alphaOver: fleckAlpha,
      color: ['gold', 'core', 'gold'],
      glow: soft ? 0.88 : 0.15,
      close: closeFast,
    });
  }

  // ---- Feel & sound ----
  fx.sound('shimmer', { loop: true, pitch: 1.08, volume: 0.4 });
  fx.sound('sparkle', { at: 1.5, pitch: 1.2, volume: 0.32 });
}

export default defineEffect<Params>({
  id: 'light.gold-shimmer-cairn',
  title: 'Gold shimmer down a cairn',
  category: 'light',
  use: 'A stationary trail cairn whose stacked stones shed a golden shimmer that cascades from the top stone down to the base: place it as a landmark, shrine marker or guide post, or pass objects: false to shimmer over your own rocks.',
  find: {
    en: [
      'gold shimmer cascading down cairn',
      'gold shimmer cairn',
      'shimmer down stone cairn',
      'golden cascade over stacked stones',
      'glowing cairn trail marker',
      'shimmering stone pile',
      'golden cairn light',
      'cairn cascade',
    ],
    zh: ['金色微光沿石堆流下', '石堆金色流光', '金色玛尼堆', '石堆瀑布微光', '金色石堆路标'],
  },
  events: ['objective', 'ambient.fireflies', 'ui.target'],
  timing: 'loop',
  duration: PERIOD,
  attack: OPEN,
  release: RELEASE,
  extent: 1.4,
  extentMax: 2.2,
  elemental: true,
  kind: 'sweep',
  objects: ['cairn'],
  params: {
    cairnSize: {
      default: 1,
      min: 0.72,
      max: 1.4,
      about: 'Overall height of the stacked stone cairn and the reach of its cascade lights.',
    },
    stones: {
      default: 5,
      min: 3,
      max: 7,
      about: 'Number of river stones stacked in the cairn; rounded to a whole number.',
    },
    stoneWidth: {
      default: 1,
      min: 0.72,
      max: 1.35,
      about: 'Width of every stone tier and the cascade band crossing it.',
    },
    stoneRound: {
      default: 0.55,
      min: 0,
      max: 1,
      about: 'Shape of the stones: 0 for angular chiselled rocks, 1 for smooth rounded river stones.',
    },
    cascadeWidth: {
      default: 0.34,
      min: 0.18,
      max: 0.62,
      about: 'Thickness of the bright golden shimmer crest as it spills down the cairn.',
    },
    trail: {
      default: 0.55,
      min: 0.2,
      max: 1,
      about: 'How long the rivulet glow lingers above the falling shimmer crest.',
    },
    glints: {
      default: 5,
      min: 3,
      max: 8,
      about: 'Number of twinkling four-point star glints riding the shimmer front.',
    },
    flecks: {
      default: 16,
      min: 4,
      max: 36,
      about: 'Gold dust flecks tumbling down off the stones per cascade.',
    },
    poolSize: {
      default: 1,
      min: 0.72,
      max: 1.28,
      about: 'Size of the warm pool of light gathered on the ground around the base.',
    },
  },
  variants: {
    royal: {
      about: 'A deep imperial golden cascade with larger stones, a long rich trail and a slow stately fall.',
      colors: ['#ffcf4a', '#a35a12', '#fff3b0'],
      speed: 0.8,
      params: { cairnSize: 1.12, stoneWidth: 1.1, cascadeWidth: 0.42, trail: 0.88, glints: 8, flecks: 24, poolSize: 1.15 },
    },
    frost: {
      about: 'An icy silver-blue shimmer with rounded stones, a narrow crisp cascade and only a few falling flecks.',
      colors: ['#9fe9ff', '#2d5d9e', '#ffffff'],
      speed: 1.1,
      params: { cairnSize: 0.95, stoneWidth: 0.85, stoneRound: 1, cascadeWidth: 0.22, trail: 0.35, glints: 4, flecks: 8 },
    },
    brisk: {
      about: 'A fast, brief golden sparkle with a thin cascade and a dense shower of tumbling flecks.',
      colors: ['#ffd23f', '#8a4a12', '#ff7a2e'],
      speed: 1.45,
      params: { cascadeWidth: 0.2, trail: 0.25, glints: 7, flecks: 34 },
    },
    ember: {
      about: 'A warm red-amber lava shimmer over dark wide stones with a broad trailing glow and slow fall.',
      colors: ['#ff8a3c', '#5a2410', '#ffe07a'],
      speed: 0.9,
      params: { stoneWidth: 1.25, stoneRound: 0.15, cascadeWidth: 0.55, trail: 0.9, glints: 5, flecks: 26 },
    },
    mini: {
      about: 'A small, tidy trail marker cairn with a quick tight shimmer and few falling flecks.',
      colors: ['#ffd54a', '#7a5b2e', '#fff1b0'],
      scale: 0.8,
      params: { cairnSize: 0.8, stoneWidth: 0.8, cascadeWidth: 0.26, trail: 0.4, glints: 4, flecks: 10, poolSize: 0.85 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
