import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';

type Param = 'span' | 'branch' | 'arch' | 'ants' | 'size' | 'pace' | 'chain' | 'weave';

/** Whole play in seconds: two trails march in, a living bridge forks into two spans, then the bridge lets go. */
const D = 3.0;
/** Where the two trails meet and the bridge forks: on the edge of the near bark bank. */
const FORK_X = -0.46;
/** Height of the trails and the bridge decks above the floor, so they lie on the bark top. */
const BASE_Y = 0.24;
/** Near bark bank: a long ragged slab that holds both incoming trails. */
const LEFT_X0 = -1.68;
const LEFT_X1 = -0.42;
const LEFT_DEPTH = 1.05;
/** Start of the near trail on the bark and start of the far trail that swings in behind it. */
const TRAIL_A0: Vec3 = [-1.63, BASE_Y, 0.15];
const TRAIL_B0: Vec3 = [-1.10, BASE_Y, -0.44];
/** Seconds an ant takes to walk each span at pace 1. */
const TRUNK_TIME = 0.9;
const MAIN_TIME = 1.2;
const SIDE_TIME = 1.0;
/** Ants start entering from the trail heads over this window, beginning a little before the play starts. */
const ENTER_START = -0.34;
const ENTER_SPREAD = 1.89;

type Route = 'A' | 'B' | 'M' | 'S';

interface Ant {
  trunk: 'A' | 'B';
  span: 'M' | 'S';
  route: Route | 'done';
  s: number;
  at: number;
  started: boolean;
  vf: number;
  lateral: number;
  phase: number;
  sizeVar: number;
  tone: number;
}

interface AntState {
  ready: boolean;
  ants: Ant[];
}

/** Closed ragged bank outline in the right/up plane: vertical ends, a broken top edge like bark ridge. */
function bankOutline(xL: number, xR: number, heights: readonly number[]): [number, number][] {
  const pts: [number, number][] = [[xL, 0], [xR, 0]];
  const last = Math.max(1, heights.length - 1);
  for (let i = 0; i < heights.length; i += 1) {
    pts.push([lerp(xR, xL, i / last), heights[i] ?? 0.2]);
  }
  return pts;
}

const LEFT_BANK = {
  kind: 'extrude' as const,
  depth: LEFT_DEPTH,
  outline: bankOutline(LEFT_X0, LEFT_X1, [0.15, 0.18, 0.15, 0.20, 0.17, 0.22, 0.18, 0.20, 0.16, 0.21, 0.17, 0.19, 0.15, 0.17, 0.13]),
};
const BANK_TOP = [0.16, 0.19, 0.17, 0.21, 0.18, 0.22, 0.17, 0.20, 0.18, 0.21, 0.16, 0.18, 0.14];

