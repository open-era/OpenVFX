import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { wetLeaf } from '../../shapes/wet-leaf-bough.ts';

type Keys = 'leaves' | 'leafSize' | 'sway' | 'drops' | 'dropSize' | 'speed' | 'spread' | 'fallSpeed' | 'splash' | 'rippleSize';

const duration = 2.3;
const ground = 0;
const freq = 1.75;
const omega = Math.PI * 2 * freq;

/** Resting curve of the wet bough: [right, height, depth], base at the left, arching up to the right. */
const boughRest = (s: number): Vec3 => [
  (1 - s) * (1 - s) * -1.05 + 2 * s * (1 - s) * 0.18 + s * s * 1.08,
  (1 - s) * (1 - s) * 1.04 + 2 * s * (1 - s) * 1.98 + s * s * 1.68,
  0.16 * Math.sin(Math.PI * s) - 0.04,
];

/** Decaying shudder envelope over seconds. */
const shudder = (t: number): number => Math.min(1, t / 0.055) * Math.exp(-2.3 * Math.max(0, t - 0.05));

function wetLeafShake(fx: Fx<Keys>, calm: boolean): void {
  const { leaves, leafSize, sway, drops, dropSize, speed, spread, fallSpeed, splash, rippleSize } = fx.p as Record<Keys, number>;
  const amp = sway * (calm ? 0.34 : 1);
  const kick = calm ? 0.6 : 1;
  const n = Math.max(3, Math.round(leaves));
  const rand = fx.rand;
  const waveAt = [0.1, 0.43, 0.76];

  // Spatial bough: the root barely moves and the tip swings the most, with depth sway to match.
  const bough = (s: number, u: number): Vec3 => {
    const t = duration * u;
    const env = shudder(t);
    const wave = Math.sin(omega * t - 1.15 * s) * env;
    const along = Math.cos(omega * t - 1.15 * s - 0.6) * env * 0.35;
    const p0 = boughRest(s);
    const p1 = boughRest(Math.min(1, s + 0.02));
    const p2 = boughRest(Math.max(0, s - 0.02));
    const tx = p1[0] - p2[0];
    const ty = p1[1] - p2[1];
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;
    const lever = 0.24 + 0.76 * s;
    const a = amp * lever;
    return [
      p0[0] + nx * a * wave + (tx / len) * a * along,
      p0[1] + ny * a * wave + (ty / len) * a * along,
      p0[2] + 0.75 * a * Math.cos(omega * t - 1.15 * s - 0.3) * env,
    ];
  };
  const project = (p: Vec3): Vec2 => [p[0], p[1]];
  const opening = (u: number): number => Math.min(1, u / 0.03) * Math.min(1, Math.max(0, (0.93 - u) / 0.1));
  const leafFade = keys([0, 0], [0.03, 1], [0.85, 1], [0.97, 0], [1, 0]);

  // The woody bough, named as an object so a game that draws its own foliage can switch it off.
  fx.ribbon({
    name: 'branch', dur: duration, segments: 22, head: 1, tail: 0, glow: 0,
    path: (s, u) => project(bough(s, u)),
    width: u => 0.165 * opening(u),
    taper: s => 1 - 0.62 * s,
    color: ['secondary', 'primary', 'accent'],
    alpha: keys([0, 1], [0.9, 1], [0.96, 0], [1, 0]),
  });

  for (let i = 0; i < n; i++) {
    const s = 0.19 + 0.75 * (i + 0.35) / n;
    const side = i % 2 ? 1 : -1;
    const p1 = boughRest(Math.min(1, s + 0.02));
    const p2 = boughRest(Math.max(0, s - 0.02));
    const tangent = Math.atan2(p1[1] - p2[1], p1[0] - p2[0]);
    const openAngle = rand.range(0.72, 1.16);
    const angle0 = tangent + side * openAngle;
    const yaw0 = rand.range(-0.32, 0.32);
    const length = 0.95 * leafSize * rand.range(0.86, 1.06);
    const lag = 1.2 * s + rand.range(0, 0.34) + (side > 0 ? 0 : 0.22);
    const flex = (sway / 0.3) * 0.46 * (calm ? 0.4 : 1);
    const bend0 = rand.range(-0.05, 0.05);
    const halfH = length / 1.82;
    const halfW = halfH * 0.9;

    const angle = (u: number): number => {
      const t = duration * u;
      return angle0 + side * flex * shudder(t) * Math.sin(omega * t - lag);
    };
    const yaw = (u: number): number => {
      const t = duration * u;
      return yaw0 + side * 0.22 * (sway / 0.3) * (calm ? 0.4 : 1) * shudder(t) * Math.cos(omega * t - lag - 0.3);
    };
    const joint = (u: number): Vec3 => bough(s, u);
    const axis = (u: number): Vec3 => {
      const a = angle(u);
      const y = yaw(u);
      return [Math.cos(a) * Math.cos(y), Math.sin(a), Math.cos(a) * Math.sin(y)];
    };
    const mid = (u: number): Vec2 => {
      const j = joint(u);
      const d = axis(u);
      return [j[0] + d[0] * length * 0.46, j[1] + d[1] * length * 0.46];
    };
    const rot = (u: number): number => Math.atan2(axis(u)[1], axis(u)[0]) - Math.PI / 2;
    const bend = (u: number): number => {
      const t = duration * u;
      return bend0 + side * 0.13 * (sway / 0.3) * (calm ? 0.4 : 1) * shudder(t) * Math.sin(omega * t - lag - 0.5);
    };
    const glint = (u: number): number => {
      const t = duration * u;
      return 0.72 + 0.28 * Math.cos(omega * t - lag);
    };

    // Back-facing leaves swap the two blade roles for depth, so both keep their own hue without muddying.
    const front = side > 0;
    fx.shape(wetLeaf, {
      name: 'leaves', dur: duration, pos: mid, rot, size: [halfW, halfH],
      color: front ? 'primary' : 'secondary', color2: front ? 'secondary' : 'primary', color3: 'accent',
      alpha: leafFade, glow: 0.05, p: { bend, glint },
    });
  }

  // Raindrops leave the wet foliage in three decaying waves. Each layer covers the whole bough volume: the planar
  // box is its 2D projection and the sphere gives the depth spread for a floor-view 3D host.
  const foliage: Vec3 = [0.38, 1.84, 0.06];
  const leafScale = 0.72 + 0.28 * leafSize;
  const boxW = 1.85 * leafScale;
  const boxH = 0.78 * leafScale;
  const dropR = Math.min(boxW, boxH) * 0.42;
  for (let k = 0; k < waveAt.length; k++) {
    const at = waveAt[k]!;
    const v = speed * kick * (1 - 0.2 * k);
    const share = k === 0 ? 1 : k === 1 ? 0.85 : 0.62;
    const count = Math.max(1, Math.round(drops * n * share * fx.intensity));
    fx.sprites({
      name: 'drops', sprite: 'drop', at, count, emit: 0.075, life: [0.75, 1.12], drag: 0.9,
      from: { shape: 'box', w: boxW, h: boxH, at: [foliage[0], foliage[1]] },
      flight: { from3d: { shape: 'sphere', at: foliage, r: dropR }, dragZ: 1.25 },
      dir: 0.3, spread, speed: [v * 0.36, v], gravity: fallSpeed,
      size: [dropSize * 0.62, dropSize * (1.0 + 0.25 * fx.look.edge)],
      aspect: [1.05, 1.42], rot: 'velocity', velocityStretch: { amount: 0.22, max: 2.4 },
      sizeOver: keys([0, 0.72], [0.14, 1], [1, 0]),
      color: ['core', 'accent', 'accent', 'accent'], glow: 0.5,
      each: (q) => { q.size *= clamp01((q.y - (ground - 0.04)) / 0.22); },
    });
  }
  // A few last beads let go and drop almost straight down as the bough settles.
  fx.sprites({
    name: 'drops', sprite: 'drop', at: 1.14, count: Math.max(1, Math.round(0.85 * n * fx.intensity)), emit: 0.08,
    life: [0.55, 0.85], drag: 0.25,
    from: { shape: 'box', w: boxW * 0.85, h: boxH * 0.7, at: [foliage[0], foliage[1]] },
    flight: { from3d: { shape: 'sphere', at: foliage, r: dropR * 0.8 }, dragZ: 1.1 },
    dir: -0.5, spread: 0.35, speed: [0.15, 0.55], gravity: fallSpeed,
    size: [dropSize * 0.55, dropSize * 0.92], aspect: [1.06, 1.44], rot: 'velocity',
    sizeOver: keys([0, 0.8], [0.18, 1], [1, 0]),
    color: ['core', 'accent', 'accent', 'accent'], glow: 0.5,
    each: (q) => { q.size *= clamp01((q.y - (ground - 0.04)) / 0.22); },
  });

  // Ground contact: rings spreading where the drops hit the wet floor, and small spray bounced back up.
  const rippleBoxW = 2.1 * leafScale;
  const rippleAt = 0.46;
  const rippleEmit = 0.96;
  fx.sprites({
    name: 'splash', space: 'ground', flat: true, sprite: 'ring',
    at: rippleAt, emit: rippleEmit, count: Math.max(1, Math.round(splash * fx.intensity)),
    from: { shape: 'box', w: rippleBoxW, h: 0.28, at: [1.05, ground] },
    speed: 0, life: [0.55, 0.78],
    size: [rippleSize * 0.7, rippleSize],
    sizeOver: (u) => 0.25 + 0.8 * ease.outCubic(u),
    alphaOver: keys([0, 1], [0.5, 1], [1, 0]),
    color: 'accent', glow: 0.45,
  });
  fx.sprites({
    name: 'splash', sprite: 'mote', at: rippleAt + 0.02, emit: rippleEmit - 0.02,
    count: Math.max(1, Math.round(splash * 2.2 * fx.intensity)),
    life: [0.16, 0.32], from: { shape: 'box', w: rippleBoxW, h: 0.24, at: [1.05, ground] },
    dir: Math.PI / 2, spread: 1.9, speed: [0.5, 1.4], gravity: fallSpeed * 0.9, drag: 0.6,
    size: [dropSize * 0.3, dropSize * 0.55],
    sizeOver: keys([0, 0.7], [0.15, 1], [1, 0]),
    color: ['core', 'accent', 'accent'], glow: 0.35,
  });

  fx.feel({ at: 0.03, shake: 0.07 });
  fx.sound('whoosh', { at: 0.06, volume: 0.12, pitch: 1.25 });
  fx.sound('water', { at: 0.12, volume: 0.34 });
  fx.sound('splash', { at: 0.58, volume: 0.3 });
}

