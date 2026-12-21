import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { sunBloom, sunCore, sunRays, yardLight } from '../../shapes/sun-bloom-yard.ts';

type Params =
  | 'sunSize'
  | 'bloomReach'
  | 'beams'
  | 'beamWidth'
  | 'spread'
  | 'reach'
  | 'yard'
  | 'dapple'
  | 'motes'
  | 'sweep';

const DURATION = 2.6;
const SUN_Y = 0.85;
const YARD_Y = -0.85;
// The yard pool quad is wider than tall so it lies on the ground as an oval.
const YARD_H = 0.5;
// Radius in the pool shape's own uv units where the sunlight ends; the quad is sized so this lands on `yard` units.
const YARD_UV = 0.86;

/** 0 to 1 over `up`, holds, then 1 to 0 over `downLen` from `downStart`; zero at both ends so nothing pops. */
function swell(up: number, downStart: number, downLen: number): (u: number) => number {
  return (u) => {
    if (u <= 0 || u >= downStart + downLen) return 0;
    if (u < up) return ease.outCubic(u / up);
    if (u <= downStart) return 1;
    return 1 - ease.inOut((u - downStart) / downLen);
  };
}

/**
 * Shared builder for the normal and reduced-motion plays (`calm`).
 * The sun pops alight above the yard and its bloom opens outward; a fan of light shafts sweeps down across
 * the ground, a dappled pool of sunlight spreads and pulses a bright rim, and dust motes rise sparkling in the light.
 */
function draw(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0 ? 1 : 0;
  const seed = fx.rand.next();
  const spinDir = seed > 0.5 ? 1 : -1;
  const baseTurn = (seed - 0.5) * 0.16;

  // ---- 1. Bloom halo with star flare, behind everything -----------------------------------------
  fx.shape(sunBloom, {
    name: 'bloom',
    dur: DURATION,
    pos: [0, SUN_Y],
    size: p.bloomReach * k,
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    alpha: swell(0.05, 0.72, 0.2),
    glow: 0.8,
    p: {
      grow: swell(0.05, 0.72, 0.2),
      power: 2.6,
      spikes: 8,
      spin: (u) => (u * 1.1 + seed * TAU) * (calm ? 0.15 : 1) * spinDir,
      ring: (u) => 0.3 + 0.7 * ease.outCubic(clamp01(u / 0.8)),
      streak: 1,
      flat,
    },
  });

  // ---- 2. Dappled pool of sunlight spreading over the yard ground --------------------------------
  fx.shape(yardLight, {
    name: 'yard',
    at: 0.1,
    dur: DURATION - 0.1,
    space: 'ground',
    pos: [0, YARD_Y],
    size: [(p.yard * k) / YARD_UV, p.yard * YARD_H * k],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    alpha: swell(0.14, 0.68, 0.24),
    glow: 0.25,
    p: {
      grow: swell(0.14, 0.68, 0.24),
      wave: (u) => ease.outCubic(clamp01((u - 0.04) / 0.58)),
      shift: (u) => seed * TAU + (calm ? 0 : u * 1.3),
      dapple: p.dapple,
      flat,
    },
  });

  // ---- 3. Fan of sunlight shafts across the yard, laid over the ground pool ----------------------
  fx.shape(sunRays, {
    name: 'rays',
    at: 0.05,
    dur: DURATION - 0.05,
    pos: [0, SUN_Y],
    size: p.reach * k,
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    alpha: swell(0.1, 0.7, 0.2),
    glow: 0.5,
    p: {
      grow: swell(0.1, 0.7, 0.2),
      beams: Math.round(p.beams),
      width: p.beamWidth,
      spread: p.spread,
      turn: (u) => baseTurn + (u - 0.5) * p.sweep * 2.2 * (calm ? 0.25 : 1),
      flat,
    },
  });

  // ---- 4. Hot sun disc on top of its bloom -------------------------------------------------------
  fx.shape(sunCore, {
    name: 'sun',
    dur: DURATION,
    pos: [0, SUN_Y],
    size: p.sunSize * 1.35 * k,
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    alpha: swell(0.055, 0.74, 0.19),
    glow: 0.85,
    p: {
      grow: swell(0.055, 0.74, 0.19),
      heat: 1,
      flare: 1,
      spin: (u) => (u * 2.2 + seed * TAU) * (calm ? 0.2 : 1),
      flat,
    },
  });
  fx.light({
    name: 'sun',
    dur: DURATION,
    color: 'primary',
    radius: p.bloomReach * 1.15 * k,
    intensity: (u) => fx.intensity * 1.15 * swell(0.1, 0.72, 0.2)(u),
  });

  // ---- 5. Sunlit dust motes drifting up through the light ---------------------------------------
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    at: 0.12,
    dur: DURATION - 0.16,
    count: Math.round(p.motes * fx.intensity),
    emit: 0.78,
    life: [0.65, 1.35],
    from: { shape: 'box', w: 2.4, h: 2.1, at: [0, 0.3] },
    dir: Math.PI / 2,
    spread: calm ? 1.1 : 1.7,
    speed: [0.05, 0.42],
    gravity: -0.24,
    drag: 0.5,
    wobble: { amp: 0.09, freq: calm ? 1.1 : 1.9 },
    size: [0.05 * k, 0.11 * k],
    sizeOver: (u) => 0.62 + 0.38 * Math.sin(Math.PI * clamp01(u)),
    aspect: [1, 1.6],
    color: ['core', 'primary', 'accent'],
    alphaOver: (u) => Math.min(clamp01(u / 0.16), clamp01((1 - u) / 0.4)),
    glow: 0.9,
    each: (q) => {
      q.size *= 0.74 + 0.26 * Math.sin(TAU * (q.r[2] + q.u * 1.7));
    },
  });

  fx.sound('shimmer', { volume: 0.35, pitch: 1.05 });
  fx.sound('rise', { at: 0.16, volume: 0.22, pitch: 0.9 });
}

