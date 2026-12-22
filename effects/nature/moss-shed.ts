import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { RngLike, SimIo } from '../../core/index.ts';

/** Whole play in seconds. */
const DURATION = 3.6;
/** Half-length of a bough at span 1. */
const REACH = 1.65;
/** Droop of the limb tips below the centre line. */
const ARC = 0.24;
const HALF_T = 0.14;
const TIP_T = 0.036;
const TWIG_RISE = 0.42;

const smooth = (x: number): number => ease.smooth(clamp01(x));
/** Tiny decaying bounce of the bough when it is shaken. */
const joltAt = (t: number, calm: number): number => 0.022 * calm * Math.sin(14.5 * t) * Math.exp(-2.9 * t);
/** Under-side height of the bough at local x, relative to the bough's centre height. */
const underside = (x: number, L: number): number =>
  -ARC * (x / L) ** 2 - (TIP_T + (HALF_T - TIP_T) * (1 - Math.abs(x / L) ** 1.6));

type Knob = 'span' | 'drape' | 'count' | 'shed' | 'clump' | 'stagger' | 'drift' | 'gravity';

/** Bough pose in the floor's axes: right, away and height, plus yaw on the floor and scale. */
interface BoughPose { posR: number; posA: number; posH: number; yaw: number; scale: number; flip: boolean; }
const BOUGHS: readonly BoughPose[] = [
  { posR: -0.42, posA: 0.42, posH: 1.58, yaw: -0.16, scale: 1, flip: false },
  { posR: 0.5, posA: 0.54, posH: 2.02, yaw: 0.2, scale: 0.78, flip: true },
];

/** A knobbled, tapering bough with slender leaning twigs, in extrude [right, up]. */
function boughOutline(span: number, flip: boolean): [number, number][] {
  const L = REACH * span;
  const yc = (x: number): number => {
    const f = x / L;
    return -ARC * f * f + 0.03 * Math.sin(f * 3.1 + 0.6) + 0.013 * Math.sin(f * 7.3);
  };
  const th = (x: number): number => {
    const f = (x / L + 1) / 2;
    return 0.036 + 0.15 * (1 - f) ** 0.8 + 0.016 * Math.sin(f * 9.7 + 0.4);
  };
  const pts: [number, number][] = [];
  const samples = 16;
  for (let i = 0; i <= samples; i++) {
    const x = -L + (2 * L * i) / samples;
    pts.push([x, yc(x) - th(x)]);
  }
  const twigs = [
    { at: 0.5 * L, w: 0.065 * L, lean: 0.18 * L, h: 0.52 },
    { at: 0.04 * L, w: 0.05 * L, lean: -0.07 * L, h: 0.38 },
    { at: -0.42 * L, w: 0.075 * L, lean: -0.2 * L, h: 0.58 },
  ];
  let idx = 0;
  pts.push([L, yc(L) + th(L)]);
  for (let i = samples - 1; i >= 0; i--) {
    const x = -L + (2 * L * i) / samples;
    while (idx < twigs.length && x <= twigs[idx]!.at + twigs[idx]!.w) {
      const tw = twigs[idx]!;
      const top = yc(tw.at) + th(tw.at);
      const { at: x0, w, lean, h } = tw;
      const tsteps = 3;
      for (let q = 0; q < tsteps; q++) {
        const t = q / tsteps;
        pts.push([x0 + lean * t + w * (1 - t) ** 0.85, top + h * t]);
      }
      pts.push([x0 + lean, top + h]);
      for (let q = tsteps - 1; q >= 0; q--) {
        const t = q / tsteps;
        pts.push([x0 + lean * t - w * (1 - t) ** 0.85, top + h * t]);
      }
      idx++;
    }
    const inside = idx > 0 && x > twigs[idx - 1]!.at - twigs[idx - 1]!.w;
    if (!inside) pts.push([x, yc(x) + th(x)]);
  }
  if (flip) return pts.map(([x, y]) => [-x, y]);
  return pts;
}

interface Lock {
  idx: number;
  ax: number; ay: number; az: number;
  len: number; width: number;
  phase: number; curl: number; frond: number;
  shed: boolean; td: number;
  vx: number; vz: number; spin: number; tumble: number;
  scale: number;
}

