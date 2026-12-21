import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { crystalFacet, tideCrest, tidePool } from '../../shapes/crystal-tide-growth.ts';

type Params =
  | 'crystals'
  | 'crystalHeight'
  | 'spread'
  | 'lean'
  | 'waterRadius'
  | 'rise'
  | 'fillTime'
  | 'wave'
  | 'bubbles'
  | 'glints';

/** Total play length: the tide climbs, the crystals grow with it, then both settle out. */
const DURATION = 3;
/** Share of the play where everything draws in before the exit. */
const EXIT_START = 0.8;
const EXIT_END = 0.95;

interface Crystal {
  ang: number;
  dist: number;
  height: number;
  delay: number;
  leanAmount: number;
  twist: number;
}

function buildFx(fx: Fx<Params>): void {
  const { crystals, crystalHeight, spread, lean, waterRadius, rise, fillTime, wave, bubbles, glints } =
    fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced === true;
  const flat = fx.look.solid > 0;
  const seed = fx.rand.angle();
  const spin = fx.rand.range(0.8, 1.25);

  // The climbing waterline: 0 at the start, 1 once the tide stands at its highest. Everything else follows it.
  const climb = (u: number): number => ease.smooth(clamp01(u / fillTime));
  const level = (u: number): number => rise * climb(u);
  const phase = (u: number): number => seed + u * (calm ? 3.4 : 9.6) * spin;
  const waveAmp = wave * (calm ? 0.35 : 1);
  // Flat themes have no soft edge to hide a busy shoreline, so the rings stay rounder there.
  const shapeChop = waveAmp * (flat ? 0.4 : 1);
  const leave = (u: number): number => ease.in(clamp01((u - EXIT_START) / (EXIT_END - EXIT_START)));
  const remain = (u: number): number => 1 - leave(u);
  const reach = (u: number): number => waterRadius * k * (0.1 + 0.9 * level(u)) * remain(u);

  // 1. Rising water: a pool spreading over the floor, with two foam rings running just ahead of and behind the edge.
  fx.shape(tidePool, {
    name: 'water',
    space: 'ground',
    dur: DURATION,
    size: (u: number) => reach(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.12,
    p: { phase, chop: shapeChop, level: (u: number) => level(u) / Math.max(rise, 0.001) },
  });
  fx.shape(tideCrest, {
    name: 'water',
    space: 'ground',
    dur: DURATION,
    size: (u: number) => reach(u) * 1.06,
    color: 'core',
    color2: 'primary',
    glow: 0.18,
    p: { phase: (u: number) => phase(u) + 1.3, chop: shapeChop, radius: (u: number) => 0.36 + 0.48 * climb(u) },
  });
  fx.shape(tideCrest, {
    name: 'water',
    space: 'ground',
    dur: DURATION,
    size: (u: number) => reach(u) * 0.92,
    color: 'secondary',
    color2: 'core',
    glow: 0.14,
    p: { phase: (u: number) => phase(u) - 2.1, chop: shapeChop, radius: (u: number) => 0.18 + 0.42 * climb(u) },
  });

  // 2. Crystals: a tall central spire and a staggered ring around it, each spike growing as the water reaches it.
  const count = Math.max(3, Math.round(crystals));
  const list: Crystal[] = [];
  const heroAng = fx.rand.angle();
  list.push({
    ang: heroAng,
    dist: 0,
    height: crystalHeight * k,
    delay: 0.03,
    leanAmount: 0.02 + 0.04 * fx.rand.next(),
    twist: fx.rand.range(0.4, 2.2),
  });
  const ringN = count - 1;
  for (let i = 0; i < ringN; i++) {
    const ang = heroAng + TAU * i / ringN + fx.rand.range(-0.18, 0.18);
    const dist = spread * k * (0.82 + 0.34 * fx.rand.next());
    const ratio = 0.42 + 0.3 * fx.rand.next() + 0.1 * Math.sin(TAU * i / Math.max(1, ringN));
    list.push({
      ang,
      dist,
      height: crystalHeight * k * Math.min(0.82, ratio),
      delay: 0.1 + 0.34 * (i / Math.max(1, ringN - 1)) + 0.05 * fx.rand.next(),
      leanAmount: lean * (0.72 + 0.5 * fx.rand.next()),
      twist: fx.rand.range(0.4, 2.2),
    });
  }

  for (const c of list) {
    const { ang, dist } = c;
    const grow = (u: number): number => {
      const w = climb(u);
      const g = ease.outCubic(clamp01((w - c.delay) / (1 - c.delay)));
      return g * remain(u) * (0.75 + 0.25 * remain(u));
    };
    const tiltAt = (u: number): number => c.leanAmount * Math.min(1, grow(u) * 1.15);
    const heightAt = (u: number): number => c.height * grow(u);
    const x = Math.cos(ang) * dist;
    const away = Math.sin(ang) * dist;
    const shine = (u: number): number => -1.35 + 2.7 * ease.smooth(clamp01((climb(u) - c.delay) / (1 - c.delay)));
    fx.mesh({
      name: 'crystals',
      geometry: 'spikes',
      dur: DURATION,
      count: 1,
      variation: 0.06,
      pos: [x, away, 0],
      rot: ang,
      tilt: tiltAt,
      size: heightAt,
      color: 'accent',
      color2: 'secondary',
      color3: 'core',
      emissive: flat ? 0.1 : 0.17,
      rim: 0.85,
      erode: leave,
      fallback: {
        shape: crystalFacet,
        spec: {
          name: 'crystals',
          dur: DURATION,
          pos: (u: number): [number, number] => [x, away * 0.42 + heightAt(u) * 0.5],
          size: [(u: number) => 0.3 * heightAt(u), (u: number) => 0.5 * heightAt(u)],
          rot: (u: number) => -tiltAt(u) * Math.cos(ang),
          color: 'accent',
          color2: 'secondary',
          color3: 'core',
          glow: 0.08,
          p: { shine, twist: c.twist },
        },
      },
    });
  }

  // 3. Bubbles breaking up through the rising water around the crystal roots (3D volume spread).
  const bubbleCount = Math.max(4, Math.round(bubbles * fx.intensity));
  const poolW = 1.7 * waterRadius * k;
  fx.field({
    name: 'bubbles',
    sprite: 'mote',
    dur: DURATION,
    count: bubbleCount,
    emit: 1.6,
    life: [0.5, 0.9],
    from3d: { shape: 'box', at: [0, 0.06 * k, 0], w: poolW, h: 0.12 * k, d: poolW },
    from: { shape: 'disc', r: 0.85 * waterRadius * k },
    dir: Math.PI / 2,
    spread: 1.25,
    tilt: 0.22,
    speed: [0.4 * k, 1.15 * k],
    gravity: -0.7,
    gravityZ: -0.14,
    drag: 1.1,
    dragZ: 1.1,
    size: [0.048 * k, 0.11 * k],
    sizeOver: keys([0, 0.1], [0.16, 1], [0.74, 0.92], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.76, 0.92], [1, 0]),
    color: ['secondary', 'primary', 'core'],
    glow: 0.5,
    flow: { strength: calm ? 0.02 : 0.08, z: calm ? 0.02 : 0.16, scale: 0.65, scroll: calm ? 0.2 : 1.3 },
  });

  // 4. Glints: wet crystal facets catching the light as the water climbs up them.
  const glintCount = Math.max(4, Math.round(glints * fx.intensity));
  fx.field({
    name: 'glints',
    sprite: 'flare',
    at: 0.25,
    dur: DURATION,
    count: glintCount,
    emit: 1.6,
    life: [0.22, 0.48],
    from3d: { shape: 'sphere', at: [0, 0.72 * k, 0], r: 0.62 * k * Math.min(1.15, crystalHeight / 1.55) },
    from: { shape: 'ring', r: 0.55 * k },
    speed: [0.04 * k, 0.24 * k],
    gravity: -0.06,
    drag: 1.5,
    size: [0.04 * k, 0.095 * k],
    sizeOver: keys([0, 0], [0.25, 1], [0.7, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 1], [0.78, 0.9], [1, 0]),
    color: ['accent', 'core', 'primary'],
    glow: 0.85,
  });

  fx.sound('rise', { at: 0.06, pitch: 0.86, volume: 0.34 });
  fx.sound('water', { at: 0.3, pitch: 0.92, volume: 0.3 });
  fx.sound('sparkle', { at: 1.35, pitch: 1.12, volume: 0.32 });
}

