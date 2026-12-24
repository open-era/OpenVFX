import { defineEffect, ease, keys, type Fx, TAU } from '../../core/index.ts';
import { foxCast, foxSnow } from '../../shapes/fox-shadow-snow.ts';

type Controls = 'radius' | 'reach' | 'shorten' | 'slant' | 'shade' | 'softness' | 'foxSize' | 'wag' | 'drift';

/** Standing fox body with pointed snout, ears and two slim legs, in outline units [forward, up], feet on y = 0. */
const FOX_BODY: [number, number][] = [
  [0.80, 0.73], [0.72, 0.79], [0.62, 0.83], [0.54, 0.87],
  [0.52, 0.90], [0.55, 1.14], [0.47, 0.91],
  [0.40, 1.13], [0.35, 0.89],
  [0.26, 0.86], [0.14, 0.85], [0.04, 0.86],
  [-0.16, 0.80], [-0.34, 0.77], [-0.48, 0.72], [-0.54, 0.64], [-0.54, 0.54], [-0.46, 0.48],
  [-0.52, 0.36], [-0.46, 0.16], [-0.48, 0.04], [-0.46, 0.0],
  [-0.30, 0.0], [-0.27, 0.06], [-0.25, 0.26], [-0.26, 0.44],
  [-0.10, 0.48], [0.10, 0.50],
  [0.18, 0.46], [0.16, 0.24], [0.15, 0.05], [0.17, 0.0],
  [0.32, 0.0], [0.35, 0.06], [0.33, 0.28], [0.37, 0.50],
  [0.42, 0.66], [0.48, 0.76],
  [0.58, 0.72], [0.66, 0.67], [0.74, 0.68],
];

/** Forward (outline x) of the tail root; the tail sways about the ground point under it. */
const TAIL_PIVOT = -0.42;

/** Bushy swept tail, in local coords [forward, up] measured from the tail root on the ground (x = 0). */
const FOX_TAIL: [number, number][] = [
  [0.08, 0.76], [-0.10, 0.80], [-0.32, 0.90], [-0.54, 0.97], [-0.71, 0.95], [-0.77, 0.86],
  [-0.64, 0.74], [-0.44, 0.70], [-0.24, 0.62], [-0.08, 0.54], [0.08, 0.56], [0.04, 0.66],
];

