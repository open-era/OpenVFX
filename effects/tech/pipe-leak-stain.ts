import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { pipeStainPool } from '../../shapes/pipe-leak-stain.ts';

type Params = 'length' | 'bore' | 'reach' | 'branches' | 'thickness' | 'drops' | 'puddle' | 'forkTime';

/** Height of the pipe's centre line above the floor at intensity 1, in effect units. */
const PIPE_H = 1.02;
/** How far a stain band rides above the metal surface so it never sinks into the pipe. */
const SURFACE_LIFT = 0.016;
/** Pipe wall thickness radius for the end flanges and the central collar. */
const FLANGE_K = 1.2;
const COLLAR_K = 1.28;
const FLANGE_W = 0.08;
const FLANGE_RAMP = 0.15;
const COLLAR_EDGE = 0.11;
const COLLAR_RAMP = 0.16;

/** Surface radius of the pipe at axial position x (local pipe units, before intensity scaling). */
function surfaceRadius(x: number, half: number, bore: number): number {
  const ax = Math.abs(x);
  const flangeR = bore * FLANGE_K;
  const collarR = bore * COLLAR_K;
  if (ax >= half - FLANGE_W) return flangeR;
  if (ax > half - FLANGE_RAMP) return bore + (flangeR - bore) * ((ax - (half - FLANGE_RAMP)) / (FLANGE_RAMP - FLANGE_W));
  if (ax <= COLLAR_EDGE) return collarR;
  if (ax < COLLAR_RAMP) return collarR + (bore - collarR) * ((ax - COLLAR_EDGE) / (COLLAR_RAMP - COLLAR_EDGE));
  return bore;
}

type Branch = {
  fn: (s: number) => [number, number];
  at: number;
  grow: number;
  dir: number;
  span: number;
};

