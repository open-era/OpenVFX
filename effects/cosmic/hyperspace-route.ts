import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { routeGate } from '../../shapes/hyperspace-route.ts';

/** Whole play in seconds. */
const D = 2.1;
/** Trunk growth start, and the growth duration of each generation before the growth parameter scales it. */
const T0 = 0.05;
const GROW_DUR = [0.7, 0.62, 0.56];
/** Each generation pulls back into its fork over RET_DUR, starting at RET_START[level]. */
const RET_START = [1.6, 1.5, 1.42];
const RET_DUR = 0.4;
/** Signal launch on the trunks and its travel time per generation; a fork passes its arrival to its children. */
const SIG_START = 0.56;
const SIG_DUR = [0.52, 0.42, 0.3];
/** Trunk length as a share of reach; the forks make up the rest of the distance outward. */
const TRUNK_SHARE = 0.56;

interface Lane {
  level: number;
  x0: number;
  y0: number;
  ang: number;
  len: number;
  bend: number;
  w: number;
  start: number;
  dur: number;
  retStart: number;
  sigStart: number;
  sigDur: number;
}

interface Fork {
  x: number;
  y: number;
  heading: number;
  t: number;
  closeAt: number;
}

const invOutCubic = (y: number): number => 1 - Math.cbrt(1 - clamp01(y));

/** A point at arc share s along a lane that turns by `bend` radians over its length. */
function arcPoint(lane: Lane, s: number): Vec2 {
  const hd = lane.ang + lane.bend * s;
  if (Math.abs(lane.bend) < 1e-4) {
    return [lane.x0 + lane.len * s * Math.cos(lane.ang), lane.y0 + lane.len * s * Math.sin(lane.ang)];
  }
  const k = lane.len / lane.bend;
  return [lane.x0 + k * (Math.sin(hd) - Math.sin(lane.ang)), lane.y0 - k * (Math.cos(hd) - Math.cos(lane.ang))];
}

type Params = 'lanes' | 'tiers' | 'reach' | 'branchAngle' | 'branchLength' | 'forkAt' | 'curl' | 'thickness' | 'growth' | 'pulseLength' | 'motes' | 'sparks' | 'beacon';

