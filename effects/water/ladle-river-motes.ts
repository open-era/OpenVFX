import { clamp01, defineEffect, ease, keys, TAU, type Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { moteCluster, riverHalo, riverLadle } from '../../shapes/ladle-river-motes.ts';

type Params = 'motes' | 'size' | 'dip' | 'lift' | 'flow' | 'spread' | 'ripple' | 'tilt';

const DURATION = 2.6;
const BOWL_X = -0.42;
const BOWL_Y = -0.24;
const LIP_X = -0.07;
const LIP_Y = 0.03;

function build(fx: Fx<Params>): void {
  const { motes, size, dip, lift, flow, spread, ripple, tilt } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const S = size * k;
  const phase = fx.rand.next() * TAU;
  const drift = (fx.rand.next() - 0.5) * 0.16;
  const lean = (fx.rand.next() - 0.5) * 0.12;
  const dipY = -(0.08 + 0.42 * dip);

  // Ladle motion, keyed in bowl-centre coordinates (u is the fraction of the whole play).
  const bxs = keys([0, 0.6], [0.115, 0.44], [0.21, 0.02], [0.27, 0.16], [0.365, 0.34], [0.6, 0.44], [0.82, 0.52], [0.94, 0.68], [1, 0.82]);
  const bys = keys([0, 0.62], [0.115, 0.3], [0.21, dipY], [0.27, dipY - 0.015], [0.365, dipY], [0.6, lift], [0.82, lift + 0.05], [0.94, lift + 0.32], [1, lift + 0.48]);
  const rots = keys([0, 0.12 - 0.25 * tilt], [0.21, -0.1], [0.365, -0.02], [0.6, tilt], [0.82, tilt + 0.05], [1, tilt + 0.1]);
  const scales = keys([0, 1], [0.8, 1], [0.9, 0.78], [0.985, 0], [1, 0]);
  const bxAt = (u: number): number => bxs(u) + drift;
  const rotAt = (u: number): number => rots(u) + lean;
  const posAt = (u: number): [number, number] => {
    const th = rotAt(u);
    const c = Math.cos(th);
    const s = Math.sin(th);
    const sc = S * scales(u);
    return [bxAt(u) - sc * (BOWL_X * c - BOWL_Y * s), bys(u) - sc * (BOWL_X * s + BOWL_Y * c)];
  };
  const bowlAt = (t: number): [number, number] => {
    const u = clamp01(t / DURATION);
    return [bxAt(u), bys(u)];
  };
  const lipAt = (t: number): [number, number] => {
    const u = clamp01(t / DURATION);
    const th = rotAt(u);
    const c = Math.cos(th);
    const s = Math.sin(th);
    const sc = S * scales(u);
    return [bxAt(u) + sc * (LIP_X * c - LIP_Y * s), bys(u) + sc * (LIP_X * s + LIP_Y * c)];
  };

  const [ox, oy] = bowlAt(1.45);
  const moteOrigin: [number, number] = [ox, oy + 0.18 * S];
  const lipMid = lipAt(1.26);
  const dipX = 0.06 + drift;
  const scoopFlow = Math.sqrt(flow);

  // 1. The river current: a rolling band crossing the frame and glowing motes drifting through it.
  fx.ribbon({
    name: 'current',
    at: 0,
    dur: DURATION,
    path: (s: number, u: number): [number, number] => {
      const x = -1.72 + s * 3.44;
      const w = phase + u * TAU * 2.1 * flow;
      const y = -0.17 + 0.055 * Math.sin(s * 8.5 - w) + 0.03 * Math.sin(s * 15 - w * 1.6 + 1.3);
      return [x, y];
    },
    head: keys([0, 0], [0.135, 1], [1, 1]),
    tail: keys([0, 0], [0.63, 0], [0.955, 1], [1, 1]),
    width: (u: number): number => 0.34 * keys([0, 0.35], [0.06, 1], [0.86, 1], [1, 0.4])(u),
    taper: (s: number): number => 0.3 + 0.7 * Math.pow(Math.sin(Math.PI * clamp01(s)), 0.45),
    color: ['primary', 'secondary', 'accent'],
    alpha: 1,
    glow: 0.55,
    segments: 28,
  });
  fx.sprites({
    name: 'current',
    sprite: 'mote',
    at: 0.08,
    dur: 1.46,
    rate: 52 * fx.intensity,
    life: [0.55, 0.95],
    from: { shape: 'line', from: [-1.6, -0.14], to: [-1.3, -0.07] },
    dir: 0,
    spread: 0.16,
    speed: [1.25 * scoopFlow, 2.15 * scoopFlow],
    gravity: 0,
    wobble: { amp: 0.045, freq: 4.5 },
    size: [0.045, 0.085],
    sizeOver: keys([0, 0], [0.18, 1], [0.72, 0.9], [1, 0]),
    alphaOver: keys([0, 0.2], [0.16, 1], [0.72, 0.85], [1, 0]),
    color: ['accent', 'primary', 'secondary'],
    glow: 0.8,
  });

  // 2. Rings and droplets where the bowl breaks the surface and again as it leaves.
  fx.shape(ring, {
    name: 'ripples',
    at: 0.5,
    dur: 0.95,
    pos: [dipX, -0.16],
    size: [1.08 * ripple * k, 0.35 * ripple * k],
    color: 'accent',
    color2: 'primary',
    glow: 0.65,
    alpha: keys([0, 0], [0.07, 1], [0.55, 0.8], [1, 0]),
    p: {
      radius: (u: number): number => 0.26 + 0.54 * ease.outCubic(u),
      width: keys([0, 0.22], [0.25, 0.12], [1, 0.04]),
      bloom: 0.65,
    },
  });
  fx.shape(ring, {
    name: 'ripples',
    at: 0.93,
    dur: 0.85,
    pos: [0.28 + drift, -0.16],
    size: [0.82 * ripple * k, 0.27 * ripple * k],
    color: 'primary',
    color2: 'accent',
    glow: 0.6,
    alpha: keys([0, 0], [0.08, 1], [0.55, 0.8], [1, 0]),
    p: {
      radius: (u: number): number => 0.28 + 0.52 * ease.outCubic(u),
      width: keys([0, 0.2], [0.3, 0.11], [1, 0.04]),
      bloom: 0.6,
    },
  });
  fx.sprites({
    name: 'ripples',
    sprite: 'spark',
    at: 0.5,
    emit: 0.13,
    count: Math.round(11 * fx.intensity),
    life: [0.32, 0.56],
    from: { shape: 'arc', r: 0.34 * k, a0: 0.42, a1: 2.62, at: [dipX, -0.13] },
    speed: [1.15 * k, 2.35 * k],
    gravity: 5.6,
    drag: 0.5,
    size: [0.045, 0.085],
    aspect: [1.3, 2.3],
    rot: 'velocity',
    color: ['core', 'primary', 'accent'],
    alphaOver: keys([0, 0.8], [0.15, 1], [0.7, 0.8], [1, 0]),
    glow: 0.75,
  });

  // 3. A glow around the bowl that grows as the gathered motes light it.
  fx.shape(riverHalo, {
    name: 'glow',
    at: 0.5,
    dur: 1.6,
    pos: (u: number): [number, number] => {
      const [x, y] = bowlAt(0.5 + u * 1.6);
      return [x, y + 0.03 * S];
    },
    size: (u: number): number => 0.96 * S * keys([0, 0.3], [0.15, 0.85], [0.42, 1.05], [0.68, 0.95], [0.88, 0.4], [1, 0])(u),
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    alpha: keys([0, 0], [0.12, 0.5], [0.42, 0.92], [0.7, 0.8], [0.88, 0.35], [1, 0]),
    glow: 0.85,
  });

  // 4. The long-handled ladle itself: the object the play happens with.
  fx.shape(riverLadle, {
    name: 'ladle',
    dur: DURATION,
    size: (u: number): number => S * scales(u),
    pos: (u: number): [number, number] => posAt(u),
    rot: (u: number): number => rotAt(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: 1,
    glow: 0.2,
    p: {
      gleam: keys([0, -1.5], [0.06, -1.35], [0.78, 1.35], [1, 1.5]),
      fill: keys([0, 0], [0.22, 0.25], [0.34, 0.85], [0.6, 1], [0.82, 0.72], [1, 0.2]),
    },
  });

  // 5. The cluster of motes gathered in the bowl, carried up with it.
  fx.shape(moteCluster, {
    name: 'motes',
    at: 0.5,
    dur: 1.5,
    pos: (u: number): [number, number] => {
      const [x, y] = bowlAt(0.5 + u * 1.5);
      return [x, y + 0.05 * S];
    },
    size: (u: number): number => S * keys([0, 0.06], [0.12, 0.42], [0.5, 0.62], [0.74, 0.58], [0.9, 0.3], [1, 0])(u),
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    alpha: keys([0, 0], [0.1, 0.65], [0.36, 0.98], [0.58, 0.95], [0.74, 0.55], [0.9, 0.2], [1, 0]),
    glow: 0.7,
    p: { spread: 0.72 * (0.72 + 0.28 * spread) },
  });

  // 6. The sheet of water pouring from the lip back into the river, with drops shed from it.
  const dripAt = 0.95;
  const dripDur = 1.22;
  fx.ribbon({
    name: 'drip',
    at: dripAt,
    dur: dripDur,
    path: (s: number, u: number): [number, number] => {
      const lip = lipAt(dripAt + u * dripDur);
      const fall = Math.max(0.35, lip[1] + 0.2);
      const reach = fall * (0.45 + 0.55 * ease.outCubic(u));
      const x = lip[0] + 0.04 + s * 0.1 * Math.sin(s * 2.4 + u * 5) * (0.4 + 0.6 * s) + 0.02 * Math.sin(u * 9 + s * 4);
      const y = lip[1] - 0.03 - s * reach;
      return [x, y];
    },
    head: keys([0, 0.04], [0.16, 1], [1, 1]),
    tail: keys([0, 0], [0.55, 0], [0.96, 1], [1, 1]),
    width: (u: number): number => 0.125 * keys([0, 0.25], [0.16, 1], [0.72, 0.72], [1, 0.3])(u),
    taper: (s: number): number => 0.25 + 0.75 * Math.pow(Math.sin(Math.PI * clamp01(s)), 0.5),
    color: ['core', 'primary', 'accent'],
    alpha: 1,
    glow: 0.5,
    segments: 16,
  });
  fx.sprites({
    name: 'drip',
    sprite: 'spark',
    at: 0.98,
    emit: 0.56,
    count: Math.round(15 * fx.intensity),
    life: [0.28, 0.42],
    from: { shape: 'disc', r: 0.075 * k, at: lipMid },
    dir: -Math.PI / 2,
    spread: 0.85,
    speed: [0.2, 0.7],
    gravity: 5.6,
    drag: 0.2,
    size: [0.04, 0.075],
    aspect: [1.4, 2.4],
    rot: 'velocity',
    color: ['core', 'primary', 'accent'],
    alphaOver: keys([0, 0.8], [0.15, 1], [0.72, 0.8], [1, 0]),
    glow: 0.7,
  });

  // 7. The lifted motes rising in a glowing fan out of the bowl.
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    at: 1.22,
    emit: 0.42,
    count: Math.round(motes * fx.intensity),
    life: [0.58, 0.88],
    from: { shape: 'disc', r: 0.18 * S, at: moteOrigin },
    dir: Math.PI / 2 + lean * 0.8,
    spread: 0.75 + 1.25 * spread,
    speed: [0.7, 1.55],
    gravity: -0.95,
    drag: 0.65,
    size: [0.075, 0.155],
    sizeOver: keys([0, 0.35], [0.12, 1], [0.6, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.62, 1], [0.85, 0.55], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.9,
  });

  fx.sound('splash', { at: 0.5, volume: 0.55, pitch: 0.95 });
  fx.sound('water', { at: 0.72, volume: 0.42, pitch: 1.05 });
  fx.sound('shimmer', { at: 1.12, volume: 0.5, pitch: 1.08 });
  fx.sound('chime', { at: 1.46, volume: 0.34, pitch: 1.22 });
  fx.sound('drip', { at: 1.78, volume: 0.3, pitch: 1 });
}

export default defineEffect({
  id: 'water.ladle-river-motes',
  title: 'Ladle scooping river motes',
  category: 'water',
  use: 'Play at a riverbank or glowing stream where a long-handled ladle dips into the current and lifts a cluster of glowing motes.',
  find: {
    en: ['ladle scooping glowing river motes', 'ladle dip into river current', 'scoop glowing motes from a river', 'long handled ladle skim', 'river current glowing particles'],
    zh: ['长柄勺舀起河面光点', '舀勺捞起河中荧光微粒', '河面光尘舀取'],
  },
  events: ['water.splash', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  extentMax: 2.75,
  center: [0, 0.8],
  elemental: true,
  kind: 'motes',
  objects: ['ladle'],
  source: 'star-rivers/keeper-ladle-skim-ritual',
  params: {
    motes: { default: 32, min: 10, max: 56, about: 'Glowing motes lifted out of the ladle.' },
    size: { default: 0.82, min: 0.62, max: 1.02, about: 'Size of the ladle and its bowl in units.' },
    dip: { default: 0.55, min: 0.3, max: 0.8, about: 'How deep the bowl sinks into the river.' },
    lift: { default: 1.1, min: 0.75, max: 1.5, about: 'Height the bowl rises above the river carrying the motes.' },
    flow: { default: 1, min: 0.5, max: 1.8, about: 'Speed of the river current and the motes drifting in it.' },
    spread: { default: 0.9, min: 0.45, max: 1.5, about: 'How wide the released motes fan out as they rise.' },
    ripple: { default: 1.05, min: 0.65, max: 1.55, about: 'Width of the ripple rings spreading on the river.' },
    tilt: { default: 0.28, min: 0.08, max: 0.52, about: 'How far the handle leans back as the ladle lifts.' },
  },
  variants: {
    moonlit: {
      about: 'A slow silver-violet night ritual that lifts the motes high in a wide fan.',
      colors: ['#a8b8ff', '#3b2e8f', '#ffe7ff'],
      speed: 0.82,
      params: { lift: 1.38, motes: 38, spread: 1.25, ripple: 1.3, flow: 0.75, size: 0.88 },
    },
    goldenRush: {
      about: 'A fast, bright golden scoop that throws a big spray of motes.',
      colors: ['#ffb347', '#b64d12', '#fff0a8'],
      speed: 1.3,
      params: { motes: 44, spread: 1.35, lift: 1.32, size: 0.94, flow: 1.4, ripple: 0.95, dip: 0.68 },
    },
    quietDip: {
      about: 'A small quick teal dip with only a few motes and no falling sheet.',
      colors: ['#5fe8c4', '#18757f', '#e4fff5'],
      speed: 1.12,
      parts: { drip: { off: true } },
      params: { motes: 14, size: 0.7, lift: 0.86, spread: 0.55, ripple: 1.25, flow: 1.35, dip: 0.42, tilt: 0.16 },
    },
  },
  build,
  reduced: build,
});