function build(fx: Fx<Params>): void {
  const { length, bore, reach, branches, thickness, drops, puddle, forkTime } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const D = fx.duration;
  const half = length * 0.5;
  const R = bore;
  const count = Math.max(1, Math.round(branches));
  const rand = fx.rand;

  // The leak springs from the barrel just beside the central collar, on the front-lower face.
  const leakX = 0.17 + rand.range(-0.035, 0.035);
  const leakTh = 2.02 + rand.range(-0.12, 0.12);
  const leakR = surfaceRadius(leakX, half, R) + SURFACE_LIFT;
  const leak: Vec3 = [leakX * k, (PIPE_H + leakR * Math.cos(leakTh)) * k, leakR * Math.sin(leakTh) * k];
  const poolPhase = rand.range(0, TAU);
  const poolLobes = 4 + Math.round(rand.next());
  const poolSpin = rand.range(-0.35, 0.35);

  // Everything closes before the one-shot ends, shrinking shut in every theme.
  const endK = (t: number): number => 1 - ease.inCubic(clamp01((t - 2.56) / 0.34));

  // ---- 1. Ground contact marks: the pooled stain under the leak and two drip ripples on it.
  const puddleR = puddle * k;
  const puddleAt = 0.22;
  const puddleDur = 2.9 - puddleAt;
  fx.shape(pipeStainPool, {
    name: 'puddle', space: 'ground', at: puddleAt, dur: puddleDur,
    pos: [leak[0], -leak[2], 0.016 * k],
    size: (u) => puddleR * (0.28 + 0.72 * ease.outCubic(clamp01((u * puddleDur) / 1.8))),
    color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.2,
    alpha: keys([0, 0], [0.05, 1], [0.84, 1], [1, 0]),
    p: { radius: 0.72, lobes: poolLobes, irregular: 0.24, rim: 0.16, phase: poolPhase, spin: poolSpin },
  });
  const rippleAt = [0.52, 1.16];
  for (let i = 0; i < rippleAt.length; i += 1) {
    const at = rippleAt[i]!;
    fx.shape(ring, {
      name: 'ripple', space: 'ground', at, dur: 0.9,
      pos: [leak[0], -leak[2], 0.022 * k],
      size: puddleR * (1.12 + i * 0.16) * k,
      color: 'accent', color2: 'core',
      alpha: keys([0, 0], [0.14, 1], [0.78, 1], [1, 0]),
      glow: 0.5,
      p: { radius: (u) => 0.14 + 0.72 * ease.out(u), width: (u) => 0.18 * (1 - 0.86 * ease.out(u)), bloom: 0.5 },
    });
  }

  // ---- 2. The pipe itself: a turned solid with end flanges and a central joint collar, lying along x.
  const flangeR = R * FLANGE_K;
  const collarR = R * COLLAR_K;
  const profile: readonly (readonly [number, number])[] = [
    [0, -half], [flangeR, -half], [flangeR, -half + FLANGE_W], [R, -half + FLANGE_RAMP],
    [R, -COLLAR_RAMP], [collarR, -COLLAR_EDGE], [collarR, COLLAR_EDGE], [R, COLLAR_RAMP],
    [R, half - FLANGE_RAMP], [flangeR, half - FLANGE_W], [flangeR, half], [0, half],
  ];
  const pipeGeometry = { kind: 'lathe' as const, segments: 18, profile };
  const pipeSize = (u: number): number => k * (0.94 + 0.06 * ease.out(clamp01((u * D) / 0.14))) * endK(u * D);
  fx.mesh({
    name: 'pipe', geometry: pipeGeometry, size: pipeSize, pos: [0, 0, PIPE_H * k], tilt: Math.PI / 2,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.42, emissive: 0.04, alpha: 1,
    fallback: 'none',
  });

  // ---- 3. The branching stain: a trunk each way along the pipe, then forked children that wrap around it.
  const list: Branch[] = [];
  const xMax = Math.max(0.22, half - 0.1);
  const thMin = 0.32;
  const thMax = Math.PI - 0.32;
  const trunkAt = 0.1 + rand.range(0, 0.06);
  const forkParents = [0, 1, 0, 1, 2, 3, 2];
  const forkFracs = [0.44, 0.48, 0.7, 0.68, 0.52, 0.55, 0.62];
  const forkSpreads = [1.0, -0.95, -0.95, 0.86, 0.9, -0.9, 0.72];
  const stainWidth = thickness * k;
  for (let i = 0; i < count; i += 1) {
    let x0 = leakX;
    let th0 = leakTh;
    let dx = 1;
    let span = reach;
    let dth = 0;
    let curl = 0;
    let wig = 0;
    let freq = 1.6;
    let at = trunkAt;
    let grow = forkTime;
    let widthK = 1;
    let segs = 18;
    const phase = rand.range(0, TAU);
    if (i < 2) {
      dx = i === 0 ? -1 : 1;
      span = reach * rand.range(0.82, 1.0);
      dth = (i === 0 ? -0.5 : 0.52) + rand.range(-0.18, 0.18);
      curl = rand.range(-0.28, 0.28);
      wig = rand.range(0.03, 0.08);
      freq = rand.range(1.1, 1.8);
      grow = forkTime * rand.range(0.92, 1.08);
      at = trunkAt + rand.range(0, 0.05);
    } else {
      const slot = Math.min(i - 2, forkParents.length - 1);
      const parentIndex = Math.min(i - 1, forkParents[slot]!);
      const frac = forkFracs[slot]!;
      const par = list[parentIndex]!;
      const start = par.fn(frac);
      x0 = start[0];
      th0 = start[1];
      dx = par.dir;
      dth = (par.fn(1)[1] - par.fn(0)[1]) * 0.3 + forkSpreads[slot]! * rand.range(0.78, 1.0);
      span = Math.max(0.3, par.span * rand.range(0.42, 0.58) * (1 - 0.35 * frac));
      curl = rand.range(-0.24, 0.24);
      wig = rand.range(0.03, 0.07);
      freq = rand.range(1.2, 2.0);
      grow = forkTime * rand.range(0.46, 0.6);
      at = par.at + par.grow * (1 - Math.cbrt(1 - frac));
      widthK = rand.range(0.56, 0.72);
      segs = 12;
    }
    const fn = (s: number): [number, number] => {
      const t = clamp01(s);
      const x = Math.max(-xMax, Math.min(xMax, x0 + dx * span * t));
      const arc = Math.sin(Math.PI * t);
      const thRaw = th0 + dth * t + curl * arc + wig * arc * Math.sin(TAU * freq * t + phase);
      return [x, Math.max(thMin, Math.min(thMax, thRaw))];
    };
    list.push({ fn, at, grow, dir: dx, span });
    const remain = Math.max(0.3, 2.9 - at);
    const gU = Math.min(0.85, grow / remain);
    const w0 = stainWidth * widthK;
    const uFade = clamp01((2.44 - at) / remain);
    const wEnv = keys([0, 0], [Math.min(0.14, uFade * 0.5), 1], [uFade, 1], [1, 0]);
    fx.ribbon({
      name: 'stain', at, dur: remain,
      path: (s) => {
        const [x, th] = fn(s);
        const rr = surfaceRadius(x, half, R) + SURFACE_LIFT;
        return [x * k, (PIPE_H + rr * Math.cos(th)) * k, rr * Math.sin(th) * k];
      },
      head: (u) => ease.outCubic(clamp01(u / gU)),
      tail: 0,
      width: (u) => w0 * wEnv(u),
      taper: (s) => Math.max(0.1, (1 - Math.pow(s, 1.6)) * (0.84 + 0.16 * Math.sin(s * 9 + at * 5))),
      color: ['accent', 'primary', 'core'],
      glow: 0.45,
      segments: segs,
    });
  }

  // ---- 4. The leak itself: a wet bead swelling at the breach and drops falling to the floor.
  const beadR = 0.1 * k;
  const beadAt = 0.06;
  const beadDur = 2.9 - beadAt;
  const beat = (t: number): number => 0.5 - 0.5 * Math.cos((t * TAU) / 0.78);
  fx.shape(disc, {
    name: 'leak', at: beadAt, dur: beadDur,
    pos: (u) => {
      const t = u * beadDur;
      return [leak[0], leak[1] - 0.03 * k - 0.07 * k * beat(t), leak[2]];
    },
    size: (u) => beadR * (0.62 + 0.38 * beat(u * beadDur)),
    color: 'core', color2: 'accent', glow: 0.9,
    alpha: keys([0, 0], [0.04, 1], [0.84, 1], [1, 0]),
    p: { radius: 0.58, hole: -0.15, bloom: 0.7 },
  });
  fx.sprites({
    name: 'leak', at: 0.3, emit: 1.38, sprite: 'mote', count: Math.max(2, Math.round(drops * fx.intensity)),
    life: [0.38, 0.5],
    from: { shape: 'point', at: [leak[0], leak[1] - 0.03 * k] },
    dir: -Math.PI / 2, spread: 0.26, speed: [0.15, 0.7], gravity: 8.0, drag: 0.05,
    size: [0.042 * k, 0.075 * k],
    sizeOver: keys([0, 0.6], [0.2, 1], [0.86, 0.85], [1, 0.3]),
    aspect: [1.3, 2.1], rot: Math.PI / 2,
    color: ['core', 'accent', 'primary'],
    alphaOver: keys([0, 0], [0.12, 1], [0.7, 1], [1, 0]),
    depthOffset: (p) => leak[2] + (p.r[3] - 0.5) * 0.09 * k,
    glow: 0.88,
  });

  fx.sound('drip', { at: 0.3, volume: 0.55, pitch: 1.05 });
  fx.sound('drip', { at: 1.1, volume: 0.4, pitch: 0.9 });
}