/** The shared builder: `calm` is the reduced-motion version, which opens the whole network quickly and holds the signals still. */
function buildLayers(fx: Fx<Params>, calm: boolean): void {
  const { lanes, tiers, reach, branchAngle, branchLength, forkAt, curl, thickness, growth, pulseLength, motes, sparks, beacon } =
    fx.p as Record<Params, number>;
  const N = Math.max(1, Math.round(lanes));
  const gen = Math.max(1, Math.round(tiers));
  const rnd = fx.rand;
  const rot0 = rnd.range(0, TAU);
  const grow = growth * (calm ? 3.2 : 1);
  const all: Lane[] = [];
  const forks: Fork[] = [];

  const spawn = (parent: Lane): void => {
    if (parent.level >= gen) return;
    const fxp = arcPoint(parent, forkAt);
    const head = parent.ang + parent.bend * forkAt;
    const childLevel = parent.level + 1;
    const tFork = parent.start + parent.dur * invOutCubic(forkAt);
    const sigFork = parent.sigStart + parent.sigDur * forkAt;
    const dur = (GROW_DUR[childLevel] ?? 0.56) / grow * rnd.range(0.92, 1.06);
    const retStart = RET_START[childLevel] ?? 1.42;
    forks.push({ x: fxp[0], y: fxp[1], heading: head, t: tFork, closeAt: retStart + RET_DUR });
    for (const side of [-1, 1]) {
      const ang = head + side * branchAngle * (childLevel === 1 ? 1 : 0.8) * rnd.range(0.85, 1.15);
      const len = parent.len * branchLength * rnd.range(0.9, 1.07);
      const bend = parent.bend * 0.4 + side * curl * rnd.range(0.14, 0.5) * (childLevel === 1 ? 1 : 0.75);
      const share = childLevel === 1 ? 0.7 : 0.56;
      const child: Lane = {
        level: childLevel, x0: fxp[0], y0: fxp[1], ang, len, bend,
        w: parent.w * share * rnd.range(0.92, 1.08),
        start: tFork, dur, retStart,
        sigStart: sigFork, sigDur: SIG_DUR[childLevel] ?? 0,
      };
      all.push(child);
      spawn(child);
    }
  };

  const trunkLen = reach * TRUNK_SHARE;
  for (let i = 0; i < N; i++) {
    const ang = rot0 + (i / N) * TAU + rnd.range(-0.16, 0.16);
    const len = trunkLen * rnd.range(0.88, 1.1);
    const bend = curl * rnd.sign() * rnd.range(0.55, 1.0);
    const trunk: Lane = {
      level: 0, x0: 0, y0: 0, ang, len, bend,
      w: 0.3 * thickness * rnd.range(0.9, 1.08),
      start: T0 + i * 0.014, dur: (GROW_DUR[0] ?? 0.7) / grow * rnd.range(0.93, 1.07),
      retStart: RET_START[0] ?? 1.6, sigStart: SIG_START + i * 0.012, sigDur: SIG_DUR[0] ?? 0.52,
    };
    all.push(trunk);
    spawn(trunk);
  }

  const tOf = (u: number): number => u * D;
  const laneHead = (lane: Lane, t: number): number =>
    ease.outCubic(clamp01((t - lane.start) / lane.dur)) * (1 - ease.inOut(clamp01((t - lane.retStart) / RET_DUR)));

  // ---- 1. Drifting star motes behind the network.
  fx.sprites({
    name: 'motes', sprite: 'mote', at: 0.02, count: Math.max(1, Math.round(motes * fx.intensity)), emit: 0.95,
    life: [0.55, 0.95], from: { shape: 'disc', r: Math.max(0.25, reach * 0.62) },
    speed: [0.2, 0.9], drag: 0.7, size: [0.04, 0.085], aspect: [1.2, 2.4],
    sizeOver: keys([0, 0.35], [0.35, 1], [1, 0]), alphaOver: fade(0.18, 0.5),
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.95, wobble: { amp: 0.05, freq: 3 },
  });

  // ---- 2. The waypoint beacon at the origin: a soft bloom in soft themes and the compass gate in every theme.
  const gateSize = 0.74 * beacon;
  const gateLife = (t: number): number => ease.outBack(clamp01(t / 0.26)) * (1 - ease.in(clamp01((t - 1.82) / 0.24)));
  if (fx.look.edge > 0.2) {
    fx.shape(glow, {
      name: 'gate', pos: [0, 0],
      size: (u) => 0.85 * gateSize * gateLife(tOf(u)) * (1 + 0.12 * Math.sin(tOf(u) * 7)),
      color: 'accent', color2: 'core', alpha: () => 0.45, glow: 1, p: { radius: 1, power: 2.4 },
    });
  }

  // ---- 3. The glowing routes, growing outward from the beacon and forking at their junctions.
  const routeTaper = (q: number): number => (0.85 + 0.15 * Math.sin(Math.PI * q)) * (1 - 0.42 * Math.pow(q, 2.2));
  for (const lane of all) {
    fx.ribbon({
      name: 'routes', path: (s) => arcPoint(lane, s),
      head: (u) => laneHead(lane, tOf(u)), tail: 0,
      width: lane.w, taper: routeTaper,
      color: ['primary', 'secondary', 'accent', 'core'], alpha: 1, glow: 0.6,
      segments: lane.level === 0 ? 12 : lane.level === 1 ? 8 : 6,
    });
  }

  // ---- 4. The bright signal riding each trunk and branch; each fork launches the children's signals as it splits.
  const pulseTaper = (q: number): number => 0.5 + 0.62 * q * (1.08 - 0.35 * q);
  for (const lane of all) {
    if (lane.level <= 1 && lane.sigDur > 0) {
      const signalAt = (t: number): number => (calm ? 0.72 + 0.04 * Math.sin(t * 4) : (t - lane.sigStart) / lane.sigDur);
      fx.ribbon({
        name: 'pulses', path: (s) => arcPoint(lane, s),
        head: (u) => { const t = tOf(u); return Math.min(clamp01(signalAt(t)), laneHead(lane, t)); },
        tail: (u) => { const t = tOf(u); return Math.min(clamp01(signalAt(t) - pulseLength), laneHead(lane, t)); },
        width: lane.w * 1.35, taper: pulseTaper,
        color: ['secondary', 'primary', 'accent', 'core'], alpha: 1, glow: 0.8, segments: 4,
      });
    }
  }

  // ---- 5. A compass ring pops onto each fork as the growing route reaches it, and closes as the branches pull back.
  const nodeR = 0.125 * Math.sqrt(thickness);
  const nodeW = 0.085 * thickness;
  for (const fork of forks) {
    const pop = (t: number): number => Math.max(0, ease.outBack(clamp01((t - (fork.t - 0.02)) / 0.26)));
    const close = (t: number): number => Math.max(0, 1 - ease.inOut(clamp01((t - (fork.closeAt - 0.3)) / 0.3)));
    fx.ribbon({
      name: 'nodes',
      path: (s, u) => {
        const t = tOf(u);
        const r = nodeR * pop(t) * close(t) * (1 + 0.05 * Math.sin((t - fork.t) * 11));
        return [fork.x + r * Math.cos(TAU * s), fork.y + r * Math.sin(TAU * s)];
      },
      head: (u) => { const t = tOf(u); return clamp01(pop(t)) * clamp01(close(t)); }, tail: 0,
      width: (u) => { const t = tOf(u); return nodeW * pop(t) * close(t); },
      taper: () => 1,
      color: ['accent', 'core', 'primary', 'accent'], alpha: 1, glow: 1, segments: 8,
    });
  }

  // ---- 5b. The compass beacon sits on top of the lanes that leave it.
  fx.shape(routeGate, {
    name: 'gate', pos: [0, 0],
    size: (u) => gateSize * gateLife(tOf(u)) * (1 + 0.05 * Math.sin(tOf(u) * 12)),
    color: 'accent', color2: 'primary', color3: 'core', alpha: 1, glow: 0.75,
    p: { spin: (u) => 0.35 + 0.55 * tOf(u), flare: (u) => 1 + 0.25 * Math.sin(tOf(u) * 9) },
  });

  // ---- 6. Sparks: a first burst around the beacon, then a small spray as each fork opens.
  const sparkN = Math.max(1, Math.round(sparks * fx.intensity));
  fx.sprites({
    name: 'sparks', sprite: 'spark', at: 0.02, count: Math.round(sparkN * 1.8), emit: 0.03,
    life: [0.28, 0.55], from: { shape: 'ring', r: 0.12 },
    speed: [1.1, 2.6], drag: 3.4, size: [0.045, 0.08], aspect: [1.8, 3.2],
    sizeOver: keys([0, 1], [0.5, 1], [1, 0]), alphaOver: fade(0.06, 0.5),
    color: ['core', 'accent', 'primary'], glow: 1,
  });
  for (const fork of forks) {
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: fork.t - 0.01, count: sparkN, emit: 0.03,
      life: [0.22, 0.45], from: { shape: 'point', at: [fork.x, fork.y] },
      dir: fork.heading, spread: 2.2, speed: [0.5, 1.9], drag: 3.2,
      size: [0.045, 0.08], aspect: [1.6, 2.8],
      sizeOver: keys([0, 1], [0.5, 1], [1, 0]), alphaOver: fade(0.05, 0.55),
      color: ['core', 'accent', 'primary'], glow: 1,
    });
  }

  fx.sound('whoosh', { at: 0, volume: 0.45, pitch: 1.1 });
  fx.sound('rise', { at: 0.04, volume: 0.5, pitch: 1.05 });
  fx.sound('sparkle', { at: 0.54, volume: 0.55 });
  fx.feel({ at: 0.02, zoom: 0.018 });
}