function make(fx: Fx<Controls>, calm: boolean): void {
  const { radius, reach, shorten, slant, shade, softness, foxSize, wag, drift } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const seed = fx.rand.range(0.2, 8.7);
  const phase = fx.rand.angle();
  const lean0 = fx.rand.range(-0.03, 0.03);
  const lim = (t: number) => Math.max(0, Math.min(1, t));
  // Grow in and settle out together, so every layer closes at the ends of the play.
  const grow = (u: number) => ease.outCubic(lim(u / 0.1)) * ease.smooth(lim((0.97 - u) / 0.2));
  // The low sun climbs: the shadow shortens and leans across the snow, then the whole scene closes in.
  const climb = (u: number) => ease.smooth(lim((u - 0.06) / 0.66));
  const motion = calm ? 0 : 1;
  const leanOf = (u: number) => lean0 + slant * (motion ? -0.55 + 1.10 * climb(u) : 0);
  const reachOf = (u: number) => reach * (1 - shorten * climb(u));
  const tailOf = (u: number) =>
    motion * wag * 0.16 * Math.sin(TAU * 1.5 * u + phase) * ease.smooth(lim(u / 0.12)) * ease.smooth(lim((0.93 - u) / 0.16));

  const R = radius * k;
  const footX = 0.08 * R;
  const footY = 0.26 * R;

  // The snowfield, lying flat on the ground.
  fx.shape(foxSnow, {
    name: 'snow', space: 'ground', dur: fx.duration, pos: [0, 0, 0],
    size: (u) => R * grow(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { seed, grain: 0.6 }, glow: 0,
  });

  // The fox silhouette cast shadow, anchored at the fox's feet and shortening across the snow.
  fx.shape(foxCast, {
    name: 'shadow', space: 'ground', dur: fx.duration, pos: [0, 0, 0],
    size: (u) => R * grow(u),
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: {
      seed, grain: 0.6, footX: (u) => footX * grow(u), footY: (u) => footY * grow(u),
      reach: (u) => reachOf(u) * grow(u), lean: leanOf, fox: (u) => foxSize * grow(u),
      shade, soft: softness, tail: tailOf,
    },
    glow: 0,
  });

  // The fox itself, a solid standing cut-out above its shadow, facing right.
  fx.mesh({
    name: 'fox', geometry: { kind: 'extrude', outline: FOX_BODY, depth: 0.22, bevel: 0.012 },
    size: (u) => foxSize * grow(u),
    pos: (u) => [footX * grow(u), footY * grow(u), 0],
    color: 'accent', color2: 'secondary', color3: 'core',
    rim: 0.42, emissive: 0.06, variation: 0, fallback: 'none',
  });

  // Its bushy tail, a second solid that sways a little; the shadow's tail sways with it.
  fx.mesh({
    name: 'tail', geometry: { kind: 'extrude', outline: FOX_TAIL, depth: 0.16, bevel: 0.012 },
    size: (u) => foxSize * grow(u),
    pos: (u) => [(footX + TAIL_PIVOT * foxSize) * grow(u), footY * grow(u), 0],
    tilt: tailOf,
    color: 'accent', color2: 'secondary', color3: 'core',
    rim: 0.42, emissive: 0.06, variation: 0, fallback: 'none',
  });

  // Fine ice crystals glinting across the snow as the light lifts.
  fx.field({
    name: 'glints', sprite: 'mote', space: 'ground',
    rate: drift * fx.intensity, dur: Math.max(0.8, fx.duration - 1.3),
    life: [0.5, 1.0],
    from3d: { shape: 'box', w: 1.3 * R, h: 0.72 * R, d: 0.1 * R, at: [0, -0.04 * R, 0.07 * R] },
    dir: 0.15, spread: 0.55, speed: [0.1 * k, 0.42 * k], drag: 1.4, gravityZ: -0.05 * k,
    size: [0.04, 0.075],
    sizeOver: keys([0, 0.32], [0.25, 1], [1, 0.12]),
    alphaOver: keys([0, 0], [0.16, 1], [0.72, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.7,
  });

  fx.sound('wind', { volume: 0.15, pitch: 0.86 });
}

export default defineEffect({
  id: 'shadow.fox-shadow-shortens',
  title: 'Fox shadow shortening across snow',
  category: 'shadow',
  use: 'Place on a snowy clearing when a fox stands in low sun and its long cast shadow shortens across the snow.',
  find: {
    en: [
      'fox shadow shortens across snow', 'fox silhouette shadow on snow', 'shortening fox cast shadow',
      'low sun fox shadow', 'winter fox shadow shrinking',
    ],
    zh: ['雪地上缩短的狐狸影子', '狐狸剪影投影', '雪地狐狸长影变短', '低阳狐狸影子'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: 4.2,
  extent: 2.25,
  extentMax: 2.68,
  kind: 'shadow',
  objects: ['snow', 'fox', 'tail'],
  params: {
    radius: { default: 2.3, min: 1.9, max: 2.8, about: 'Radius of the snow patch in units.' },
    reach: { default: 2.2, min: 1.2, max: 2.7, about: 'Length of the long low-sun fox shadow across the snow.' },
    shorten: { default: 0.5, min: 0.15, max: 0.8, about: 'Share of the shadow length it loses as the sun climbs.' },
    slant: { default: 0.62, min: 0.05, max: 1, about: 'How far the shadow leans sideways as it sweeps across the snow.' },
    shade: { default: 0.78, min: 0.45, max: 0.95, about: 'Darkness of the fox shadow on the snow.' },
    softness: { default: 0.55, min: 0.1, max: 1, about: 'Softness of the shadow penumbra toward its tip.' },
    foxSize: { default: 0.95, min: 0.7, max: 1.15, about: 'Scale of the standing fox and its shadow silhouette.' },
    wag: { default: 0.5, min: 0, max: 1, about: 'How much the fox tail and its shadow sway; 0 for a still tail.' },
    drift: { default: 10, min: 0, max: 24, about: 'Snow crystals glinting across the snow per second; 0 for none.' },
  },
  variants: {
    amber: {
      about: 'A warm low sun stretches a long amber fox shadow across deep blue snow.',
      colors: ['#ffd38a', '#3b3f7a', '#fff4d6'],
      speed: 0.85,
      params: { reach: 2.5, shorten: 0.35, slant: 0.82, shade: 0.84 },
    },
    whiteout: {
      about: 'Drifting powder softens the fox shadow into a pale short shape during a flurry.',
      colors: ['#c7d7e2', '#7c93a8', '#f2f7fb'],
      speed: 1.15,
      params: { softness: 1, shade: 0.46, drift: 24, shorten: 0.72, reach: 1.45, slant: 0.3 },
    },
    moonlit: {
      about: 'By moonlight a blue-violet fox shadow creeps short beneath a still fox.',
      colors: ['#9a9be8', '#2c2a5a', '#d9d6ff'],
      speed: 0.78,
      params: { reach: 2.55, shorten: 0.3, slant: 0.25, wag: 0.1, drift: 6, shade: 0.86 },
    },
    noon: {
      about: 'A high noon sun leaves a compact, crisp shadow tucked close under the fox.',
      colors: ['#f4f8ff', '#6b7fa8', '#cfe4ff'],
      speed: 1.1,
      params: { reach: 1.3, shorten: 0.8, softness: 0.32, shade: 0.86, slant: 0.2 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
