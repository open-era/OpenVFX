import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, MeshSpec, Role } from '../../core/index.ts';
import { mossCarpet, radialSplit } from '../../shapes/flattening-moss.ts';

type Params = 'radius' | 'tufts' | 'gap' | 'jag' | 'rim' | 'press' | 'spread' | 'count' | 'height' | 'debris';

const D = 2.4;
const UP = Math.PI / 2;

/** Shared builder for the full and reduced-motion plays; `calm` keeps the same action with fewer, softer bits. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, tufts, gap, jag, rim, press, spread, count, height, debris } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const soft = fx.look.edge > 0.2;
  const green: Role = fx.recoloured('moss') ? 'primary' : 'good';
  const mossTurn = fx.rand.angle();
  const crackTurn = fx.rand.angle();
  const slow = calm ? 0.55 : 1;

  // Cracks lead and the pressing wave follows: both start at the centre and race outward over `spread`.
  const reachAt = (u: number): number => ease.outCubic(clamp01((u - 0.02) / Math.max(0.08, spread)));
  const frontAt = (u: number): number => 1.16 * clamp01((u - 0.01) / Math.max(0.08, spread));
  const gapAt = (u: number): number =>
    gap * keys([0, 0], [0.07, 1], [0.58, 1], [0.78, 0], [1, 0])(u);

  // 1. The moss carpet on its soil pad, flattened behind the expanding pressing wave.
  fx.shape(mossCarpet, {
    name: 'moss',
    space: 'ground',
    dur: D,
    size: R,
    color: green,
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.06 : 0,
    alpha: keys([0, 0], [0.025, 1], [0.58, 1], [0.78, 0], [1, 0]),
    p: { tufts, front: frontAt, press, turn: mossTurn },
  });

  // 2. Jagged splits radiating from the centre, opening behind the tip and closing as the ground settles.
  fx.shape(radialSplit, {
    name: 'cracks',
    space: 'ground',
    dur: D,
    size: R,
    color: 'secondary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.06 : 0,
    alpha: keys([0, 0], [0.025, 1], [0.76, 1], [0.88, 0], [1, 0]),
    p: { reach: reachAt, open: gapAt, jag, rim, turn: crackTurn },
  });

  // 3. Raised 3D fracture ridges along the same splits, growing outward and eroding away.
  fx.mesh({
    name: 'cracks',
    geometry: 'cracks',
    dur: D,
    count: Math.max(2, Math.round(5 * fx.intensity)),
    pos: [0, 0, 0.01],
    radius: (u: number): number => 0.10 * R * reachAt(u),
    size: (u: number): number => R * 0.84 * reachAt(u),
    rot: crackTurn,
    variation: 0.3,
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    erode: keys([0, 0], [0.54, 0], [0.82, 1], [1, 1]),
    rim: 0.4,
    emissive: soft ? 0.1 : 0.02,
    fallback: 'none',
  });

  // 4. Raised pillowy moss cushions that sink flat into the ground as the pressing front passes.
  fx.mesh({
    name: 'moss',
    geometry: 'dome',
    at: 0.04,
    dur: D - 0.04,
    count: Math.max(1, Math.round(2 * Math.min(2, fx.intensity))),
    pos: [0, 0, 0.01],
    radius: (u: number): number => 0.5 * R * (0.92 + 0.16 * ease.out(clamp01(u / 0.28))),
    size: (u: number): number =>
      0.095 * R * keys([0, 0.08], [0.07, 1], [0.15, 0.96], [0.24, 0.72], [0.34, 0.05], [0.7, 0.03], [0.90, 0], [1, 0])(u),
    rot: mossTurn,
    variation: 0.22,
    color: green,
    color2: 'secondary',
    color3: 'accent',
    erode: keys([0, 0], [0.56, 0], [0.82, 1], [1, 1]),
    rim: 0.35,
    emissive: soft ? 0.03 : 0.01,
    fallback: 'none',
  });

  // 5. Standing tufts of moss in three rings: the inner ring is crushed first, the outer ring last.
  const totalTufts = Math.max(7, Math.round(count * fx.intensity));
  const rings = [
    { frac: 0.24, at: 0.30, share: 0.30 },
    { frac: 0.46, at: 0.58, share: 0.34 },
    { frac: 0.68, at: 0.85, share: 0.36 },
  ];
  for (const ring of rings) {
    const dur = D - ring.at;
    const span = 0.34 / dur;
    const flat = keys([0, 0.05], [span * 0.4, 0.1], [span, 1], [1, 1]);
    const spec: MeshSpec = {
      name: 'moss',
      geometry: 'spikes',
      at: ring.at,
      dur,
      count: Math.max(2, Math.round(totalTufts * ring.share)),
      pos: [0, 0, 0.008],
      radius: (u: number): number => ring.frac * R * (0.88 + 0.18 * flat(u)),
      size: (u: number): number => height * k * (1 - 0.74 * flat(u)),
      tilt: (u: number): number => 0.1 + 1.32 * flat(u),
      rot: mossTurn + ring.frac * 3.1,
      variation: 0.42,
      color: green,
      color2: 'secondary',
      color3: 'accent',
      erode: keys([0, 0], [0.58, 0], [0.86, 1], [1, 1]),
      rim: 0.5,
      emissive: soft ? 0.26 : 0.04,
      fallback: 'none',
    };
    fx.mesh(spec);
  }

  // 6. Torn moss flecks and soil grains thrown up off the splitting ground (3D volume emission).
  fx.field({
    name: 'loose',
    sprite: 'mote',
    at: 0.05,
    emit: 0.85,
    count: Math.max(4, Math.round(debris * fx.intensity)),
    life: [0.42, 0.78],
    from3d: { shape: 'box', w: 1.5 * R, h: 0.05, d: 1.5 * R, at: [0, 0.05, 0] },
    dir: UP,
    spread: 2.2,
    tilt: 0.16,
    speed: [0.55 * slow, 1.75 * slow],
    gravity: 3.4,
    drag: 0.8,
    size: [0.05 * k, 0.095 * k],
    sizeOver: keys([0, 0.45], [0.15, 1], [0.75, 0.85], [0.96, 0], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.72, 1], [0.96, 0], [1, 0]),
    rot: [-3.14, 3.14],
    spin: [-6, 6],
    color: [green, 'accent', 'secondary'],
    glow: soft ? 0.12 : 0.02,
  });

  // 7. Low dust puffing out of the splits.
  fx.field({
    name: 'dust',
    sprite: 'puff',
    at: 0.10,
    emit: 0.95,
    count: Math.max(3, Math.round(debris * 0.6 * fx.intensity)),
    life: [0.6, 1.0],
    from3d: { shape: 'box', w: 1.4 * R, h: 0.03, d: 1.4 * R, at: [0, 0.04, 0] },
    dir: UP,
    spread: 2.4,
    speed: [0.2 * slow, 0.7 * slow],
    gravity: 0.35,
    drag: 1.5,
    size: [0.075 * k, 0.15 * k],
    sizeOver: keys([0, 0.4], [0.25, 1], [0.7, 1.15], [0.96, 0], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 0.8], [0.6, 0.5], [1, 0]),
    rot: [-3.14, 3.14],
    spin: [-0.9, 0.9],
    color: ['secondary', 'accent'],
    glow: soft ? 0.1 : 0.02,
  });

  // 8. Torn sod clods tumbling up off the fresh splits and dissolving before they hit the ground.
  fx.mesh({
    name: 'loose',
    geometry: 'shards',
    at: 0.08,
    dur: 0.72,
    count: Math.max(3, Math.round(debris * 0.6 * fx.intensity)),
    pos: [0, 0.04, 0.02],
    radius: 0.30 * R,
    size: (u: number): number =>
      0.085 * k * keys([0, 0.35], [0.10, 1], [0.5, 0.9], [0.8, 0.35], [1, 0])(u),
    speed: 1.9 * k * slow,
    lift: 2.6 * k * slow,
    gravity: 8,
    drag: 0.6,
    spin: 7,
    variation: 0.45,
    color: green,
    color2: 'secondary',
    color3: 'accent',
    erode: keys([0, 0], [0.42, 0], [0.74, 1], [1, 1]),
    rim: 0.5,
    emissive: soft ? 0.14 : 0.03,
    fallback: 'none',
  });

  fx.sound('hit', { at: 0.04, volume: 0.32, pitch: 0.62 });
  fx.sound('hiss', { at: 0.22, volume: 0.16, pitch: 0.74 });
  if (!calm) fx.feel({ shake: 0.14 });
}

export default defineEffect({
  id: 'nature.flattening-moss',
  title: 'Moss flattening as ground cracks',
  category: 'nature',
  use: 'Play on a mossy patch of ground when it splits apart, pressing all its tufts flat instead of curling or rebounding.',
  find: {
    en: [
      'moss flattens as ground cracks',
      'moss tufts pressed flat by a ground split',
      'flattened moss under cracking soil',
      'pressed moss patch',
      'crushed moss mats',
    ],
    zh: ['地裂时青苔被压平', '苔藓被压平', '地面开裂压平苔藓', '被踩平的苔藓'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: D,
  extent: 2.45,
  extentMax: 3.05,
  kind: 'deform',
  objects: ['moss'],
  params: {
    radius: { default: 2.15, min: 1.5, max: 2.9, about: 'Half width of the cracked moss patch in units.' },
    tufts: { default: 7, min: 4, max: 11, about: 'Density of the tuft pattern across the moss mat.' },
    gap: { default: 0.85, min: 0.45, max: 1.25, about: 'How wide the ground splits open.' },
    jag: { default: 1, min: 0.35, max: 1.6, about: 'Jaggedness of the crack arms.' },
    rim: { default: 0.55, min: 0.25, max: 0.9, about: 'Width of the lifted soil lip beside each split.' },
    press: { default: 0.88, min: 0.35, max: 1, about: 'How completely the moss tufts are pressed flat.' },
    spread: { default: 0.6, min: 0.38, max: 0.82, about: 'Fraction of the play the split and press wave take to reach the edge.' },
    count: { default: 18, min: 6, max: 28, about: 'Number of standing 3D tufts crushed across the patch.' },
    height: { default: 0.62, min: 0.3, max: 0.86, about: 'Height of the standing tufts before they are flattened.' },
    debris: { default: 14, min: 4, max: 30, about: 'How many flecks, dust puffs and clods fly up from the splits.' },
  },
  variants: {
    deepFissure: {
      about: 'A slow wide split tears deep dark cracks through old matted moss.',
      colors: ['#6f8f3f', '#2e2a20', '#d9c88f'],
      params: { gap: 1.2, jag: 1.5, rim: 0.85, spread: 0.76, press: 0.72 },
    },
    quickPress: {
      about: 'A small bright carpet is pressed flat in a flash above fine shallow cracks.',
      colors: ['#a9d84f', '#5b4a30', '#f5f0b0'],
      speed: 1.2,
      params: { radius: 1.65, spread: 0.4, gap: 0.5, height: 0.3, count: 7, tufts: 9, press: 0.95 },
    },
    tallTufts: {
      about: 'Tall standing tufts bow over and flatten outward as the ground splits beneath them.',
      colors: ['#4f8a52', '#3a3526', '#b9d98a'],
      params: { height: 0.66, count: 16, tufts: 5, gap: 0.6, rim: 0.45 },
    },
    peatCut: {
      about: 'Straight cuts slice a dark peat bank and throw up a heavy shower of clods.',
      colors: ['#7b6b3a', '#241f18', '#e0b95f'],
      params: { jag: 0.5, gap: 1.1, press: 1, debris: 24, spread: 0.7, rim: 0.3 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
