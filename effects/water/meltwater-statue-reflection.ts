import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { meltFloe, meltPool, meltRipple, meltRock, statueFigure, statueMirror } from '../../shapes/meltwater-statue-reflection.ts';

type Params = 'radius' | 'waves' | 'chop' | 'depth' | 'slice' | 'rings' | 'reach' | 'motion' | 'width' | 'glints' | 'drips' | 'ice';

const PERIOD = 4;
const TAU = Math.PI * 2;
// Ground-quad layout shared with the shapes: centre and half-size in scene radii R.
const GROUND = { cx: 0, cy: -0.66, hx: 0.98, hy: 0.95 } as const;
const STATUE = { cy: 0.84, hx: 0.62, hy: 0.86 } as const;

function pond(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const R = p.radius * Math.sqrt(fx.intensity);
  const motion = p.motion * (calm ? 0.28 : 1);
  const seedA = fx.rand.range(0, TAU);
  const seedB = fx.rand.range(0, TAU);
  const rockTurn = fx.rand.range(0, TAU);
  const iceTurn = fx.rand.range(0, TAU);
  const close = { size: (u: number) => Math.pow(Math.max(0, 1 - u * 1.15), 1.5) };

  // The cold meltwater pool lies flat on the floor, with the statue standing upright at its far edge.
  const poolFrame = {
    space: 'ground' as const, dur: PERIOD, pos: [GROUND.cx * R, GROUND.cy * R] as const,
    size: [GROUND.hx * R, GROUND.hy * R] as const, close,
  };
  fx.shape(meltPool, {
    ...poolFrame, name: 'water', glow: 0,
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { waves: p.waves, motion, phase: seedA },
  });
  // The statue's inverted mirror, bent and cut into bands by the running meltwater waves.
  fx.shape(statueMirror, {
    ...poolFrame, name: 'reflection', glow: 0.2,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: {
      depth: p.depth, waves: p.waves, chop: p.chop * (calm ? 0.32 : 1),
      slice: p.slice * (calm ? 0.45 : 1), motion, phase: seedB,
    },
  });
  // Broken ripple rings spreading outward from the foot of the plinth.
  fx.shape(meltRipple, {
    ...poolFrame, name: 'ripples', glow: 0.25,
    color: 'core', color2: 'accent', color3: 'primary',
    p: {
      rings: Math.max(1, Math.round(p.rings)), reach: p.reach, width: p.width,
      arcs: 5, wobble: 0.016 + 0.18 * p.chop, phase: seedB, motion, waves: p.waves,
    },
  });

  // Solid stones that make the plinth, and drifting ice floes floating on the meltwater.
  const ending = { dur: PERIOD, close };
  fx.mesh({
    ...ending, name: 'statue', geometry: 'chunks', count: 3, radius: 0.07 * R,
    pos: [0, 0.01 * R, 0.16 * R], size: 0.42 * R, variation: 0.28,
    speed: 0, lift: 0, gravity: 0, spin: 0, tilt: 0.05, rot: rockTurn,
    color: 'secondary', color2: 'primary', color3: 'core', rim: 0.3, emissive: 0.04,
    fallback: {
      shape: meltRock,
      spec: {
        name: 'statue', space: 'ground', pos: [0, 0.16 * R], size: [0.46 * R, 0.22 * R], close,
        color: 'secondary', color2: 'primary', color3: 'core', p: { seed: rockTurn },
      },
    },
  });
  const floes = Math.max(1, Math.round(p.ice));
  fx.mesh({
    ...ending, name: 'ice', geometry: 'chunks', count: floes, radius: 0.60 * R,
    pos: [0, -0.58 * R, 0.036 * R], size: 0.085 * R, variation: 0.36,
    speed: 0, lift: 0, gravity: 0, spin: 0, tilt: 0.08, rot: iceTurn,
    color: 'primary', color2: 'core', color3: 'secondary', rim: 0.45, emissive: 0.08,
    fallback: {
      shape: meltFloe,
      spec: {
        name: 'ice', space: 'ground', pos: [0, -0.58 * R], size: [0.78 * R, 0.78 * R], close,
        color: 'primary', color2: 'core', color3: 'secondary', p: { count: floes, turn: iceTurn, seed: seedB },
      },
    },
  });

  // The robed statue itself stands upright above the waterline (organic subject kept as a drawing).
  fx.shape(statueFigure, {
    ...ending, name: 'statue', pos: [0, STATUE.cy * R], size: [STATUE.hx * R, STATUE.hy * R],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.04,
    p: { seed: seedA },
  });

  // Ice-cold sparkles popping above the meltwater surface.
  fx.field({
    name: 'glints', space: 'ground', sprite: 'spark',
    rate: p.glints * fx.intensity * (calm ? 0.6 : 1),
    life: [0.5, 1],
    from3d: { shape: 'box', w: 1.30 * R, h: 1.10 * R, d: 0.035 * R, at: [0, -0.66 * R, 0.035 * R] },
    tilt: Math.PI / 2, spread: 0.45, speed: [0.35 * R, 0.9 * R],
    gravityZ: -3.0 * R, dragZ: 0.8,
    size: [0.026 * R, 0.055 * R], sizeOver: (u: number) => 1 - 0.55 * u,
    aspect: [1.3, 2.3],
    alphaOver: keys([0, 0], [0.12, 1], [0.68, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.9,
    close: { size: (u: number) => Math.max(0, 1 - u * 1.6) },
  });
  // Meltwater drops falling from the icicles under the statue's hand into the pool.
  fx.field({
    name: 'drips', space: 'ground', sprite: 'mote',
    rate: p.drips * fx.intensity,
    life: [0.25, 0.5],
    from3d: { shape: 'box', w: 0.045 * R, h: 0.035 * R, d: 0.02 * R, at: [0.385 * R, -0.06 * R, 0.66 * R] },
    tilt: Math.PI / 2, spread: 0.2, speed: [0, 0.08 * R],
    gravityZ: -7.5 * R, dragZ: 0.15,
    size: [0.024 * R, 0.04 * R], sizeOver: (u: number) => 1 - 0.2 * u,
    aspect: [1.5, 2.4],
    alphaOver: keys([0, 0], [0.08, 1], [0.82, 1], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.55,
    close: { size: (u: number) => Math.max(0, 1 - u * 1.7) },
  });

  fx.sound('water', { loop: true, volume: 0.18 });
  fx.sound('drip', { at: 0.9, volume: 0.12, pitch: 1.1 });
  fx.sound('drip', { at: 2.6, volume: 0.1, pitch: 0.92 });
}

export default defineEffect({
  id: 'water.meltwater-statue-reflection',
  title: 'Statue reflection in meltwater',
  category: 'water',
  use: 'Place at the waterline of a cold meltwater pool for a standing stone statue whose mirrored silhouette bends and breaks in the ripples.',
  find: {
    en: ['statue reflection rippling in meltwater', 'rippling statue reflection', 'stone statue mirrored in cold water', 'meltwater pool statue mirror', 'upside down statue in ripples'],
    zh: ['融水中的雕像倒影', '雕像倒影水波', '冰水涟漪雕像', '融雪水池倒影', '石像水中倒影'],
  },
  events: ['weather.rain'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0,
  release: 0.6,
  extent: 3.6,
  extentMax: 4.6,
  elemental: true,
  kind: 'reflect',
  objects: ['statue'],
  params: {
    radius: { default: 2.2, min: 1.5, max: 2.8, about: 'Half-size of the meltwater scene in units; the statue height follows it.' },
    waves: { default: 5, min: 2, max: 9, about: 'Number of meltwater wave bands running through the reflection.' },
    chop: { default: 0.07, min: 0.02, max: 0.12, about: 'Sideways slip of the reflected statue at each wave crest.' },
    depth: { default: 0.78, min: 0.5, max: 0.98, about: 'Length of the inverted reflection as a share of the statue height.' },
    slice: { default: 0.5, min: 0.15, max: 0.95, about: 'How strongly the wave troughs slice the reflection into broken bands.' },
    rings: { default: 3, min: 1, max: 4, about: 'Number of concentric ripple rings spreading from the plinth.' },
    reach: { default: 0.82, min: 0.5, max: 0.9, about: 'How far the ripple rings travel across the pool in scene radii.' },
    motion: { default: 1, min: 0.35, max: 1.8, about: 'How far the meltwater wave fronts swing each loop.' },
    width: { default: 0.019, min: 0.013, max: 0.032, about: 'Thickness of the ripple crest lines.' },
    glints: { default: 16, min: 6, max: 32, about: 'Cold sparkles popping above the pool per second.' },
    drips: { default: 3, min: 0, max: 8, about: 'Meltwater drops falling from the icicles per second; 0 for none.' },
    ice: { default: 4, min: 2, max: 6, about: 'Number of ice floes drifting on the meltwater.' },
  },
  variants: {
    stillTarn: {
      about: 'A near-still cold pool where the statue mirror stays almost whole between faint, slow ripples.',
      speed: 0.6,
      colors: ['#a8c4cf', '#2f5368', '#e7f6fb', '#fffdf3'],
      params: { waves: 3, chop: 0.024, slice: 0.18, rings: 1, reach: 0.62, motion: 0.45, glints: 6, drips: 1, ice: 2 },
    },
    thawFlood: {
      about: 'Rushing snowmelt shreds the reflection into fast ragged bands with many drifting floes.',
      speed: 1.35,
      colors: ['#58c7dc', '#1b3f57', '#c9f2ff', '#ffffff'],
      params: { waves: 8, chop: 0.11, slice: 0.88, rings: 4, reach: 0.9, motion: 1.7, width: 0.026, glints: 28, drips: 7, ice: 5 },
    },
    mirrorOnly: {
      about: 'Only the rippling reflection, meltwater and ice for a scene that already places its own statue.',
      parts: { statue: { off: true } },
      params: { drips: 0, slice: 0.42, rings: 3, glints: 12 },
    },
    silverWinter: {
      about: 'A pale silver-blue winter noon with bigger ice blocks and a sharp, narrow mirror image.',
      colors: ['#b9c7e8', '#3a4a74', '#eef6ff', '#ffffff'],
      params: { depth: 0.94, chop: 0.045, slice: 0.35, ice: 6, reach: 0.76, width: 0.015 },
    },
  },
  build(fx) { pond(fx, false); },
  reduced(fx) { pond(fx, true); },
});
