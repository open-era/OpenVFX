import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { brickFloor, myceliumCreep } from '../../shapes/mycelium-bricks.ts';

type Controls = 'width' | 'depth' | 'courses' | 'cols' | 'spreadTime' | 'reach' | 'threads' | 'thickness' | 'meander' | 'spores';
type Solid = { kind: 'custom'; positions: number[]; indices: number[] };

const DURATION = 3.6;
/** Half width of the mortar joint between bricks, in effect units. */
const GAP = 0.03;
/** Underside and nominal height of a brick above the floor; the film and cords sit above the tallest brick. */
const BRICK_FOOT = 0.008;
const BRICK_HEIGHT = 0.062;
const FILM_Z = 0.086;
const CORD_Z = 0.089;
/** Seconds at the end of the play during which bricks, web and cords draw back and vanish. */
const LEAVE = 0.55;

function hash(a: number, b: number, c: number): number {
  const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
  return s - Math.floor(s);
}

/** One solid batch of running-bond bricks: each brick a closed-topped box standing on the floor. */
function brickRelief(halfW: number, halfD: number, rows: number, cols: number, salt: number): Solid {
  const positions: number[] = [];
  const indices: number[] = [];
  const ch = (2 * halfD) / rows;
  const bw = (2 * halfW) / cols;
  const addBox = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => {
    if (x1 - x0 < 0.045 || y1 - y0 < 0.045) return;
    const base = positions.length / 3;
    positions.push(
      x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0,
      x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1,
    );
    const quad = (a: number, b: number, c: number, d: number): void => {
      indices.push(base + a, base + b, base + c, base + a, base + c, base + d);
    };
    quad(4, 5, 6, 7);
    quad(0, 1, 5, 4);
    quad(2, 3, 7, 6);
    quad(3, 0, 4, 7);
    quad(1, 2, 6, 5);
  };
  for (let r = 0; r < rows; r += 1) {
    const y0 = -halfD + r * ch + GAP;
    const y1 = -halfD + (r + 1) * ch - GAP;
    const odd = r % 2 === 1;
    const count = odd ? cols + 1 : cols;
    for (let j = 0; j < count; j += 1) {
      const raw0 = -halfW + (odd ? j - 0.5 : j) * bw + GAP;
      const x0 = Math.max(-halfW + GAP, raw0);
      const x1 = Math.min(halfW - GAP, raw0 + bw - 2 * GAP);
      if (x1 - x0 >= 0.05) {
        const top = BRICK_FOOT + BRICK_HEIGHT + 0.010 * (hash(r + 1, j + 3, salt) - 0.5) + 0.004 * (hash(j + 7, r + 2, salt) - 0.5);
        addBox(x0, x1, y0, y1, BRICK_FOOT, top);
      }
    }
  }
  return { kind: 'custom', positions, indices };
}

/**
 * Shared builder for the full and reduced-motion plays. The bricks are real 3D boxes on the ground; a glowing
 * mycelial web spreads over their tops, raised hyphal cords arch between them in space and luminous spores lift
 * into the air above. The flat views show the same design projected onto the ground plane.
 */
