import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { foilBloom, foilGlint, sweetCandy } from '../../shapes/candy-wrapper-unfold.ts';

type Params = 'petals' | 'petalSize' | 'sweetSize' | 'openLift' | 'openTime' | 'twist' | 'glints' | 'glintSize' | 'sparkles';

/** Seconds the whole play lasts. */
const DURATION = 2;
/** Seconds before the wrapper starts to unfold. */
const OPEN_AT = 0.22;
/** Petal hinge angle while the wrapper is still closed, in radians. */
const CLOSED_TILT = 1.42;
/** Hinge radius of the petals around the sweet, in effect units at sweetSize 1. */
const HINGE = 0.355;
/** How much the hinge radius widens as the petals open. */
const HINGE_OPEN = 0.055;
/** Height of the hinge above the floor. */
const HINGE_HEIGHT = 0.055;
/** Relative length of the two bow-tie wing petals. */
const WING_SCALE = 1.2;
/** Outer tip radius of the 2D fallback bloom in its quad, leaving a margin at the quad edge. */
const BLOOM_SPAN = 0.92;

// Foil petal in its own frame: x runs outward from the hinge, y across the foil, z lifts off the ground.
const PETAL_X = [0.02, 0.24, 0.5, 0.74, 0.9] as const;
const PETAL_HALF = [0.15, 0.28, 0.38, 0.42, 0.34] as const;
const PETAL_T = [-1, -0.5, 0, 0.5, 1] as const;
const PETAL_LEN = 0.95;
const PETAL_THICK = 0.02;

/** Height of a point on the foil: a cup across the width, a curl toward the tip and crinkled foil pleats. */
function petalZ(f: number, t: number): number {
  return 0.17 * f ** 2.6 + 0.06 * t * t * (0.3 + 0.7 * f)
    + 0.036 * Math.cos(t * Math.PI * 3) * (0.35 + 0.65 * f) + 0.022 * Math.sin(f * 8.5) * (1 - t * t);
}

/** Radial ruffle of the outer foil edge so each flap reads as crinkled wrapper rather than a lotus petal. */
function petalRuffle(f: number, t: number): number {
  return 0.05 * f * f * Math.cos(t * Math.PI * 3);
}

/** A thin closed foil petal (top, underside and rim), wound counterclockwise from outside. */
function petalSolid(): MeshSpec['geometry'] {
  const positions: number[] = [];
  const indices: number[] = [];
  const nx = PETAL_X.length;
  const ny = PETAL_T.length;
  const add = (x: number, y: number, z: number): number => {
    positions.push(x, y, z);
    return positions.length / 3 - 1;
  };
  const top: number[][] = [];
  const bottom: number[][] = [];
  for (let i = 0; i < nx; i += 1) {
    const x0 = PETAL_X[i]!;
    const f = x0 / PETAL_LEN;
    const rowTop: number[] = [];
    const rowBottom: number[] = [];
    for (let j = 0; j < ny; j += 1) {
      const t = PETAL_T[j]!;
      const x = x0 + petalRuffle(f, t);
      const y = t * PETAL_HALF[i]!;
      const z = petalZ(f, t);
      rowTop.push(add(x, y, z));
      rowBottom.push(add(x, y, z - PETAL_THICK));
    }
    top.push(rowTop);
    bottom.push(rowBottom);
  }
  const tri = (a: number, b: number, c: number): void => {
    indices.push(a, b, c);
  };
  for (let i = 0; i < nx - 1; i += 1) {
    for (let j = 0; j < ny - 1; j += 1) {
      const t00 = top[i]![j]!, t10 = top[i + 1]![j]!, t11 = top[i + 1]![j + 1]!, t01 = top[i]![j + 1]!;
      tri(t00, t10, t11);
      tri(t00, t11, t01);
      const b00 = bottom[i]![j]!, b10 = bottom[i + 1]![j]!, b11 = bottom[i + 1]![j + 1]!, b01 = bottom[i]![j + 1]!;
      tri(b00, b11, b10);
      tri(b00, b01, b11);
    }
  }
  for (let j = 0; j < ny - 1; j += 1) {
    const ta = top[nx - 1]![j]!, ba = bottom[nx - 1]![j]!, bb = bottom[nx - 1]![j + 1]!, tb = top[nx - 1]![j + 1]!;
    tri(ta, ba, bb);
    tri(ta, bb, tb);
    const ia = top[0]![j]!, ib = bottom[0]![j]!, ic = bottom[0]![j + 1]!, id = top[0]![j + 1]!;
    tri(ia, ic, ib);
    tri(ia, id, ic);
  }
  for (let i = 0; i < nx - 1; i += 1) {
    const ta = top[i]![ny - 1]!, tb = top[i + 1]![ny - 1]!, bb = bottom[i + 1]![ny - 1]!, ba = bottom[i]![ny - 1]!;
    tri(ta, tb, bb);
    tri(ta, bb, ba);
    const ia = top[i]![0]!, ib = top[i + 1]![0]!, ic = bottom[i + 1]![0]!, id = bottom[i]![0]!;
    tri(ia, ic, ib);
    tri(ia, id, ic);
  }
  return { kind: 'custom', positions, indices };
}

