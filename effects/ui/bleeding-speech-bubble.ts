import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { BALLOON, BALLOON_QUAD, balloonSolids, bleedingPaint, cleanBalloon, paintPool } from '../../shapes/ui-bleeding-speech-bubble.ts';

type Params =
  | 'bubbleSize'
  | 'bleed'
  | 'dripLength'
  | 'dropSize'
  | 'count'
  | 'fallSpeed'
  | 'pool'
  | 'runs'
  | 'tailLength';

const DURATION = 2.6;
/** World height of the balloon body centre at bubbleSize 1, above the floor at y = 0. */
const Y_C = 1.25;
const DEPTH = 0.42;
/** Outer bleed reach in uv per unit of the bleed parameter at full growth. */
const BLEED_UV = 0.15;
/** Longest hanging drip in uv per unit of dripLength at full growth. */
const DRIP_UV = 0.272;
const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;

/** Shared builder for the full and reduced-motion plays: `calm` drops the overshoot and camera feel. */
function buildBubble(fx: Fx<Params>, calm: boolean): void {
  const { bubbleSize: S, bleed: bleedAmt, dripLength, dropSize, count, fallSpeed, pool: poolAmt, runs: runsAmt, tailLength } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const D = fx.duration;
  const Wq = BALLOON_QUAD * S;
  const tail = 0.22 * tailLength;
  const phase = fx.rand.next();
  const poolPhase = fx.rand.next();
  const solids = balloonSolids(tail);
  const solidFlag = flat ? 1 : 0;
  const gloss = soft && fx.look.backdrop === 'light' ? 0.35 : 1;

  // The balloon pops in with a small overshoot, holds, then deflates back to nothing before the end.
  const env = (u: number): number => {
    if (u <= 0) return 0;
    if (u < 0.1) return calm ? ease.outCubic(u / 0.1) : ease.outBack(u / 0.1);
    if (u < 0.82) return 1;
    return Math.max(0, 1 - ease.in(clamp01((u - 0.82) / 0.14)));
  };
  const tOf = (u: number): number => u * D;
  const bleedGrow = (u: number): number => ease.outCubic(clamp01((tOf(u) - 0.1) / 0.8));
  const dripGrow = (u: number): number => ease.outCubic(clamp01((tOf(u) - 0.32) / 1.2));
  // Keep hanging drips just above the floor however large the balloon and drips are together.
  const dripCap = Math.max(0.04, ((Y_C - 0.03) / Wq - BALLOON.hh - 0.085) / 1.12);
  const dripMax = Math.max(0.04, Math.min(DRIP_UV * dripLength, dripCap));

  const side = (u: number): number => Wq * env(u);
  const shapeY = (u: number): number => Y_C - BALLOON.y * Wq * env(u);
  const frontZ = (u: number): number => (DEPTH / 2) * S * env(u) + 0.018 * S;
  const botY = Y_C - BALLOON.hh * Wq;
  const glow = soft ? 0.16 : 0.02;

  // ---- 1. The clean speech balloon: solid 3D cushion, clean glossy face and a soft attached light.
  fx.mesh({
    name: 'bubble',
    geometry: solids.body,
    pos: [0, 0, Y_C],
    size: (u) => S * env(u),
    variation: 0,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.55,
    emissive: soft ? 0.24 : 0.08,
    fallback: 'none',
  });
  fx.mesh({
    name: 'bubble',
    geometry: solids.tail,
    pos: [0, 0, Y_C],
    size: (u) => S * env(u),
    variation: 0,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.45,
    emissive: soft ? 0.2 : 0.06,
    fallback: 'none',
  });
  fx.shape(cleanBalloon, {
    name: 'bubble',
    pos: (u) => [0, shapeY(u), frontZ(u)],
    facing: 'upright',
    size: side,
    color: 'core',
    color2: 'secondary',
    glow: 0,
    p: {
      tail,
      solid: solidFlag,
      gloss,
    },
  });
  fx.light({
    name: 'bubble',
    pos: [0, Y_C, 0.2 * S],
    color: 'primary',
    intensity: keys([0, 0], [0.05, 0.55], [0.82, 0.45], [0.96, 0]),
    radius: 2.4 * S,
  });

  // ---- 2. The bleeding paint outline: ragged wet fingers crawl outward, drips hang from the lower edge.
  fx.shape(bleedingPaint, {
    name: 'bleed',
    pos: (u) => [0, shapeY(u), frontZ(u) + 0.012 * S],
    facing: 'upright',
    size: side,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow,
    p: {
      tail,
      bleed: (u: number) => BLEED_UV * bleedAmt * bleedGrow(u),
      inner: (u: number) => 0.085 + 0.025 * bleedGrow(u),
      drip: (u: number) => dripMax * dripGrow(u),
      rough: 1,
      phase,
      solid: solidFlag,
    },
  });

  // ---- 3. Wet paint runs sliding down the front face and hanging over the lower lip.
  const runCount = Math.max(1, Math.min(6, Math.round(runsAmt)));
  const halfSpan = BALLOON.hw * Wq * 0.58;
  for (let j = 0; j < runCount; j += 1) {
    const r1 = fx.rand.next();
    const r2 = fx.rand.next();
    const topY = Y_C + BALLOON.hh * Wq * (0.42 + 0.44 * r2);
    const xj = (runCount === 1 ? (r1 - 0.5) * halfSpan : (((j + 0.5) / runCount) * 2 - 1) * halfSpan) + (r1 - 0.5) * 0.09 * S;
    const hang = Math.min((0.06 + 0.22 * r2) * dripLength * S, Math.max(0.02, botY - 0.06));
    const runTop = Y_C + BALLOON.hh * Wq * (0.78 + 0.1 * r2);
    const len = runTop - (botY - hang);
    const sway = (r1 - 0.5) * 0.11 * S;
    const path = (s: number, u: number): Vec3 => {
      const z = (DEPTH / 2) * S * env(u) + (0.04 + 0.04 * Math.sin(s * Math.PI)) * S;
      const x = xj + sway * Math.sin(s * Math.PI * (0.8 + 0.5 * r1));
      return [x, runTop - s * len, z];
    };
    const start = 0.075 + j * 0.04 + 0.045 * r1;
    const baseW = (0.08 + 0.07 * r2) * S * k;
    fx.ribbon({
      name: 'runs',
      path,
      head: (u: number) => (0.62 + 0.38 * r2) * ease.outCubic(clamp01((u - start) / 0.3)),
      tail: 0,
      taper: (s: number) => (0.2 + 0.8 * Math.pow(s, 0.72)) * (1 - 0.28 * ease.smooth(clamp01((s - 0.9) / 0.1))),
      width: baseW,
      alpha: (u: number) => 1 - ease.in(clamp01((u - 0.8) / 0.1)),
      color: ['secondary', 'primary', 'accent'],
      glow: soft ? 0.16 : 0.02,
      segments: 16,
    });
  }

  // ---- 4. Paint droplets detaching along the lower edge and falling in depth to the floor.
  const dropCount = Math.max(1, Math.round(count * fx.intensity));
  const dropOff = 0.06 * S;
  fx.sprites({
    name: 'drops',
    sprite: 'drop',
    at: 0.28,
    emit: 1.2,
    count: dropCount,
    life: [0.42, 0.6],
    from: { shape: 'box', w: 1.0 * S, h: 0.24 * S, at: [0, botY - 0.1 * S] },
    dir: DOWN,
    spread: 0.35,
    speed: [0.1 * fallSpeed * S, 0.4 * fallSpeed * S],
    gravity: 7.5 * fallSpeed,
    drag: 0.25,
    size: [0.78 * dropSize, 1.35 * dropSize],
    sizeOver: keys([0, 0.7], [0.12, 1], [0.82, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.06, 1], [0.82, 1], [1, 0]),
    color: ['accent', 'primary', 'secondary'],
    glow: soft ? 0.2 : 0.03,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.34 * S * (0.35 + 0.65 * p.u),
    each: (p) => {
      if (p.y < dropOff) {
        const f = clamp01(p.y / dropOff);
        p.alpha *= f;
        p.size *= 0.55 + 0.45 * f;
      }
    },
  });

  // ---- 5. The paint pool on the floor below, with little splashes where droplets land.
  const poolUp = (u: number): number => ease.outCubic(clamp01((tOf(u) - 0.7) / 1.05));
  const poolDown = (u: number): number => 1 - ease.in(clamp01((u - 0.82) / 0.13));
  const poolHalf = 0.8 * poolAmt * k;
  fx.shape(paintPool, {
    name: 'pool',
    space: 'ground',
    pos: [0.03 * S, 0.05 * S],
    size: [poolHalf, poolHalf * 0.72],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.14 : 0.02,
    p: {
      grow: (u: number) => poolUp(u) * poolDown(u),
      phase: poolPhase,
      solid: solidFlag,
      gloss: soft && fx.look.backdrop === 'light' ? 0.4 : 1,
    },
  });
  const splashCount = Math.max(2, Math.round(8 * fx.intensity));
  fx.sprites({
    name: 'pool',
    sprite: 'mote',
    at: 0.92,
    emit: 0.95,
    count: splashCount,
    life: [0.22, 0.36],
    from: { shape: 'disc', r: 0.34 * S * poolAmt, at: [0.03 * S, 0.03] },
    dir: UP,
    spread: 1.15,
    speed: [0.55 * S, 1.35 * S],
    gravity: 6.2,
    drag: 0.6,
    size: [0.045, 0.085],
    sizeOver: keys([0, 0.7], [0.15, 1], [0.8, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.75, 1], [1, 0]),
    color: ['accent', 'core', 'primary'],
    glow: soft ? 0.35 : 0.06,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.18 * S,
  });

  // ---- Audio and a soft camera punch when the balloon pops in.
  fx.sound('bubble', { at: 0.02, volume: 0.6, pitch: 1.05 });
  fx.sound('drip', { at: 0.55, volume: 0.4, pitch: 0.95 });
  fx.sound('drip', { at: 1.15, volume: 0.34, pitch: 0.78 });
  fx.sound('splash', { at: 1.5, volume: 0.3, pitch: 1.12 });
  if (!calm) fx.feel({ at: 0.06, zoom: 0.012 });
}