export default defineEffect({
  id: 'ambient.sun-bloom-yard',
  title: 'Sun bloom fills a yard',
  category: 'ambient',
  kind: 'lightcast',
  objects: [],
  elemental: true,
  use: 'Play over an open yard or courtyard when the sun breaks through and its bloom, shafts and sunlit dust flood the ground.',
  find: {
    en: [
      'bright sun bloom fills yard',
      'sun bloom over a yard',
      'sunlight flooding a courtyard',
      'god rays in a yard',
      'sunburst over the ground',
      'golden dust in sunbeams',
      'bright sunshine fills the yard',
    ],
    zh: ['明亮阳光洒满院子', '阳光绽放庭院', '庭院光柱', '阳光填满院子', '金色尘埃在阳光中', '太阳花开'],
  },
  events: ['level.start', 'checkpoint', 'level.complete'],
  timing: 'once',
  duration: DURATION,
  extent: 2.45,
  extentMax: 3.25,
  center: [0, 0.55],
  params: {
    sunSize: { default: 0.62, min: 0.4, max: 0.85, about: 'Radius of the bright sun disc in world units.' },
    bloomReach: {
      default: 2,
      min: 1.35,
      max: 2.75,
      about: 'Reach of the bloom halo and star flare around the sun, in world units.',
    },
    beams: { default: 7, min: 4, max: 12, about: 'Number of sunlight shafts fanning down across the yard, rounded to a whole number.' },
    beamWidth: {
      default: 0.1,
      min: 0.05,
      max: 0.2,
      about: 'Half-angle width of each shaft in radians: thin separate rays at 0.05 and a broad wash at 0.2.',
    },
    spread: {
      default: 0.98,
      min: 0.55,
      max: 1.3,
      about: 'Half-angle of the fan of shafts in radians: a tight column at 0.55 and a wide fan across the yard at 1.3.',
    },
    reach: { default: 2.45, min: 1.75, max: 2.85, about: 'How far the shafts stretch down from the sun, in world units.' },
    yard: { default: 1.95, min: 1.25, max: 2.6, about: 'Half-width of the sunlight pool spreading over the yard ground, in world units.' },
    dapple: {
      default: 0.55,
      min: 0,
      max: 1,
      about: 'Strength of the dappled light patches across the pool, with 0 for a smooth even pool.',
    },
    motes: { default: 70, min: 10, max: 150, about: 'Number of sunlit dust motes drifting up through the light, rounded to a whole number.' },
    sweep: {
      default: 0.2,
      min: 0,
      max: 0.55,
      about: 'How far the fan of shafts swings across the yard during the bloom, in radians, with 0 for still shafts.',
    },
  },
  variants: {
    highNoon: {
      about: 'A wide white-hot noon burst with many thin shafts and a crisp dappled pool across the yard.',
      params: { sunSize: 0.74, bloomReach: 2.3, beams: 12, beamWidth: 0.06, spread: 1.24, dapple: 0.95, motes: 45 },
      colors: ['#fff6c4', '#ffd15a', '#ffa032', '#fffef0'],
      speed: 1.25,
    },
    amberEvening: {
      about: 'A broad amber low-sun flood with wide soft shafts, a large warm bloom and thick drifting motes.',
      params: { sunSize: 0.56, bloomReach: 2.4, beams: 7, beamWidth: 0.13, spread: 0.82, dapple: 0.55, motes: 130, sweep: 0.3 },
      colors: ['#ffb85c', '#e0682a', '#ffd98e', '#fff3d6'],
      speed: 0.8,
    },
    dustyAfternoon: {
      about: 'A hazy pale afternoon with just a few broad shafts, a small soft pool and many drifting dust motes.',
      params: { sunSize: 0.46, bloomReach: 1.7, beams: 4, beamWidth: 0.17, spread: 1.1, reach: 2, yard: 1.7, dapple: 0.35, motes: 150 },
      colors: ['#f3d9a4', '#b98a52', '#ffe9bd', '#fffaf0'],
      speed: 0.7,
      parts: { sun: { opacity: 0.6 } },
    },
    coolDawn: {
      about: 'A pale cool first light with slim blue-white shafts and a crisp bright pool, ready for a fresh morning scene.',
      params: { sunSize: 0.44, bloomReach: 1.9, beams: 7, beamWidth: 0.07, spread: 0.9, dapple: 0.8, motes: 90 },
      colors: ['#bfe4ff', '#6aa6e8', '#e8f6ff', '#ffffff'],
      speed: 0.85,
      parts: { rays: { opacity: 0.75 } },
    },
  },
  build(fx) {
    draw(fx, false);
  },
  reduced(fx) {
    draw(fx, true);
  },
});
