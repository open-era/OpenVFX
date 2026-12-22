import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glassDrips, glassFog } from '../../shapes/branching-glass-drips.ts';

type P = 'trails' | 'branching' | 'runSpeed' | 'trailWidth' | 'wiggle' | 'fog' | 'beads';

/** Glass pane: half width, height ratio and thickness, in units at intensity 1. */
const PANE_W = 1.6;
const PANE_RATIO = 0.76;
const PANE_H = PANE_W * PANE_RATIO;
const PANE_DEPTH = 0.10;

/** Rounded slab outline in [-1, 1] x [-0.76, 0.76], front face toward the viewer. */
const PANE_OUTLINE: readonly Vec2[] = [
  [-0.92, -0.76], [0.92, -0.76], [0.98, -0.74], [1, -0.68], [1, 0.68], [0.98, 0.74],
  [0.92, 0.76], [-0.92, 0.76], [-0.98, 0.74], [-1, 0.68], [-1, -0.68], [-0.98, -0.74],
];

/** Shared builder for the full and the reduced-motion play; calm slows the runs and thins the beads. */
function make(fx: Fx<P>, calm: boolean): void {
  const { trails, branching, runSpeed, trailWidth, wiggle, fog, beads } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const seed = fx.rand.range(1, 40);
  const front = PANE_W * k * PANE_DEPTH * 0.5;
  const zTrail = front + 0.12 * k;
  const fade = keys([0, 1], [0.76, 1], [0.92, 0], [1, 0]);
  const trailAlpha = keys([0, 1], [0.79, 1], [0.93, 0], [1, 0]);

  // 1. The pane itself: a solid glass slab with real thickness, and the thick condensation film on its face.
  fx.mesh({
    name: 'pane', geometry: { kind: 'extrude', outline: PANE_OUTLINE, depth: PANE_DEPTH, bevel: 0.015 },
    size: (u) => PANE_W * k * (flat ? fade(u) : 1),
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.35, emissive: 0.02, variation: 0, alpha: flat ? () => 1 : fade, fallback: 'none',
  });
  fx.volume({
    name: 'pane', material: 'water', fallback: glassFog,
    pos: [0, 0, front + 0.012 * k], size: [PANE_W * k / 0.94, PANE_H * k / 0.94],
    thickness: 0.16,
    density: flat ? 1 : 0.42 + 0.58 * fog,
    turbulence: (3.0 + 0.9 * fog) * (calm ? 0.85 : 1),
    flow: calm ? 0.12 : 0.24,
    color: 'core', color2: 'primary', color3: 'secondary',
    glow: soft ? 0.06 : 0,
    alpha: fade,
    p: { seed, density: fog, drift: calm ? 0.35 : 1, beads, thin: 1 },
  });

  // 2. Branching rivulets forking as they descend the glass, with a bead riding each tip.
  fx.shape(glassDrips, {
    name: 'rivulets',
    size: [
      (u) => PANE_W * k / 0.94 * (flat ? fade(u) : 1),
      (u) => PANE_H * k / 0.94 * (flat ? fade(u) : 1),
    ],
    pos: [0, 0, zTrail], facing: 'upright',
    color: 'core', color2: 'accent', color3: 'primary', glow: soft ? 0.6 : 0.10,
    alpha: flat ? () => 1 : trailAlpha,
    p: {
      seed, count: Math.round(trails), branching, speed: runSpeed * (calm ? 0.45 : 1),
      width: trailWidth, wiggle: wiggle * (calm ? 0.65 : 1),
    },
  });

  // 3. Condensation beads hanging just off the glass, spread through its depth.
  fx.field({
    name: 'beads', sprite: 'mote',
    count: Math.max(1, Math.round(85 * beads * fx.intensity * (calm ? 0.5 : 1))),
    emit: 1.6, life: [0.9, 1.6],
    from3d: { shape: 'box', w: 2.85 * k, h: 2.05 * k, d: 0.36 * k, at: [0, 0.02 * k, front + 0.13 * k] },
    speed: 0, gravity: 0.5, drag: 2.4, gravityZ: 0.12, dragZ: 2.4,
    flow: { strength: 0.05 * (calm ? 0.4 : 1), scale: 0.9, scroll: 0.3, z: 0.04 },
    size: [0.018, 0.040], sizeOver: keys([0, 0.5], [0.16, 1], [0.78, 0.85], [1, 0.2]),
    alphaOver: keys([0, 0], [0.16, 1], [0.7, 0.9], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: soft ? 0.85 : 0.1,
  });

  // 4. Heavy drops that detach from the bottom edge and fall away in front of the pane.
  fx.field({
    name: 'drips', sprite: 'mote',
    count: Math.max(1, Math.round(15 * fx.intensity * (calm ? 0.5 : 1))),
    at: 2.55, emit: 0.5, life: [0.3, 0.46],
    from3d: { shape: 'box', w: 2.7 * k, h: 0.05 * k, d: 0.22 * k, at: [0, -1.19 * k, front + 0.13 * k] },
    dir: -Math.PI / 2, spread: 0.35, speed: [0.15, 0.4],
    gravity: 3.4, drag: 0.6, gravityZ: 0.5, dragZ: 0.6,
    size: [0.02, 0.048], aspect: [1.1, 1.45], rot: 'velocity',
    sizeOver: keys([0, 0.7], [0.12, 1], [0.78, 0.85], [1, 0.35]),
    alphaOver: keys([0, 0], [0.1, 1], [0.7, 0.9], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: soft ? 0.85 : 0.1,
  });

  fx.sound('drip', { at: 0.8, volume: 0.32 });
  fx.sound('drip', { at: 2.05, volume: 0.26, pitch: 0.86 });
}

export default defineEffect({
  id: 'water.branching-glass-drips',
  title: 'Branching drips down fogged glass',
  category: 'water',
  use: 'Play over a cold window or frosted pane to show condensation gathering and branching rivulets running down the fogged glass.',
  find: {
    en: [
      'branching drips down fogged glass',
      'branching drips on fogged glass',
      'condensation trails forking down a window',
      'rivulets branching on fogged glass',
      'drips running and splitting down a misted pane',
      'branching window drips in fog',
      'forking condensation runs on cold glass',
    ],
    zh: ['雾玻璃上的分叉水滴', '雾气玻璃分叉流痕', '冷凝水沿雾面玻璃分叉流下', '窗玻璃雾气分叉水痕', '水汽玻璃上的分叉水珠'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: 4.0,
  center: [0, -0.25],
  extent: 1.7,
  elemental: true,
  kind: 'drops',
  objects: ['pane'],
  params: {
    trails: { default: 5, min: 3, max: 8, about: 'How many main drip trails start across the top of the glass; rounded to a whole number.' },
    branching: { default: 0.65, min: 0.2, max: 1.0, about: 'How far and thickly each trail forks into side branches as it descends.' },
    runSpeed: { default: 1, min: 0.6, max: 1.5, about: 'How quickly the rivulets run down the pane.' },
    trailWidth: { default: 1, min: 0.5, max: 1.5, about: 'Thickness of the wet trails and the beads at their tips.' },
    wiggle: { default: 1, min: 0.3, max: 1.6, about: 'How much each rivulet meanders from side to side as it descends.' },
    fog: { default: 0.7, min: 0.2, max: 1.0, about: 'Density of the cloudy condensation film on the glass.' },
    beads: { default: 1, min: 0.4, max: 1.6, about: 'How many glinting condensation beads speckle the fogged glass.' },
  },
  variants: {
    lightFrost: {
      about: 'A pale, thin mist where a few bright slim trails fork quickly and bead lightly down the glass.',
      colors: ['#6fd0f5', '#1e4a7a', '#e8fbff'],
      params: { trails: 4, branching: 0.9, runSpeed: 1.35, trailWidth: 0.65, wiggle: 1.25, fog: 0.4, beads: 0.7 },
    },
    warmSteam: {
      about: 'Dense warm amber fog with slow, fat branching runs and heavy beads.',
      colors: ['#ffb457', '#7a3a18', '#ffe6b8'],
      params: { trails: 6, branching: 0.75, runSpeed: 0.68, trailWidth: 1.45, wiggle: 0.65, fog: 0.95, beads: 1.5 },
    },
    stormBlue: {
      about: 'A cold storm-blue pane with many fast, wide-forking trails through thick fog.',
      colors: ['#7fb6ff', '#22337f', '#e6f3ff'],
      params: { trails: 8, branching: 1.0, runSpeed: 1.45, trailWidth: 1.05, wiggle: 1.5, fog: 0.9, beads: 0.8 },
    },
    quietBeads: {
      about: 'Sparse, slow, slim trickles thread a light mist while condensation beads bloom across the pane.',
      colors: ['#9ee8c4', '#2e6b57', '#ecfff5'],
      params: { trails: 3, branching: 0.3, runSpeed: 0.62, trailWidth: 0.55, wiggle: 0.4, fog: 0.5, beads: 1.6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