export default defineEffect({
  id: 'water.crystal-tide-growth',
  title: 'Crystals growing with rising water',
  category: 'water',
  use: 'Play on a flooded floor when the tide climbs around a crystal cluster and its spikes grow taller with the waterline.',
  find: {
    en: ['crystals growing with rising water', 'crystal growth in rising water', 'crystals sprouting as water rises', 'rising tide growing crystal spikes', 'waterline climbing crystal cluster'],
    zh: ['水晶随水位上升生长', '涨水中结晶生长', '水位上涨水晶生长', '晶体涨潮生长'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  extentMax: 2.45,
  center: [0, 0.45],
  kind: 'growth',
  objects: [],
  params: {
    crystals: { default: 7, min: 4, max: 10, about: 'Total crystal spikes, the central spire plus the ring around it.' },
    crystalHeight: { default: 1.55, min: 0.85, max: 2.05, about: 'Height of the central crystal spire in effect units.' },
    spread: { default: 0.62, min: 0.3, max: 0.95, about: 'Radius of the ring of crystals on the floor.' },
    lean: { default: 0.24, min: 0.04, max: 0.42, about: 'Radians the outer crystals lean outward as they grow.' },
    waterRadius: { default: 1.55, min: 1.0, max: 2.15, about: 'Radius of the pool when the water stands at its highest.' },
    rise: { default: 0.92, min: 0.4, max: 1, about: 'How high the waterline climbs toward the pool edge.' },
    fillTime: { default: 0.76, min: 0.5, max: 0.92, about: 'Share of the play the water takes to climb to its highest.' },
    wave: { default: 0.12, min: 0.03, max: 0.24, about: 'Chop of the surface ripples and foam rings.' },
    bubbles: { default: 46, min: 12, max: 72, about: 'Number of bubbles rising through the water.' },
    glints: { default: 20, min: 4, max: 30, about: 'Number of glints twinkling on the growing crystals.' },
  },
  variants: {
    frost: {
      about: 'Pale icy crystals rising from a slow, shallow pool that barely ripples.',
      colors: ['#cfefff', '#4f7fa8', '#9fe6ff', '#f6fdff'],
      speed: 0.88,
      params: { wave: 0.05, rise: 0.6, fillTime: 0.86, crystalHeight: 1.72, spread: 0.68, glints: 18 },
    },
    surge: {
      about: 'A fast flood surges high around a thick, tall cluster of crystals.',
      speed: 1.25,
      params: { crystals: 9, crystalHeight: 1.95, spread: 0.84, rise: 1, fillTime: 0.55, wave: 0.2, bubbles: 52, glints: 20, lean: 0.32 },
    },
    mini: {
      about: 'A small quick sprouting in a shallow puddle for a little patch of floor.',
      scale: 0.72,
      speed: 1.1,
      params: { crystals: 5, crystalHeight: 1.05, spread: 0.42, waterRadius: 1.15, rise: 0.78, fillTime: 0.62, wave: 0.08, bubbles: 18, glints: 8 },
    },
    treasure: {
      about: 'Warm golden crystals in dark water with a busy sparkling surface.',
      colors: ['#ffe9b0', '#a86a2f', '#ffd25e', '#fff8e0'],
      params: { crystals: 8, crystalHeight: 1.7, spread: 0.74, wave: 0.16, glints: 26, bubbles: 30 },
    },
  },
  build(fx) {
    buildFx(fx);
  },
  reduced(fx) {
    buildFx(fx);
  },
});