interface Cushion {
  x: number; y: number; z: number;
  r: number; phase: number; tone: number;
}

interface Fall {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  rot: number; landed: boolean; landT: number;
}
interface Crumb {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  size: number; tilt: number; bornAt: number; landed: boolean; landT: number;
  color: 'primary' | 'accent' | 'secondary';
}
interface FallState { falls: Fall[]; crumbs: Crumb[]; }

const floorOf = (io: SimIo): number => (io.floor ? io.floor.y : 0);

function makeFalls(locks: readonly Lock[], calm: number): Fall[] {
  const out: Fall[] = [];
  for (const lock of locks) {
    if (lock.shed) {
      out.push({
        x: lock.ax + lock.curl * 0.3, y: lock.ay + joltAt(lock.td, calm) - lock.len * 0.46, z: lock.az,
        vx: lock.vx, vy: 0, vz: lock.vz, rot: 0, landed: false, landT: 0,
      });
    }
  }
  return out;
}

/** Marks kept at the game's particle density (halved in reduced motion). */
const keepStride = (io: SimIo): number => (io.density >= 0.75 ? 1 : io.density >= 0.45 ? 2 : 3);

function stepFall(f: Fall, lock: Lock, t: number, dt: number, io: SimIo, gravity: number): void {
  if (t < lock.td || f.landed) return;
  f.vy -= gravity * io.gravity * dt;
  f.vx += io.wind * dt;
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  f.z += f.vz * dt;
  f.rot += lock.spin * dt;
  const floor = floorOf(io);
  if (f.y <= floor + 0.05 && gravity * io.gravity > 0) {
    f.y = floor + 0.05;
    f.landed = true;
    f.landT = t + dt;
    f.vx = 0; f.vy = 0; f.vz = 0;
  }
}