export default defineEffect({
  id: 'tech.pipe-leak-stain',
  title: 'Branching leak stain along pipe',
  category: 'tech',
  use: 'Place over a pipeline joint to show a leak that forks its wet stain along the pipe and drips into a pool below.',
  find: {
    en: [
      'branching leak stain along pipe',
      'stain forks along a pipe',
      'leaking pipe joint with wet branches',
      'rust stain creeping along conduit',
      'dripping pipeline leak stain',
    ],
    zh: ['管道上分叉的渗漏污渍', '管路滴水锈渍', '管道接缝漏水蔓延', '沿管子分叉的湿痕'],
  },
  events: [],
  timing: 'once',
  duration: 3,
  extent: 1.75,
  extentMax: 2.05,
  elemental: true,
  kind: 'branch',
  objects: ['pipe'],
  params: {
    length: { default: 3.2, min: 2.4, max: 4.0, about: 'Length of the pipe barrel from end to end.' },
    bore: { default: 0.33, min: 0.25, max: 0.42, about: 'Radius of the pipe barrel.' },
    reach: { default: 1.3, min: 0.85, max: 1.7, about: 'How far the stain forks along the pipe from the leak.' },
    branches: { default: 5, min: 3, max: 7, about: 'Number of stained forks creeping along the pipe.' },
    thickness: { default: 0.19, min: 0.12, max: 0.3, about: 'Width of the main stain band in effect units.' },
    drops: { default: 14, min: 4, max: 24, about: 'Number of drops that fall from the leak.' },
    puddle: { default: 0.52, min: 0.28, max: 0.82, about: 'Radius of the pooled stain on the floor.' },
    forkTime: { default: 1.25, min: 0.7, max: 1.9, about: 'Seconds the stain takes to fork to its tips.' },
  },
  variants: {
    weeping: {
      about: 'A slow single-fat weep oozes a short stain and pools a small puddle under the joint.',
      speed: 0.82,
      params: { branches: 3, thickness: 0.25, drops: 6, puddle: 0.36, forkTime: 1.75, reach: 0.95, length: 2.6, bore: 0.28 },
    },
    burst: {
      about: 'A fast heavy rupture forks wide across the pipe and throws many bright drops into a broad puddle.',
      speed: 1.32,
      colors: ['#ffd76a', '#c77a1e', '#fff6c9', '#fffdf0'],
      params: { branches: 7, thickness: 0.13, drops: 24, puddle: 0.82, forkTime: 0.72, reach: 1.7, length: 3.8, bore: 0.4 },
    },
    coolant: {
      about: 'A thin cyan chemical leak forks in long narrow branches and drips into a glowing puddle.',
      colors: ['#54e0ff', '#1f6fd0', '#c8ffff', '#f2ffff'],
      params: { thickness: 0.125, reach: 1.55, puddle: 0.66, forkTime: 1.5, drops: 16 },
    },
    rusty: {
      about: 'An old iron pipe sweats a wide brown stain that forked slowly and drips only a little.',
      colors: ['#e08a3c', '#7a3a16', '#ffd08a', '#ffeccd'],
      speed: 0.78,
      params: { thickness: 0.22, branches: 4, puddle: 0.5, drops: 8, forkTime: 1.72 },
    },
  },
  build(fx) { build(fx); },
});