export default defineEffect({
  id: 'water.wet-leaf-shake',
  title: 'Wet leaves shaking off raindrops',
  category: 'water',
  use: 'Place on a rain-soaked bough when it shudders and flings the raindrops off its broad wet leaves.',
  find: {
    en: ['wet leaves shaking off raindrops', 'wet branch shakes off rain', 'raindrops flung from leaves', 'shaking a wet bough'],
    zh: ['湿叶抖落雨滴', '树枝摇落雨水', '叶片甩掉雨珠', '雨后的树叶抖动'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration,
  extent: 2.3,
  center: [0.75, 0.99],
  extentMax: 2.7,
  kind: 'drops',
  objects: ['branch', 'leaves'],
  params: {
    leaves: { default: 6, min: 4, max: 8, about: 'Number of broad leaves on the bough.' },
    leafSize: { default: 1, min: 0.72, max: 1.15, about: 'Scale of each leaf blade.' },
    sway: { default: 0.32, min: 0.12, max: 0.48, about: 'How far the bough shudders to each side.' },
    drops: { default: 6, min: 2, max: 9, about: 'Raindrops thrown from the foliage per shake.' },
    dropSize: { default: 0.16, min: 0.1, max: 0.22, about: 'Radius of the largest raindrops.' },
    speed: { default: 2.5, min: 1.4, max: 3.0, about: 'Launch speed of the flung raindrops.' },
    spread: { default: 1.05, min: 0.5, max: 1.5, about: 'Opening angle of the fan of drops thrown off the bough.' },
    fallSpeed: { default: 5.5, min: 3.5, max: 9, about: 'Downward pull on the drops in units per second squared.' },
    splash: { default: 6, min: 3, max: 10, about: 'Number of landing ripples beneath the bough.' },
    rippleSize: { default: 0.32, min: 0.2, max: 0.48, about: 'Radius of the rings where drops hit the ground.' },
  },
  variants: {
    gust: {
      about: 'A hard gust thrashes the bough and flings a wide sheet of fine rain.',
      speed: 1.15,
      params: { sway: 0.48, drops: 9, speed: 3.0, spread: 1.5, dropSize: 0.11 },
    },
    heavyBeads: {
      about: 'A tired branch lets go of a few fat drops that plop almost straight down.',
      speed: 0.85,
      params: { drops: 2, dropSize: 0.22, speed: 1.4, spread: 0.5, sway: 0.13, leafSize: 1.12 },
    },
    stillDew: {
      about: 'A faint tremor slips a thin string of cool dew off calm leaves in the early morning.',
      speed: 0.78,
      colors: ['#7fe0ff', '#1d6fa8', '#e8fbff'],
      params: { sway: 0.12, drops: 3, speed: 1.4, spread: 0.6, dropSize: 0.1, splash: 4 },
    },
    puddleSplash: {
      about: 'Drops hammer the puddles below, ringing wide ripples and bouncing spray back up.',
      params: { splash: 10, rippleSize: 0.48, drops: 8, fallSpeed: 9, dropSize: 0.17, speed: 2.2 },
    },
  },
  build(fx) { wetLeafShake(fx, false); },
  reduced(fx) { wetLeafShake(fx, true); },
});