export default defineEffect({
  id: 'ui.bleeding-speech-bubble',
  title: 'Bleeding Paint Speech Bubble',
  category: 'ui',
  use: 'Place at the speaker on the floor: a clean speech balloon floats above while paint bleeds from its outline, drips to the floor and pools below.',
  find: {
    en: [
      'speech bubble with bleeding paint',
      'bleeding speech balloon',
      'paint dripping speech bubble',
      'paint bleed dialogue bubble',
      'inked balloon dripping',
      'wet paint speech frame',
    ],
    zh: ['渗漆对话气泡', '颜料滴落气泡框', '流血对话气泡', '淌漆气泡', '湿漆对话框'],
  },
  events: ['ui.select', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 1.35,
  extentMax: 1.6,
  center: [0, 1.0],
  kind: 'drops',
  objects: ['bubble'],
  elemental: true,
  params: {
    bubbleSize: { default: 1, min: 0.65, max: 1.3, about: 'Overall size of the speech balloon.' },
    bleed: { default: 1, min: 0.2, max: 1.5, about: 'How far the paint bleeds outward around the outline in ragged fingers.' },
    dripLength: { default: 1, min: 0.2, max: 1.5, about: 'Length of the hanging paint drips on the lower outline.' },
    dropSize: { default: 0.11, min: 0.06, max: 0.18, about: 'Size of the falling paint droplets.' },
    count: { default: 18, min: 5, max: 32, about: 'Number of falling paint droplets.' },
    fallSpeed: { default: 1, min: 0.55, max: 1.6, about: 'How fast the droplets fall.' },
    pool: { default: 1, min: 0.35, max: 1.5, about: 'Size of the paint pool that forms on the floor below.' },
    runs: { default: 4, min: 1, max: 6, about: 'Number of wet paint runs sliding down the front face.' },
    tailLength: { default: 1, min: 0.4, max: 1.6, about: 'Length of the speech balloon tail.' },
  },
  variants: {
    quickSplat: {
      about: 'A smaller, faster balloon that bleeds at once and drops a heavy quick-falling splash pool.',
      speed: 1.3,
      params: { bubbleSize: 0.8, bleed: 0.85, dripLength: 0.6, dropSize: 0.075, count: 22, fallSpeed: 1.5, pool: 1.25, runs: 2, tailLength: 0.7 },
    },
    inkWell: {
      about: 'A slow deep-ink balloon with long hanging drips, six dark runs and a broad dark pool.',
      colors: ['#2a3550', '#10151f', '#7fa8ff'],
      speed: 0.85,
      params: { bleed: 1.4, dripLength: 1.5, runs: 6, pool: 1.35, fallSpeed: 0.75, bubbleSize: 1.05 },
    },
    pastelPop: {
      about: 'A bright pastel candy balloon with a thin soft bleed, few drips and petite droplets.',
      colors: ['#ff9ecb', '#e0559c', '#fff0f7'],
      params: { bleed: 0.6, dripLength: 0.65, dropSize: 0.085, count: 9, pool: 1.05, runs: 3, fallSpeed: 0.9, tailLength: 1.15 },
    },
    flood: {
      about: 'A huge balloon drowned in paint: wide ragged bleed, thick long drips, five runs and a big orange splat.',
      colors: ['#ff7a3c', '#c0301c', '#ffd84a'],
      params: { bubbleSize: 1.3, bleed: 1.5, dripLength: 1.4, dropSize: 0.145, count: 26, pool: 1.5, runs: 5, fallSpeed: 1.2, tailLength: 1.35 },
    },
  },
  build(fx) {
    buildBubble(fx, false);
  },
  reduced(fx) {
    buildBubble(fx, true);
  },
});
