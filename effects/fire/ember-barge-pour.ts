import { clamp01, defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { bargeHull, emberHeap, emberPour } from '../../shapes/ember-barge-pour.ts';

type Params = 'count' | 'height' | 'width' | 'speed' | 'size' | 'heap' | 'warmth' | 'smoke' | 'swirl';

/** Seconds: pour rushes down, heap builds and burns on, then the barge and glow close cleanly. */
const DUR = 2.6;
/** Hull quad in the effect's plane: the hold rim sits at y = 0. */
const BARGE_POS: readonly [number, number] = [0, -0.66];
const BARGE_HALF: readonly [number, number] = [2.08, 0.88];
/** Where the stream lands at the hold floor, and the heap quad beneath it. */
const LAND_Y = -0.5;
const PILE_POS: readonly [number, number] = [0, -0.25];
const PILE_HALF: readonly [number, number] = [0.9, 0.55];
/** Fraction of its quad the pour column fills at the landing end. */
const COL_W = 0.62;
/** Room left in the pour quad for the stream's side sway. */
const SWAY_MARGIN = 1.3;

function make(fx: Fx<Params>, calm: boolean): void {
  const { count, height, width, speed, size, heap, warmth, smoke, swirl } = fx.p as Record<Params, number>;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const lightBg = fx.look.backdrop === 'light';
  const sz = size * (soft ? 1.15 : 1);
  const seedPhase = fx.rand.range(0.25, 2.75);

  // ---- Timing curves (over the whole play, u = t / DUR)
  const warmCurve = keys([0, 0], [0.06, 0.05], [0.26, 0.72], [0.44, 1], [0.68, 0.9], [0.84, 0.5], [0.955, 0.05], [1, 0]);
  const glowCurve = keys([0, 0], [0.07, 0.22], [0.28, 0.62], [0.50, 0.55], [0.78, 0.30], [0.92, 0], [1, 0]);
  const lightCurve = keys([0, 0], [0.09, 0.35], [0.30, 1], [0.52, 0.86], [0.80, 0.40], [0.93, 0], [1, 0]);
  const streamCurve = keys([0, 0], [0.012, 0.15], [0.035, 1], [0.34, 1], [0.45, 0], [1, 0]);
  const fillCurve = keys([0, 0], [0.16, 0], [0.26, 0.26], [0.38, 0.66], [0.50, 0.94], [0.58, 1], [0.82, 1], [0.90, 0.55], [0.945, 0], [1, 0]);
  const heatCurve = keys([0, 0.9], [0.24, 0.95], [0.40, 1.1], [0.56, 1.2], [0.68, 1.15], [0.82, 0.95], [0.90, 0.55], [0.945, 0.18], [1, 0]);
  const bargeFade = keys([0, 1], [0.90, 1], [0.97, 0], [1, 0]);

  // ---- Pour geometry and falling times, honoring the play's gravity and the element's lift
  const sourceY = height;
  const topY = sourceY + 0.18;
  const bottomY = LAND_Y - 0.06;
  const midY = (topY + bottomY) / 2;
  const halfLen = (topY - bottomY) / 2;
  const streamHalfW = 0.44 * width;
  const quadHalfW = (streamHalfW * SWAY_MARGIN) / COL_W;
  const pourEnd = 0.94;

  const g = 8.2;
  const gEff = Math.max(1.2, g * fx.look.gravity - fx.look.lift);
  const v0 = 1.6 * speed;
  const drop = sourceY - LAND_Y;
  const fallTime = (v: number): number => (-v + Math.sqrt(v * v + 2 * gEff * drop)) / gEff;
  const tFast = fallTime(v0 * 1.14);
  const tSlow = fallTime(v0 * 0.86);
  const landStart = Math.max(0.04, tFast * 0.92);
  const landEmit = Math.max(0.12, pourEnd + tSlow * 0.98 - landStart);

  // ---- 1. Soft warm glow behind the pour and hold (soft styles only; flat styles would show a haze patch)
  if (soft) {
    const bgA = lightBg ? 0.55 : 1;
    fx.shape(glow, {
      name: 'glow',
      pos: [0, 0.06],
      size: [1.9, 1.8],
      color: 'secondary',
      color2: 'primary',
      glow: 0.85,
      alpha: (u) => clamp01(warmth * bgA * glowCurve(u)),
      p: { radius: 1, power: 2 },
    });
  }

  // ---- 2. Warm light for hosts that light the scene
  fx.light({
    name: 'glow',
    pos: [0, -0.05],
    color: 'primary',
    radius: 2.25 + 0.35 * width,
    intensity: (u) => warmth * lightCurve(u) * (0.85 + 0.15 * Math.min(1.6, n)),
  });

  // ---- 3. The barge hull itself: raised ends, planked sides, open cargo well warming from the embers
  fx.shape(bargeHull, {
    name: 'barge',
    pos: [BARGE_POS[0], BARGE_POS[1]],
    size: [BARGE_HALF[0], BARGE_HALF[1]],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: bargeFade,
    glow: soft ? 0.12 : 0,
    p: { warm: (u) => Math.min(1.6, warmth * 0.85 * warmCurve(u)) },
  });

  // ---- 4. Concentrated falling stream: a tall hot column with strands sliding down, hot at the mouth
  const swayAmp = calm ? swirl * 0.35 : swirl;
  const bend = 0.19 * swayAmp;
  const flow = (calm ? 0.45 : 1) * (0.65 + 0.35 * speed);
  fx.shape(emberPour, {
    name: 'stream',
    pos: [0, midY],
    size: [quadHalfW, halfLen],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    alpha: keys([0, 1], [0.35, 1], [0.45, 0], [1, 0]),
    glow: soft ? 0.75 : 0,
    p: {
      width: COL_W / SWAY_MARGIN,
      bend,
      phase: seedPhase,
      amount: streamCurve,
      flow,
    },
  });

  // ---- 5. The cinders themselves falling in a tight stream from the pour mouth into the hold
  const streamN = Math.max(4, Math.round(count * n));
  fx.sprites({
    name: 'stream',
    sprite: 'spark',
    count: streamN,
    emit: pourEnd,
    from: { shape: 'box', w: 0.5 * width, h: 0.05, at: [0, sourceY] },
    dir: -Math.PI / 2,
    spread: 0.09 + 0.045 * width,
    speed: [v0 * 0.86, v0 * 1.14],
    gravity: g,
    drag: 0.12,
    wobble: swayAmp > 0.05 ? { amp: 0.05 * swayAmp, freq: 2.0 } : undefined,
    life: [tFast * 0.9, tSlow * 0.99],
    size: [0.055 * sz, 0.105 * sz],
    aspect: [1.7, 2.7],
    rot: 'velocity',
    sizeOver: keys([0, 0.12], [0.22, 1], [0.74, 0.82], [1, 0]),
    alphaOver: flat ? undefined : keys([0, 1], [0.6, 1], [1, 0]),
    color: ['core', 'primary', 'secondary'],
    alpha: flat ? 1 : 0.95,
    glow: 0.9,
  });

  // ---- 6. The glowing heap of embers building in the hold, fissures and peaks pulsing
  fx.shape(emberHeap, {
    name: 'pile',
    pos: [PILE_POS[0], PILE_POS[1]],
    size: [PILE_HALF[0], PILE_HALF[1]],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: keys([0, 1], [0.90, 1], [0.945, 0], [1, 0]),
    glow: soft ? 0.55 : 0,
    p: {
      height: (u) => 0.94 * (0.42 + 0.58 * heap) * fillCurve(u),
      heat: (u) => heatCurve(u) * warmth,
      chunk: 4.2,
    },
  });

  // ---- 7. Landing cinders: brief low pops and hops where the stream strikes the heap
  const landN = Math.max(2, Math.round(count * 0.85 * n));
  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    at: landStart,
    count: landN,
    emit: landEmit,
    from: { shape: 'box', w: 0.7 * width, h: 0.6, at: [0, -0.16] },
    dir: Math.PI / 2,
    spread: 1.65,
    speed: [0.55, 2.0],
    gravity: 9.5,
    drag: 1.1,
    life: [0.2, 0.42],
    size: [0.042 * sz, 0.08 * sz],
    aspect: [1.4, 2.2],
    rot: 'velocity',
    sizeOver: keys([0, 0.12], [0.2, 1], [0.74, 0.78], [1, 0]),
    alphaOver: flat ? undefined : fade(0.08, 0.32),
    color: ['core', 'primary', 'secondary'],
    alpha: flat ? 1 : 0.95,
    glow: 0.9,
  });

  const flareN = Math.max(2, Math.round(count * 0.5 * n));
  fx.sprites({
    name: 'sparks',
    sprite: 'flare',
    at: landStart,
    count: flareN,
    emit: landEmit,
    from: { shape: 'box', w: 0.6 * width, h: 0.22, at: [0, -0.05] },
    dir: Math.PI / 2,
    spread: 2.8,
    speed: [0.05, 0.3],
    drag: 2.5,
    life: [0.09, 0.18],
    size: [0.075 * sz, 0.13 * sz],
    sizeOver: keys([0, 0.15], [0.15, 1], [1, 0]),
    alphaOver: flat ? undefined : fade(0.1, 0.35),
    color: ['core', 'core', 'primary'],
    alpha: flat ? 1 : 0.9,
    glow: 1,
  });

  // ---- 8. Thin smoke curling off the landing while the pour runs
  const smokeN = Math.round(smoke * 1.5 * n);
  if (smoke > 0 && smokeN > 0) {
    const puff = soft ? 1.25 : 1;
    fx.sprites({
      name: 'smoke',
      sprite: 'puff',
      at: 0.3,
      count: smokeN,
      emit: 1.05,
      from: { shape: 'box', w: 0.6 * width, h: 0.08, at: [0, 0.04] },
      dir: Math.PI / 2,
      spread: 0.65,
      speed: [0.5, 0.95],
      gravity: -0.85,
      drag: 0.5,
      wobble: { amp: 0.09, freq: 1.2 },
      life: [0.55, 0.95],
      size: [0.13 * puff, 0.22 * puff],
      rot: [0, Math.PI * 2],
      spin: calm ? [0, 0] : [-0.6, 0.6],
      sizeOver: keys([0, 0.22], [0.25, 1], [0.7, 0.8], [1, 0]),
      alphaOver: flat ? undefined : fade(0.12, 0.42),
      color: ['primary', 'secondary', 'secondary'],
      alpha: flat ? 1 : 0.5,
      glow: soft ? 0.15 : 0,
    });
  }

  // ---- Sound: the pour starts, cinders crackle and hiss as they heap up
  fx.sound('whoosh', { at: 0.01, volume: 0.28, pitch: 0.72 });
  fx.sound('fire', { at: 0.16, volume: 0.32, pitch: 0.82 });
  fx.sound('pop', { at: Math.max(0.3, landStart), volume: 0.16, pitch: 1.35 });
  fx.sound('hiss', { at: Math.min(1.25, landStart + 0.45), volume: 0.14, pitch: 1.15 });
}