const PETAL: MeshSpec['geometry'] = petalSolid();

// The glossy sweet inside: a rounded bonbon turned around the vertical axis, resting on the floor.
const SWEET: MeshSpec['geometry'] = {
  kind: 'lathe',
  segments: 20,
  profile: [
    [0, 0], [0.16, 0.012], [0.285, 0.1], [0.34, 0.24], [0.34, 0.4],
    [0.3, 0.55], [0.19, 0.64], [0, 0.67],
  ],
};

interface FoilSpot {
  angle: number;
  r: number;
  h: number;
  at: number;
  size: number;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const flat = fx.look.solid > 0;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const S = p.sweetSize * k;
  const openT = p.openTime;
  const openEnd = OPEN_AT + openT;
  const fadeStart = Math.max(openEnd + 0.22, D - 0.5);
  const fadeSpan = Math.max(0.1, D - 0.06 - fadeStart);
  const twist = calm ? 0 : (p.twist * Math.PI) / 180;
  const petals = Math.max(3, Math.round(p.petals));
  const glintK = p.glintSize * S;

  const tOf = (u: number): number => u * D;
  const qOf = (u: number): number => clamp01((tOf(u) - OPEN_AT) / openT);
  const openK = (u: number): number => (calm ? ease.smooth(qOf(u)) : ease.outCubic(qOf(u)));
  const shrink = (u: number): number => 1 - ease.inCubic(clamp01((tOf(u) - fadeStart) / fadeSpan));
  const flutter = (u: number): number => (calm ? 0 : 0.05 * Math.sin(Math.PI * qOf(u)));

  const wrapperScale = (u: number): number => p.petalSize * S * shrink(u) * (0.86 + 0.14 * openK(u)) * (1 + flutter(u));
  const sweetScale = (u: number): number => S * shrink(u) * (0.88 + 0.12 * openK(u)) * (1 + flutter(u));
  const hinge = (u: number): number => (HINGE + HINGE_OPEN * openK(u)) * S;
  const settle = (u: number): number => {
    if (calm) return 0;
    const dt = tOf(u) - openEnd;
    return dt > 0 ? 0.05 * Math.sin(dt * 11) * Math.exp(-dt * 4.5) : 0;
  };
  const petalTilt = (u: number): number => {
    const q = qOf(u);
    const e = calm ? ease.smooth(q) : ease.outBack(q);
    const raw = -CLOSED_TILT + (CLOSED_TILT - p.openLift) * e;
    return Math.min(-0.012, raw + settle(u));
  };
  const spin0 = fx.rand.angle();
  const wrapperTurn = (u: number): number => spin0 + twist * openK(u) + (calm ? 0 : 0.035 * Math.sin(u * TAU * 1.4));

  // ---- Contact shadow on the floor: a soft dark pool that widens as the foil skirt opens.
  fx.shape(disc, {
    name: 'shadow', space: 'ground', pos: [0, 0], dur: D,
    size: (u: number) => (0.5 + 0.32 * openK(u)) * S * shrink(u),
    color: 'dark', color2: 'dark', alpha: flat ? 0.62 : 0.42, glow: 0,
    p: { radius: 0.86, hole: -0.1, bloom: 0.5 },
  });