export default defineEffect({
  id: 'nature.moss-shed',
  title: 'Moss falling off branches',
  category: 'nature',
  use: 'Place under a mossy bough when a gust or a hard shake loosens its hanging moss and lets the clumps drop to the ground.',
  find: {
    en: ['moss falling off branches', 'moss dropping from a tree limb', 'moss shedding from a bough', 'shaking loose hanging moss', 'moss clumps dropping'],
    zh: ['苔藓从树枝掉落', '抖落枝头苔藓', '树枝上的苔藓落下', '苔藓从枝头脱落'],
  },
  events: ['hit.light', 'hit.heavy'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.05],
  extent: 2.35,
  extentMax: 3.15,
  kind: 'debris',
  objects: ['branch', 'moss'],
  params: {
    span: { default: 1, min: 0.72, max: 1.34, about: 'Half-length of the boughs in scene units.' },
    drape: { default: 0.88, min: 0.5, max: 1.22, about: 'Length of the hanging moss locks.' },
    count: { default: 13, min: 7, max: 17, about: 'How many moss locks hang from the boughs.' },
    shed: { default: 0.55, min: 0.28, max: 0.78, about: 'Share of the locks that let go and fall; the rest stay on.' },
    clump: { default: 0.108, min: 0.074, max: 0.15, about: 'Thickness of a moss clump and its landings.' },
    stagger: { default: 0.85, min: 0.35, max: 1.4, about: 'Seconds over which the loosening locks let go.' },
    drift: { default: 0.34, min: 0.12, max: 0.62, about: 'Sideways scatter of a falling lock in units per second.' },
    gravity: { default: 6.6, min: 4.6, max: 9.2, about: 'Downward pull on the falling moss in units per second squared.' },
  },
  variants: {
    heavy: {
      about: 'A hard shake drops almost the whole curtain at once in heavy, fast clumps.',
      params: { shed: 0.78, stagger: 0.35, gravity: 9.2, clump: 0.132, drift: 0.42 }, speed: 0.95,
    },
    drizzle: {
      about: 'A slow breeze combs loose a few thin strands one by one over a longer fall.',
      params: { shed: 0.3, stagger: 1.38, drift: 0.6, gravity: 4.8, count: 14, clump: 0.08 }, speed: 0.86,
    },
    golden: {
      about: 'Broad late-summer moss glows pale gold as it sheds in a long steady cascade.',
      colors: ['#c8962e', '#5b3f18', '#f6e27a', '#fff8d8'],
      params: { span: 1.28, drape: 1.08, count: 15, shed: 0.68 },
    },
    close: {
      about: 'A short compact bough close to the ground lets a few small clumps drop quickly.',
      params: { span: 0.74, drape: 0.56, count: 8, shed: 0.44, clump: 0.078, gravity: 8.2 }, speed: 1.15,
    },
  },
  build(fx) {
    const { span, drape, count, shed, clump, stagger, drift, gravity } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced ? 0.4 : 1;
    const solids = BOUGHS.map((pose) => ({ kind: 'extrude' as const, outline: boughOutline(span, pose.flip), depth: 0.34, bevel: 0.014 }));
    const appear = (u: number): number => smooth(u / 0.055) * (1 - smooth((u - 0.905) / 0.09));
    const jolt = (t: number): number => joltAt(t, calm);

    // Two solid mossy boughs at different heights, depths and angles.
    for (let bi = 0; bi < BOUGHS.length; bi++) {
      const pose = BOUGHS[bi]!;
      fx.mesh({
        name: 'branch',
        geometry: solids[bi]!,
        size: (u) => pose.scale * k * appear(u),
        pos: (u) => [pose.posR, pose.posA, pose.posH + jolt(u * DURATION)],
        rot: pose.yaw,
        color: 'secondary', color2: 'primary', color3: 'accent',
        rim: 0.58, emissive: 0.07, variation: 0, fallback: 'none',
      });
    }

    // Which locks hang and which let go, and when.
    const n = Math.max(3, Math.round(count));
    const shedN = Math.min(n - 1, Math.max(1, Math.round(n * shed * Math.min(1.8, fx.intensity))));
    const L = REACH * span;
    const prio = Array.from({ length: n }, () => fx.rand.next());
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => (prio[a]! - prio[b]!) + (a - b) * 1e-6);
    const isShed = new Array<boolean>(n).fill(false);
    const rankOf = new Array<number>(n).fill(0);
    for (let j = 0; j < shedN; j++) {
      isShed[order[j]!] = true;
      rankOf[order[j]!] = j;
    }
    const perBough = BOUGHS.map((_, b) => Array.from({ length: n }, (_, i) => i).filter((i) => i % 2 === b));
    const locks: Lock[] = [];
    for (let i = 0; i < n; i++) {
      const b = i % 2;
      const list = perBough[b]!;
      const slot = list.indexOf(i);
      const frac = (slot + fx.rand.range(0.08, 0.92)) / list.length;
      const pose = BOUGHS[b]!;
      const lx = (-0.84 + 1.68 * frac) * L * (pose.flip ? -1 : 1);
      const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw);
      const R = pose.posR + pose.scale * k * lx * c;
      const A = pose.posA + pose.scale * k * lx * s;
      const H = pose.posH + pose.scale * k * underside(lx, L);
      const ax = R;
      const ay = H - 0.012;
      const az = -A + fx.rand.range(-0.05, 0.05);
      const len = drape * k * fx.rand.range(0.46, 1.14);
      const width = clump * k * 1.38 * fx.rand.range(0.84, 1.18);
      const isShedLock = isShed[i]!;
      const td = isShedLock
        ? Math.max(0.24, 0.3 + stagger * (shedN > 1 ? rankOf[i]! / (shedN - 1) : 0.5) * 0.9 + fx.rand.range(-0.035, 0.035))
        : -1;
      const side = lx / L;
      const vx = (fx.rand.range(-1, 1) * 0.85 + side * 0.42) * drift * k;
      // Drift the clump a little toward the camera's floor line as it drops, so its landing mark sits near the origin.
      const floorGuess = Math.max(0.25, gravity);
      const tFall = Math.sqrt((2 * Math.max(0.2, ay - 0.05)) / floorGuess);
      const targetZ = az * 0.12 + fx.rand.range(-0.08, 0.1);
      const vz = (targetZ - az) / Math.max(0.3, tFall);
      const dir = fx.rand.next() < 0.5 ? -1 : 1;
      const spin = dir * fx.rand.range(1.5, 3.3);
      locks.push({
        idx: i, ax, ay, az, len, width,
        phase: fx.rand.angle(), curl: fx.rand.range(-0.24, 0.24), frond: fx.rand.angle(),
        shed: isShedLock, td, vx, vz, spin, tumble: fx.rand.range(0.8, 1.8), scale: fx.rand.range(0.86, 1.12),
      });
    }
    const shedLocks = locks.filter((l) => l.shed);

    // Moss cushions sitting along the tops of the boughs.
    const cushions: Cushion[] = [];
    for (let bi = 0; bi < BOUGHS.length; bi++) {
      const pose = BOUGHS[bi]!;
      const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw);
      const per = 7;
      for (let j = 0; j < per; j++) {
        const frac = (j + fx.rand.range(0.15, 0.85)) / per;
        const lx = (-0.82 + 1.64 * frac) * L * (pose.flip ? -1 : 1);
        const lf = lx / L;
        const yc = -ARC * lf * lf + 0.03 * Math.sin(lf * 3.1 + 0.6) + 0.013 * Math.sin(lf * 7.3);
        const th = 0.036 + 0.15 * ((lf + 1) / 2) ** 0.8 + 0.016 * Math.sin(((lf + 1) / 2) * 9.7 + 0.4);
        const R = pose.posR + pose.scale * k * lx * c;
        const A = pose.posA + pose.scale * k * lx * s;
        const H = pose.posH + pose.scale * k * (yc + th);
        cushions.push({
          x: R, y: H, z: -A + fx.rand.range(-0.04, 0.04),
          r: clump * k * fx.rand.range(0.82, 1.16), phase: fx.rand.angle(), tone: fx.rand.next(),
        });
      }
    }

    // Moss still on the branch: the cushions on top and the locks hanging below, swaying until they let go.
    fx.sim<null>({
      name: 'moss',
      init: () => null,
      step: () => {},
      draw(_state, pen, t, io) {
        const u = clamp01(t / DURATION);
        const app = appear(u);
        const out = 1 - smooth((u - 0.86) / 0.11);
        const vis = app * out;
        if (vis <= 0.004) return;
        const stride = keepStride(io);
        const jy = jolt(t);
        for (let ci = 0; ci < cushions.length; ci++) {
          const cu = cushions[ci]!;
          if (ci % stride === 0) {
            const drift = Math.sin(t * 1.4 + cu.phase) * 0.018 * calm * app;
            const r = cu.r * vis;
            const cx = cu.x + drift;
            const cy = cu.y - 0.02 * vis + jy;
            pen.mark({ x: cx, y: cy, z: cu.z, size: r * 1.15, aspect: 1.7, rot: 0.08 + cu.phase * 0.2, color: cu.tone < 0.5 ? 'secondary' : 'primary', sprite: 'disc', glow: 0.02 });
            pen.mark({ x: cx + r * 0.45, y: cy + r * 0.28, z: cu.z + 0.03, size: r * 0.72, aspect: 1.5, rot: -0.5 + cu.phase, color: 'accent', sprite: 'petal', glow: 0.03 });
            pen.mark({ x: cx - r * 0.55, y: cy + r * 0.18, z: cu.z + 0.025, size: r * 0.56, aspect: 1.4, rot: 0.7 - cu.phase * 0.4, color: cu.tone > 0.72 ? 'core' : 'primary', sprite: 'petal', glow: 0.03 });
          }
        }
        const segs = 4;
        for (const lock of locks) {
          const hanging = !(lock.shed && t >= lock.td) && (stride === 1 || lock.idx % stride === 0);
          if (hanging) {
            const loosen = lock.shed ? 1 - 0.42 * smooth((t - (lock.td - 0.34)) / 0.34) : 1;
            const w0 = lock.width * vis * loosen;
            if (w0 >= 0.004) {
              const droop = lock.len * app * out;
              let prevX = lock.ax;
              let prevY = lock.ay + jy;
              let prevZ = lock.az;
              for (let j = 1; j <= segs; j++) {
                const f = j / segs;
                const sway = Math.sin(t * 1.65 + lock.phase + f * 0.85) * 0.085 * calm * f * app * out;
                const wob = Math.sin(t * 1.25 + lock.phase * 1.7 + f * 1.5) * 0.035 * calm * f;
                const nx = lock.ax + lock.curl * f * f + sway;
                const ny = lock.ay + jy - f * droop + 0.035 * f * f * vis;
                const nz = lock.az + wob;
                const mx = (prevX + nx) / 2, my = (prevY + ny) / 2, mz = (prevZ + nz) / 2;
                const dx = nx - prevX, dy = ny - prevY;
                const segLen = Math.hypot(dx, dy);
                const taper = 1 - 0.44 * (f - 0.5 / segs);
                const r = w0 * taper;
                pen.mark({
                  x: mx, y: my, z: mz, size: r, aspect: Math.max(1.05, (segLen * 1.28) / r), rot: Math.atan2(dy, dx),
                  color: j <= 1 ? 'secondary' : j === segs ? 'primary' : j % 2 === 0 ? 'primary' : 'secondary',
                  sprite: 'disc', glow: 0.02,
                });
                for (const sideSign of j % 2 === 1 ? [1, -1] : [j === segs ? 1 : (lock.idx % 2 === 0 ? 1 : -1)]) {
                  const fr = r * (0.86 + 0.14 * Math.sin(lock.frond + j * 1.7 + sideSign));
                  pen.mark({
                    x: mx + sideSign * r * 0.82, y: my - r * 0.1, z: mz + 0.03 * sideSign, size: fr, aspect: 1.5,
                    rot: sideSign * 0.95 + Math.sin(lock.frond + j) * 0.3 + Math.atan2(dy, dx) * 0.5,
                    color: (j + lock.idx) % 4 === 0 ? 'core' : 'accent', sprite: 'petal', glow: 0.03,
                  });
                }
                if (j === 1 && lock.idx % 3 === 0) {
                  pen.mark({
                    x: mx - r * 0.25, y: my + r * 0.2, z: mz + 0.04, size: r * 0.58, aspect: 1.3, rot: 0.4,
                    color: 'core', sprite: 'petal', glow: 0.06,
                  });
                }
                prevX = nx; prevY = ny; prevZ = nz;
              }
            }
          }
        }
      },
    });

    // The loosened locks: they let go, tumble under gravity, then lie and shrink away.
    fx.sim<FallState>({
      name: 'clumps',
      init(rng: RngLike): FallState {
        const falls = makeFalls(shedLocks, calm);
        const crumbs: Crumb[] = [];
        for (const lock of shedLocks) {
          const c = 3 + Math.floor(rng.next() * 2);
          for (let j = 0; j < c; j++) {
            crumbs.push({
              x: lock.ax + rng.range(-0.1, 0.1),
              y: lock.ay + joltAt(lock.td, calm) - lock.len * rng.range(0.25, 0.95),
              z: lock.az + rng.range(-0.08, 0.08),
              vx: lock.vx * rng.range(0.3, 0.85) + rng.range(-0.45, 0.45) * drift * k,
              vy: 0, vz: rng.range(-0.25, 0.25),
              size: clump * k * rng.range(0.24, 0.46), tilt: rng.range(-1.2, 1.2),
              bornAt: lock.td + rng.range(0.01, 0.14), landed: false, landT: 0,
              color: j % 3 === 0 ? 'accent' : j % 3 === 1 ? 'primary' : 'secondary',
            });
          }
        }
        return { falls, crumbs };
      },
      step(state, dt, t, _rng, io) {
        for (let i = 0; i < shedLocks.length; i++) stepFall(state.falls[i]!, shedLocks[i]!, t, dt, io, gravity);
        for (const c of state.crumbs) {
          if (t >= c.bornAt && !c.landed) {
            c.vy -= gravity * io.gravity * dt;
            c.vx += io.wind * dt;
            c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
            const floor = floorOf(io);
            if (c.y <= floor + 0.035 && gravity * io.gravity > 0) {
              c.y = floor + 0.035;
              c.landed = true;
              c.landT = t + dt;
              c.vx = 0; c.vy = 0; c.vz = 0;
            }
          }
        }
      },
      draw(state, pen, t, io) {
        const u = clamp01(t / DURATION);
        const out = 1 - smooth((u - 0.85) / 0.12);
        if (out <= 0.004) return;
        const stride = keepStride(io);
        for (let i = 0; i < shedLocks.length; i++) {
          const lock = shedLocks[i]!;
          if (t >= lock.td && (stride === 1 || i % stride === 0)) {
            const f = state.falls[i]!;
            const age = t - lock.td;
            if (!f.landed) {
              const wd = 0.72 + 0.28 * Math.cos(lock.tumble * age * 1.35);
              const ax = Math.sin(f.rot), ay = -Math.cos(f.rot);
              const len = lock.len * 0.64 * out;
              const w0 = lock.width * out;
              const lumps = 5;
              for (let j = 0; j < lumps; j++) {
                const d = (-0.5 + (j + 0.5) / lumps) * len * wd;
                const side = Math.sin(f.rot * 1.7 + j * 1.9 + lock.phase) * w0 * 0.38;
                const px = f.x + ax * d - ay * side;
                const py = f.y + ay * d + ax * side;
                const taper = 1.1 - 0.34 * Math.abs((j + 0.5) / lumps - 0.45);
                const r = w0 * taper * (0.86 + 0.28 * Math.sin(lock.frond + j * 2.1));
                pen.mark({
                  x: px, y: py, z: f.z + (j % 2 === 0 ? 0.03 : -0.03), size: r,
                  aspect: Math.max(1.1, (len * wd / lumps * 1.55) / r), rot: Math.atan2(ay, ax),
                  color: j === 2 ? 'accent' : j % 2 === 0 ? 'primary' : 'secondary', sprite: 'disc', glow: 0.03,
                });
                if (j % 2 === 0 || j === lumps - 1) {
                  for (const sgn of j === lumps - 1 ? [1, -1] : [j % 3 === 0 ? 1 : -1]) {
                    pen.mark({
                      x: px + sgn * r * 0.86, y: py + r * 0.22, z: f.z + 0.05, size: r * 0.68, aspect: 1.45,
                      rot: f.rot + 0.7 * (j - 2) + sgn * 0.4, color: j === lumps - 1 ? 'core' : 'accent', sprite: 'petal', glow: 0.04,
                    });
                  }
                }
              }
            } else {
              const settle = smooth((t - f.landT - 0.16) / 0.44);
              const sc = (1 - settle) * out;
              if (sc > 0.02) {
                const floor = floorOf(io);
                const w0 = lock.width * sc;
                const rot = f.rot * 0.4 + lock.phase * 0.5;
                const cx = Math.cos(rot), cz = Math.sin(rot);
                for (let j = 0; j < 3; j++) {
                  const d = (j - 1) * lock.len * 0.24 * sc;
                  pen.mark({
                    x: f.x + cx * d, y: floor + 0.05, z: f.z + cz * d, size: w0 * (j === 1 ? 1.05 : 0.84), aspect: 1.7,
                    rot: rot + j * 0.4, color: j === 1 ? 'secondary' : j === 0 ? 'primary' : 'accent', sprite: 'disc', glow: 0.02,
                  });
                }
                pen.mark({
                  x: f.x + cx * w0 * 0.9, y: floor + 0.05 + w0 * 0.35, z: f.z + cz * w0 * 0.9, size: w0 * 0.62, aspect: 1.35,
                  rot: rot - 0.5, color: 'core', sprite: 'petal', glow: 0.04,
                });
              }
            }
          }
        }
        for (let ci = 0; ci < state.crumbs.length; ci++) {
          const c = state.crumbs[ci]!;
          if (t >= c.bornAt && ci % stride === 0) {
            let sc = out;
            if (c.landed) sc *= 1 - smooth((t - c.landT - 0.22) / 0.42);
            if (sc > 0.02) {
              const r = c.size * sc;
              pen.mark({
                x: c.x, y: c.y, z: c.z, size: r, aspect: c.landed ? 1.6 : 1.35,
                rot: c.landed ? c.tilt : c.tilt + t * 3.1, color: c.color, sprite: c.landed ? 'disc' : 'petal', glow: 0.03,
              });
            }
          }
        }
      },
    });

    // Flat moss contact patches on the ground where the clumps land.
    fx.sim<FallState>({
      name: 'landing',
      space: 'ground',
      init: (): FallState => ({ falls: makeFalls(shedLocks, calm), crumbs: [] }),
      step(state, dt, t, _rng, io) {
        for (let i = 0; i < shedLocks.length; i++) stepFall(state.falls[i]!, shedLocks[i]!, t, dt, io, gravity);
      },
      draw(state, pen, t, io) {
        const u = clamp01(t / DURATION);
        const out = 1 - smooth((u - 0.87) / 0.1);
        if (out <= 0.004) return;
        const floor = floorOf(io);
        const stride = keepStride(io);
        for (let i = 0; i < shedLocks.length; i++) {
          const lock = shedLocks[i]!;
          const f = state.falls[i]!;
          if (f.landed && t >= f.landT && (stride === 1 || i % stride === 0)) {
            const appear = smooth((t - f.landT) / 0.09);
            const gone = 1 - smooth((t - f.landT - 0.24) / 0.5);
            const sc = appear * gone * out * lock.scale;
            if (sc > 0.02) {
              const r = clump * k * sc * 1.18;
              const ang = lock.phase * 0.35 + lock.curl * 3;
              const gx = f.x, gy = -f.z;
              const lift = floor + 0.014;
              pen.mark({ x: gx, y: gy, z: lift, size: r * 1.38, aspect: 1.8, rot: ang, color: 'secondary', sprite: 'disc', glow: 0.1 });
              pen.mark({ x: gx + r * 0.28, y: gy - r * 0.24, z: lift + 0.008, size: r * 1.02, aspect: 1.4, rot: ang + 0.6, color: 'primary', sprite: 'disc', glow: 0.14 });
              pen.mark({ x: gx - r * 0.8, y: gy + r * 0.4, z: lift + 0.006, size: r * 0.42, aspect: 1.3, rot: ang - 0.4, color: 'accent', sprite: 'petal', glow: 0.18 });
              pen.mark({ x: gx + r * 0.2, y: gy + r * 0.78, z: lift + 0.01, size: r * 0.34, aspect: 1.25, rot: ang + 0.9, color: 'accent', sprite: 'petal', glow: 0.18 });
              pen.mark({ x: gx - r * 0.25, y: gy - r * 0.58, z: lift + 0.012, size: r * 0.26, aspect: 1.2, rot: ang + 0.2, color: 'core', sprite: 'petal', glow: 0.22 });
            }
          }
        }
      },
    });

    // Fine moss flakes and spores drifting down through the air around both boughs.
    fx.field({
      name: 'bits',
      sprite: 'shard',
      at: 0.22,
      count: Math.max(4, Math.round(96 * fx.intensity)),
      emit: 1.15,
      life: [0.55, 0.85],
      from: { shape: 'box', w: 2.75 * span * k, h: 0.42, at: [0.06, 1.72 * k] },
      from3d: { shape: 'box', at: [0.08, 1.74 * k, -0.48], w: 2.75 * span * k, h: 0.44, d: 0.42 },
      speed: [0.05, 0.4],
      gravity: gravity * 0.55,
      drag: 0.5,
      spin: [-5, 5],
      size: [0.03 * (0.7 + 0.3 * k), 0.064 * (0.7 + 0.3 * k)],
      alphaOver: (u) => Math.min(1, u / 0.1) * (1 - smooth((u - 0.74) / 0.26)),
      color: ['primary', 'accent', 'secondary'],
      glow: 0.08,
    });

    fx.sound('wind', { at: 0.03, volume: 0.26, pitch: 1.15 });
    fx.sound('whoosh', { at: 0.24, volume: 0.2, pitch: 1.32 });
  },
});