export default defineEffect({
  id: 'cosmic.hyperspace-route',
  title: 'Branching hyperspace route',
  category: 'cosmic',
  use: 'Play on a star map or navigation display when a new hyperspace route opens from a beacon and splits into connected outward paths; place it on the beacon.',
  find: {
    en: ['hyperspace route', 'branching route', 'glowing route network', 'travel route splits', 'hyperlane fork', 'waypoint network', 'cosmic route branches outward', 'starlane map'],
    zh: ['超空间航线分叉', '发光航线向外分支', '跃迁路线分叉', '星路网络', '路径向外延伸', '导航路线'],
  },
  events: ['level.start', 'scene.change'],
  timing: 'once',
  duration: D,
  extent: 2.45,
  extentMax: 3.5,
  kind: 'branch',
  objects: [],
  params: {
    lanes: { default: 4, min: 2, max: 5, about: 'Number of main routes leaving the beacon.' },
    tiers: { default: 2, min: 1, max: 2, about: 'Generations of forks: 1 splits each main route once, 2 splits each branch once more.' },
    reach: { default: 2.35, min: 1.55, max: 2.95, about: 'Outward reach of the whole route network in units.' },
    branchAngle: { default: 0.55, min: 0.25, max: 0.85, about: 'Angle in radians each child route turns away from its parent at a fork.' },
    branchLength: { default: 0.68, min: 0.44, max: 0.84, about: 'Length of each child route as a share of its parent.' },
    forkAt: { default: 0.54, min: 0.38, max: 0.74, about: 'How far along a route it splits: low forks near the beacon, high near its tip.' },
    curl: { default: 0.42, min: 0.1, max: 0.75, about: 'How much each route bends sideways along its length, in radians.' },
    thickness: { default: 1, min: 0.6, max: 1.6, about: 'Thickness of every route and of the compass rings on its forks.' },
    growth: { default: 1, min: 0.7, max: 1.5, about: 'How fast the routes grow outward from the beacon: high whips them out quickly.' },
    pulseLength: { default: 0.24, min: 0.08, max: 0.44, about: 'Length of the bright signal riding each route, as a share of that route.' },
    motes: { default: 22, min: 6, max: 44, about: 'Number of drifting star motes around the routes.' },
    sparks: { default: 4, min: 2, max: 9, about: 'Sparks thrown off at the beacon and at each fork.' },
    beacon: { default: 1, min: 0.6, max: 1.6, about: 'Size of the compass beacon at the origin.' },
  },
  variants: {
    wideFan: {
      about: 'A broad, straight fan of thick amber lanes that forks wide and low, with fewer motes.',
      colors: ['#ffb347', '#d1622a', '#ffe07a', '#fff5d6'],
      params: { lanes: 5, branchAngle: 0.8, branchLength: 0.5, forkAt: 0.62, curl: 0.16, thickness: 1.4, growth: 1.3, pulseLength: 0.34, motes: 12, sparks: 7 },
    },
    hyperlane: {
      about: 'A huge fast violet network with long bright signals that split at every fork.',
      colors: ['#9b5cff', '#4a1d9e', '#3cf0ff', '#f3e6ff'],
      params: { lanes: 5, reach: 2.95, branchLength: 0.82, branchAngle: 0.7, forkAt: 0.5, curl: 0.6, thickness: 1.15, growth: 1.45, pulseLength: 0.42, motes: 40, sparks: 8 },
    },
    quietPath: {
      about: 'A sparse green pair of slender lanes that forks once, for a quiet map reveal.',
      colors: ['#7cff6b', '#1e8a4a', '#d8ff9b', '#f2fff0'],
      params: { lanes: 2, tiers: 1, reach: 2.1, branchLength: 0.72, forkAt: 0.5, curl: 0.3, thickness: 0.68, growth: 0.8, pulseLength: 0.3, motes: 8, sparks: 2 },
    },
    emberRun: {
      about: 'A hot red-orange sprint with a small beacon and sparks on every fork.',
      colors: ['#ff5a3c', '#9b1d2b', '#ffe07a', '#fff1dc'],
      params: { lanes: 3, reach: 2.6, branchAngle: 0.42, branchLength: 0.7, forkAt: 0.6, curl: 0.55, thickness: 0.9, growth: 1.45, pulseLength: 0.16, motes: 18, sparks: 9, beacon: 0.72 },
    },
  },
  build(fx) {
    buildLayers(fx, false);
  },
  reduced(fx) {
    buildLayers(fx, true);
  },
});
