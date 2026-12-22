import { defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Params = 'huts' | 'village' | 'inflate' | 'bubbles' | 'bubbleRise' | 'glints' | 'foamReach' | 'pop';

const DURATION = 3.5;
/** Seconds when the inflated village bursts away. */
const POP = 2.9;
/** Every mesh has shrunk to nothing by here, before the effect ends. */
const GONE = DURATION - 0.1;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Springy bubble swell: zero at g = 0, a small overshoot, settled to one at g = 1. */
const swell = (g: number): number => (g <= 0 ? 0 : g >= 1 ? 1 : 1 - Math.exp(-4.8 * g) * Math.cos(5.8 * g));

/** Swell from growAt over growDur seconds, hold, then burst away from POP to GONE. */
const lifeCurve = (t: number, growAt: number, growDur: number): number => {
  const grow = swell(clamp01((t - growAt) / growDur));
  if (t <= POP) return grow;
  const out = clamp01(1 - (t - POP) / Math.max(0.1, GONE - POP));
  return grow * out * out;
};

// Lathe solids stand on the floor: [radius, height] from the base up to the top.
/** Main onion-domed bubble dwelling. */
const MAIN_SOLID = {
  kind: 'lathe' as const, segments: 14,
  profile: [[0.62, 0], [0.86, 0.06], [0.98, 0.24], [0.96, 0.5], [0.84, 0.72], [0.62, 0.9], [0.34, 1.06], [0.12, 1.22], [0, 1.38]] as [number, number][],
};
/** Rounded mid-size bubble dome. */
const MID_SOLID = {
  kind: 'lathe' as const, segments: 12,
  profile: [[0.6, 0], [0.85, 0.07], [0.96, 0.28], [0.92, 0.52], [0.74, 0.74], [0.44, 0.9], [0, 1]] as [number, number][],
};
/** Small turret hut. */
const HUT_SOLID = {
  kind: 'lathe' as const, segments: 10,
  profile: [[0.54, 0], [0.78, 0.1], [0.82, 0.32], [0.68, 0.56], [0.4, 0.72], [0, 0.8]] as [number, number][],
};
/** Low coral plateau the dwellings rise from. */
const REEF_SOLID = {
  kind: 'lathe' as const, segments: 16,
  profile: [[1, 0], [0.96, 0.06], [0.78, 0.13], [0.42, 0.18], [0, 0.22]] as [number, number][],
};

function scene(fx: Fx<Params>, calm: boolean): void {
  const { huts, village, inflate, bubbles, bubbleRise, glints, foamReach, pop } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const motion = calm ? 0.35 : 1;
  const V = village * k;
  const infl = inflate * (calm ? 1.15 : 1);
  const sideTurn = fx.rand.range(-0.18, 0.18);
  const hutTurn = fx.rand.range(-0.18, 0.18);
  const reefTurn = fx.rand.range(0, TAU);
  const sway = fx.rand.range(-0.07, 0.07) * V;
  const hutCount = Math.max(2, Math.min(7, Math.round(huts * fx.intensity)));
  const shade = flat ? 0.1 : 0.22;
  const glowLight = flat ? 0.14 : 0.34;

  // The reef the village stands above: a low lathe plateau, faceted coral rocks and branching spires.
  fx.mesh({
    name: 'reef', geometry: REEF_SOLID,
    size: (u) => 1.25 * V * lifeCurve(u * DURATION, 0, 0.42),
    pos: [0, 0, 0], rot: 0, variation: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: shade,
    fallback: 'none',
  });
  fx.mesh({
    name: 'reef', geometry: 'chunks', count: Math.min(7, Math.round(5 * fx.intensity)),
    size: (u) => 0.17 * V * lifeCurve(u * DURATION, 0.05, 0.4),
    pos: [0, 0, 0], radius: 0.98 * V, rot: reefTurn, variation: 0.5,
    speed: 0, lift: 0, gravity: 0, spin: 0,
    color: 'primary', color2: 'accent', color3: 'core', rim: 0.5, emissive: shade + 0.04,
    fallback: 'none',
  });
  fx.mesh({
    name: 'reef', geometry: 'spikes', count: Math.min(14, Math.round(12 * fx.intensity)),
    size: (u) => 0.44 * V * lifeCurve(u * DURATION, 0.03, 0.44),
    pos: [0, 0, 0.08 * V], radius: 1.08 * V, rot: reefTurn, variation: 0.55,
    color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.55, emissive: shade,
    fallback: 'none',
  });

  // The bubble dwellings: they swell out of the reef and float up to their resting height, then pop.
  const mainAt = 0.22;
  const mainDur = DURATION - mainAt;
  fx.mesh({
    name: 'dwellings', geometry: MAIN_SOLID, at: mainAt, dur: mainDur,
    size: (u) => 0.72 * V * lifeCurve(mainAt + u * mainDur, mainAt, infl),
    pos: (u) => {
      const g = ease.outCubic(clamp01((mainAt + u * mainDur - mainAt) / infl));
      return [sway, -0.04 * V, (0.36 + 0.3 * g) * V];
    },
    rot: 0, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.78, emissive: glowLight,
    fallback: 'none',
  });
  const midAt = 0.34;
  const midDur = DURATION - midAt;
  fx.mesh({
    name: 'dwellings', geometry: MID_SOLID, count: 2, at: midAt, dur: midDur,
    size: (u) => 0.52 * V * lifeCurve(midAt + u * midDur, midAt, infl),
    pos: (u) => {
      const g = ease.outCubic(clamp01((midAt + u * midDur - midAt) / infl));
      return [0, 0.08 * V, (0.28 + 0.18 * g) * V];
    },
    radius: 1.08 * V, rot: sideTurn, variation: 0.18,
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.7, emissive: glowLight,
    fallback: 'none',
  });
  const hutAt = 0.46;
  const hutDur = DURATION - hutAt;
  fx.mesh({
    name: 'dwellings', geometry: HUT_SOLID, count: hutCount, at: hutAt, dur: hutDur,
    size: (u) => 0.38 * V * lifeCurve(hutAt + u * hutDur, hutAt, infl),
    pos: (u) => {
      const g = ease.outCubic(clamp01((hutAt + u * hutDur - hutAt) / infl));
      return [0, 0, (0.25 + 0.11 * g) * V];
    },
    radius: 1.28 * V, rot: hutTurn, variation: 0.3,
    color: 'core', color2: 'secondary', color3: 'primary', rim: 0.68, emissive: glowLight - 0.06,
    fallback: 'none',
  });

  // Warm lit windows inside the dwellings.
  fx.sprites({
    name: 'windows', sprite: 'flare', at: 0.62, emit: 0.6,
    count: Math.min(16, Math.round((5 + hutCount) * fx.intensity)),
    life: [1.2, 1.7],
    from: { shape: 'box', w: 1.5 * V, h: 0.5 * V, at: [0, 0.8 * V] },
    depth: 0.9 * V, depthOffset: (p) => (p.r[3] - 0.5) * 0.8 * V * p.u,
    speed: [0, 0.06 * k], gravity: 0, drag: 1.4,
    wobble: { amp: 0.025 * V * motion, freq: 2.2 }, spin: [-0.6, 0.6],
    size: [0.05 * k, 0.1 * k], sizeOver: keys([0, 0.4], [0.2, 1.15], [0.75, 1], [1, 0.3]),
    alphaOver: keys([0, 0], [0.14, 1], [0.7, 0.95], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.85,
  });

  // A stream of bubbles rising in the water column over the reef.
  fx.field({
    name: 'bubbles', sprite: 'mote', at: 0.08, emit: 1.62,
    count: Math.min(360, Math.round(bubbles * fx.intensity)),
    life: [0.95, 1.6],
    from3d: { shape: 'box', w: 1.9 * V, h: 0.5 * V, d: 1.6 * V, at: [0, 0.2 * V, 0] },
    dir: Math.PI / 2, spread: 1.1,
    speed: [0.3 * bubbleRise * k, 0.85 * bubbleRise * k],
    gravity: -0.6 * bubbleRise * motion * k, drag: 0.55,
    flow: { strength: 0.12 * motion, z: 0.22 * motion, scale: 0.6, scroll: 0.8 },
    size: [0.045 * k, 0.11 * k], sizeOver: keys([0, 0.3], [0.22, 1], [0.8, 0.95], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.72, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.7,
  });

  // Glints twinkling around the dome walls.
  if (glints > 0) {
    fx.sprites({
      name: 'sparkles', sprite: 'flare', at: 0.5, emit: 0.55 * motion + 0.35,
      count: Math.round(glints * fx.intensity),
      life: [0.45, 0.8],
      from: { shape: 'box', w: 1.55 * V, h: 0.8 * V, at: [0, 0.82 * V] },
      depth: 0.9 * V, depthOffset: (p) => (p.r[3] - 0.5) * 0.9 * V * p.u,
      dir: Math.PI / 2, spread: 1.4, speed: [0.08 * k, 0.34 * k],
      gravity: -0.22 * motion * k, drag: 0.9,
      wobble: { amp: 0.04 * V * motion, freq: 2.8 }, spin: [-1.2, 1.2],
      size: [0.05 * k, 0.105 * k], sizeOver: keys([0, 0.35], [0.25, 1], [1, 0.2]),
      alphaOver: keys([0, 0], [0.16, 1], [0.6, 0.9], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.9,
    });
  }

  // Foam on the floor: a soft pool of light under the reef, a ring pushed out as the village inflates,
  // and a second ripple when it bursts.
  fx.shape(disc, {
    name: 'foam', space: 'ground', pos: [0, 0, 0], dur: DURATION,
    size: (u) => foamReach * k * keys([0, 0.25], [0.18, 0.86], [0.55, 1], [0.9, 0.94], [1, 0.6])(u),
    alpha: keys([0, 0], [0.12, 0.8], [0.86, 0.68], [0.97, 0]),
    color: 'secondary', color2: 'primary',
    p: { hole: -0.1, radius: 0.86, bloom: 1 },
  });
  fx.shape(ring, {
    name: 'foam', space: 'ground', pos: [0, 0, 0.01], at: 0.16, dur: 1.6,
    size: foamReach * k,
    color: 'primary', color2: 'accent', alpha: (u) => (1 - u) * (1 - u), glow: 0.5,
    p: { radius: ramp(0.2, 0.98, ease.outCubic), width: ramp(0.14, 0.015, ease.out), bloom: 0.8 },
  });
  fx.shape(ring, {
    name: 'foam', space: 'ground', pos: [0, 0, 0.01], at: POP, dur: GONE + 0.03 - POP,
    size: foamReach * k * 1.02,
    color: 'accent', color2: 'secondary', alpha: (u) => 1 - u, glow: 0.4,
    p: { radius: ramp(0.16, 0.95, ease.out), width: ramp(0.1, 0.012, ease.out), bloom: 0.7 },
  });

  // The village bursts into drifting froth.
  if (pop > 0) {
    fx.sprites({
      name: 'burst', sprite: 'mote', at: POP - 0.2, emit: 0.26,
      count: Math.round(pop * fx.intensity),
      life: [0.26, 0.5],
      from: { shape: 'box', w: 1.6 * V, h: 0.8 * V, at: [0, 0.95 * V] },
      depth: 1.0 * V, depthOffset: (p) => (p.r[3] - 0.5) * 1.0 * V * p.u,
      speed: [0.45 * k, 1.25 * k], gravity: 2.4 * motion, drag: 1.5,
      size: [0.05 * k, 0.1 * k], sizeOver: keys([0, 0.5], [0.25, 1], [1, 0.3]),
      alphaOver: keys([0, 0], [0.1, 1], [0.6, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.85,
    });
  }

  // A soft warm light from the lit dwellings on the reef and water around it.
  fx.light({
    name: 'windows', at: 0.5, dur: GONE - 0.4, color: 'accent', radius: 2.2 * V,
    intensity: keys([0, 0], [0.22, 1], [0.8, 0.9], [1, 0]),
    pos: [0, 0.95 * V],
  });

  fx.sound('bubble', { at: 0.12, volume: 0.26, pitch: 0.86 });
  fx.sound('rise', { at: 0.3, volume: 0.2, pitch: 0.92 });
  fx.sound('sparkle', { at: 0.95, volume: 0.16, pitch: 1.05 });
  fx.sound('pop', { at: POP - 0.06, volume: 0.3, pitch: 0.92 });
}

export default defineEffect({
  id: 'water.inflating-bubble-village',
  title: 'Inflating bubble village',
  category: 'water',
  use: 'Play above a coral reef or underwater floor as a cluster of bubbles swells into small domed dwellings, glows and bursts into froth.',
  find: {
    en: ['inflating bubble village above reef', 'bubbles swelling into tiny houses over coral', 'bubble dwellings rising from a reef', 'underwater bubble village inflating', 'soap bubble houses over coral'],
    zh: ['珊瑚礁上的气泡村', '气泡膨胀成小屋', '海底气泡村庄', '礁石上空的气泡屋', '泡泡村庄鼓起'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  center: [0, 0.78],
  extentMax: 2.6,
  kind: 'bubbles',
  objects: ['reef'],
  elemental: true,
  params: {
    huts: { default: 4, min: 2, max: 6, about: 'Number of small bubble huts around the main dome.' },
    village: { default: 1, min: 0.7, max: 1.35, about: 'Size of the dwelling cluster and how high it floats.' },
    inflate: { default: 0.85, min: 0.45, max: 1.35, about: 'Seconds each dwelling takes to swell to full size.' },
    bubbles: { default: 190, min: 60, max: 350, about: 'Number of bubbles rising in the water column.' },
    bubbleRise: { default: 0.9, min: 0.45, max: 1.5, about: 'Buoyancy and rise speed of the bubble stream.' },
    glints: { default: 18, min: 0, max: 36, about: 'Number of glints twinkling around the domes; 0 for none.' },
    foamReach: { default: 1.3, min: 0.8, max: 1.9, about: 'Reach of the foam pool and ring on the floor.' },
    pop: { default: 24, min: 0, max: 42, about: 'Froth particles thrown off when the village bursts; 0 for none.' },
  },
  variants: {
    coralTown: {
      about: 'A fuller warm coral-toned village of extra huts that swells wide over the reef.',
      colors: ['#ff8a5c', '#ffc27a', '#fff1c2', '#ffffff'],
      params: { huts: 6, village: 1.15, bubbleRise: 0.85, pop: 30, inflate: 0.8 },
    },
    calmSpring: {
      about: 'A small slow village with few bubbles and many glints, for a quiet scene or backdrop.',
      params: { huts: 3, village: 0.8, inflate: 1.2, bubbles: 80, bubbleRise: 0.55, glints: 30, foamReach: 1.0, pop: 12 },
      speed: 0.9,
    },
    bubbleStorm: {
      about: 'A fast dense eruption of bubbles that bursts early and hard.',
      params: { huts: 5, village: 1.2, inflate: 0.48, bubbles: 350, bubbleRise: 1.4, glints: 26, foamReach: 1.75, pop: 40 },
    },
    lanternNight: {
      about: 'A deep violet and gold night look with glowing windows and slow drifting glints.',
      colors: ['#8a6bff', '#ffcf5c', '#4be0ff', '#fff6d8'],
      params: { glints: 34, inflate: 1.05, bubbles: 140, bubbleRise: 0.7, pop: 18 },
    },
  },
  build(fx) {
    scene(fx, false);
  },
  reduced(fx) {
    scene(fx, true);
  },
});
