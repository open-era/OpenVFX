import { defineEffect, keys } from '../../core/index.ts';
import { puddleMerge, puddleRipples } from '../../shapes/glowing-raindrop-puddles.ts';

type Param = 'rain' | 'span' | 'depth' | 'pool' | 'dropSize' | 'merge' | 'ripple' | 'splash';

const DURATION = 2.8;
const TOP = 2.35;
const FALL_LIFE = 0.69;
const GRAVITY = (2 * TOP) / (FALL_LIFE * FALL_LIFE);
const RAIN_EMIT = 1.75;
const DROP_EMIT = 1.72;
const SPLASH_EMIT = 1.65;

function smooth(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'water.glowing-raindrop-puddles',
  title: 'Glowing raindrops into puddles',
  category: 'water',
  use: 'Place on open ground where luminous rain falls across a patch, pools into glowing puddles and fuses them into one bright basin.',
  find: {
    en: ['glowing raindrops merge into puddles', 'luminous rain pooling on ground', 'glowing rain puddles fuse', 'magic rain forming glowing pools', 'bioluminescent rainfall puddles'],
    zh: ['发光雨滴汇聚成水洼', '荧光雨滴落在地上汇成水洼', '发光雨水汇聚', '魔法雨滴成水洼', '雨滴融成发光水坑'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 2,
  extentMax: 2.3,
  center: [0, 0.64],
  kind: 'drops',
  objects: [],
  elemental: true,
  params: {
    rain: { default: 180, min: 80, max: 260, about: 'Glowing rain streaks falling through the volume.' },
    span: { default: 1.55, min: 1.15, max: 1.95, about: 'Half-width of the rain volume across the ground.' },
    depth: { default: 1, min: 0.55, max: 1.35, about: 'Front-to-back depth of the rain volume and ground patch.' },
    pool: { default: 1.95, min: 1.45, max: 2.3, about: 'Size of the puddles at their fullest before they drain.' },
    dropSize: { default: 0.065, min: 0.04, max: 0.095, about: 'Half-width of the larger glowing raindrops.' },
    merge: { default: 0.65, min: 0.1, max: 1, about: 'How thickly the separate pools fuse into one; low values join by narrow necks.' },
    ripple: { default: 1, min: 0.4, max: 1.8, about: 'Width and reach of the ripple rings spreading on the pools.' },
    splash: { default: 1, min: 0.2, max: 1.8, about: 'Number of bright splash sparks kicked up from the ground; 0.2 for a few.' },
  },
  variants: {
    downpour: {
      about: 'A heavy bright blue downpour quickly floods one wide merged pool.',
      colors: ['#38c8ff', '#1554c8', '#b8f6ff'],
      params: { rain: 245, span: 1.9, depth: 1.25, pool: 2.2, dropSize: 0.088, merge: 0.9, ripple: 1.55, splash: 1.65 },
      speed: 1.15,
    },
    drizzle: {
      about: 'A sparse cool drizzle slowly builds small shallow glowing pools.',
      params: { rain: 85, span: 1.25, depth: 0.6, pool: 1.55, dropSize: 0.045, merge: 0.25, ripple: 0.55, splash: 0.35 },
      speed: 0.78,
    },
    amberBloom: {
      about: 'Warm amber drops merge into one golden pool with thick slow rings.',
      colors: ['#ffd35a', '#ff7a1f', '#fff2b0'],
      params: { rain: 200, pool: 2.25, merge: 0.95, ripple: 1.7, splash: 0.9, dropSize: 0.075 },
      speed: 0.9,
    },
  },
  build(fx) {
    const { rain, span, depth, pool, dropSize, merge, ripple, splash } = fx.p as Record<Param, number>;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const seed = fx.rand.next() * 6.283;
    const R = pool * k;
    const patchDepth = 0.46 + 0.17 * depth;
    // The puddles open from zero at the start and drain away at the end.
    const env = (u: number): number => smooth(u / 0.02) * smooth((0.99 - u) / 0.03);
    const drain = (u: number): number => 1 - smooth((u - 0.86) / 0.13);
    const groundSize: readonly [(u: number) => number, (u: number) => number] = [
      (u) => R * env(u),
      (u) => R * patchDepth * env(u),
    ];

    // 1. Fine luminous rain: a 3D volume of falling streaks spread across width, height and depth.
    fx.sprites({
      name: 'rain', sprite: 'spark', loop: false,
      count: Math.max(1, Math.round(rain * fx.intensity)),
      emit: RAIN_EMIT, life: FALL_LIFE,
      from: { shape: 'box', at: [0, TOP], w: 2 * span, h: 0.1 },
      dir: -Math.PI / 2, spread: 0.04, speed: 0, gravity: GRAVITY,
      // Flat and inked themes enlarge small marks: keep the drops short and round there so the outline stays clean.
      size: flat ? [0.034, 0.054] : [0.026, 0.05],
      aspect: flat ? [1.7, 2.5] : [4, 7], rot: 'velocity',
      sizeOver: keys([0, 0.7], [0.12, 1], [0.82, 0.9], [1, 0.55]),
      alpha: 0.92,
      alphaOver: (u) => smooth(u / 0.06) * (1 - smooth((u - 0.94) / 0.06)),
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.62 : 0.2,
      depthOffset: (p) => (p.r[3] - 0.5) * 2 * depth,
    });

    // 2. Larger glowing raindrops, fanned through the volume depth by a per-drop z offset.
    fx.sprites({
      name: 'drops', sprite: 'spark', loop: false,
      count: Math.max(2, Math.round(rain * 0.2 * fx.intensity)),
      emit: DROP_EMIT, life: FALL_LIFE,
      from: { shape: 'box', at: [0, TOP], w: 2 * span * 0.88, h: 0.08 },
      dir: -Math.PI / 2, spread: 0.04, speed: 0, gravity: GRAVITY,
      size: flat ? [dropSize * 0.86, dropSize * 1.14] : [dropSize * 0.68, dropSize * 1.08],
      aspect: flat ? [1.5, 2.2] : [2.1, 3.4], rot: 'velocity',
      sizeOver: keys([0, 0.62], [0.16, 1], [0.78, 0.98], [1, 0.78]),
      alpha: 0.96,
      alphaOver: (u) => smooth(u / 0.06) * (1 - smooth((u - 0.94) / 0.06)),
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.92 : 0.35,
      depthOffset: (p) => (p.r[3] - 0.5) * 2 * depth * 0.86,
    });

    // 3. Bright splashes kicked up from the ground across the rain volume's footprint.
    fx.sprites({
      name: 'splashes', sprite: 'mote', loop: false,
      count: Math.max(1, Math.round(72 * splash * fx.intensity)),
      emit: SPLASH_EMIT, life: [0.3, 0.48],
      from: { shape: 'box', at: [0, 0.08], w: 2 * span * 0.82, h: 0.16 },
      dir: Math.PI / 2, spread: 1.9, speed: [0.7, 2.1], gravity: 7.5, drag: 0.6,
      size: [0.018, 0.042], aspect: flat ? [1.2, 1.8] : [1.3, 2.4], rot: 'velocity',
      sizeOver: keys([0, 0.65], [0.15, 1], [1, 0.7]),
      alpha: 0.9,
      alphaOver: keys([0, 0], [0.1, 1], [0.7, 0.78], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.68 : 0.2,
      depthOffset: (p) => (p.r[3] - 0.5) * 2 * depth * 0.82,
    });

    // 4. The glowing puddles spreading on the ground and merging into one pool.
    fx.shape(puddleMerge, {
      name: 'puddles', space: 'ground', pos: [0, 0], dur: DURATION, loop: false,
      size: groundSize,
      color: 'primary', color2: 'secondary', color3: 'accent',
      glow: soft ? 0.48 : 0.12,
      p: { merge, seed, wobble: 0.8 * (0.6 + 0.4 * merge), drain },
    });

    // 5. Concentric ripples running across the joined water from each landing seed.
    fx.shape(puddleRipples, {
      name: 'ripples', space: 'ground', pos: [0, 0], dur: DURATION, loop: false,
      size: groundSize,
      color: 'core', color2: 'accent', color3: 'primary',
      glow: soft ? 0.68 : 0.22,
      p: { merge, seed, wobble: 0.8 * (0.6 + 0.4 * merge), drain, ripple, speed: 1 },
    });

    fx.sound('rain', { volume: 0.42 });
    fx.sound('splash', { at: 0.62, volume: 0.24, pitch: 1.08 });
    fx.sound('drip', { at: 1.35, volume: 0.18, pitch: 0.92 });
  },
});
