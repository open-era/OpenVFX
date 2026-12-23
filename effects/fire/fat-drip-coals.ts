import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { coalBed, greaseFlare } from '../../shapes/fat-drip-coals.ts';

type Params = 'width' | 'depth' | 'drops' | 'dropSize' | 'dropHeight' | 'flare' | 'sparks' | 'smoke' | 'heat';

/** One loop: three whole seconds of drawings in every stepped theme (2 s is 30 drawings in toon and 24 in pixel). */
const PERIOD = 2;
const RELEASE = 0.65;
/** Height of the centre of the coal mound in effect units. */
const COAL_Y = -0.24;
/** Downward acceleration of the falling drops, in units per second squared. */
const DROP_GRAVITY = 15;
/** First drop strike, and the quiet margin kept before the loop wraps. */
const HIT_START = 0.5;
const HIT_MARGIN = 0.34;
/** Share of the loop period for which a flare burns after a drop lands (0.4 s). */
const FLARE_WINDOW = 0.2;

/** A 0..1 progress inside a shorter pulse that starts at u = 0 and lasts w of the layer's period. */
function pulse(w: number, f: (t: number) => number): (u: number) => number {
  return (u: number) => {
    const t = u / w;
    return t >= 0 && t <= 1 ? f(t) : 0;
  };
}

