import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { oreBloom, oreFloor, oreHeap, oreLump, stoneBasket } from '../../shapes/ore-basket.ts';

type Param =
  | 'oreCount'
  | 'chunkSize'
  | 'fillTime'
  | 'spawnHeight'
  | 'spread'
  | 'heapHeight'
  | 'basketWidth'
  | 'glowReach'
  | 'glowStrength'
  | 'glintCount'
  | 'dust';

const DURATION = 3.4;
const GRAVITY = 11;
// Geometry of the stone basket and heap at basketWidth 0.62, scaled by `unit` in the builder.
// The basket shape quad is 0.899 units half-size: its ground line is uv y = -0.80 and its rim top uv y = -0.06.
const RIM_TOP = 0.665;
const BASKET_S = 0.899;
const BASKET_CY = 0.7192;
// The heap shape quad is 0.60 units half-size: its base line is uv y = -0.86 and its rise is heapHeight.
const HEAP_Q = 0.6;
const HEAP_UNIT = (HEAP_Q / 0.62) * 0.968;

/** Shared builder for the full and reduced-motion versions (`calm` only eases the drifting glints and dust). */
function make(fx: Fx<Param>, calm: boolean): void {
  const { oreCount, chunkSize, fillTime, spawnHeight, spread, heapHeight, basketWidth, glowReach, glowStrength, glintCount, dust } =
    fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const unit = (basketWidth / 0.62) * k;
  const rimY = RIM_TOP * unit;
  const Q = HEAP_Q * unit;
  const S_b = BASKET_S * unit;
  const cyB = BASKET_CY * unit;
  const spawnH = spawnHeight * k;
  const spreadR = spread * k;
  // Fall time down to the heap surface, so chunks vanish as they meet the ore.
  const heapLand = rimY + heapHeight * k * 0.35;
  const fallT = Math.sqrt(2 * Math.max(0.18, spawnH - heapLand) / GRAVITY);

  const t0 = 0.12;
  const u0 = t0 / DURATION;
  const uPour = fillTime / DURATION;
  const uFall = fallT / DURATION;
  // How full the basket is: it rises with the ore that has landed and reaches 1 as the last chunk drops in.
  const fillAt = (u: number): number => ease.smooth(clamp01((u - u0 - uFall * 0.55) / Math.max(0.06, uPour + uFall * 0.5)));
  // Closing tail: everything shrinks cleanly away in the last tenth, in every theme.
  const tailAt = (u: number): number => 1 - ease.smooth(clamp01((u - 0.88) / 0.115));
  // The growing glow, hottest when the basket is full.
  const heatAt = (u: number): number => clamp01(glowStrength * (0.06 + 0.94 * fillAt(u)) * tailAt(u));
  const shrinkAt = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.86) / 0.14));

  // ---- 1. Pool of light on the floor, spreading around the basket as it fills.
  const poolSize = (u: number): number => (0.10 + 0.86 * fillAt(u)) * glowReach * unit * tailAt(u);
  fx.shape(oreFloor, {
    name: 'groundGlow',
    space: 'ground',
    dur: DURATION,
    pos: [0, 0.02],
    size: poolSize,
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: 0.45,
    p: { heat: heatAt },
  });

  // ---- 2. Warm bloom over the basket mouth, growing brighter as the ore rises.
  const bloomY = (u: number): number => rimY + heapHeight * k * (0.30 + 0.55 * fillAt(u));
  const bloomSize = (u: number): number => (0.22 + 0.68 * fillAt(u)) * glowReach * unit * tailAt(u);
  fx.shape(oreBloom, {
    name: 'glow',
    dur: DURATION,
    pos: (u: number) => [0, bloomY(u) * tailAt(u)],
    size: bloomSize,
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: 0.85,
    p: { heat: heatAt, rays: 7 },
  });

  // ---- 3. The ore heap heaped over the rim, rising out of the basket and glowing hotter with each load.
  fx.shape(oreHeap, {
    name: 'ore',
    dur: DURATION,
    pos: (u: number) => [0, (rimY + 0.86 * Q) * tailAt(u)],
    size: (u: number) => Q * tailAt(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.35,
    p: {
      fill: fillAt,
      height: heapHeight / (HEAP_UNIT * basketWidth),
      heat: heatAt,
    },
  });

  // ---- 4. The stone ore basket: a ring of heavy 3D stones footing its base on the floor, under the stone wall
  // of chipped masonry courses that catches the warm glow from its mouth as it fills.
  fx.mesh({
    name: 'basket',
    geometry: 'chunks',
    count: 10,
    dur: DURATION,
    pos: [0, 0, 0.085 * unit],
    radius: 0.47 * unit,
    size: (u: number) => 0.115 * unit * tailAt(u),
    variation: 0.26,
    rot: 0.7,
    speed: 0,
    lift: 0,
    gravity: 0,
    spin: 0,
    rim: 0.18,
    emissive: 0.03,
    color: 'secondary',
    color2: 'secondary',
    color3: 'core',
    fallback: 'none',
  });
  fx.shape(stoneBasket, {
    name: 'basket',
    dur: DURATION,
    pos: (u: number) => [0, cyB * tailAt(u)],
    size: (u: number) => S_b * tailAt(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.12,
    p: { lit: heatAt },
  });

  // ---- 5. Ore chunks dropping in from above under real gravity, in three waves through the pour.
  const chunks = Math.max(3, Math.round(oreCount * fx.intensity));
  const waves = 3;
  const perWave = Math.max(1, Math.round(chunks / waves));
  for (let i = 0; i < waves; i++) {
    const start = t0 + fillTime * (i / waves + 0.01);
    const ox = (i - 1) * 0.07 * unit;
    const oy = (i % 2 === 0 ? 1 : -1) * 0.05 * unit;
    const dropY = (u: number): number => spawnH - 0.5 * GRAVITY * Math.pow(u * fallT, 2);
    fx.mesh({
      name: 'ore',
      geometry: 'shards',
      at: start,
      dur: fallT,
      count: perWave,
      pos: [ox, oy, spawnH],
      radius: spreadR,
      size: (u: number) => chunkSize * k * shrinkAt(u),
      variation: 0.34,
      rot: 0.6 + i * 1.1,
      speed: 0,
      lift: 0,
      gravity: GRAVITY,
      drag: 0,
      spin: 6,
      rim: 0.5,
      emissive: 0.16,
      color: 'secondary',
      color2: 'primary',
      color3: 'core',
      fallback: {
        shape: oreLump,
        spec: {
          name: 'ore',
          at: start,
          dur: fallT,
          pos: (u: number): [number, number] => [ox + (i - 1) * 0.04 * unit, dropY(u)],
          size: (u: number) => chunkSize * 1.4 * k * shrinkAt(u),
          rot: (u: number) => (0.8 + i) * u * 5,
          color: 'secondary',
          color2: 'primary',
          color3: 'core',
          glow: 0.28,
          p: { heat: (u: number) => clamp01(heatAt(start / DURATION + u * uFall)) },
        },
      },
    });
  }

  // ---- 6. Small ore grit and glowing chips falling with the big chunks, spread through the 3D volume.
  const gritCount = Math.max(6, Math.round(oreCount * 1.5 * fx.intensity));
  fx.field({
    name: 'ore',
    sprite: 'shard',
    at: t0 + fallT * 0.15,
    emit: fillTime + fallT * 0.5,
    count: gritCount,
    life: [fallT * 0.85, fallT * 1.05],
    from3d: { shape: 'box', at: [0, spawnH * 0.94, 0], w: spreadR * 2.4, h: 0.16 * k, d: spreadR * 2.2 },
    speed: [0, 0.35],
    gravity: GRAVITY * 0.95,
    drag: 0.05,
    size: [0.035 * k, 0.062 * k],
    aspect: [1.1, 1.5],
    rot: [0, TAU],
    spin: [-5, 5],
    color: ['core', 'primary', 'secondary'],
    sizeOver: (u: number) => (u < 0.88 ? 0.75 + 0.25 * Math.sin(Math.PI * Math.min(1, u / 0.88)) : 0.75 * (1 - (u - 0.88) / 0.12)),
    alphaOver: (u: number) => Math.min(1, u * 10) * (u < 0.9 ? 1 : (1 - u) / 0.1),
    glow: 0.5,
  });

  // ---- 7. Rock dust kicked up around the rim as the ore lands, spreading through space.
  const dustCount = Math.max(4, Math.round((10 + oreCount * 0.35) * dust * fx.intensity));
  fx.field({
    name: 'dust',
    sprite: 'puff',
    at: t0 + fallT * 0.55,
    emit: fillTime * 0.88,
    count: dustCount,
    life: [0.4, 0.66],
    from3d: { shape: 'box', at: [0, rimY * 1.02, 0], w: 1.0 * unit, h: 0.16 * unit, d: 0.85 * unit },
    speed: [0.15 * (calm ? 0.5 : 1), 0.65 * (calm ? 0.5 : 1)],
    gravity: -0.3,
    drag: 1.6,
    size: [0.085 * k, 0.165 * k],
    color: ['primary', 'secondary', 'accent'],
    sizeOver: (u: number) => Math.pow(Math.sin(Math.PI * u), 0.8),
    alphaOver: (u: number) => Math.min(1, u * 9) * Math.pow(1 - u, 1.4),
    glow: 0.1,
  });

  // ---- 8. Glints rising and twinkling off the hot ore in 3D space around the heap.
  const heapMid = rimY + heapHeight * k * 0.55;
  fx.field({
    name: 'glints',
    sprite: 'flare',
    at: t0 + fillTime * 0.14 + fallT * 0.5,
    emit: fillTime * 0.75,
    count: Math.max(4, Math.round(glintCount * fx.intensity)),
    life: [0.42, 0.66],
    from3d: { shape: 'sphere', at: [0, heapMid, 0], r: (0.26 + 0.10 * (heapHeight / 0.42)) * unit },
    speed: [0.05, 0.42 * (calm ? 0.5 : 1)],
    gravity: -0.55,
    drag: 0.9,
    size: [0.045 * k, 0.085 * k],
    aspect: [1.0, 1.35],
    rot: [0, TAU],
    spin: [-1.5, 1.5],
    color: ['core', 'accent', 'primary'],
    sizeOver: (u: number) => Math.pow(Math.sin(Math.PI * u), 1.4),
    alphaOver: (u: number) => Math.min(1, u * 7) * Math.pow(1 - u, 1.1),
    glow: 0.95,
  });

  // ---- 9. A warm point light at the basket that grows brighter with the fill, lighting the stone basket and floor.
  fx.light({
    name: 'glow',
    color: 'primary',
    pos: [0, rimY * 0.85],
    intensity: (u: number) => (0.15 + 2.2 * fillAt(u)) * glowStrength * tailAt(u),
    radius: 2.2 * glowReach * unit,
  });

  fx.sound('whoosh', { at: t0, volume: 0.22, pitch: 0.8 });
  fx.sound('hit', { at: t0 + fallT, volume: 0.3, pitch: 0.62 });
  fx.sound('pop', { at: t0 + fillTime * 0.55 + fallT, volume: 0.2, pitch: 0.7 });
  fx.sound('sparkle', { at: t0 + fillTime + fallT, volume: 0.26, pitch: 0.92 });
  fx.sound('chime', { at: Math.min(DURATION * 0.84, t0 + fillTime + fallT + 0.12), volume: 0.18, pitch: 0.78 });
  fx.feel({ at: t0 + fallT, shake: calm ? 0 : 0.03 });
  fx.feel({ at: t0 + fillTime * 0.5 + fallT, shake: calm ? 0 : 0.035 });
}

export default defineEffect({
  id: 'earth.ore-basket-fill-glow',
  title: 'Ore basket brightens as filled',
  category: 'earth',
  use: 'Play at a stone ore basket on the ground when chunks of ore rain in and its glow swells brighter as it fills.',
  find: {
    en: ['ore basket brightens as filled', 'stone ore basket glowing brighter', 'ore piling in basket glow', 'mining basket fills and shines'],
    zh: ['矿石篮子装满时变亮', '石砌矿石筐逐渐变亮', '矿石装满筐发光', '矿篮越满越亮'],
  },
  events: ['pickup.item', 'pickup.gem'],
  timing: 'once',
  duration: DURATION,
  extent: 1.78,
  extentMax: 2.45,
  center: [0, 0.8],
  kind: 'debris',
  objects: ['basket'],
  params: {
    oreCount: { default: 24, min: 12, max: 34, about: 'Ore chunks dropped into the basket.' },
    chunkSize: { default: 0.115, min: 0.08, max: 0.16, about: 'Half-width of each falling ore chunk in units.' },
    fillTime: { default: 1.9, min: 0.9, max: 2.2, about: 'Seconds the ore takes to rain into the basket.' },
    spawnHeight: { default: 1.5, min: 1.15, max: 1.85, about: 'Height above the ground where the ore chunks start to fall, in units.' },
    spread: { default: 0.24, min: 0.1, max: 0.36, about: 'Radius of the ring the ore falls inside, in units.' },
    heapHeight: { default: 0.42, min: 0.22, max: 0.62, about: 'How high the ore heap rises over the basket rim when full, in units.' },
    basketWidth: { default: 0.62, min: 0.48, max: 0.78, about: 'Outer half-width of the stone basket at its rim, in units.' },
    glowReach: { default: 1, min: 0.7, max: 1.35, about: 'Reach of the glowing bloom and its pool of light on the floor.' },
    glowStrength: { default: 1, min: 0.55, max: 1.45, about: 'How strongly the basket brightens as it fills with ore.' },
    glintCount: { default: 16, min: 6, max: 30, about: 'Number of glints twinkling and rising off the glowing ore.' },
    dust: { default: 0.75, min: 0.25, max: 1.35, about: 'Amount of rock dust kicked up around the rim as the ore lands.' },
  },
  variants: {
    goldRush: {
      about: 'A fast, brimming haul of rich golden ore that blazes bright.',
      colors: ['#c98a3a', '#5b3220', '#ffc23c', '#fff3c4'],
      params: { fillTime: 1.25, heapHeight: 0.56, oreCount: 34, chunkSize: 0.13, glintCount: 28, glowStrength: 1.35, glowReach: 1.12 },
    },
    ironHaul: {
      about: 'A slow haul of big dull iron chunks that only warms to a faint blue glow.',
      colors: ['#8fa6b8', '#36414f', '#d8e6ff', '#f4f8ff'],
      params: { fillTime: 2.15, oreCount: 14, chunkSize: 0.158, glowStrength: 0.62, glintCount: 7, dust: 1.25, spread: 0.3 },
    },
    quickBrim: {
      about: 'A quick shower of small nuggets brimming the basket with a wide glow and many glints.',
      params: { fillTime: 0.95, oreCount: 34, chunkSize: 0.082, heapHeight: 0.54, glowReach: 1.3, glintCount: 30, dust: 0.4 },
    },
    dimCrypt: {
      about: 'A sparse, low pile of dark violet ore with a tight dim glow and little dust.',
      colors: ['#7a6fa8', '#2c2545', '#b7a6ff', '#efeaff'],
      params: { glowStrength: 0.58, glowReach: 0.78, heapHeight: 0.34, glintCount: 8, dust: 0.35, spread: 0.18, oreCount: 14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