  // ---- Warm light pool on the floor under the sweet, rising with the opening foil, and its matching light.
  const haloSize = (u: number): number => (0.12 + 1.02 * openK(u)) * S * shrink(u);
  if (flat) {
    fx.shape(disc, {
      name: 'halo', space: 'ground', pos: [0, 0], dur: D, size: haloSize,
      color: 'secondary', color2: 'accent', alpha: 0.62, glow: 0,
      p: { radius: 0.86, hole: -0.1, bloom: 0.5 },
    });
  } else {
    fx.shape(glow, {
      name: 'halo', space: 'ground', pos: [0, 0], dur: D, size: haloSize,
      color: 'secondary', color2: 'accent',
      alpha: (u: number) => 0.58 * (0.3 + 0.7 * openK(u)), glow: 0.35,
      p: { radius: 1, power: 2.1 },
    });
  }
  fx.light({
    name: 'halo', dur: D, color: 'accent', radius: (1.5 + 0.7 * p.petalSize) * S, pos: [0, 0.52 * S],
    intensity: (u: number) => (0.22 + 0.95 * openK(u)) * shrink(u),
  });

  // ---- The glossy sweet at the centre, swelling a little as the wrapper lets it out.
  fx.mesh({
    name: 'sweet', dur: D, geometry: SWEET, size: sweetScale, pos: [0, 0, 0],
    color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.9, emissive: 0.34,
    fallback: {
      shape: sweetCandy,
      spec: {
        name: 'sweet', dur: D, pos: (u: number): [number, number] => [0, 0.335 * sweetScale(u)],
        size: (u: number) => 0.378 * sweetScale(u),
        color: 'accent', color2: 'primary', color3: 'core', glow: 0, p: { radius: 0.9 },
      },
    },
  });

  // ---- The foil wrapper: a ring of pleated petals hinged on the floor around the sweet. They start upright and
  // close over the candy, then swing outward to lie around it. Two longer wing petals on opposite sides leave a
  // wrapped-bonbon bow-tie silhouette when they splay.
  const reachRatio = HINGE + HINGE_OPEN + PETAL_LEN * p.petalSize;
  const wingReach = HINGE + HINGE_OPEN + PETAL_LEN * p.petalSize * WING_SCALE;
  const foilColors = { color: 'primary', color2: 'secondary', color3: 'core' } as const;
  fx.mesh({
    name: 'wrapper', dur: D, geometry: PETAL, count: petals,
    size: wrapperScale, pos: [0, 0, HINGE_HEIGHT * S], radius: hinge,
    rot: wrapperTurn, tilt: petalTilt, variation: 0.06,
    ...foilColors, rim: 0.82, emissive: 0.16,
    fallback: {
      shape: foilBloom,
      spec: {
        ...foilColors, name: 'wrapper', dur: D, pos: [0, 0], glow: 0,
        size: (u: number) => (reachRatio * S * shrink(u)) / BLOOM_SPAN,
        p: {
          petals, open: (u: number) => openK(u), turn: (u: number) => wrapperTurn(u),
          core: ((HINGE + HINGE_OPEN) / reachRatio) * BLOOM_SPAN, bud: ((HINGE + 0.09) / reachRatio) * BLOOM_SPAN,
          budW: (0.42 / reachRatio) * BLOOM_SPAN, budH: (0.86 / reachRatio) * BLOOM_SPAN, wrapW: 0.95,
          petalW: (0.42 / reachRatio) * BLOOM_SPAN, ruffle: (0.05 / reachRatio) * BLOOM_SPAN,
        },
      },
    },
  });
  const wingScale = (u: number): number =>
    p.petalSize * WING_SCALE * S * shrink(u) * (0.86 + 0.14 * openK(u)) * (1 + flutter(u));
  const wingTilt = (u: number): number => {
    const q = qOf(u);
    const e = calm ? ease.smooth(q) : ease.outBack(q);
    const closed = CLOSED_TILT * 0.94;
    return Math.min(-0.012, -closed + (closed - (p.openLift + 0.09)) * e + settle(u) * 0.7);
  };
  const wingTurn = (u: number): number => twist * openK(u) * 0.95 + (calm ? 0 : 0.02 * Math.sin(u * TAU * 1.3));
  fx.mesh({
    name: 'wrapper', dur: D, geometry: PETAL, count: 2,
    size: wingScale, pos: [0, 0, HINGE_HEIGHT * S], radius: hinge,
    rot: wingTurn, tilt: wingTilt, variation: 0.02,
    ...foilColors, rim: 0.86, emissive: 0.2,
    fallback: {
      shape: foilBloom,
      spec: {
        ...foilColors, name: 'wrapper', dur: D, pos: [0, 0], glow: 0,
        size: (u: number) => (wingReach * S * shrink(u)) / BLOOM_SPAN,
        p: {
          petals: 2, open: (u: number) => openK(u), turn: (u: number) => wingTurn(u),
          core: ((HINGE + HINGE_OPEN) / wingReach) * BLOOM_SPAN, bud: ((HINGE + 0.09) / wingReach) * BLOOM_SPAN,
          budW: (0.42 / wingReach) * BLOOM_SPAN, budH: (0.86 / wingReach) * BLOOM_SPAN, wrapW: 0.95,
          petalW: ((0.42 * WING_SCALE) / wingReach) * BLOOM_SPAN, ruffle: (0.05 / wingReach) * BLOOM_SPAN,
        },
      },
    },
  });