/** Shared builder for the normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const width = p.width;
  const depth = p.depth;
  const dropSize = p.dropSize;
  const dropHeight = p.dropHeight;
  const flare = p.flare;
  const heat = p.heat;
  const soft = fx.look.edge > 0.2;
  const n = Math.max(1, Math.round(p.drops * Math.min(2, fx.intensity)));

  // ---- The coal bed: the object the fat falls onto, glowing in pulsing seams.
  fx.shape(coalBed, {
    name: 'coals',
    pos: [0, COAL_Y],
    size: [width, depth],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0.12,
    p: { heat, breathe: calm ? 0.35 : 1, grain: 1 },
    close: {
      size: keys([0, 1], [0.6, 1], [0.9, 0.2], [1, 0]),
      alpha: keys([0, 1], [0.42, 1], [0.66, 0], [1, 0]),
    },
  });

  // ---- Fat drops: each one falls, strikes the coals, then flares, spits sparks and smokes.
  const span = PERIOD - HIT_START - HIT_MARGIN;
  for (let i = 0; i < n; i += 1) {
    const slot = n === 1 ? 0 : i / (n - 1) - 0.5;
    const xRaw = (slot * 1.3 + fx.rand.range(-0.24, 0.24)) * width;
    const x = Math.max(-width * 0.78, Math.min(width * 0.78, xRaw));
    const tx = x / Math.max(0.05, width);
    const hitY = COAL_Y + depth * (0.62 - 0.34 * tx * tx);
    const r = dropSize * fx.rand.range(0.82, 1.16);
    const dist = Math.max(0.18, dropHeight - hitY);
    const fallT = Math.sqrt((2 * dist) / DROP_GRAVITY);
    const frac = (i + 0.5 + fx.rand.range(-0.26, 0.26)) / n;
    const hitT = Math.max(fallT + 0.05, HIT_START + span * frac);
    const startT = hitT - fallT;
    const lean = fx.rand.range(-0.45, 0.45);
    const pitch = fx.rand.range(0.88, 1.22);
    const flareW = 0.46 * flare;
    const flareH = 0.45 * flare;

    const flareSizeX = pulse(FLARE_WINDOW, (t) => flareW * keys([0, 0.34], [0.46, 1.12], [0.68, 0.98], [1, 0.42])(t));
    const flareSizeY = pulse(FLARE_WINDOW, (t) => flareH * keys([0, 0.3], [0.42, 1.16], [0.66, 0.94], [1, 0.38])(t));
    const flareAlpha = pulse(FLARE_WINDOW, (t) => keys([0, 0.14], [0.1, 1], [0.36, 0.86], [0.68, 0.46], [1, 0])(t));
    fx.shape(greaseFlare, {
      name: 'flare',
      at: hitT,
      pos: [x, hitY + 0.378 * flare],
      size: [flareSizeX, flareSizeY],
      color: 'primary', color2: 'core', color3: 'accent',
      glow: 0.55,
      alpha: flareAlpha,
      p: { flicker: calm ? 0.35 : 1, lean },
      close: { size: keys([0, 1], [0.32, 0], [1, 0]) },
    });

    fx.sprites({
      name: 'drops',
      at: startT,
      sprite: 'drop',
      count: 1,
      life: fallT,
      from: { shape: 'point', at: [x, dropHeight] },
      gravity: DROP_GRAVITY,
      size: [r * 0.9, r * 1.2],
      aspect: [1.08, 1.38],
      sizeOver: keys([0, 0.86], [0.7, 1], [0.95, 1.08], [1, 0.84]),
      alphaOver: keys([0, 0.86], [1, 1], [1, 0.58]),
      color: ['primary', 'core'],
      glow: 0.42,
      close: { size: keys([0, 1], [0.3, 0], [1, 0]) },
    });

    fx.sprites({
      name: 'sparks',
      at: hitT,
      sprite: 'spark',
      count: Math.max(1, Math.round(p.sparks * (calm ? 0.55 : 1) * fx.intensity)),
      emit: 0.05,
      life: [0.32, 0.55],
      from: { shape: 'point', at: [x, hitY] },
      dir: Math.PI / 2,
      spread: 1.45,
      speed: [1.1, 2.2],
      gravity: 6.5,
      drag: 1.6,
      size: [0.055, 0.1],
      aspect: [1.8, 3.0],
      rot: 'velocity',
      sizeOver: keys([0, 0.16], [0.35, 1], [0.64, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
      close: { size: keys([0, 1], [0.3, 0], [1, 0]) },
    });

    fx.sprites({
      name: 'smoke',
      at: hitT + 0.03,
      sprite: 'puff',
      count: Math.max(1, Math.round(p.smoke * (calm ? 0.6 : 1) * fx.intensity)),
      emit: 0.12,
      life: [0.6, 0.95],
      from: { shape: 'disc', at: [x, hitY + 0.08 * flare], r: 0.06 * flare },
      dir: Math.PI / 2,
      spread: 0.6,
      speed: [0.26, 0.5],
      gravity: -0.62,
      drag: 0.85,
      size: [0.16 * (soft ? 1.7 : 1), 0.25 * (soft ? 1.7 : 1)],
      sizeOver: keys([0, 0.16], [0.22, 1], [0.55, 1.22], [0.82, 0.82], [1, 0]),
      alphaOver: keys([0, 0.86], [0.16, 1], [0.56, 0.72], [1, 0]),
      alpha: soft ? 0.8 : 1,
      rot: [0, TAU],
      spin: calm ? 0 : [-1.2, 1.2],
      color: ['primary', 'core', 'core'],
      glow: 0.18,
      close: { size: keys([0, 1], [0.35, 0], [1, 0]) },
    });

    fx.sound('drip', { at: startT, volume: 0.12, pitch: pitch - 0.15 });
    fx.sound('pop', { at: hitT, volume: 0.16, pitch: pitch + 0.2 });
  }

  // ---- Continuous gentle sizzle of the coals and the grease already on them.
  fx.sound('hiss', { loop: true, volume: 0.11, pitch: 1.05 });
}

export default defineEffect({
  id: 'fire.fat-drip-coals',
  title: 'Fat dripping onto hot coals',
  category: 'fire',
  use: 'Place on a bed of hot coals or a grill when fat drips onto it: drops fall, strike, flare up, spit sparks and send up smoke.',
  find: {
    en: ['fat dripping onto hot coals', 'grease drops on coals', 'meat dripping on grill', 'sizzling coals flare up', 'dripping fat sizzle'],
    zh: ['油脂滴在热炭上', '油滴落炭火', '炭火油滴滋滋作响', '烤肉滴油上火', '热炭冒火光'],
  },
  events: ['fire.burn'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.12,
  kind: 'drops',
  objects: ['coals'],
  elemental: true,
  extent: 1.5,
  center: [0, 0.34],
  extentMax: 2.05,
  params: {
    width: { default: 0.96, min: 0.7, max: 1.3, about: 'Half-width of the mound of coals in units.' },
    depth: { default: 0.42, min: 0.28, max: 0.62, about: 'Half-height of the mound of coals in units.' },
    drops: { default: 3, min: 1, max: 6, about: 'Number of fat drops that fall onto the coals in each loop.' },
    dropSize: { default: 0.16, min: 0.1, max: 0.22, about: 'Half-width of each falling drop in units.' },
    dropHeight: { default: 1, min: 0.7, max: 1.6, about: 'Height above the coals from which drops fall, in units.' },
    flare: { default: 1.05, min: 0.6, max: 1.7, about: 'How tall and wide each sizzle flare rises.' },
    sparks: { default: 8, min: 2, max: 16, about: 'Number of hot sparks thrown up by each drop.' },
    smoke: { default: 4, min: 1, max: 8, about: 'Number of smoke puffs rising from each drop.' },
    heat: { default: 0.95, min: 0.4, max: 1.35, about: 'How brightly and widely the coals glow.' },
  },
  variants: {
    campfire: {
      about: 'A broad campfire coal bed with frequent heavy drops, tall flares and plenty of smoke.',
      colors: ['#ff8a1c', '#b8320a', '#ffd45c', '#fff3cf'],
      params: { width: 1.2, depth: 0.52, drops: 5, smoke: 6, flare: 1.15, heat: 1.05 },
    },
    forge: {
      about: 'A small white-hot forge bed with a few large drops that burst into huge flares and showers of sparks.',
      colors: ['#58b8ff', '#1c46c8', '#d8f6ff', '#ffffff'],
      params: { width: 0.85, depth: 0.36, drops: 2, dropSize: 0.19, flare: 1.55, sparks: 14, smoke: 2, heat: 1.3 },
    },
    smoky: {
      about: 'Dim, ashy coals under a thick column of slow smoke, with few sparks and low gentle flames.',
      colors: ['#ff9142', '#7a2a12', '#ffbd6b', '#ffe7b8'],
      params: { drops: 4, smoke: 7, flare: 0.75, sparks: 3, heat: 0.62, dropHeight: 1.3 },
    },
    quickSizzle: {
      about: 'Many small drops falling from low over the coals, each with a quick, small sizzle and little smoke.',
      colors: ['#ffc44d', '#c46a17', '#fff1b0', '#fffbe6'],
      params: { drops: 6, dropSize: 0.105, dropHeight: 0.7, flare: 0.78, sparks: 5, smoke: 1 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
