import { defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { bentLimb, coilingRibbons } from '../../shapes/coiled-limb.ts';

type Params = 'strands' | 'turns' | 'ribbonWidth' | 'girth' | 'bend' | 'limbLen' | 'spin' | 'sway' | 'tails' | 'sparks';
type Vec2 = readonly [number, number];

// The quad half-size in effect units at the default parameters, and the largest it reaches with every growing
// parameter at its top (limbLen 1.25 gives 2.75, with the loose ribbon ends reaching just past that).
const EXTENT = 2.2;
const EXTENT_MAX = 3.0;

// Geometry of the bent limb, shared with shapes/coiled-limb.ts (uv space, mirrored there exactly).
const BASE_BEND = 75.5;
const SCALE = 0.88;
const J: Vec2 = [-0.05 * SCALE - 0.12, -0.28 * SCALE - 0.08];
const S: Vec2 = [-0.32 * SCALE - 0.12, 0.58 * SCALE - 0.08];
const FORE_RAW: Vec2 = [0.61, 0.38];
const FORE_LEN = 0.63244;
const HAND_OFF = 0.0748;

interface Pose {
  J: Vec2;
  S: Vec2;
  W: Vec2;
  Hd: Vec2;
  fdir: Vec2;
  udir: Vec2;
}

/** Joint, shoulder, wrist, fist and axis directions of the bent limb for a given bend angle. */
function pose(bend: number): Pose {
  const a = ((bend - BASE_BEND) * Math.PI) / 180;
  const cs = Math.cos(a);
  const sn = Math.sin(a);
  const fl = Math.hypot(FORE_RAW[0], FORE_RAW[1]);
  const f0 = FORE_RAW[0] / fl;
  const f1 = FORE_RAW[1] / fl;
  const fdir: Vec2 = [f0 * cs - f1 * sn, f0 * sn + f1 * cs];
  const W: Vec2 = [J[0] + fdir[0] * FORE_LEN, J[1] + fdir[1] * FORE_LEN];
  const Hd: Vec2 = [W[0] + fdir[0] * HAND_OFF, W[1] + fdir[1] * HAND_OFF];
  const ul = Math.hypot(S[0] - J[0], S[1] - J[1]);
  const udir: Vec2 = [(S[0] - J[0]) / ul, (S[1] - J[1]) / ul];
  return { J, S, W, Hd, fdir, udir };
}

/** A loose ribbon end trailing from an anchor, waving as it flutters. `u` is the layer's 0..1 time. */
function tailPath(
  anchor: Vec2, angle: number, length: number, curl: number, amp: number, cycles: number, phase: number, calm: boolean,
): (s: number, u: number) => Vec2 {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const px = -dy;
  const py = dx;
  const a = calm ? amp * 0.1 : amp;
  const wave = calm ? 0 : 1;
  return (s: number, u: number): Vec2 => {
    const along = length * s;
    const wv = Math.sin(TAU * (cycles * s - wave * u + phase));
    const lat = length * (curl * s * s + a * s ** 1.35 * wv);
    return [anchor[0] + dx * along + px * lat, anchor[1] + dy * along + py * lat];
  };
}

const TAIL_PAINTS: readonly (readonly Role[])[] = [
  ['primary', 'accent', 'core'],
  ['secondary', 'primary', 'accent', 'core'],
  ['accent', 'primary', 'core'],
  ['secondary', 'accent', 'core'],
];

/** Both normal and reduced-motion versions share one builder so they stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { strands, turns, ribbonWidth, girth, bend, limbLen, sway, sparks, tails } = fx.p;
  const spin = calm ? 0 : fx.p.spin;
  const Q = EXTENT * limbLen;
  const ps = pose(bend);
  const flat = fx.look.solid > 0;
  const basePhase = fx.rand.next();
  const toUnits = (uv: Vec2): Vec2 => [uv[0] * Q, uv[1] * Q];

  // ---- 1. Opening pulse around the elbow, a single quick ring that expands along the bent joint.
  const joint = toUnits(ps.J);
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring', loop: false, dur: 0.42, pos: joint, size: Q * 0.55, color: 'primary', color2: 'core', glow: 0,
      p: {
        radius: ramp(0.28, 0.95, ease.outCubic),
        width: keys([0, 0.07], [0.25, 0.13], [0.85, 0.03], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'ring', loop: false, dur: 0.42, pos: joint, size: Q * 0.55, color: 'primary', color2: 'core', glow: 0.9,
      alpha: keys([0, 0], [0.08, 0.95], [0.66, 0.55], [1, 0]),
      p: {
        radius: ramp(0.28, 0.95, ease.outCubic),
        width: keys([0, 0.04], [0.25, 0.1], [1, 0]),
        bloom: 0.8,
      },
    });
  }

  // ---- 2. Loose ribbon ends trailing behind the limb, from the shoulder, upper arm, elbow and wrist.
  const tailAnchors: readonly { anchor: Vec2; angle: number; length: number; curl: number; amp: number; cycles: number }[] = [
    { anchor: [ps.W[0] + ps.fdir[0] * 0.03, ps.W[1] + ps.fdir[1] * 0.03], angle: Math.atan2(ps.fdir[1], ps.fdir[0]) + 0.72, length: 1.12, curl: 0.45, amp: 0.22, cycles: 1.15 },
    { anchor: [ps.S[0] + ps.udir[0] * 0.02, ps.S[1] + ps.udir[1] * 0.02], angle: Math.atan2(ps.udir[1], ps.udir[0]) + 1.85, length: 1.0, curl: -0.5, amp: 0.2, cycles: 1.0 },
    { anchor: [ps.J[0] + (ps.S[0] - ps.J[0]) * 0.42, ps.J[1] + (ps.S[1] - ps.J[1]) * 0.42], angle: Math.atan2(ps.udir[1], ps.udir[0]) + 1.95, length: 0.95, curl: 0.5, amp: 0.22, cycles: 1.3 },
    { anchor: ps.J, angle: Math.atan2(ps.fdir[1], ps.fdir[0]) - 0.95, length: 1.05, curl: -0.6, amp: 0.2, cycles: 1.1 },
  ];
  const tailCount = Math.max(1, Math.min(4, Math.round(tails)));
  const tailWidth = 0.19 * limbLen * Math.sqrt(ribbonWidth);
  const tailTaper = (s: number): number => Math.sin(Math.PI * (0.1 + 0.9 * s)) ** 0.45;
  for (let i = 0; i < tailCount; i += 1) {
    const t = tailAnchors[i] ?? tailAnchors[0]!;
    const anchor = toUnits(t.anchor);
    const ang = t.angle;
    const paint = TAIL_PAINTS[i % TAIL_PAINTS.length] ?? TAIL_PAINTS[0]!;
    fx.ribbon({
      name: 'tails',
      path: tailPath(anchor, ang, t.length * limbLen, t.curl, t.amp * sway, t.cycles, basePhase + i * 0.27, calm),
      width: tailWidth,
      taper: tailTaper,
      color: paint,
      alpha: 1,
      glow: 0.85,
      segments: 16,
      close: {
        size: keys([0, 1], [0.36, 1], [0.82, 0], [1, 0]),
        alpha: keys([0, 1], [0.36, 1], [0.82, 0], [1, 0]),
      },
    });
  }

  // ---- 3. The bent limb itself: the object the ribbons wind around.
  fx.shape(bentLimb, {
    name: 'limb',
    size: Q,
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0.25,
    p: { bend, girth },
    close: { size: keys([0, 1], [0.46, 1], [0.85, 0], [1, 0]) },
  });

  // ---- 4. Ribbons coiled around the limb, following the bend at the elbow.
  fx.shape(coilingRibbons, {
    name: 'ribbons',
    size: Q,
    color: 'primary', color2: 'accent', color3: 'core',
    glow: 0.9,
    p: {
      bend,
      girth,
      turns,
      strands,
      ribbonWidth,
      spin,
      writhe: calm ? 0.15 : 1,
    },
    close: { size: keys([0, 1], [0.46, 1], [0.85, 0], [1, 0]) },
  });

  // ---- 5. Glints shed from the coils, rising gently on buoyant gravity.
  fx.sprites({
    name: 'sparks',
    sprite: 'mote',
    rate: sparks * fx.intensity * (calm ? 0.6 : 1),
    life: [0.5, 1],
    from: { shape: 'box', w: 1.1 * Q, h: 1.05 * Q, at: [0.02 * Q, 0.04 * Q] },
    speed: [0.08, 0.35],
    gravity: -0.5,
    drag: 0.6,
    size: [0.05, 0.105],
    sizeOver: keys([0, 0.75], [0.4, 1], [1, 0.8]),
    alphaOver: keys([0, 0], [0.18, 1], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: 0.95,
    close: { size: keys([0, 1], [0.36, 1], [0.82, 0], [1, 0]) },
  });

  // ---- Sound: a shimmer when it wraps, a soft hum while held, a small pop as it unwinds.
  fx.sound('shimmer', { volume: 0.7 });
  fx.sound('hum', { loop: true, volume: 0.3 });
  fx.sound('pop', { when: 'stop', volume: 0.6 });
}

export default defineEffect({
  id: 'aura.coiling-ribbons',
  title: 'Coiling ribbons',
  category: 'aura',
  use: 'Play on a character whose bent arm is bound in magic ribbons, to show a binding, buff or enchantment wrapping the limb; stop it when the ribbons unwind.',
  find: {
    en: ['coiling ribbons', 'ribbons around limb', 'ribbon wrap arm', 'binding ribbons', 'spiral ribbons around bent limb', 'ribbon snare'],
    zh: ['缠绕手臂的绸带', '丝带缠绕肢体', '束缚丝带', '缠臂丝带'],
  },
  events: ['buff.attack', 'debuff.stun', 'debuff.curse'],
  timing: 'sustained',
  duration: 2,
  release: 0.7,
  attack: 0.25,
  extent: EXTENT,
  extentMax: EXTENT_MAX,
  kind: 'cord',
  objects: ['limb'],
  elemental: true,
  params: {
    strands: { default: 2, min: 1, max: 5, about: 'How many ribbon strands wrap around the limb.' },
    turns: { default: 2, min: 0.8, max: 3.6, about: 'Whole coils each ribbon makes along one limb segment.' },
    ribbonWidth: { default: 1, min: 0.8, max: 1.6, about: 'Width of the ribbons around the default.' },
    girth: { default: 1, min: 0.75, max: 1.35, about: 'Thickness of the limb around the default.' },
    bend: { default: 75, min: 45, max: 115, about: 'How sharply the elbow bends, in degrees.' },
    limbLen: { default: 1, min: 0.8, max: 1.25, about: 'Length and reach of the bent limb around the default.' },
    spin: { default: 2, min: 0, max: 3, about: 'Whole turns the coils slide along the limb each period; 0 holds them still.' },
    sway: { default: 1.1, min: 0, max: 1.8, about: 'How much the loose ribbon ends flutter; 0 leaves them still.' },
    tails: { default: 3, min: 1, max: 4, about: 'How many loose ribbon ends trail from the limb.' },
    sparks: { default: 16, min: 4, max: 28, about: 'Glint motes shed per second from the coils.' },
  },
  variants: {
    binding: {
      about: 'A tight golden binding: many ribbons wound close around the limb with few loose ends and sparse glints.',
      colors: ['#ffcf5c', '#b06a12', '#fff4c8'],
      params: { strands: 4, turns: 3.4, ribbonWidth: 0.92, girth: 1.05, bend: 88, spin: 1, sway: 0.45, tails: 2, sparks: 7 },
    },
    wisp: {
      about: 'Airy cyan wrappings: few thin ribbons drifting slowly with long fluttering ends and a shower of motes.',
      colors: ['#96f5ff', '#2f7dff', '#f4ffff'],
      params: { strands: 2, turns: 1.5, ribbonWidth: 0.82, girth: 0.86, bend: 105, spin: 1, sway: 1.6, tails: 4, sparks: 26 },
    },
    fierce: {
      about: 'A fierce crimson snare: thick ribbons whipping rapidly around a sharply bent limb, throwing hot sparks.',
      colors: ['#ff3b47', '#8f0d24', '#ffd27a'],
      params: { strands: 5, turns: 3.6, ribbonWidth: 1.4, girth: 1.18, bend: 52, spin: 3, sway: 1.3, tails: 3, sparks: 28 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