function colony(fx: Fx<Param>, calm: boolean): void {
  const { span, branch, arch, ants: antCount, size: antSize, pace, chain, weave } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const forkZ = fx.rand.range(-0.02, 0.02);
  const hump = fx.rand.range(0.85, 1.15);
  const bow = fx.rand.range(-0.6, 0.6);

  // ---- The far bark bank, sized so that both spans land on it: the deep side span to the back, the main span ahead.
  const sideDepth = 1.35 * branch;
  const sideReach = span * branch;
  const rightLeft = FORK_X + sideReach - 0.2;
  const rightRight = FORK_X + span + 0.34;
  const rightBank = {
    kind: 'extrude' as const,
    depth: 2 * (sideDepth + 0.24),
    outline: bankOutline(rightLeft, rightRight, BANK_TOP),
  };

  // ---- Trails on the near bark: one runs straight from the left edge, the second swings in from behind and merges.
  const trailA = (s: number): Vec3 => {
    const x = lerp(TRAIL_A0[0], FORK_X, s);
    const z = lerp(TRAIL_A0[2], forkZ, s) + 0.06 * bow * Math.sin(Math.PI * s);
    const y = BASE_Y + 0.012 * hump * Math.sin(Math.PI * s);
    return [x, y, z];
  };
  const trailB = (s: number): Vec3 => {
    const x = lerp(TRAIL_B0[0], FORK_X, s) - 0.07 * Math.sin(Math.PI * s);
    const z = lerp(TRAIL_B0[2], forkZ, s) - 0.04 * bow * Math.sin(Math.PI * s);
    const y = BASE_Y + 0.05 * hump * Math.sin(Math.PI * s);
    return [x, y, z];
  };
  // ---- The living bridge branches in two from the fork: the main span arches right, the side span swings back.
  const mainSpan = (s: number): Vec3 => {
    const x = FORK_X + span * s;
    const y = BASE_Y + arch * Math.pow(Math.sin(Math.PI * s), 0.85);
    const z = forkZ + 0.08 * s + 0.05 * bow * Math.sin(Math.PI * s);
    return [x, y, z];
  };
  const sideSpan = (s: number): Vec3 => {
    const x = FORK_X + sideReach * s;
    const y = BASE_Y + arch * 0.72 * Math.pow(Math.sin(Math.PI * s), 0.85);
    const z = forkZ - sideDepth * s - 0.04 * bow * Math.sin(Math.PI * s);
    return [x, y, z];
  };
  const routePath = (r: Route, s: number): Vec3 => r === 'A' ? trailA(s) : r === 'B' ? trailB(s) : r === 'M' ? mainSpan(s) : sideSpan(s);

  const widthEnv = keys([0, 1], [0.84, 1], [0.955, 0]);
  const taper = (s: number): number => 0.62 + 0.38 * Math.pow(Math.sin(Math.PI * clamp01(s)), 0.5);
  const bandWidth = (u: number): number => chain * k * widthEnv(u);
  const erode = keys([0, 0], [0.84, 0], [0.955, 1]);

  // ---- Bark: two solid slabs on the floor, the near trunk bank and the far landing bank.
  for (const geometry of [LEFT_BANK, rightBank]) {
    fx.mesh({
      name: 'bark', geometry, size: 1, pos: [0, 0, 0], variation: 0, speed: 0, lift: 0, gravity: 0, spin: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.3, emissive: 0.03, erode, fallback: 'none',
    });
  }

  // ---- Two incoming trails on the bark, growing from the far left to the fork.
  const trailGrow = calm ? keys([0, 0.85], [0.14, 1], [0.84, 1], [0.955, 0]) : keys([0, 0.16], [0.32, 1], [0.84, 1], [0.955, 0]);
  for (const path of [trailA, trailB]) {
    fx.ribbon({
      name: 'trailIn', path, segments: 16, head: trailGrow, tail: 0, width: bandWidth, taper, alpha: 1, glow: 0.55,
      color: ['secondary', 'primary', 'accent'],
    });
  }

  // ---- The living bridge: it forks at the trail heads and reaches out over the gap in two spans.
  const mainGrow = calm ? keys([0, 0.2], [0.18, 1], [0.84, 1], [0.955, 0]) : keys([0, 0], [0.18, 0], [0.54, 1], [0.84, 1], [0.955, 0]);
  const sideGrow = calm ? keys([0, 0.25], [0.22, 1], [0.84, 1], [0.955, 0]) : keys([0, 0], [0.28, 0], [0.64, 1], [0.84, 1], [0.955, 0]);
  fx.ribbon({
    name: 'bridge', path: mainSpan, segments: 28, head: mainGrow, tail: 0, width: bandWidth, taper, alpha: 1, glow: 0.62,
    color: ['primary', 'accent', 'core'],
  });
  fx.ribbon({
    name: 'bridge', path: sideSpan, segments: 24, head: sideGrow, tail: 0, width: bandWidth, taper, alpha: 1, glow: 0.62,
    color: ['primary', 'accent', 'core'],
  });

  // ---- Sound: the scuttle of the column and the soft stretch as the bridge spans out.
  fx.sound('step', { at: 0.04, volume: 0.22 });
  fx.sound('whoosh', { at: 0.55, volume: 0.12 });

  // ---- The ants themselves: stepped marks walking the same 3D paths in a fixed order, in space.
  fx.sim<AntState>({
    name: 'ants',
    facing: 'upright',
    init: (): AntState => ({ ready: false, ants: [] }),
    step(state, dt, t, rng, io) {
      if (!state.ready) {
        state.ready = true;
        const n = Math.max(4, Math.round(antCount * fx.intensity * io.density));
        const list: Ant[] = [];
        for (let i = 0; i < n; i += 1) {
          const trunk: 'A' | 'B' = i % 2 === 0 ? 'A' : 'B';
          const spanChoice: 'M' | 'S' = trunk === 'A' ? 'M' : 'S';
          const a: Ant = {
            trunk, span: spanChoice, route: trunk, s: 0, at: 0, started: calm,
            vf: rng.range(0.84, 1.16), lateral: rng.range(-1, 1), phase: rng.range(0, TAU),
            sizeVar: rng.range(0.82, 1.18), tone: rng.int(3),
          };
          if (calm) {
            const pick = i % 4;
            const r: Route = pick === 0 ? 'A' : pick === 1 ? 'M' : pick === 2 ? 'B' : 'S';
            a.route = r;
            a.s = (Math.floor(i / 4) + 0.55) / Math.max(1, Math.ceil(n / 4)) * 0.82 + 0.06;
          } else {
            a.at = ENTER_START + (i * ENTER_SPREAD) / Math.max(1, n - 1);
            if (a.at < 0) {
              a.started = true;
              a.route = trunk;
              a.s = Math.min(0.9, (-a.at) * pace * a.vf / TRUNK_TIME);
            }
          }
          list.push(a);
        }
        state.ants = list;
      }
      if (calm) return;
      for (const a of state.ants) {
        if (a.route !== 'done') {
          if (!a.started) {
            if (t >= a.at) {
              a.started = true;
              a.s = 0;
              a.route = a.trunk;
            }
          } else {
            const step = dt * pace * a.vf;
            if (a.route === 'A' || a.route === 'B') {
              a.s += step / TRUNK_TIME;
              if (a.s >= 1) {
                a.s = 0;
                a.route = a.span;
              }
            } else {
              a.s += step / (a.route === 'M' ? MAIN_TIME : SIDE_TIME);
              if (a.s >= 1) {
                a.s = 1;
                a.route = 'done';
              }
            }
          }
        }
      }
    },
    draw(state, pen, t, _io) {
      if (!state.ready) return;
      const u = clamp01(t / D);
      const envEnd = 1 - ease.smooth(clamp01((u - 0.84) / (0.955 - 0.84)));
      if (envEnd <= 0.002) return;
      const sizeK = Math.sqrt(fx.intensity);
      const base = antSize * sizeK;
      for (const a of state.ants) {
        if (a.route !== 'done' && (calm || a.started)) {
          const route: Route = a.route;
          const s = clamp01(a.s);
          const p0 = routePath(route, s);
          const ds = 0.03;
          const s0 = Math.max(0, s - ds);
          const s1 = Math.min(1, s + ds);
          const pa = routePath(route, s0);
          const pb = routePath(route, s1);
          const inv = 1 / Math.max(1e-4, s1 - s0);
          let tx = (pb[0] - pa[0]) * inv;
          let ty = (pb[1] - pa[1]) * inv;
          let tz = (pb[2] - pa[2]) * inv;
          const tl = Math.hypot(tx, ty, tz) || 1;
          tx /= tl; ty /= tl; tz /= tl;
          const t2 = Math.hypot(tx, ty) || 1;
          const n2x = -ty / t2;
          const n2y = tx / t2;
          let env = envEnd;
          if (!calm) {
            const grow = ease.smooth(clamp01((t - a.at) / 0.1));
            const leave = route === 'M' || route === 'S' ? ease.smooth(clamp01((1 - s) / 0.08)) : 1;
            env *= grow * leave;
          }
          if (env > 0.02) {
            const ph = a.phase + (calm ? 0 : t * 8.5 * pace);
            const wave = Math.sin(TAU * (s * 1.7 + a.phase * 0.37)) * Math.pow(Math.sin(Math.PI * s), 0.6);
            const amp = weave * sizeK * a.lateral * wave;
            const bob = calm ? 0 : Math.sin(ph) * 0.012 * env;
            const px = p0[0] + n2x * amp;
            const py = p0[1] + n2y * amp + bob;
            const pz = p0[2] + amp * 0.55;
            const sz = base * a.sizeVar * env * (1 + (calm ? 0 : 0.05 * Math.sin(ph * 2)));
            const rot = Math.atan2(ty, tx) + (calm ? 0 : 0.2 * Math.sin(ph));
            const body: Role = a.tone === 0 ? 'secondary' : a.tone === 1 ? 'primary' : 'accent';
            const mid: Role = a.tone === 0 ? 'primary' : a.tone === 1 ? 'accent' : 'secondary';
            const headRole: Role = 'core';
            const seedRand = a.phase / TAU;
            pen.mark({
              x: px - tx * sz * 0.62, y: py - ty * sz * 0.62, z: pz - tz * sz * 0.62,
              size: sz * 0.74, sprite: 'mote', color: body, rot, aspect: 1.25, glow: 0.35, alpha: 1, rand: seedRand,
            });
            pen.mark({
              x: px, y: py, z: pz,
              size: sz * 0.48, sprite: 'mote', color: mid, rot, aspect: 1.05, glow: 0.3, alpha: 1, rand: seedRand,
            });
            pen.mark({
              x: px + tx * sz * 0.72, y: py + ty * sz * 0.72, z: pz + tz * sz * 0.72,
              size: sz * 0.5, sprite: 'mote', color: headRole, rot, aspect: 1.1, glow: 0.4, alpha: 1, rand: seedRand,
            });
          }
        }
      }
    },
  });
}

