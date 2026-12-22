import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { dyePool } from '../../shapes/dye-pool.ts';

type Params = 'radius' | 'turns' | 'lift' | 'tilt' | 'width' | 'shift' | 'puffs' | 'beads' | 'poolSize';

const DURATION = 2.6;
const SPIRAL_DUR = 2.46;
const POOL_DUR = 2.5;

/** Both the full-motion spiral and its calm reduced-motion counterpart share one builder so they stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, turns, lift, tilt, width, shift, puffs, beads, poolSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.28 : 1;
  const phase = fx.rand.range(0, TAU);
  const seedSpin = fx.rand.range(-0.25, 0.25);

  // The dye curls round an axis leaning toward the viewer: x right, y up, z toward the viewer.
  const R = radius * k;
  const L = lift * k;
  const sinT = Math.sin(tilt);
  const cosT = Math.cos(tilt);
  // Keep the lowest turn just above the water surface where the dye pool lies.
  const yBase = R * sinT * 0.8 + 0.2 * k;
  const spinArc = TAU * turns;
  const swirl = (0.5 + seedSpin) * motion;

  const spiralPoint = (s: number, u: number): [number, number, number] => {
    const theta = phase + spinArc * s + swirl * u;
    const r = R * (0.10 + 0.90 * Math.pow(s, 0.86)) * (0.93 + 0.07 * ease.outCubic(u));
    const h = L * Math.pow(s, 0.92) * (0.96 + 0.04 * u);
    const sinA = Math.sin(theta);
    const cosA = Math.cos(theta);
    return [r * cosA, yBase + r * sinA * sinT + h * cosT, -r * sinA * cosT + h * sinT];
  };

  // ---- 1. Dye pool on the water surface: spreads, swirls and shifts from the first colour to the second.
  const poolK = poolSize * k;
  fx.shape(dyePool, {
    name: 'spiralPool',
    space: 'ground',
    dur: POOL_DUR,
    size: (u) => poolK * keys([0, 0.18], [0.12, 0.88], [0.58, 1], [0.86, 0.62], [0.93, 0], [1, 0])(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: keys([0, 0], [0.08, 0.94], [0.5, 0.88], [0.78, 0.58], [0.9, 0], [1, 0]),
    glow: soft ? 0.08 : 0,
    p: {
      radius: keys([0, 0.34], [0.14, 0.76], [0.64, 0.86], [1, 0.86]),
      bulge: 0.11,
      arms: 1,
      twist: 1.3,
      width: 0.34,
      turn: (u) => ease.inOut(clamp01((u - 0.06) / 0.76)),
      phase: (u) => phase + u * 2.4 * motion,
      rim: 0.3,
    },
  });

  // ---- 2. Loose dye clouds carried up through the swirl; each turns from the first colour to the second over its life.
  fx.field({
    name: 'dyePuffs',
    sprite: 'puff',
    count: Math.round(puffs * 2.2 * fx.intensity),
    emit: 1.15,
    life: [0.9, 1.45],
    from3d: { shape: 'box', at: [0, yBase - R * 0.12, 0], w: R * 1.7, h: R * 1.05, d: R * 1.6 },
    dir: Math.PI / 2,
    spread: 0.95,
    speed: [0.18 * k, 0.62 * k],
    gravity: -0.38,
    drag: 0.9,
    gravityZ: 0,
    dragZ: 0.9,
    size: [0.14 * R, 0.32 * R],
    sizeOver: keys([0, 0.4], [0.24, 1], [0.78, 0.82], [1, 0]),
    rot: [-0.6, 0.6],
    spin: [-0.7, 0.7],
    color: ['primary', 'accent', 'secondary'],
    alpha: soft ? 0.42 : 1,
    alphaOver: keys([0, 0], [0.2, 1], [0.68, 0.72], [1, 0]),
    glow: soft ? 0.08 : 0,
    flow: { strength: 0.34 * motion, scale: 0.68, scroll: 1.0 * motion, z: 0.14 * motion },
  });

  // ---- 3. Glistening droplets shed along the curl: hot at birth, then passing the accent, the first and the second colour.
  fx.sprites({
    name: 'beads',
    sprite: 'mote',
    count: Math.round(beads * 1.5 * fx.intensity),
    emit: 1.1,
    life: [0.55, 1.05],
    from: { shape: 'ring', r: R * 0.52, at: [0, yBase + 0.18 * k] },
    flight: { from3d: { shape: 'sphere', at: [0, yBase + 0.18 * k, 0], r: R * 0.66 }, dragZ: 1.4, flowZ: 0.1 },
    dir: Math.PI / 2,
    spread: 1.1,
    speed: [0.14 * k, 0.62 * k],
    gravity: -0.18,
    drag: 1.6,
    wobble: { amp: 0.035 * k, freq: motion * 4.5 },
    size: [0.05 * k, 0.11 * k],
    aspect: [1, 1.7],
    sizeOver: keys([0, 0.35], [0.18, 1], [0.74, 0.7], [1, 0]),
    rot: [-0.7, 0.7],
    spin: [-1.4, 1.4],
    color: ['core', 'accent', 'primary', 'secondary'],
    alphaOver: keys([0, 0], [0.12, 1], [0.66, 0.8], [1, 0]),
    glow: 0.7,
  });

  // ---- 4. The dye spiral itself: one 3D curl written out from its inner tip, then a wave of the second colour
  // sweeps along it while a bright wet highlight rides its centre.
  const reveal = (u: number): number => ease.outCubic(clamp01(u / 0.32));
  const turnStart = 0.28;
  const turnEnd = 0.44 + 0.5 * shift;
  const boundary = (u: number): number => ease.inOut(clamp01((u - turnStart) / Math.max(0.14, turnEnd - turnStart)));
  const band = (u: number): number => width * k * keys([0, 0.4], [0.06, 1], [0.54, 1.04], [0.82, 0.86], [0.94, 0], [1, 0])(u);
  const segments = Math.min(112, Math.max(40, Math.round(34 + turns * 22)));
  const taper = (s: number): number => Math.pow(Math.sin(Math.PI * s), 0.36);
  const path = (s: number, u: number): [number, number, number] => spiralPoint(s, u);

  const greenPaint: readonly Role[] = ['accent', 'primary', 'primary', 'primary'];
  const bluePaint: readonly Role[] = ['secondary', 'secondary', 'accent', 'secondary'];
  const gleamPaint: readonly Role[] = ['core', 'core', 'accent', 'core', 'core'];

  fx.ribbon({
    name: 'dyeSpiral',
    dur: SPIRAL_DUR,
    head: reveal,
    tail: (u) => Math.min(boundary(u), reveal(u)),
    width: band,
    taper,
    color: greenPaint,
    alpha: 1,
    glow: soft ? 0.5 : 0.12,
    segments,
    path,
  });
  fx.ribbon({
    name: 'dyeSpiral',
    dur: SPIRAL_DUR,
    head: (u) => Math.min(boundary(u), reveal(u)),
    tail: 0,
    width: band,
    taper,
    color: bluePaint,
    alpha: 1,
    glow: soft ? 0.55 : 0.12,
    segments,
    path,
  });
  fx.ribbon({
    name: 'dyeSpiral',
    dur: SPIRAL_DUR,
    head: reveal,
    tail: 0,
    width: (u) => band(u) * 0.32,
    taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.5),
    color: gleamPaint,
    alpha: soft ? 0.95 : 1,
    glow: soft ? 0.95 : 0.2,
    segments,
    path,
  });

  fx.sound('splash', { at: 0.04, volume: 0.3, pitch: 0.95 });
  fx.sound('bubble', { at: 0.38, volume: 0.16, pitch: 0.8 });
}

export default defineEffect<Params>({
  id: 'liquid.dye-spiral-shift',
  title: 'Dye spiral turning colour',
  category: 'liquid',
  use: 'Place in a bowl, beaker or open water where a single ribbon of dye curls out from one colour and turns progressively to its second colour.',
  find: {
    en: [
      'green dye spiral turning blue',
      'dye spiral turning blue',
      'dye spiral colour shift',
      'single dye curl changing colour',
      'ink spiral turning blue in water',
      'tinted dye vortex',
    ],
    zh: ['绿色染料螺旋变蓝', '染料螺旋变色', '旋涡染料变蓝', '水中的染料螺旋', '墨水螺旋变色'],
  },
  events: ['water.splash', 'item.drop'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.1],
  extent: 2.25,
  extentMax: 4.0,
  kind: 'vortex',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 1.25, min: 0.7, max: 1.85, about: 'Half-size of the spiral at its widest turn, in units.' },
    turns: { default: 1.9, min: 1.1, max: 3.0, about: 'How many full windings the dye curl makes.' },
    lift: { default: 1.15, min: 0.45, max: 1.85, about: 'How far the curl climbs along its axis as it opens out.' },
    tilt: { default: 0.78, min: 0.32, max: 1.15, about: 'How far the swirl leans open toward the viewer, in radians.' },
    width: { default: 0.19, min: 0.1, max: 0.26, about: 'Thickness of the dye band, in units.' },
    shift: { default: 0.55, min: 0.22, max: 0.85, about: 'Share of the play over which the colour turns: low is quick, high is late and slow.' },
    puffs: { default: 26, min: 8, max: 48, about: 'How many loose clouds of dye drift up through the swirl.' },
    beads: { default: 12, min: 4, max: 24, about: 'How many glistening droplets ride the curl.' },
    poolSize: { default: 1.3, min: 0.75, max: 1.85, about: 'Half-size of the dye pool spreading on the water surface.' },
  },
  variants: {
    deepCurl: {
      about: 'A large, slow, deep-green-to-blue spiral with many windings that turns late over the pool.',
      colors: ['#0f9d7a', '#0b3fd6', '#5ce0ff', '#eafcff'],
      speed: 0.72,
      params: { radius: 1.7, turns: 3.0, lift: 1.55, width: 0.22, shift: 0.78, puffs: 40, beads: 18, poolSize: 1.6, tilt: 0.55 },
    },
    miniCup: {
      about: 'A tiny quick spiral for a small cup or a potion vial.',
      scale: 0.72,
      speed: 1.2,
      params: { radius: 0.95, turns: 1.5, lift: 0.7, width: 0.16, shift: 0.4, puffs: 18, beads: 10, poolSize: 1.05, tilt: 1.0 },
    },
    mintyFizz: {
      about: 'A bright mint spiral with brisk swirl and many bubbles that turns early.',
      colors: ['#7dffb0', '#25c9ff', '#f4ffd0', '#ffffff'],
      speed: 1.35,
      params: { radius: 1.1, turns: 2.7, width: 0.24, shift: 0.32, puffs: 40, beads: 22, tilt: 0.95 },
    },
    slowViolet: {
      about: 'A broad, calm violet-to-indigo spiral that lingers over a wide pool.',
      colors: ['#b45cff', '#3b2bd0', '#ff8ce0', '#fff0ff'],
      speed: 0.75,
      params: { radius: 1.45, turns: 1.6, lift: 1.0, width: 0.25, shift: 0.8, puffs: 34, beads: 16, poolSize: 1.5, tilt: 0.45 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
