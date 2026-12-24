import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';

type Params = 'clacks' | 'gape' | 'jawSize' | 'flakes' | 'flakeSpeed' | 'flakeSize' | 'spread' | 'sparks' | 'gleam' | 'dust';

/** The whole play, in seconds. */
const D = 1.7;
/** When the clatter starts and stops, in seconds. */
const T0 = 0.05;
const T1 = 0.98;
/** The jaw hinge, mouth line and tooth reach, in effect units at jawSize 1. */
const HINGE_X = -0.5;
const HINGE_UP = 0.64;
const HINGE_LOW = 0.40;
const JAW_DEPTH = 0.32;

type P2 = [number, number];

// Upper jaw, in its own right/up plane with the hinge at the origin: a tapering bone above the mouth line (z 0)
// with four teeth hanging down to z = -0.24. The lower jaw is the mirror below the mouth line, with its teeth
// set half a pitch over so the two rows mesh like a zipper when they snap shut.
function upperOutline(): P2[] {
  const len = 1.3;
  const thick = 0.26;
  const toothLen = 0.24;
  const teeth = 4;
  const pitch = 0.215;
  const firstCenter = 0.4;
  const half = pitch * 0.42;
  const pts: P2[] = [[0, 0], [0, thick]];
  for (let i = 1; i <= 6; i += 1) {
    const s = i / 6;
    pts.push([len * s, thick * (1.06 - 0.78 * Math.pow(s, 2.1))]);
  }
  pts.push([len, -0.02]);
  for (let i = teeth - 1; i >= 0; i -= 1) {
    const c = firstCenter + i * pitch;
    pts.push([c + half, 0], [c, -toothLen], [c - half, 0]);
  }
  return pts;
}

function lowerOutline(): P2[] {
  const len = 1.14;
  const thick = 0.24;
  const toothLen = 0.24;
  const teeth = 4;
  const pitch = 0.215;
  const firstCenter = 0.2925;
  const half = pitch * 0.42;
  const pts: P2[] = [[0, 0], [0, -thick]];
  for (let i = 1; i <= 6; i += 1) {
    const s = i / 6;
    pts.push([len * s, -thick * (1.04 - 0.74 * Math.pow(s, 2))]);
  }
  pts.push([len, 0.02]);
  for (let i = teeth - 1; i >= 0; i -= 1) {
    const c = firstCenter + i * pitch;
    pts.push([c + half, 0], [c, toothLen], [c - half, 0]);
  }
  return pts;
}

// A sturdy pedestal bracket standing on the floor (z 0) whose post holds both jaw hinges.
const STAND_OUTLINE: readonly P2[] = [
  [-0.86, 0], [-0.14, 0], [-0.14, 0.1], [-0.36, 0.16], [-0.37, 0.5], [-0.42, 0.7],
  [-0.58, 0.7], [-0.63, 0.5], [-0.64, 0.16], [-0.86, 0.1],
];

const upperGeometry: MeshSpec['geometry'] = { kind: 'extrude', outline: upperOutline(), depth: JAW_DEPTH };
const lowerGeometry: MeshSpec['geometry'] = { kind: 'extrude', outline: lowerOutline(), depth: JAW_DEPTH };
const standGeometry: MeshSpec['geometry'] = { kind: 'extrude', outline: STAND_OUTLINE, depth: 0.46 };

