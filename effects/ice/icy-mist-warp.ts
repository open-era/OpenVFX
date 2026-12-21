import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, ShapeSpec } from '../../core/index.ts';
import { icyMistBank, icyMistShimmer, icyMistVeil, icyMistWarp } from '../../shapes/icy-mist-warp.ts';

type Params = 'bend' | 'veil' | 'folds' | 'tilt' | 'linger' | 'drift' | 'crystals';

const DURATION = 1.2;
const EXTENT = 3.4;
const EXTENT_MAX = 3.6;
const SHIMMER_SIZE = 3.3;
const BAND = 0.66;

/** Smooth step from 0 to 1 between 0 and 1, clamped outside. */
const smooth01 = (x: number): number => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** Shared envelope: a quick swell into the mist, a hold, then a clean clear before the play ends. */
function envelope(linger: number, calm: boolean): (u: number) => number {
  const rise = calm ? 0.17 : 0.1;
  const clearEnd = 0.86;
  const clearStart = Math.min(0.78, 0.28 + 0.42 * linger);
  return (u: number) => smooth01(u / rise) * (1 - smooth01((u - clearStart) / (clearEnd - clearStart)));
}

/** Shared builder for full motion and reduced motion (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { bend, veil, folds, tilt, linger, drift, crystals } = fx.p;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  const env = envelope(linger, calm);
  const still = calm ? 1 : 0;
  const seed = fx.rand.range(0, 30);
  const flow = calm ? Math.min(0.3, drift * 0.18) : drift;
  const dim = calm ? 0.24 : 1;
  const veilAlpha = (u: number): number => env(u) * Math.min(1, 0.35 + 0.65 * veil) * dim;

  const shapeP = { bend, folds, drift: flow, tilt, band: BAND, seed, still };
  const shimmerSpec: ShapeSpec = {
    name: 'warp',
    pos: [0, 0],
    size: SHIMMER_SIZE,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    alpha: veilAlpha,
    glow: soft ? 0.72 : 0,
    p: { ...shapeP, solid: flat ? 1 : 0, thick: 0.088 },
  };

  // 1. Scene warp through the passing mist, or its shimmer arcs where no scene picture is handed over.
  if (calm) {
    // Reduced motion: no scene warp; the calm arcs stand in for it.
    fx.shape(icyMistShimmer, shimmerSpec);
  } else {
    fx.post(icyMistWarp, {
      name: 'warp',
      alpha: env,
      p: shapeP,
      fallback: { shape: icyMistShimmer, spec: shimmerSpec },
    });
  }

  // 2. Full-screen cold mist veil drifting across the view.
  fx.post(icyMistVeil, {
    name: 'veil',
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: (u) => env(u) * dim,
    p: { density: veil, folds, drift: flow, tilt, band: BAND, seed, still },
  });

  // 3. 3D mist bank sweeping across the screen: ray-marched steam in three.js hosts, rolling billow elsewhere.
  const travel = (calm ? 0.25 : 1) * (0.55 + 0.45 * drift);
  const dirX = Math.cos(tilt);
  const dirY = Math.sin(tilt);
  const hw = 1.45 + 0.28 * veil;
  const hh = 0.95 + 0.18 * veil;
  const driftAt = (u: number): number => (smooth01(u) * 2 - 1) * travel;
  fx.volume({
    name: 'mist',
    material: 'steam',
    fallback: icyMistBank,
    pos: (u) => [driftAt(u) * dirX, driftAt(u) * dirY],
    size: [hw, hh],
    thickness: 0.85,
    density: (0.55 + 0.65 * veil) * (0.7 + 0.3 * k) * (calm ? 0.7 : 1),
    turbulence: (u) => 0.55 + 0.25 * Math.min(1.2, folds / 3),
    flow: flow * 0.6,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    alpha: (u) => env(u) * (calm ? 0.22 : 1),
    glow: soft ? 0.22 : 0,
    p: {
      age: (u) => (calm ? 0.1 + 0.35 * ease.smooth(u) : 0.12 + 0.66 * ease.smooth(u)),
      fold: folds,
      drift: flow * 0.7,
      seed,
      solid: flat ? 1 : 0,
    },
  });

  // 4. Ice crystals and cold motes swept across the screen in depth by the passing mist.
  const motion = calm ? 0.35 : 1;
  fx.field({
    name: 'crystals',
    at: 0.02,
    sprite: 'shard',
    count: Math.max(0, Math.ceil(crystals * k)),
    emit: 0.5,
    life: [0.32, 0.58],
    from: { shape: 'box', w: 5.4, h: 2.9 },
    from3d: { shape: 'box', w: 5.4, h: 2.9, d: 1.8 },
    dir: tilt,
    spread: 0.95,
    speed: [0.3 * motion, 1.0 * motion],
    gravity: 0.35,
    drag: 1.1,
    tilt: 0.35,
    dragZ: 1.4,
    flow: { strength: 0.24 * flow, scale: 0.7, scroll: 0.8, z: 0.28 },
    size: [0.085, 0.17],
    sizeOver: keys([0, 0.18], [0.2, 1], [0.78, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.72, 0.85], [1, 0]),
    aspect: [1.4, 2.5],
    rot: [0, Math.PI * 2],
    spin: calm ? [0, 0.4] : [-3.5, 3.5],
    color: ['core', 'accent', 'primary'],
    alpha: (flat ? 1 : 0.95) * (calm ? 0.8 : 1),
    glow: soft ? 0.95 : 0,
  });

  // 5. Audio: cold wind and a glassy shimmer as the mist passes.
  fx.sound('wind', { at: 0.02, volume: 0.42, pitch: 1.08 });
  fx.sound('shimmer', { at: 0.1, volume: 0.24, pitch: 0.86 });
}

export default defineEffect({
  id: 'ice.icy-mist-warp',
  title: 'Icy mist warp',
  category: 'ice',
  kind: 'shimmer',
  objects: [],
  elemental: true,
  needs: ['scene-image'],
  use: 'Play over the view when a cold breath or frost spell passes, misting the screen and bending the picture behind it for a moment.',
  find: {
    en: [
      'icy mist warps screen briefly',
      'icy mist screen warp',
      'frost mist screen distortion',
      'cold mist veil refraction',
      'brief icy haze warp',
      'chilled screen mist',
      'passing frost mist',
      'icy breath warps view',
    ],
    zh: ['冰雾短暂扭曲屏幕', '寒雾扭曲画面', '冰雾掠过屏幕', '霜雾折射屏幕', '短暂冰雾扭曲', '冰冷雾幕'],
  },
  events: ['hit.heavy', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: EXTENT,
  extentMax: EXTENT_MAX,
  params: {
    bend: {
      default: 0.08,
      min: 0.03,
      max: 0.14,
      about: 'How far the passing mist bends the picture behind it, as a share of the screen height.',
    },
    veil: {
      default: 0.85,
      min: 0.35,
      max: 1.15,
      about: 'Density and brightness of the cold mist veil and drifting bank across the screen.',
    },
    folds: {
      default: 2.8,
      min: 1.5,
      max: 4.6,
      about: 'Size of the curling folds and ripples in the mist and its warp.',
    },
    tilt: {
      default: 0.35,
      min: -0.8,
      max: 0.8,
      about: 'Direction the mist sweeps across the screen, in radians from left to right.',
    },
    linger: {
      default: 0.55,
      min: 0.3,
      max: 0.75,
      about: 'How late the mist lingers before it clears, as a share of the play.',
    },
    drift: {
      default: 1,
      min: 0.5,
      max: 1.8,
      about: 'Speed of the curling folds, mist flow and crystal drift.',
    },
    crystals: {
      default: 40,
      min: 0,
      max: 64,
      about: 'Ice crystals and cold motes swept across the screen, in all; 0 for none.',
    },
  },
  variants: {
    breath: {
      about: 'A soft narrow breath of cold air that barely bends the view.',
      colors: ['#a8e6ff', '#4a86c4', '#ffffff'],
      params: { bend: 0.04, veil: 0.55, folds: 2.2, crystals: 10, linger: 0.42 },
      speed: 1.1,
    },
    whiteout: {
      about: 'A thick slow whiteout of heavy mist that hides the screen and bends it far.',
      colors: ['#cfe4ff', '#6d86ab', '#ffffff'],
      params: { bend: 0.11, veil: 1.15, folds: 2, linger: 0.72, drift: 0.7, crystals: 20 },
      speed: 0.85,
    },
    quickFrost: {
      about: 'A sharp fast frost snap with strong ripples and many flying ice shards.',
      colors: ['#9df0ff', '#2c7fd6', '#fff6c8'],
      params: { bend: 0.14, veil: 0.7, folds: 3.9, linger: 0.3, crystals: 64, drift: 1.6 },
      speed: 1.2,
    },
    seepingCold: {
      about: 'A slow creeping chill with broad sluggish folds and only a few crystals.',
      colors: ['#b9c9ff', '#3f4f9e', '#e6f6ff'],
      params: { bend: 0.09, veil: 0.95, folds: 1.6, linger: 0.75, drift: 0.5, crystals: 6 },
      speed: 0.8,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
