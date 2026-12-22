import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { bodyFigure, ghostArm } from '../../shapes/ghost-arm-lift.ts';

type Params = 'lift' | 'armSize' | 'spread' | 'sway' | 'echoes' | 'motes' | 'flicker' | 'trail' | 'ringSize';

const DURATION = 2.4;
// Body layout in effect units: the quad is centred at [0, BODY_Y] and its lit shoulder socket sits at SOCKET_U,
// so the arm's own root (ROOT_U in its quad) can start right on the shoulder and pull away from there.
const BODY_Y = 0.85;
const BODY_W = 0.70;
const BODY_H = 0.85;
const SOCKET_U_X = 0.31;
const SOCKET_U_Y = 0.27;
const SHOULDER_X = SOCKET_U_X * BODY_W;
const SHOULDER_Y = BODY_Y + SOCKET_U_Y * BODY_H;
const ARM_W = 0.78;
const ARM_H = 0.75;
const ROOT_U_X = -0.50;
const ROOT_U_Y = -0.30;

/** Normal and reduced-motion versions share one builder so they cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { lift, armSize, spread, sway, echoes, motes, flicker, trail, ringSize } = fx.p;
  const soft = fx.look.edge > 0.2;
  const K = Math.sqrt(fx.intensity);
  const S = armSize * K;
  const phase = fx.rand.next();
  const ph = phase * Math.PI * 2;
  const riseH = 0.58 * lift * K * (calm ? 0.8 : 1);
  const drift = sway * (calm ? 0.25 : 1);
  const bodyLean = sway * (0.35 + 0.65 * phase);

  // Arm timeline over u 0..1: it pulls out of the shoulder from t = 0.09, reaches by t = 0.75, then dissolves.
  const sep = (t: number): number => clamp01((t - 0.09) / 0.66);
  const e = (t: number): number => ease.outCubic(sep(t));
  const liftAt = (t: number): number => ease.out(sep(t));
  const dissolveAt = (t: number): number => clamp01((t - 0.72) / 0.22);

  // The ghost arm layer: its root stays anchored to the body's shoulder while the quad climbs and turns toward us.
  const armPos = (t: number): [number, number, number] => {
    const ev = e(t);
    return [
      SHOULDER_X * K - ROOT_U_X * ARM_W * S + 0.12 * ev + drift * Math.sin(ph + ev * 3.8) * ev,
      SHOULDER_Y * K - ROOT_U_Y * ARM_H * S + riseH * ev,
      -0.36 + 0.42 * ev + 0.05 * Math.sin(ph + ev * 3.1),
    ];
  };
  const armRot = (t: number): number => -0.02 + 0.13 * e(t) + 0.03 * Math.sin(ph + e(t) * 3.0);

  // The hand's place in effect units, mirroring the arm shape's own joints so the trail, motes and light meet it.
  const handAt = (t: number): [number, number, number] => {
    const L = liftAt(t);
    const a1 = -1.20 + 2.22 * L;
    const a2 = -0.12 + 1.67 * L;
    const ex = ROOT_U_X + Math.cos(a1) * 0.44;
    const ey = ROOT_U_Y + Math.sin(a1) * 0.44;
    const wx = ex + Math.cos(a2) * 0.40;
    const wy = ey + Math.sin(a2) * 0.40;
    const ha = a2 + 0.24 - 0.29 * L;
    const hu = wx + Math.cos(ha) * 0.16;
    const hv = wy + Math.sin(ha) * 0.16;
    const p = armPos(t);
    const r = armRot(t);
    const lx = hu * ARM_W * S;
    const ly = hv * ARM_H * S;
    return [p[0] + Math.cos(r) * lx - Math.sin(r) * ly, p[1] + Math.sin(r) * lx + Math.cos(r) * ly, p[2] + 0.04];
  };

  // ---- The body the arm pulls out of: slumped silhouette at the back, socket lit where the arm leaves.
  fx.shape(bodyFigure, {
    name: 'body', pos: [0, BODY_Y * K, -0.42], facing: 'upright',
    size: [BODY_W * K, BODY_H * K],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.25,
    alpha: soft
      ? keys([0, 0], [0.08, 0.84], [0.66, 0.74], [0.90, 0], [1, 0])
      : keys([0, 1], [0.82, 1], [0.93, 0], [1, 0]),
    p: {
      socket: keys([0, 0.2], [0.3, 1], [0.74, 0.85], [0.95, 0]),
      phase, pulse: calm ? 0.12 : 0.5, sway: bodyLean,
      erode: keys([0, 0], [0.66, 0], [0.90, 1], [1, 1]),
    },
  });

  // ---- The spectral arm itself: hangs at the shoulder, unfolds upward, fingers open to reach, then dissolves.
  fx.shape(ghostArm, {
    name: 'arm', pos: (u) => armPos(u), facing: 'upright', rot: (u) => armRot(u),
    size: [ARM_W * S, ARM_H * S],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.55,
    alpha: soft
      ? keys([0, 0], [0.09, 1], [0.84, 1], [0.97, 0], [1, 0])
      : keys([0, 1], [0.78, 1], [0.90, 0], [1, 0]),
    p: {
      lift: (u) => liftAt(u),
      spread: (u) => spread * (0.3 + 0.7 * ease.out(sep(u))) * (calm ? 0.55 : 1),
      wave: calm ? 0 : 1,
      flicker: calm ? flicker * 0.2 : flicker,
      dissolve: (u) => dissolveAt(u),
      phase,
    },
  });

  // ---- Fading afterimages of the arm at earlier moments, stacked behind it in depth.
  const copies = Math.max(0, Math.min(4, Math.round(echoes)));
  for (let i = 0; i < copies; i++) {
    const lag = 0.07 + 0.075 * i;
    const peak = soft ? 0.5 - 0.08 * i : 1;
    const shrink = 0.96 - 0.06 * i;
    const late = (u: number): number => Math.max(0, u - lag);
    fx.shape(ghostArm, {
      name: 'echo',
      pos: (u) => {
        const p = armPos(late(u));
        return [p[0], p[1], p[2] - 0.13 - 0.07 * i];
      },
      facing: 'upright', rot: (u) => armRot(late(u)),
      size: [ARM_W * S * shrink, ARM_H * S * shrink],
      color: 'secondary', color2: 'secondary', color3: 'accent', glow: 0.18,
      alpha: soft
        ? keys([0, 0], [lag + 0.10, peak], [0.80, peak * 0.8], [0.93, 0], [1, 0])
        : keys([0, 0], [lag + 0.05, 1], [0.86, 1], [0.94, 0], [1, 0]),
      p: {
        lift: (u) => liftAt(late(u)),
        spread: (u) => spread * 0.85 * (0.3 + 0.7 * ease.out(sep(late(u)))) * (calm ? 0.55 : 1),
        wave: calm ? 0 : 0.7,
        flicker: calm ? flicker * 0.2 : flicker * 0.8,
        dissolve: (u) => dissolveAt(late(u)),
        phase: phase + 0.13 * (i + 1),
      },
    });
  }

  // ---- A spectral band in space streaming from the shoulder socket along the arm to the open hand.
  const base: [number, number, number] = [SHOULDER_X * K, SHOULDER_Y * K, -0.36];
  fx.ribbon({
    name: 'trail', at: 0, dur: fx.duration, segments: 26,
    path: (s, u) => {
      const t = clamp01(u);
      const hand = handAt(t);
      const ev = e(t);
      const bow = (0.34 + 0.28 * drift) * (0.3 + 0.7 * ev) * trail;
      const cx = base[0] + (hand[0] - base[0]) * 0.42 - bow * (0.5 + 0.5 * Math.sin(ph + 1.4 * ev));
      const cy = base[1] + (hand[1] - base[1]) * 0.55 + 0.16 * ev * trail;
      const cz = base[2] + (hand[2] - base[2]) * 0.5 + 0.26 * Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * ev)) * trail;
      const inv = 1 - s;
      const a = inv * inv, b = 2 * inv * s, c = s * s;
      return [a * base[0] + b * cx + c * hand[0], a * base[1] + b * cy + c * hand[1], a * base[2] + b * cz + c * hand[2]];
    },
    head: 1,
    tail: keys([0, 0], [0.45, 0], [0.80, 0.50], [0.97, 1], [1, 1]),
    width: (u) => 0.16 * trail * K * keys([0, 0], [0.10, 0.5], [0.34, 1], [0.72, 0.85], [0.90, 0], [1, 0])(u),
    taper: (s) => Math.sin(Math.PI * Math.min(1, s * 0.94 + 0.06)) * (0.45 + 0.55 * s),
    color: ['secondary', 'primary', 'accent'],
    alpha: soft ? keys([0, 0], [0.12, 0.72], [0.75, 0.55], [0.93, 0], [1, 0]) : 1,
    glow: 0.6,
  });

  // ---- Pale motes loosening from the shoulder and the rising arm, buoyant on real upward gravity.
  fx.sprites({
    name: 'motes', sprite: 'mote', at: 0.08, emit: 0.80, count: motes * fx.intensity,
    life: [0.42, 0.95],
    from: { shape: 'box', w: 0.36 * K, h: 0.55 * K, at: [(SHOULDER_X + 0.10) * K, (SHOULDER_Y + 0.18) * K] },
    dir: Math.PI / 2, spread: 0.6,
    speed: [0.18 * K, 0.62 * K],
    gravity: -(0.55 + 0.30 * lift) * K * (calm ? 0.7 : 1),
    drag: 0.5,
    wobble: { amp: calm ? 0.02 : 0.08, freq: 1.4 },
    depthOffset: (p: Readonly<Particle>) => (p.r[3] - 0.5) * 0.85 * (0.35 + 0.65 * p.u) + 0.02,
    size: [0.038 * K, 0.085 * K],
    sizeOver: keys([0, 0.25], [0.22, 1], [0.68, 0.75], [1, 0]),
    alphaOver: keys([0, 0], [0.10, 1], [0.62, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: 0.85,
  });

  // ---- Floor contact: a soft pool of ghost light and one ripple spreading out from beneath the body.
  if (soft) {
    fx.shape(glow, {
      name: 'ground', space: 'ground', pos: [0.16 * K, 0.05 * K], at: 0.04, dur: 1.55,
      size: [0.82 * K * ringSize, 0.62 * K * ringSize],
      color: 'secondary', color2: 'accent', glow: 0.4,
      alpha: keys([0, 0], [0.2, 0.6], [0.7, 0.38], [1, 0]), p: { radius: 1, power: 2 },
    });
    fx.shape(ring, {
      name: 'ground', space: 'ground', pos: [0.16 * K, 0.05 * K], at: 0.10, dur: 1.45,
      size: 0.72 * K * ringSize,
      color: 'primary', color2: 'secondary', glow: 0.55,
      alpha: keys([0, 0], [0.14, 0.72], [0.55, 0.45], [0.92, 0], [1, 0]),
      p: { radius: ramp(0.22, 0.88, ease.outCubic), width: ramp(0.11, 0.025, ease.out), bloom: 0.6 },
    });
  } else {
    fx.shape(disc, {
      name: 'ground', space: 'ground', pos: [0.16 * K, 0.05 * K], at: 0.04, dur: 1.55,
      size: [0.46 * K * ringSize, 0.34 * K * ringSize],
      color: 'secondary', color2: 'primary', glow: 0,
      alpha: keys([0, 0], [0.18, 0.5], [0.7, 0.32], [1, 0]), p: { radius: 0.85, hole: -0.1 },
    });
    fx.shape(solidRing, {
      name: 'ground', space: 'ground', pos: [0.16 * K, 0.05 * K], at: 0.10, dur: 1.45,
      size: 0.72 * K * ringSize,
      color: 'primary', color2: 'secondary', glow: 0,
      alpha: keys([0, 0], [0.14, 1], [0.7, 1], [0.95, 0], [1, 0]),
      p: { radius: ramp(0.24, 0.86, ease.outCubic), width: keys([0, 0.085], [0.14, 0.115], [0.6, 0.075], [0.88, 0], [1, 0]) },
    });
  }

  // ---- A quiet cold light travelling up with the arm.
  fx.light({
    name: 'arm', pos: [0.42 * K, 1.42 * K, 0.0], color: 'primary', dur: fx.duration,
    intensity: keys([0, 0], [0.2, 0.8], [0.72, 0.65], [0.95, 0]),
    radius: 2.0 * K,
  });

  // Cold rising sigh as the arm pulls free, and a faint shimmer as it reaches the top.
  fx.sound('rise', { volume: 0.42, pitch: 0.86 });
  fx.sound('sparkle', { at: 0.95, volume: 0.24, pitch: 1.05 });
}

export default defineEffect({
  id: 'arcane.ghost-arm-lift',
  title: 'Ghost arm lifting from body',
  category: 'arcane',
  use: 'Play on a fallen or slumped character as a spectral arm pulls free of its shoulder, rises and reaches before dissolving.',
  find: {
    en: ['ghost arm lifting from body', 'spectral arm rises from corpse', 'phantom arm separating from body', 'spirit limb lifting out', 'ghostly arm reaching up'],
    zh: ['幽灵手臂从身体升起', '鬼手脱离身体', '灵魂手臂抬起', '残影手臂离体'],
  },
  events: ['death.enemy', 'spawn.enemy'],
  elemental: true,
  timing: 'once',
  duration: DURATION,
  center: [0.35, 1.12],
  extent: 1.78,
  extentMax: 2.3,
  kind: 'echo',
  objects: ['body'],
  params: {
    lift: { default: 1, min: 0.5, max: 1.7, about: 'How far the ghost arm pulls up out of the body.' },
    armSize: { default: 1, min: 0.7, max: 1.3, about: 'Size multiplier for the arm and its afterimages.' },
    spread: { default: 0.85, min: 0, max: 1.6, about: 'How far the hand opens as it reaches; 0 for a closed hand.' },
    sway: { default: 0.28, min: 0, max: 0.6, about: 'Sideways drift of the arm, its trail and the lean of the body; 0 lifts straight up.' },
    echoes: { default: 2, min: 0, max: 4, about: 'Number of fading afterimage copies trailing the arm; 0 for none.' },
    motes: { default: 18, min: 0, max: 40, about: 'Number of pale motes loosening from the shoulder and arm; 0 for none.' },
    flicker: { default: 1, min: 0, max: 2, about: 'How strongly the ghost edge flickers and dims; 0 for a steady glow.' },
    trail: { default: 1, min: 0, max: 1.9, about: 'Width and bow of the spectral band from shoulder to hand; 0 hides the trail.' },
    ringSize: { default: 1, min: 0.5, max: 1.7, about: 'Reach of the floor pool and ripple spreading from beneath the body.' },
  },
  variants: {
    spectral: {
      about: 'A pale cyan spirit arm that lifts slowly with three trailing echoes and a wake of motes.',
      colors: ['#8ef2ff', '#3a7bd5', '#d9fbff', '#e8fdff'],
      speed: 0.82,
      params: { lift: 1.1, sway: 0.42, echoes: 3, motes: 28, flicker: 1.3 },
    },
    wraith: {
      about: 'A tall violet wraith arm that reaches high with four deep echoes and no floor pool.',
      colors: ['#b46bff', '#4a1a86', '#ff7ad1', '#f3e6ff'],
      params: { lift: 1.45, armSize: 1.22, spread: 1.35, echoes: 4, sway: 0.5, ringSize: 1.25 },
      parts: { ground: { off: true } },
    },
    grab: {
      about: 'A fast crimson arm that snatches upward in a thick bow of spirit mist.',
      colors: ['#ff6a5e', '#7a1b3a', '#ffd27a', '#fff1e0'],
      speed: 1.3,
      params: { lift: 1.2, spread: 1.5, trail: 1.75, flicker: 1.6, motes: 22, echoes: 1 },
    },
    faint: {
      about: 'A quiet slender pale arm with no echoes or trail, leaving only a soft ripple on the floor.',
      colors: ['#d7e2ea', '#7c8fa3', '#ffffff', '#f4f8fb'],
      speed: 0.9,
      params: { lift: 0.8, armSize: 0.82, spread: 0.5, echoes: 0, motes: 6, trail: 0, flicker: 0.3, ringSize: 0.8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