/** Shared builder for the normal and the calm reduced-motion play. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { clacks, gape, jawSize, flakes, flakeSpeed, flakeSize, spread, sparks, gleam, dust } = fx.p;
  const beats = calm ? 2 : Math.max(2, Math.round(clacks));
  const span = T1 - T0;
  const cycle = span / beats;
  const openEnd = calm ? 0.52 : 0.42;
  const snapStart = calm ? 0.6 : 0.54;
  const snapEnd = calm ? 0.86 : 0.66;
  const seedPhase = fx.rand.next() * TAU;
  const seedRot = fx.rand.next() * TAU;
  const shift = fx.rand.range(-0.025, 0.025);
  const sizeJit = 1 + fx.rand.range(-0.025, 0.025);
  const S = jawSize * sizeJit;
  const hx = HINGE_X + shift;
  const mouthX = (0.34 + shift) * S;
  const mouthY = 0.54 * S;
  const gapeRad = gape * (calm ? 0.85 : 1);
  const spreadRad = Math.max(0.08, spread);
  const dustK = 0.55 + 0.45 * dust;
  const flakeTotal = Math.max(3, Math.round(flakes * fx.intensity));
  const rippleLife = calm ? 0.24 : Math.min(0.22, cycle * 0.92);

  // The jaws' opening over time, 0 shut .. 1 wide: a quick bite open, a rattle, a fast snap shut and a small
  // rebound, every cycle of the clatter.
  const gapeAt = (t: number): number => {
    if (t <= T0 || t >= T1) return 0;
    const q = (t - T0) / cycle;
    const k = Math.min(beats - 1, Math.floor(q));
    const f = q - k;
    if (f < openEnd) return ease.outCubic(f / openEnd);
    if (f < snapStart) return 1 + (calm ? 0 : 0.05 * Math.sin((f - openEnd) * 26 + seedPhase));
    if (f < snapEnd) return Math.max(0, 1 - ease.inCubic((f - snapStart) / (snapEnd - snapStart)));
    if (calm) return 0;
    const rebEnd = snapEnd + 0.14;
    if (f < rebEnd) return 0.13 * Math.sin(Math.PI * (f - snapEnd) / 0.14);
    return 0;
  };

  // Seconds since the most recent snap shut, or -1 before the first one.
  const sinceClack = (t: number): number => {
    const q = (t - T0) / cycle;
    const k = Math.floor(q);
    let c = -1;
    if (k >= beats) c = T0 + (beats - 1 + snapEnd) * cycle;
    else if (k >= 0) {
      const f = q - k;
      if (f >= snapEnd) c = T0 + (k + snapEnd) * cycle;
      else if (k > 0) c = T0 + (k - 1 + snapEnd) * cycle;
    }
    if (c < 0) return -1;
    return Math.max(0, t - c);
  };
  const pulse = (t: number, width: number): number => {
    const tau = sinceClack(t);
    return tau < 0 ? 0 : Math.exp(-tau / width);
  };

  const enter = (t: number): number => ease.outCubic(clamp01(t / 0.09));
  const erodeAt = (u: number): number => clamp01((u * D - 1.1) / 0.34);
  const poolEnv = (t: number): number => ease.outCubic(clamp01(t / 0.1)) * (1 - ease.inCubic(clamp01((t - 1.04) / 0.6)));

  // ── The jaws: two solid toothed jaws and their pedestal, standing upright in space and facing +x.
  fx.mesh({
    name: 'jaws', geometry: upperGeometry, dur: D,
    size: (u) => S * enter(u * D),
    pos: (u): [number, number, number] => [hx * S, 0, (HINGE_UP + 0.015 * pulse(u * D, 0.05)) * S],
    tilt: (u) => -gapeRad * gapeAt(u * D) + 0.035 * Math.sin(seedPhase),
    color: 'gold', color2: 'secondary', color3: 'accent',
    rim: 0.6, emissive: 0.16, erode: erodeAt, fallback: 'none',
  });
  fx.mesh({
    name: 'jaws', geometry: lowerGeometry, dur: D,
    size: (u) => S * enter(u * D),
    pos: (u): [number, number, number] => [hx * S, 0, (HINGE_LOW + 0.015 * pulse(u * D, 0.05)) * S],
    tilt: (u) => gapeRad * 0.42 * gapeAt(u * D) - 0.03 * Math.sin(seedPhase),
    color: 'secondary', color2: 'secondary', color3: 'accent',
    rim: 0.6, emissive: 0.16, erode: erodeAt, fallback: 'none',
  });
  fx.mesh({
    name: 'jaws', geometry: standGeometry, dur: D,
    size: (u) => S * enter(u * D),
    pos: [shift * S, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.55, emissive: 0.1, erode: erodeAt, fallback: 'none',
  });

  // ── Golden flakes: three bursts, one at the first snap, one near the middle and one at the last, thrown out of
  // the mouth in space (from3d) with its planar projection kept for flat hosts.
  const burstBeat = [0, Math.floor((beats - 1) / 2), beats - 1];
  const shares = [0.3, 0.32, 0.38];
  for (let i = 0; i < 3; i += 1) {
    const beat = burstBeat[i] as number;
    const at = T0 + (beat + snapEnd) * cycle;
    const count = Math.max(1, Math.round(flakeTotal * (shares[i] as number)));
    fx.field({
      name: 'flakes', sprite: 'shard', at, count, life: [0.42, 0.72],
      from3d: { shape: 'sphere', at: [mouthX, mouthY, 0], r: 0.13 * S },
      from: { shape: 'disc', at: [mouthX, mouthY], r: 0.12 * S },
      dir: 0.16, spread: spreadRad, tilt: 0.42,
      speed: [0.42 * flakeSpeed, flakeSpeed],
      gravity: 6.4, drag: 1.45, dragZ: 1.45, depth: 0.28,
      size: [0.62 * flakeSize, flakeSize], aspect: [1.15, 2.1],
      rot: [0, TAU], spin: [-7, 7],
      sizeOver: keys([0, 0.6], [0.12, 1], [1, 0.8]),
      alphaOver: keys([0, 0], [0.06, 1], [0.5, 0.9], [1, 0]),
      color: ['core', 'gold'], glow: 0.55,
      flow: { strength: 0.14, scale: 0.6, scroll: 0.9, z: 0.3 },
    });
  }

  // ── Fine golden sparks glinting among the flakes all through the chatter.
  fx.field({
    name: 'sparks', sprite: 'spark', at: T0, emit: T1 - T0,
    count: Math.max(1, Math.round(sparks * fx.intensity)), life: [0.24, 0.5],
    from3d: { shape: 'sphere', at: [mouthX, mouthY, 0.02], r: 0.11 * S },
    from: { shape: 'disc', at: [mouthX, mouthY], r: 0.1 * S },
    dir: 0.16, spread: spreadRad * 1.15, tilt: 0.42,
    speed: [0.6 * flakeSpeed, 1.35 * flakeSpeed],
    gravity: 3.2, drag: 1.9, dragZ: 1.9,
    size: [0.55 * flakeSize, 0.95 * flakeSize], aspect: [1.4, 2.8],
    rot: 'velocity',
    sizeOver: keys([0, 0.9], [0.12, 1], [1, 0.2]),
    alphaOver: keys([0, 0], [0.08, 1], [0.55, 0.85], [1, 0]),
    color: ['accent', 'core', 'gold'], glow: 0.9,
    flow: { strength: 0.1, scale: 0.5, scroll: 0.8, z: 0.25 },
  });

  // ── The clack flash: a burst and a soft halo at the teeth that flare on every snap shut.
  fx.shape(burst, {
    name: 'gleam', dur: D, pos: [mouthX + 0.08 * S, mouthY + 0.02 * S, 0.06],
    size: (u) => gleam * S * (0.22 + 0.78 * pulse(u * D, 0.055)),
    rot: (u) => seedRot + Math.max(0, Math.floor((u * D - T0) / cycle)) * 0.85,
    color: 'accent', color2: 'core', color3: 'gold',
    alpha: (u) => clamp01(pulse(u * D, 0.055) * 1.5),
    glow: 0.9,
    p: { spikes: 9, sharp: 1.8, inner: 0.16, jitter: 0.45 },
  });
  fx.shape(disc, {
    name: 'gleam', dur: D, pos: [mouthX + 0.04 * S, mouthY + 0.02 * S, 0.04],
    size: (u) => gleam * S * (0.3 + 0.55 * pulse(u * D, 0.065)),
    color: 'accent', color2: 'core', color3: 'gold',
    alpha: (u) => clamp01(pulse(u * D, 0.065) * 0.55),
    glow: 0.65, p: { radius: 0.9, hole: -0.1, bloom: 0.8 },
  });

  // ── Contact marks on the floor: a pool of gold light that brightens with each clack and a ring that races
  // outward across the floor from every snap.
  fx.shape(disc, {
    name: 'pool', space: 'ground', dur: D, pos: [(0.15 + shift) * S, 0.05 * S],
    size: [
      (u) => S * (0.95 + 0.2 * dust) * (0.85 + 0.15 * pulse(u * D, 0.12)),
      (u) => S * (0.44 + 0.1 * dust) * (0.85 + 0.15 * pulse(u * D, 0.12)),
    ],
    color: 'secondary', color2: 'core', color3: 'accent',
    alpha: (u) => clamp01((0.22 + 0.42 * pulse(u * D, 0.12)) * dustK * poolEnv(u * D)),
    glow: 0.5, p: { radius: 0.92, hole: -0.1, bloom: 0.55 },
  });
  fx.shape(ring, {
    name: 'ripple', space: 'ground', dur: D, pos: [(0.15 + shift) * S, 0.05 * S],
    size: S * (0.95 + 0.15 * dust),
    color: 'accent', color2: 'accent', color3: 'gold',
    alpha: (u) => {
      const t = u * D;
      const tau = sinceClack(t);
      if (tau < 0 || tau > rippleLife) return 0;
      return clamp01(Math.pow(1 - tau / rippleLife, 1.25) * (0.5 + 0.4 * dust) * poolEnv(t));
    },
    glow: 0.65,
    p: {
      radius: (u) => {
        const tau = sinceClack(u * D);
        return tau < 0 ? 0.2 : 0.2 + 0.68 * (1 - Math.exp(-tau / (rippleLife * 0.3)));
      },
      width: (u) => {
        const tau = sinceClack(u * D);
        return tau < 0 ? 0.11 : 0.16 * Math.max(0.2, 1 - tau / rippleLife);
      },
      bloom: 0.5,
    },
  });

  // Warm light at the teeth, brightening with each clack.
  fx.light({
    name: 'gleam', dur: D, color: 'gold', radius: 2.5 * S, pos: [mouthX, mouthY, 0.05],
    intensity: (u) => {
      const t = u * D;
      return (0.3 + 1.0 * pulse(t, 0.07)) * (1 - clamp01((t - 1.05) / 0.55));
    },
  });

  // Chattering clicks on each snap, with a golden shimmer as the flakes fly.
  for (let k = 0; k < beats; k += 1) {
    fx.sound('click', { at: T0 + (k + snapEnd) * cycle, volume: 0.34 + 0.04 * k, pitch: 1.32 - 0.035 * k });
  }
  fx.sound('sparkle', { at: T0 + 0.02, volume: 0.62, pitch: 1.06 + 0.06 * Math.sin(seedPhase) });
  fx.feel({ shake: 0.12 });
}

export default defineEffect({
  id: 'impact.chattering-jaws',
  title: 'Chattering jaws',
  category: 'impact',
  use: 'A toothed golden maw chatters and clacks its jaws shut, flinging a fan of golden flakes and glinting sparks. Place it on the floor at the hinge of the jaws, facing along +x.',
  find: {
    en: ['chattering jaws', 'chattering jaws spray golden flakes', 'golden flakes', 'golden jaw spray', 'chattering teeth', 'golden maw', 'jaw trap snap'],
    zh: ['打颤的巨颚', '金屑喷溅', '金色碎片喷出', '牙齿咯咯响', '金牙咬合'],
  },
  events: ['attack.melee', 'hit.light'],
  timing: 'once',
  duration: D,
  peakAgeSec: 0.45,
  extent: 1.9,
  extentMax: 2.8,
  center: [0.6, 0.5],
  kind: 'spray',
  objects: ['jaws'],
  params: {
    clacks: { default: 7, min: 3, max: 11, about: 'How many times the jaws clack shut before they dissolve; rounded to a whole number.' },
    gape: { default: 0.52, min: 0.24, max: 0.8, about: 'How wide the jaws open at their widest, in radians.' },
    jawSize: { default: 1, min: 0.75, max: 1.3, about: 'Size of the jaws and their pedestal.' },
    flakes: { default: 300, min: 120, max: 560, about: 'How many golden flakes the jaws fling out in all.' },
    flakeSpeed: { default: 5, min: 3, max: 7, about: 'How fast the golden flakes fly out, in units per second.' },
    flakeSize: { default: 0.085, min: 0.06, max: 0.125, about: 'Half-size of each golden flake.' },
    spread: { default: 0.85, min: 0.4, max: 1.35, about: 'Width of the flake fan in radians.' },
    sparks: { default: 160, min: 40, max: 320, about: 'How many fine glinting sparks fly with the flakes.' },
    gleam: { default: 0.55, min: 0.3, max: 0.9, about: 'Size of the golden flash at the teeth on each clack.' },
    dust: { default: 1, min: 0.4, max: 1.6, about: 'Brightness and size of the golden floor pool and ripple.' },
  },
  variants: {
    frenzy: {
      about: 'A frantic volley: the jaws clack faster and wider, throwing a dense, fast spray of smaller flakes.',
      params: { clacks: 11, gape: 0.62, flakes: 480, flakeSpeed: 6.5, flakeSize: 0.07, sparks: 280, gleam: 0.5 },
    },
    hoard: {
      about: 'A greedy slow maw: fewer clacks and a heavy shower of big flakes with a wide fan and a brighter floor glow.',
      params: { clacks: 4, gape: 0.74, flakes: 520, flakeSpeed: 3.6, flakeSize: 0.125, spread: 1.25, sparks: 110, gleam: 0.78, dust: 1.45 },
    },
    steel: {
      about: 'Cold steel jaws clacking over blue-white flakes with an icy flash and a slower bite.',
      colors: ['#cfe0f2', '#3d5d86', '#8fe6ff', '#f5fbff'],
      params: { clacks: 5, gape: 0.6, flakeSpeed: 5.8, flakeSize: 0.095, gleam: 0.62 },
    },
    mini: {
      about: 'A small quick jaw trap with a tight gape and a light sprinkle of flakes.',
      scale: 0.72,
      params: { jawSize: 0.78, clacks: 8, gape: 0.36, flakes: 160, flakeSize: 0.065, sparks: 90, gleam: 0.4, dust: 0.7 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