export default defineEffect({
  id: 'fire.ember-barge-pour',
  title: 'Embers pouring into a barge',
  category: 'fire',
  use: 'Play at a barge hold when a concentrated stream of hot embers pours down from above and heaps up glowing inside the hull.',
  find: {
    en: ['embers pouring into a barge', 'cinders pouring into a barge', 'ember stream into a cargo hold', 'hot coals pouring into a boat', 'pouring embers into a barge'],
    zh: ['余烬倒入驳船', '火星倾泻入船', '炭火倒入船舱', '炽热煤渣倒入驳船'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: DUR,
  center: [0, 0.5],
  extent: 2.2,
  extentMax: 2.85,
  kind: 'grains',
  objects: ['barge'],
  elemental: true,
  params: {
    count: { default: 84, min: 24, max: 140, about: 'Number of hot cinders pouring in the stream and bouncing on landing.' },
    height: { default: 2.55, min: 2, max: 3.15, about: 'Height of the pour mouth above the barge rim, in units.' },
    width: { default: 1, min: 0.55, max: 1.6, about: 'Width of the falling stream and spread of the landing sparks.' },
    speed: { default: 1, min: 0.65, max: 1.5, about: 'How fast the cinders leave the mouth and fall into the hold.' },
    size: { default: 1, min: 0.7, max: 1.45, about: 'Size of the glowing cinders, landing sparks and flares.' },
    heap: { default: 1, min: 0.55, max: 1.35, about: 'How high the glowing ember pile builds inside the barge hold.' },
    warmth: { default: 1, min: 0.4, max: 1.6, about: 'Strength of the warm light spilling from the stream and the pile across the hull.' },
    smoke: { default: 4, min: 0, max: 12, about: 'Thin smoke puffs curling off the landing while the pour runs; 0 for none.' },
    swirl: { default: 1, min: 0, max: 2.2, about: 'How much the stream bends and sways as it falls; 0 falls dead straight.' },
  },
  variants: {
    heavy: {
      about: 'A wide heavy torrent of bright cinders pouring down and piling high in the hold.',
      colors: ['#ff8a1e', '#7a2a10', '#fff2a8'],
      params: { count: 132, width: 1.35, size: 1.15, heap: 1.28, smoke: 6, speed: 1.2 },
    },
    trickle: {
      about: 'A thin slow trickle of embers settling into a shallow glowing pile with a wisp of smoke.',
      colors: ['#ffb347', '#5c2a18', '#fff6cf'],
      params: { count: 28, width: 0.62, size: 0.8, heap: 0.62, smoke: 1, speed: 0.72, swirl: 0.4 },
    },
    coldCoals: {
      about: 'Pale blue-white furnace cinders pouring out a cold glow while the hull stays dim.',
      colors: ['#bfe9ff', '#2b4a8c', '#fff8dc'],
      params: { count: 70, width: 0.9, warmth: 0.8, swirl: 1.5, smoke: 5, heap: 0.9 },
    },
    smoky: {
      about: 'A slow smoky smelter pour rolling thick smoke off a broad glowing heap.',
      colors: ['#ff7a2f', '#4a2014', '#ffe1a0'],
      params: { count: 80, width: 1.1, heap: 1.16, smoke: 12, warmth: 1.25, speed: 0.82 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