  // ---- A bright ring on the floor as the petals finish swinging open.
  const ringReach = (0.94 + 0.4 * p.petalSize) * S;
  fx.shape(ring, {
    name: 'ring', space: 'ground', pos: [0, 0], at: OPEN_AT + openT * 0.54, dur: 0.52,
    size: (u: number) => ringReach * (0.4 + 0.72 * ease.outCubic(u)),
    color: 'accent', color2: 'primary', alpha: 1, glow: flat ? 0 : 0.55,
    p: { radius: 0.68, width: (u: number) => 0.17 * Math.pow(1 - u, 1.35), bloom: 0.6 },
  });

  // ---- Twinkling foil glints: four-point star sprites scattered through the volume around the wrapper, in depth.
  const glintLifeMax = 0.5;
  const glintLifeMin = 0.3;
  const emitEnd = Math.min(OPEN_AT + openT * 0.95, D - 0.12 - glintLifeMax);
  const emitStart = 0.06;
  const emitSpan = Math.max(0.05, emitEnd - emitStart);
  const glintR = (0.55 + 0.42 * p.petalSize) * S;
  fx.sprites({
    name: 'glints', sprite: 'flare', at: emitStart, emit: emitSpan,
    count: Math.max(3, Math.round(p.glints * fx.intensity * (calm ? 0.55 : 1))),
    life: [glintLifeMin, glintLifeMax],
    from: { shape: 'disc', r: glintR, at: [0, 0.44 * S] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.44 * S, 0], r: glintR }, tilt: 0.65, dragZ: 1.1, flowZ: 0.08 },
    dir: Math.PI / 2, spread: 2.5, speed: [0.05 * S, 0.3 * S],
    gravity: -0.34, drag: 1.3,
    size: [0.28 * glintK, 0.56 * glintK],
    sizeOver: keys([0, 0], [0.16, 0.78], [0.32, 1], [0.62, 0.82], [1, 0]),
    alphaOver: flat ? 1 : keys([0, 0], [0.14, 1], [0.6, 0.9], [1, 0]),
    rot: [-0.4, 0.4], spin: [-1.6, 1.6],
    color: ['core', 'accent', 'primary'], glow: flat ? 0.2 : 0.95,
  });

  // ---- Sparkling motes lifting off the unfolding wrapper through space, slow and buoyant.
  const sparkStart = OPEN_AT + openT * 0.12;
  const sparkSpan = openT * 0.85;
  const sparkLifeMax = Math.max(0.34, Math.min(0.82, D - 0.1 - (sparkStart + sparkSpan)));
  const sparkLifeMin = Math.min(0.42, sparkLifeMax * 0.68);
  fx.field({
    name: 'sparkles', sprite: 'mote', at: sparkStart, emit: sparkSpan,
    count: Math.max(4, Math.round(p.sparkles * fx.intensity * (calm ? 0.5 : 1))),
    life: [sparkLifeMin, sparkLifeMax],
    from: { shape: 'disc', r: 0.7 * S, at: [0, 0.34 * S] },
    from3d: { shape: 'sphere', at: [0, 0.34 * S, 0], r: 0.68 * S },
    speed: [0.3 * S, 0.9 * S], gravity: -0.55, drag: 1.2, dragZ: 1,
    size: [0.06 * S, 0.135 * S],
    sizeOver: keys([0, 0.35], [0.2, 1], [0.68, 0.82], [1, 0]),
    alphaOver: flat ? 1 : keys([0, 0.1], [0.14, 1], [0.68, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: flat ? 0 : 0.9,
    flow: { strength: 0.1, scale: 0.36, scroll: 0.6, z: 0.08 },
  });

  // ---- Hero glints: crisp four-point stars on the closed foil, the opened petals and the sweet itself.
  const glintColors = { color: 'primary', color2: 'accent', color3: 'core' } as const;
  fx.shape(foilGlint, {
    ...glintColors,
    name: 'glints', at: 0.05, dur: 0.36, pos: [0.1 * S, 0.86 * S, 0.16 * S],
    size: (u: number) => glintK * 0.84 * Math.pow(Math.sin(Math.PI * u), 0.8),
    rot: (u: number) => 0.3 * u + 0.2, glow: flat ? 0.15 : 0.9,
    p: { needle: 0.56, thin: 0.62, fringe: 0.42 },
  });

  const foilSpots: FoilSpot[] = [];
  for (let i = 0; i < 3; i += 1) {
    foilSpots.push({
      angle: spin0 + 0.6 + (i * TAU) / 3 + fx.rand.range(-0.4, 0.4),
      r: (HINGE + HINGE_OPEN + 0.62 * p.petalSize * PETAL_LEN) * S * fx.rand.range(0.8, 1),
      h: (HINGE_HEIGHT + 0.17 + fx.rand.range(-0.02, 0.06)) * S,
      at: OPEN_AT + openT * (0.5 + 0.11 * i),
      size: glintK * fx.rand.range(0.82, 1.14),
    });
  }
  for (const spot of foilSpots) {
    fx.shape(foilGlint, {
      ...glintColors,
      name: 'glints', at: spot.at, dur: 0.38,
      pos: (u: number): [number, number, number] => {
        const a = spot.angle + twist * openK(u) * 0.85;
        const r = spot.r * (0.86 + 0.14 * openK(u));
        return [r * Math.cos(a), spot.h, r * Math.sin(a)];
      },
      size: (u: number) => spot.size * Math.pow(Math.sin(Math.PI * u), 0.82),
      rot: (u: number) => 0.35 * u - 0.15, glow: flat ? 0.15 : 0.92,
      p: { needle: 0.56, thin: 0.62, fringe: 0.42 },
    });
  }
  fx.shape(foilGlint, {
    ...glintColors,
    name: 'glints', at: OPEN_AT + openT * 0.66, dur: 0.46,
    pos: (u: number): [number, number, number] => [
      0.12 * S,
      (0.5 + 0.04 * Math.sin(Math.PI * u)) * S,
      0.33 * S,
    ],
    size: (u: number) => glintK * 1.3 * Math.pow(Math.sin(Math.PI * u), 0.85),
    rot: (u: number) => 0.24 * u - 0.1, glow: flat ? 0.15 : 0.95,
    p: { needle: 0.56, thin: 0.62, fringe: 0.42 },
  });
  fx.shape(foilGlint, {
    ...glintColors,
    name: 'glints', at: openEnd + 0.14, dur: 0.34,
    pos: [-0.15 * S, 0.58 * S, 0.3 * S],
    size: (u: number) => glintK * 0.72 * Math.pow(Math.sin(Math.PI * u), 0.85),
    rot: (u: number) => -0.28 * u + 0.35, glow: flat ? 0.15 : 0.9,
    p: { needle: 0.56, thin: 0.62, fringe: 0.42 },
  });

  // ---- Sounds and a small camera punch at the pop as the petals spring open.
  const popAt = OPEN_AT + openT * 0.5;
  fx.sound('sparkle', { at: 0.08, volume: 0.34, pitch: 1.16 });
  fx.sound('whoosh', { at: OPEN_AT, volume: 0.3, pitch: 1.25 });
  fx.sound('pop', { at: popAt, volume: 0.6, pitch: 1.05 });
  fx.sound('chime', { at: OPEN_AT + openT * 0.72, volume: 0.5, pitch: 1.1 });
  fx.feel({ at: popAt, zoom: 0.035, shake: 0.05 });
}

export default defineEffect({
  id: 'pickup.candy-wrapper-unfold',
  title: 'Candy wrapper unfolds and glints',
  category: 'pickup',
  use: 'Play at a wrapped sweet or candy reward on the floor: its foil petals unfurl around the glossy candy inside while glints sparkle across the wrapper.',
  find: {
    en: ['candy wrapper unfolds and glints', 'unfolding candy wrapper', 'foil wrapper opens on a sweet', 'wrapped bonbon unfolds', 'candy wrapper peeling open', 'shiny sweet reveal'],
    zh: ['糖纸展开闪光', '糖果包装纸打开', '糖纸剥开闪光', '拆开糖纸', '糖果露出闪光'],
  },
  events: ['pickup.item', 'pickup.powerup'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  extentMax: 2.65,
  center: [0, 0.72],
  kind: 'peel',
  objects: ['wrapper', 'sweet'],
  params: {
    petals: { default: 8, min: 5, max: 12, about: 'Number of foil petals around the sweet; rounded to a whole number.' },
    petalSize: { default: 1, min: 0.72, max: 1.3, about: 'Length of the wrapper petals relative to the candy.' },
    sweetSize: { default: 1, min: 0.78, max: 1.25, about: 'Size of the glossy sweet inside the wrapper.' },
    openLift: { default: 0.16, min: 0.02, max: 0.55, about: 'How far the opened petals stay lifted off the floor in radians; the smallest value lies nearly flat.' },
    openTime: { default: 0.68, min: 0.4, max: 1.05, about: 'Seconds the wrapper takes to unfold.' },
    twist: { default: 26, min: 0, max: 85, about: 'Degrees the wrapper turns as it unfolds; 0 turns not at all.' },
    glints: { default: 16, min: 5, max: 24, about: 'How many twinkling foil glints flash around the wrapper.' },
    glintSize: { default: 0.32, min: 0.18, max: 0.5, about: 'Reach of each glint star relative to the candy.' },
    sparkles: { default: 30, min: 8, max: 46, about: 'How many sparkling motes lift off the wrapper as it opens.' },
  },
  variants: {
    bouquet: {
      about: 'A large open foil flower with many petals, a wide turn and a thick shower of glints.',
      params: { petals: 12, petalSize: 1.28, openLift: 0.34, openTime: 0.95, twist: 62, glints: 22, glintSize: 0.44, sparkles: 44 },
    },
    mini: {
      about: 'A small compact sweet that pops open quickly with only a few glints.',
      scale: 0.78,
      params: { petals: 5, petalSize: 0.8, sweetSize: 0.85, openTime: 0.42, twist: 10, glints: 7, glintSize: 0.24, sparkles: 10 },
    },
    starburst: {
      about: 'A fast, flat snap-open wrapper buried under huge glittering star glints.',
      params: { petals: 6, openLift: 0.05, openTime: 0.44, twist: 78, glints: 24, glintSize: 0.5, sparkles: 46 },
    },
    peppermint: {
      about: 'A red and white striped peppermint with nine crisp lifted petals for a holiday reward.',
      colors: ['#e52450', '#fff4e6', '#3ec9ff'],
      params: { petals: 9, petalSize: 1.08, openLift: 0.24, twist: 42, glints: 16, sparkles: 30 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