export default defineEffect({
  id: 'nature.branching-ant-bridge',
  title: 'Branching ant bridge',
  category: 'nature',
  use: 'Place on a gap between two pieces of bark when two ant trails merge and their bodies link into a living bridge that forks into two spans.',
  find: {
    en: ['ant bridge branching in two', 'ants form a living bridge', 'two ant trails merge into a forked bridge', 'ants marching across two spans', 'ant colony bridge on bark'],
    zh: ['蚂蚁搭桥分成两段', '两列蚂蚁汇成双叉桥', '蚂蚁吊桥分叉', '树皮上的蚂蚁桥', '蚁桥分成两座'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: D,
  extent: 1.5,
  center: [-0.22, 0.42],
  extentMax: 2.0,
  kind: 'flock',
  objects: ['bark'],
  params: {
    span: { default: 1.35, min: 1.0, max: 1.75, about: 'Reach of the main span from the fork to the far bark bank.' },
    branch: { default: 0.5, min: 0.34, max: 0.7, about: 'Share of the main reach the side span covers, and how far it swings away from the trunk line.' },
    arch: { default: 0.55, min: 0.24, max: 0.85, about: 'Height the two bridge spans arch above the bark.' },
    ants: { default: 32, min: 14, max: 48, about: 'Number of ants marching in the two columns together.' },
    size: { default: 0.078, min: 0.05, max: 0.1, about: 'Half-size of one ant.' },
    pace: { default: 1, min: 0.6, max: 1.7, about: 'How fast the ants march along the trails and spans.' },
    chain: { default: 0.13, min: 0.07, max: 0.19, about: 'Width of the linked living bridge band.' },
    weave: { default: 0.05, min: 0.015, max: 0.09, about: 'Sideways weave of each ant off its trail, in units.' },
  },
  variants: {
    twinSpans: {
      about: 'A long, tall pair of spans with a broad fork and a dense column pouring over both.',
      params: { span: 1.6, branch: 0.68, arch: 0.78, ants: 44, chain: 0.14, weave: 0.075 },
    },
    scouts: {
      about: 'A handful of big slow ants explore a short fork with a low arch.',
      params: { span: 1.1, branch: 0.4, arch: 0.34, ants: 14, size: 0.092, pace: 0.68, chain: 0.13, weave: 0.02 },
    },
    swarm: {
      about: 'A teeming crowd of tiny fast ants boils over a low, wide fork.',
      colors: ['#ffd27a', '#c96a2e', '#fff3c4', '#5a2a12'],
      params: { span: 1.45, branch: 0.62, arch: 0.32, ants: 48, size: 0.054, pace: 1.6, chain: 0.075, weave: 0.085 },
    },
    amberNight: {
      about: 'Warm amber and rust ants cross a high narrow fork in a slower march.',
      colors: ['#ffb347', '#8a3b12', '#ffe29a', '#3a1a0a'],
      speed: 0.85,
      params: { span: 1.25, branch: 0.42, arch: 0.72, ants: 22, size: 0.08, pace: 0.78, chain: 0.12, weave: 0.03 },
    },
  },
  build(fx) { colony(fx, false); },
  reduced(fx) { colony(fx, true); },
});
