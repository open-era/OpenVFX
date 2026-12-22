import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

type Params = 'strands' | 'length' | 'spring' | 'thickness' | 'whip' | 'crumbs' | 'slice';

const DURATION = 1.6;
const CUT_AT = 0.09;
const REST_Y = 0.5;

interface Strand {
  L: number;
  y0: number;
  z0: number;
  phase: number;
  kw: number;
  phWhip: number;
  zDir: number;
  droop: number;
  lift: number;
}

/** Filament roles per strand, from the cut end (s=0) to the far end (s=1). */
const STRAND_PAINT: readonly (readonly ['core' | 'primary' | 'secondary' | 'accent', 'core' | 'primary' | 'secondary' | 'accent', 'core' | 'primary' | 'secondary' | 'accent'])[] = [
  ['core', 'primary', 'accent'],
  ['primary', 'secondary', 'primary'],
  ['accent', 'core', 'secondary'],
  ['secondary', 'accent', 'primary'],
  ['primary', 'core', 'accent'],
];

/** Shared builder; `calm` is reduced motion: a softer spring, a gentler curl, the same parts and sounds. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { strands, length, spring, thickness, whip, crumbs, slice } = fx.p as Record<Params, number>;
  const n = Math.max(3, Math.min(6, Math.round(strands)));
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const whipK = (calm ? 0.42 : 1) * whip;
  const springK = (calm ? 0.55 : 1) * spring;
  const liftK = calm ? 0.6 : 1;

  // Per-strand depth, height, length and wave phase come from the play seed.
  const list: Strand[] = [];
  for (let i = 0; i < n; i += 1) {
    const mid = (n - 1) / 2;
    const t = n > 1 ? (i - mid) / mid : 0;
    list.push({
      z0: t * 0.34 + fx.rand.range(-0.05, 0.05),
      y0: REST_Y + (i % 2 === 0 ? 0.06 : -0.06) + fx.rand.range(-0.03, 0.03),
      L: length * fx.rand.range(0.86, 1.08),
      phase: fx.rand.angle(),
      kw: fx.rand.range(1.6, 2.6),
      phWhip: fx.rand.range(-0.85, 0.85),
      zDir: i % 2 === 0 ? 1 : -1,
      droop: fx.rand.range(0.06, 0.13),
      lift: fx.rand.range(0.4, 0.62),
    });
  }

  // 1. A half strand in space: cut end at the slice, far end out along +-x, curling and whipping in y and z.
  const halfPath = (side: number, st: Strand) => (s: number, u: number): Vec3 => {
    const t = Math.max(0, u * DURATION - CUT_AT);
    const on = t <= 0 ? 0 : 1 - Math.exp(-14 * t);
    const e9 = 1 - Math.exp(-8 * t);
    const ph = st.phWhip + (side > 0 ? 0.72 : -0.48);
    // Spring apart with a clear overshoot and recoil as the released ends pull back.
    const sep = 0.008 + springK * e9 * (1 + 0.22 * Math.exp(-2.6 * t) * Math.sin(9.5 * t));
    const yCut = st.y0 + (side > 0 ? 1 : 0.78) * whipK * liftK * st.lift * on * Math.exp(-3.2 * t) * Math.sin(11.2 * t + (side > 0 ? 0.35 : -0.55));
    const zCut = st.z0 + side * 0.15 * whipK * e9
      + st.zDir * 0.14 * whipK * liftK * on * Math.exp(-3.2 * t) * Math.sin(10.6 * t + ph * 2);
    const curl = whipK * on * (0.52 * (1 - Math.exp(-7 * t)) + 1.15 * Math.exp(-2.8 * t) * (0.55 + 0.45 * Math.sin(12.6 * t + ph)));
    const travelAmp = whipK * 0.6 * on * Math.exp(-2.5 * t);
    const zCurl = whipK * on * (0.3 * st.zDir * (1 - Math.exp(-8 * t))
      + 0.85 * liftK * Math.exp(-2.8 * t) * Math.sin(10.8 * t + ph * 1.7));
    const zTravelAmp = whipK * 0.48 * on * Math.exp(-2.6 * t);
    let px = side * sep;
    let py = yCut;
    let pz = zCut;
    const steps = 5;
    const ds = s / steps;
    for (let j = 0; j < steps; j += 1) {
      const q = (j + 0.5) * ds;
      const near = (1 - q) ** 1.45;
      const nearZ = (1 - q) ** 1.35;
      let theta = -st.droop * q + 0.18 * Math.sin(Math.PI * q * st.kw * 2 + st.phase)
        + curl * near + travelAmp * Math.sin(q * 4.6 - 13.5 * t + ph) * (0.3 + 0.7 * q);
      if (theta > 1.35) theta = 1.35;
      if (theta < -0.55) theta = -0.55;
      const phi = 0.2 * Math.sin(Math.PI * q * st.kw * 1.7 + st.phase * 1.7 + 1.1)
        + zCurl * nearZ + zTravelAmp * Math.sin(q * 4 - 12.6 * t + ph * 1.3) * (0.25 + 0.75 * q);
      const cp = Math.cos(phi);
      px += side * Math.cos(theta) * cp * st.L * ds;
      py += Math.sin(theta) * st.L * ds;
      pz += Math.sin(phi) * st.L * ds;
    }
    return [px, py, pz];
  };

  const strandWidth = thickness * k;
  const widthCurve = keys([0, 1], [0.8, 1], [0.95, 0], [1, 0]);
  const alphaCurve = keys([0, 1], [0.8, 1], [0.95, 0], [1, 0]);
  const taper = (s: number): number => 0.5 + 0.5 * Math.sin(Math.PI * s) ** 0.5;
  for (let i = 0; i < list.length; i += 1) {
    const st = list[i]!;
    const paint = STRAND_PAINT[i % STRAND_PAINT.length]!;
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'noodles',
        segments: 18,
        path: halfPath(side, st),
        width: (u) => strandWidth * widthCurve(u),
        taper,
        color: paint,
        alpha: alphaCurve,
        glow: soft ? 0.32 : 0,
      });
    }
  }

  // 2. The blade's cut: a bright diagonal stroke through the bundle from top-back to bottom-front, then wiped away.
  const bladeH = 1.15 * slice + 0.2;
  fx.ribbon({
    name: 'cut',
    dur: 0.32,
    segments: 12,
    path: (s, u): Vec3 => [0.02 + 0.09 * (s - 0.5) * (1 - 0.2 * u), 0.03 + (1 - s) * bladeH, (s - 0.5) * 0.9],
    head: keys([0, 0.06], [0.22, 1], [1, 1]),
    width: (u) => 0.2 * k * keys([0, 0.55], [0.18, 1], [0.5, 0.95], [0.8, 0.4], [1, 0])(u),
    taper: (s) => Math.sin(Math.PI * s) ** 0.45,
    color: ['accent', 'core', 'accent'],
    alpha: 1,
    glow: soft ? 0.9 : 0,
  });

  // 3. Crumbs and flour springing up and out of the cut, in depth as on the plane, then falling back.
  fx.field({
    name: 'crumbs',
    sprite: 'mote',
    count: Math.round(crumbs * fx.intensity),
    at: CUT_AT,
    emit: 0.05,
    life: [0.42, 0.85],
    from3d: { shape: 'box', at: [0, REST_Y, 0], w: 0.14, h: 0.34, d: 0.72 },
    dir: Math.PI / 2,
    spread: 1.85,
    tilt: 0.22,
    speed: [1.15, 3.6],
    gravity: 3.5,
    drag: 1.2,
    size: [0.04, 0.085],
    sizeOver: keys([0, 0.55], [0.1, 1], [0.7, 0.78], [1, 0]),
    alphaOver: keys([0, 0.55], [0.06, 1], [0.52, 0.9], [1, 0]),
    color: ['core', 'primary', 'secondary'],
    glow: soft ? 0.38 : 0,
  });

  // 4. Contact mark on the board: a spread of loose flour that springs outwards with the cut and thins away.
  fx.shape(ring, {
    name: 'flour',
    space: 'ground',
    pos: [0, 0, 0],
    at: CUT_AT - 0.02,
    dur: 0.82,
    size: (u) => k * (0.26 + 0.52 * ease.outCubic(u)),
    color: 'secondary',
    color2: 'primary',
    alpha: keys([0, 0], [0.1, 0.62], [0.5, 0.44], [0.85, 0.2], [1, 0]),
    glow: soft ? 0.28 : 0,
    p: { radius: 0.8, width: (u) => 0.16 * keys([0, 0.5], [0.12, 1], [0.6, 0.62], [1, 0])(u), bloom: soft ? 0.6 : 0 },
  });

  fx.feel({ at: CUT_AT, shake: 0.1 });
  fx.sound('slash', { at: 0, volume: 0.9 });
  fx.sound('whoosh', { at: CUT_AT + 0.03, volume: 0.55, pitch: 1.35 });
  fx.sound('pop', { at: CUT_AT + 0.14, volume: 0.4, pitch: 1.6 });
}

export default defineEffect({
  id: 'slash.sliced-noodles',
  title: 'Sliced noodles',
  category: 'slash',
  use: 'Play at the cut point of a springy bundle of noodle strands when a blade slices it and the two halves whip apart and recoil.',
  find: {
    en: ['sliced noodles springing apart', 'cut noodles recoil', 'springy noodle strands snap apart', 'sliced dough strands', 'noodles spring apart'],
    zh: ['切开的弹簧面条弹开', '面条切断回弹', '切面条约起', '切断的面条弹开', '切面弹开'],
  },
  events: ['attack.slash', 'hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 2,
  extentMax: 2.5,
  kind: 'cord',
  objects: [],
  params: {
    strands: { default: 5, min: 3, max: 6, about: 'Noodle strands in the bundle (each cut into two halves).' },
    length: { default: 1.15, min: 0.85, max: 1.45, about: 'Length of each noodle half before the cut.' },
    spring: { default: 0.62, min: 0.3, max: 0.95, about: 'How far the cut ends spring apart, in effect units.' },
    thickness: { default: 0.13, min: 0.08, max: 0.2, about: 'Width of each noodle strand.' },
    whip: { default: 1, min: 0.35, max: 1.6, about: 'Strength of the springy whip and curl after the cut.' },
    crumbs: { default: 70, min: 20, max: 140, about: 'Flour and dough crumbs that fly off the cut.' },
    slice: { default: 1, min: 0.55, max: 1.45, about: 'Height of the blade flash across the bundle.' },
  },
  variants: {
    ramen: {
      about: 'Thick golden noodles that barely uncoil after a bold cut.',
      colors: ['#f4c95d', '#b06a1f', '#fff1c1'],
      params: { strands: 4, thickness: 0.19, spring: 0.46, whip: 0.62, crumbs: 45, slice: 1.1 },
      speed: 0.92,
    },
    angelHair: {
      about: 'A fine bundle of pale strands that whip far and curl tightly.',
      colors: ['#fff0c4', '#c9954d', '#ffe27a'],
      params: { strands: 6, thickness: 0.08, length: 1.4, spring: 0.84, whip: 1.5, crumbs: 100, slice: 0.9 },
      speed: 1.08,
    },
    chiliOil: {
      about: 'Bright red chilli-oil noodles that spring fast and scatter plenty of crumbs.',
      colors: ['#ff6a2b', '#9c1a10', '#ffd166'],
      params: { spring: 0.9, whip: 1.35, crumbs: 132, thickness: 0.15, slice: 1.35 },
      speed: 1.22,
    },
    cleanCut: {
      about: 'A tidy, flour-free cut that springs apart slowly and settles.',
      colors: ['#eaf7ff', '#6c93b8', '#bfe6ff'],
      params: { crumbs: 20, whip: 0.42, spring: 0.4, slice: 0.7 },
      speed: 0.82,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
