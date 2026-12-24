import { clamp01, defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { braidShade } from '../../shapes/ambient-four-strand-chevron-braid.ts';

type Params =
  | 'length'
  | 'spread'
  | 'strandWidth'
  | 'chevrons'
  | 'flow'
  | 'depth'
  | 'drape'
  | 'hover'
  | 'glints';

/** The four strands in order round the weave: a quarter turn apart in the vertical and depth waves. */
const STRAND_ROLES: readonly Role[] = ['primary', 'accent', 'secondary', 'core'];

/** A triangle wave in -1..1: straight slopes and sharp V apexes, the chevron zigzag of each strand. */
const tri = (a: number): number => (2 / Math.PI) * Math.asin(Math.sin(a));

/** Both versions share one builder; in `calm` (reduced motion) the weave holds still and only breathes gently. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { length, spread, strandWidth, chevrons, flow, depth, drape, hover, glints } = fx.p;
  const k = Math.pow(fx.intensity, 0.25);
  const n = Math.max(1, Math.round(chevrons));
  const cycles = calm ? 0 : Math.max(0, Math.round(flow));
  const motion = calm ? 0.28 : 1;
  const width = strandWidth * k;
  const amp = spread * Math.pow(fx.intensity, 0.15);

  // Seed picks the starting turn of the weave, the phase of the depth sway and the float's beat.
  const phase0 = fx.rand.range(0, TAU);
  const phaseZ = fx.rand.range(-0.65, 0.65);
  const phaseY = fx.rand.range(0, TAU);

  // One strand through space. Its vertical and depth offsets are the same triangle wave a quarter turn apart, so
  // neighbouring strands cross one in front and one behind; the whole weave plane twists a little along the braid.
  const strandPoint = (i: number, s: number, u: number): Vec3 => {
    const theta = TAU * (n * s - cycles * u) + phase0 + i * Math.PI / 2;
    const yw = amp * tri(theta);
    const zw = depth * tri(theta + Math.PI / 2);
    const twist = 0.22 * (s - 0.5) + 0.05 * Math.sin(TAU * (s - 0.5) + phaseZ);
    const ct = Math.cos(twist);
    const st = Math.sin(twist);
    const yLocal = yw * ct - zw * st;
    const zLocal = yw * st + zw * ct;
    // The braid bows gently in the middle and snakes through depth; it floats with a slow breath.
    const sag = -0.16 * drape * Math.sin(Math.PI * s);
    const bob = 0.05 * motion * Math.sin(TAU * u + phaseY);
    const zc = drape * (0.66 * Math.sin(TAU * (s - 0.5) + phaseZ) + 0.5 * (s - 0.5));
    return [length * (s - 0.5), hover + sag + bob + yLocal, zc + zLocal];
  };

  // ---- 1. Cast shadow pool on the floor beneath the floating braid (`shadow`)
  const breathe = (u: number): number => motion * Math.sin(TAU * u + phaseY);
  fx.shape(braidShade, {
    name: 'shadow',
    space: 'ground',
    pos: [0, 0],
    size: [
      (u) => length * 0.35 * (1 + 0.025 * breathe(u)),
      (u) => 0.24 + spread * 0.14,
    ],
    color: 'secondary',
    color2: 'primary',
    p: { soft: 0.55, dense: (u) => 0.5 + 0.08 * breathe(u) },
    close: { size: keys([0, 1], [0.68, 0], [1, 0]) },
  });

  // ---- 2. The four interlocking chevron strands, each a ribbon running through space (`braid`)
  const strandClose = { size: keys([0, 1], [0.52, 0.9], [0.74, 0], [1, 0]), alpha: keys([0, 1], [0.5, 1], [0.76, 0], [1, 0]) };
  for (let i = 0; i < 4; i += 1) {
    fx.ribbon({
      name: 'braid',
      path: (s, u) => strandPoint(i, s, u),
      width,
      taper: (s) => Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(s))), 0.22),
      segments: 112,
      color: STRAND_ROLES[i]!,
      glow: 0.55,
      close: strandClose,
    });
  }

  // ---- 3. Loose sparkling dust drifting off the braid in depth (`glints`)
  if (glints > 0) {
    fx.sprites({
      name: 'glints',
      sprite: 'mote',
      rate: glints * fx.intensity,
      life: [0.5, 1],
      from: { shape: 'box', w: length * 0.8, h: Math.max(0.24, spread * 1.5), at: [0, hover] },
      speed: [0.2, 0.6],
      gravity: 0.3,
      drag: 1.3,
      size: [0.08 * k, 0.14 * k],
      sizeOver: keys([0, 0.15], [0.22, 1], [1, 0]),
      alphaOver: fade(0.1, 0.35),
      color: ['core', 'accent', 'primary'],
      glow: 1,
      depthOffset: (p) => (p.r[3] - 0.5) * depth * 1.9 * p.u,
      close: { size: keys([0, 1], [0.55, 0], [1, 0]) },
    });
  }

  fx.sound('shimmer', { loop: true, volume: 0.14, pitch: 1.15 });
}

export default defineEffect({
  id: 'ambient.four-strand-chevron-braid',
  title: 'Four-strand chevron braid',
  category: 'ambient',
  use: 'Centre this floating four-strand chevron braid over a crafting station, shrine or weaving frame while a braiding or charging action runs.',
  find: {
    en: ['four strand chevron braid', 'braided chevrons', 'four strand plait', 'woven V braid', 'chevron rope weave', 'floating silk braid'],
    zh: ['四股人字辫', '四股同心结编织', '交织V形辫子', '四股编绳'],
  },
  events: ['charge.gather'],
  timing: 'loop',
  duration: 2,
  release: 0.5,
  extent: 2.8,
  center: [0, 1.15],
  extentMax: 3.3,
  elemental: true,
  kind: 'cord',
  objects: [],
  params: {
    length: { default: 4.6, min: 3.4, max: 5.6, about: 'Length of the braid from gathered tip to gathered tip, in units.' },
    spread: { default: 0.72, min: 0.46, max: 0.92, about: 'How far the strands swing above and below the braid centre line.' },
    strandWidth: { default: 0.22, min: 0.14, max: 0.28, about: 'Thickness of each of the four strands.' },
    chevrons: { default: 3, min: 2, max: 5, about: 'Whole chevron zigzags each strand makes along the braid, rounded to a whole number.' },
    flow: { default: 1, min: 0, max: 3, about: 'Chevrons flowing along the braid each two-second loop, rounded to a whole number; 0 holds the weave still.' },
    depth: { default: 0.32, min: 0.18, max: 0.48, about: 'How far each strand crosses in front of and behind its neighbours through the weave.' },
    drape: { default: 0.55, min: 0, max: 0.78, about: 'How much the whole braid bows and snakes through depth; 0 keeps it straight.' },
    hover: { default: 1.5, min: 1.35, max: 1.85, about: 'Height of the braid above the floor, in units.' },
    glints: { default: 22, min: 0, max: 44, about: 'Sparkling dust motes shed each second, or 0 for none.' },
  },
  variants: {
    pastel: {
      about: 'Wide soft pastel strands drift slowly over a broad shallow shadow.',
      colors: ['#8be9ff', '#c7a6ff', '#ff9ad5', '#fff6e8'],
      speed: 0.75,
      params: { spread: 0.84, strandWidth: 0.25, chevrons: 2, flow: 1, depth: 0.42, drape: 0.5, glints: 20 },
    },
    rope: {
      about: 'A tight golden rope braid with many small chevrons and almost no drape.',
      colors: ['#ffe08a', '#c47a2c', '#fff4c9', '#fffdf0'],
      speed: 1.5,
      params: { length: 4.0, spread: 0.5, strandWidth: 0.17, chevrons: 5, flow: 2, depth: 0.22, drape: 0.1, glints: 5, hover: 1.4 },
    },
    festive: {
      about: 'A long deep-draped party braid in bright colours shedding a shower of sparkles.',
      colors: ['#ff5a8a', '#ffe14d', '#4dffd2', '#fff7e0'],
      params: { length: 5.2, spread: 0.88, strandWidth: 0.23, chevrons: 4, flow: 1, depth: 0.46, drape: 0.68, hover: 1.6, glints: 28 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