function creepOverBricks(fx: Fx<Controls>, calm: boolean): void {
  const { width, depth, courses, cols, spreadTime, reach, threads, thickness, meander, spores } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const W = width * k;
  const D = depth * k;
  const rows = Math.max(2, Math.round(courses));
  const perRow = Math.max(2, Math.round(cols));
  const cords = Math.max(2, Math.round(threads));
  const thick = thickness * k;
  const salt = fx.rand.range(0.6, 8.4);
  const phase = fx.rand.range(0, TAU);
  const maxR = Math.hypot(W, D) * 1.02;
  const leave = (u: number): number => 1 - ease.smooth(clamp01((u * DURATION - (DURATION - LEAVE)) / (LEAVE - 0.08)));
  const progress = (u: number): number => ease.outCubic(clamp01((u * DURATION) / spreadTime));
  const frontR = (u: number): number => maxR * reach * progress(u);

  // 1. The brick paving: solid relief bricks that rise above the floor, with a painted top view for flat hosts.
  fx.mesh({
    name: 'bricks', dur: DURATION, pos: [0, 0, 0],
    geometry: brickRelief(W, D, rows, perRow, salt),
    size: 1, color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.35, emissive: 0.03, alpha: leave,
    fallback: {
      shape: brickFloor,
      spec: {
        space: 'ground', dur: DURATION, size: [W, D], pos: [0, 0, 0.001],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.04, alpha: leave,
        p: { courses: rows, cols: perRow, gap: GAP, grain: 0.62, salt, wear: 0.5 },
      },
    },
  });

  // 2. The glowing mycelium web: branched hyphae creeping over the brick tops with a bright advancing rim.
  fx.shape(myceliumCreep, {
    name: 'mycelium', space: 'ground', dur: DURATION, pos: [0, 0, FILM_Z],
    size: [W * 1.12, D * 1.12], color: 'accent', color2: 'secondary', color3: 'core', glow: 0.6, alpha: leave,
    p: {
      front: frontR, seed: salt, lobe: 0.45 + 0.5 * meander, thick,
      lines: cords, pulse: calm ? 0.3 : 1, pw: W, ph: D,
    },
  });

  // 3. Raised hyphal cords arching over the bricks in space, each creeping out from the seed to the rim.
  for (let i = 0; i < cords; i += 1) {
    const ang = (i / cords) * TAU + phase + fx.rand.range(-0.3, 0.3);
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const bound = Math.min((W - 0.09) / Math.max(Math.abs(dx), 1e-3), (D - 0.09) / Math.max(Math.abs(dy), 1e-3));
    const span = Math.max(0.22, bound * reach * (0.8 + 0.17 * fx.rand.next()));
    const sx = dx * 0.035, sy = dy * 0.035;
    const ex = sx + dx * span, ey = sy + dy * span;
    const len = Math.hypot(ex - sx, ey - sy) || 1;
    const nx = -(ey - sy) / len, ny = (ex - sx) / len;
    const bend = meander * (0.15 + 0.22 * fx.rand.next());
    const ph = fx.rand.range(0, TAU);
    const freq = 2.4 + 1.7 * fx.rand.next();
    const arch = 0.1 + 0.18 * fx.rand.next();
    const rise = 0.05 + 0.08 * fx.rand.next();
    const startAt = 0.03 + 0.09 * fx.rand.next();
    const growDur = spreadTime * (0.76 + 0.22 * (span / Math.max(bound, 0.01)) + 0.05 * fx.rand.next());
    const wig = calm ? 0 : 0.5;
    const path = (s: number, u: number): [number, number, number] => {
      const lat = bend * Math.sin(s * Math.PI * freq + ph) * Math.pow(s, 0.75) * (1 - 0.3 * s)
        + 0.022 * meander * Math.sin(s * 21.0 + ph * 2.7) * Math.sin(Math.PI * s)
        + 0.012 * wig * meander * Math.sin(u * DURATION * 2.6 + ph) * s;
      const x = Math.max(-W + 0.05, Math.min(W - 0.05, sx + (ex - sx) * s + nx * lat));
      const y = Math.max(-D + 0.05, Math.min(D - 0.05, sy + (ey - sy) * s + ny * lat));
      const lift = arch * Math.pow(Math.sin(Math.PI * Math.min(1, s * 0.98)), 1.35) + rise * s * s
        + 0.02 * Math.sin(s * 10.0 + ph) * Math.sin(Math.PI * s);
      const z = CORD_Z + Math.max(0, lift) * (0.88 + 0.12 * wig * Math.sin(u * DURATION * 2.2 + ph));
      return [x, y, z];
    };
    const head = (u: number): number => ease.outCubic(clamp01((u * DURATION - startAt) / growDur)) * leave(u);
    const width = (u: number): number => thick * (calm ? 1 : 0.9 + 0.1 * Math.sin(u * DURATION * 6.0 + ph));
    fx.ribbon({
      name: 'cords', space: 'ground', dur: DURATION, path, head,
      width, segments: 18,
      taper: (s: number): number => (0.2 + 0.8 * Math.pow(Math.sin(Math.PI * s), 0.55)) * (1 - 0.28 * s),
      color: ['accent', 'core'], glow: 0.6,
    });
  }

  // 4. Luminous spores lifting off the bricks and drifting in the air above them.
  if (spores > 0.5) {
    fx.field({
      name: 'spores', space: 'ground', sprite: 'mote', at: 0.12,
      count: Math.round(spores * fx.intensity),
      emit: Math.max(0.2, Math.min(spreadTime * 0.86, DURATION - LEAVE - 1.55)),
      life: [0.85, 1.35],
      from: { shape: 'box', w: W * 1.7, h: D * 1.6, at: [0, 0] },
      from3d: { shape: 'box', w: W * 1.7, h: D * 1.6, d: 0.09, at: [0, 0, FILM_Z] },
      speed: [0.04, 0.22], drag: 0.85, gravity: 0, gravityZ: 0.2, dragZ: 1.0,
      flow: { strength: calm ? 0.04 : 0.11, scale: 0.6, scroll: 0.7, z: calm ? 0.02 : 0.055 },
      size: [0.03, 0.055],
      sizeOver: keys([0, 0], [0.2, 1], [0.75, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.16, 1], [0.64, 0.8], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.8,
    });
  }

  // 5. A soft light on the floor around the growing web, and its sound.
  fx.light({
    name: 'mycelium', color: 'primary', pos: [0, 0.22], radius: (W + D) * 1.05,
    intensity: (u: number): number => 0.75 * progress(u) * leave(u),
  });
  fx.sound('rise', { pitch: 0.86, volume: 0.32 });
  fx.sound('sparkle', { at: spreadTime * 0.6, pitch: 1.16, volume: 0.24 });
  fx.sound('shimmer', { at: Math.min(DURATION - 0.9, spreadTime * 0.9), pitch: 0.92, volume: 0.18 });
}

export default defineEffect({
  id: 'nature.glowing-mycelium',
  title: 'Glowing mycelium over bricks',
  category: 'nature',
  use: 'Place on a patch of brick paving or a brick floor when a glowing mycelial network creeps over the bricks and lights them up.',
  find: {
    en: ['glowing mycelium spreading over bricks', 'glowing fungus creeping over brick paving', 'luminous mycelium network on bricks', 'creeping glowing mold on bricks', 'bioluminescent fungal web over brick floor'],
    zh: ['发光菌丝在砖面蔓延', '砖面上的发光菌丝网', '菌丝蔓延爬满砖块', '发光真菌覆盖砖地', '荧光菌丝扩散'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  extentMax: 2.6,
  kind: 'branch',
  objects: ['bricks'],
  elemental: true,
  params: {
    width: { default: 1.2, min: 0.92, max: 1.55, about: 'Half width of the brick paving patch in units.' },
    depth: { default: 0.9, min: 0.68, max: 1.15, about: 'Half depth of the brick paving patch in units.' },
    courses: { default: 4, min: 3, max: 6, about: 'Number of brick courses across the patch; rounded to a whole number.' },
    cols: { default: 5, min: 4, max: 7, about: 'Number of bricks along each course; rounded to a whole number.' },
    spreadTime: { default: 2.0, min: 1.2, max: 2.6, about: 'Seconds for the glowing mycelium to creep across the bricks.' },
    reach: { default: 0.95, min: 0.55, max: 1.15, about: 'How far the mycelium spreads from the seed, as a fraction of the patch.' },
    threads: { default: 5, min: 2, max: 7, about: 'Number of raised hyphal cords and the density of the fine web; rounded to a whole number.' },
    thickness: { default: 0.075, min: 0.04, max: 0.12, about: 'Thickness of the raised hyphal cords and glowing threads in units.' },
    meander: { default: 0.55, min: 0.15, max: 1.0, about: 'How much the hyphal cords wind and wander across the bricks.' },
    spores: { default: 28, min: 0, max: 64, about: 'Number of luminous spores drifting up off the bricks; 0 for none.' },
  },
  variants: {
    toxic: {
      about: 'Acid-green threads sprint across the bricks with a thick fast web and a heavy spore cloud.',
      colors: ['#b4ff33', '#1f5c1e', '#f2ff8c', '#ffffff'],
      params: { spreadTime: 1.5, threads: 6, thickness: 0.072, meander: 0.72, spores: 44 },
    },
    mini: {
      about: 'A small compact cluster of bricks for a tiny patch of floor.',
      params: { width: 0.94, depth: 0.7, courses: 3, cols: 4, threads: 3, thickness: 0.042, spores: 14, spreadTime: 1.6 },
    },
    deepRoot: {
      about: 'Thick slow cords wander across a broad, tall patch under a heavy drift of spores.',
      params: { width: 1.42, depth: 1.06, courses: 5, cols: 6, threads: 6, thickness: 0.084, meander: 0.88, spreadTime: 2.5, spores: 60 },
    },
    coldSap: {
      about: 'Pale blue-white frost fungus, fine straight threads and sparse shimmering spores.',
      colors: ['#7fe8ff', '#1f3f7a', '#e8fbff', '#ffffff'],
      params: { thickness: 0.042, meander: 0.25, threads: 7, courses: 5, cols: 6, spreadTime: 1.9, spores: 30 },
    },
  },
  build(fx) {
    creepOverBricks(fx, false);
  },
  reduced(fx) {
    creepOverBricks(fx, true);
  },
});
