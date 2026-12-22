import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { mouseRunner } from '../../shapes/mice-darting-grass.ts';

type Param = 'mice' | 'blades' | 'grassHeight' | 'mouseSize' | 'darts' | 'weave' | 'rustle' | 'clippings';
type RoleList = readonly Role[];

const DURATION = 2.4;
const RUN_HALF = 1.42;
const ROOT_HALF = 1.22;
const ROW_Z = [-0.44, 0.0, 0.44] as const;
const MOUSE_HALF = 0.44;
const GRAVITY = 7.6;
const BLADE_SEG = 5;
const TAIL_SEG = 6;

const smooth = (x: number): number => ease.smooth(clamp01(x));
const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);

interface Mouse {
  start: number;
  cross: number;
  laneZ: number;
  driftZ: number;
  weaveZ: number;
  side: number;
  phase: number;
  mh: number;
  hop: number;
  legRate: number;
  dartN: number;
  tilt: number;
}

interface Pose {
  x: number;
  y: number;
  z: number;
  tilt: number;
}

function dartAt(u: number, dartN: number): { p: number; k: number; e: number } {
  const q = clamp01(u) * dartN;
  const k = Math.min(dartN - 1, Math.floor(q));
  const f = Math.min(1, Math.max(0, q - k));
  const e = smooth((f - 0.05) / 0.72);
  return { p: (k + e) / dartN, k, e };
}

/** Where mouse `m` is at its own local progress u (0..1), in world units: x right, y up, z toward the viewer. */
function pose(m: Mouse, u: number): Pose {
  const s = dartAt(u, m.dartN);
  const x = -RUN_HALF + 2 * RUN_HALF * s.p;
  const sideK = (s.k % 2 === 0 ? 1 : -1) * m.side;
  const lat = sideK * (2 * s.e - 1) * m.weaveZ;
  const z = clamp(m.laneZ + lat + m.driftZ * (s.p - 0.5), -0.76, 0.76);
  const hop = m.hop * Math.sin(Math.PI * s.e);
  const bob = 0.035 * m.mh * Math.sin(TAU * (m.dartN * s.p + m.phase));
  const y = 0.60 * m.mh + hop + bob;
  const tilt = -0.05 - 0.12 * Math.sin(Math.PI * s.e) * m.tilt;
  return { x, y, z, tilt };
}

/** How a blade of grass at (bx, bz) bends at effect time t because mice are passing nearby. */
function bladeBend(bx: number, bz: number, t: number, mice: readonly Mouse[], reach: number, strength: number): { turn: number; z: number } {
  let bend = 0;
  let pushZ = 0;
  for (const m of mice) {
    const tau = (t - m.start) / m.cross;
    if (tau >= -0.12 && tau <= 1.12) {
      const tc = clamp01(tau);
      const p0 = pose(m, tc);
      const du = 0.02 / m.cross;
      const ta = clamp01(tau - du);
      const tb = clamp01(tau + du);
      const pa = pose(m, ta);
      const pb = pose(m, tb);
      const span = Math.max(1e-4, (tb - ta) * m.cross);
      const vx = (pb.x - pa.x) / span;
      const vz = (pb.z - pa.z) / span;
      const dx = bx - p0.x;
      const dz = bz - p0.z;
      const v2 = vx * vx + vz * vz;
      let sAlong = 0;
      let cpx = p0.x;
      let cpz = p0.z;
      if (v2 > 0.15) {
        sAlong = (dx * vx + dz * vz) / v2;
        cpx = p0.x + vx * sAlong;
        cpz = p0.z + vz * sAlong;
      }
      if (sAlong <= 0.30 && sAlong >= -0.55) {
        const rx = bx - cpx;
        const rz = bz - cpz;
        const rdist = Math.hypot(rx, rz);
        const prox = Math.exp(-(rdist * rdist) / (reach * reach));
        if (prox >= 0.02) {
          let resp: number;
          if (sAlong > 0) {
            resp = 0.85 * smooth((0.30 - sAlong) / 0.30);
          } else {
            const past = -sAlong;
            resp = Math.exp(-past * 5.5) * (0.55 + 0.55 * Math.cos(9.0 * past));
          }
          const dir = rdist > 1e-4 ? 1 / rdist : 0;
          const w = prox * resp * strength;
          bend += w * rx * dir;
          pushZ += w * rz * dir;
        }
      }
    }
  }
  return { turn: bend, z: pushZ };
}

interface Blade {
  bx: number;
  bz: number;
  row: number;
  len: number;
  width: number;
  lean: number;
  curve: number;
  zlean: number;
  phase: number;
  sway: number;
  sus: number;
  palette: RoleList;
}

interface Debris {
  kind: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  aspect: number;
  rot: number;
  spin: number;
  drag: number;
  fall: number;
  role: Role;
  glow: number;
  rand: number;
}

interface Burst {
  t: number;
  x: number;
  y: number;
  z: number;
  nBits: number;
}

interface SimState {
  live: Debris[];
  next: number;
}

function scene(fx: Fx<Param>, calm: boolean): void {
  const { mice, blades, grassHeight, mouseSize, darts, weave, rustle, clippings } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.38 : 1;
  const dartN = Math.max(2, Math.round(darts));

  // ---- Mice: staggered darting paths that zigzag across the grass stand and through its depth.
  const nMice = Math.max(1, Math.min(5, Math.round(mice * Math.min(2, fx.intensity))));
  const crossBase = nMice === 1 ? 2.05 : nMice === 2 ? 1.85 : nMice === 3 ? 1.6 : 1.42;
  const stagger = nMice > 1 ? Math.min(0.19, (DURATION - 0.08 - (crossBase + 0.04) - 0.05) / (nMice - 1)) : 0;
  const miceList: Mouse[] = [];
  for (let j = 0; j < nMice; j++) {
    const f = nMice > 1 ? (j / (nMice - 1)) * 2 - 1 : 0;
    const laneZ = nMice > 1 ? f * 0.32 + fx.rand.range(-0.05, 0.05) : fx.rand.range(-0.12, 0.12);
    const mh = MOUSE_HALF * mouseSize * k * fx.rand.range(0.92, 1.08);
    miceList.push({
      start: 0.05 + j * stagger + fx.rand.range(0, 0.025),
      cross: crossBase + fx.rand.range(-0.04, 0.04),
      laneZ,
      driftZ: fx.rand.range(-0.22, 0.22) * weave + (j % 2 === 0 ? 0.08 : -0.08),
      weaveZ: (0.16 + 0.28 * weave) * (0.85 + 0.15 * fx.rand.next()),
      side: j % 2 === 0 ? 1 : -1,
      phase: fx.rand.angle(),
      mh,
      hop: (0.12 + 0.12 * weave) * mh * motion,
      legRate: 22 + fx.rand.range(-2, 2),
      dartN,
      tilt: motion,
    });
  }

  // ---- Grass blades: ribbons rooted in three depth ranks, bending as each mouse darts past.
  const nBlades = Math.max(6, Math.round(blades * Math.min(2, fx.intensity)));
  const palettes: readonly RoleList[] = [
    ['secondary', 'primary', 'accent'],
    ['secondary', 'primary', 'accent'],
    ['secondary', 'accent', 'primary'],
    ['primary', 'secondary', 'accent'],
    ['secondary', 'primary', 'primary'],
  ];
  const backBlades: Blade[] = [];
  const frontBlades: Blade[] = [];
  for (let i = 0; i < nBlades; i++) {
    const row = i % 3;
    const idx = Math.floor(i / 3);
    const nRow = Math.max(1, Math.floor((nBlades + 2 - row) / 3));
    const f = ((idx + 0.5 + (fx.rand.next() - 0.5) * 0.6) / nRow) * 2 - 1;
    const bx = clamp(f * ROOT_HALF + fx.rand.range(-0.07, 0.07), -ROOT_HALF, ROOT_HALF);
    const bz = ROW_Z[row]! + fx.rand.range(-0.09, 0.09);
    const rowFactor = row === 0 ? fx.rand.range(0.88, 1.14) : row === 1 ? fx.rand.range(0.74, 1.02) : fx.rand.range(0.60, 0.86);
    const palette = palettes[Math.floor(fx.rand.next() * palettes.length)] ?? palettes[0]!;
    const blade: Blade = {
      bx,
      bz,
      row,
      len: 1.0 * grassHeight * rowFactor * (0.85 + 0.15 * k),
      width: 0.19 * fx.rand.range(0.82, 1.18) * (0.85 + 0.15 * k),
      lean: fx.rand.range(-0.30, 0.30) + f * 0.10,
      curve: fx.rand.range(-0.32, 0.32),
      zlean: fx.rand.range(-0.28, 0.28),
      phase: fx.rand.angle(),
      sway: fx.rand.range(0.035, 0.085),
      sus: fx.rand.range(0.8, 1.25),
      palette,
    };
    if (row === 2) frontBlades.push(blade);
    else backBlades.push(blade);
  }
  const reach = 0.34 + 0.14 * weave;
  const bendAmp = (0.72 + 0.42 * rustle) * motion;
  const closeEnv = (t: number): number => smooth(t / 0.13) * (1 - smooth((t - (DURATION - 0.36)) / 0.34));
  const lifeEnv = (u: number): number => smooth(u / 0.07) * (1 - smooth((u - 0.90) / 0.10));

  const addBlade = (b: Blade): void => {
    let cachedU = NaN;
    let cached = { turn: 0, z: 0 };
    const bendAt = (t: number): { turn: number; z: number } => {
      if (t !== cachedU) {
        cachedU = t;
        cached = bladeBend(b.bx, b.bz, t, miceList, reach, bendAmp * b.sus);
      }
      return cached;
    };
    fx.ribbon({
      name: 'grass', dur: DURATION, segments: BLADE_SEG, glow: 0.06,
      color: b.palette,
      width: (u) => b.width * closeEnv(u * DURATION),
      alpha: (u) => closeEnv(u * DURATION),
      taper: (s) => Math.pow(1 - s, 0.45) * (0.55 + 0.95 * s),
      path: (s, u) => {
        const t = u * DURATION;
        const bb = bendAt(t);
        const sway = (calm ? 0.35 : 1) * b.sway * Math.sin(TAU * 0.72 * t + b.phase + b.bx * 1.3 + b.bz * 1.7);
        const a = Math.PI * 0.5 - b.lean - sway;
        let turn = b.curve + bb.turn + 0.05 * motion * Math.sin(TAU * 2.6 * t + b.phase * 2);
        turn = clamp(turn, -1.35, 1.35);
        let lx: number;
        let ly: number;
        if (Math.abs(turn) < 0.0005) {
          lx = s * b.len * Math.cos(a);
          ly = s * b.len * Math.sin(a);
        } else {
          lx = b.len * (Math.sin(a) - Math.sin(a - turn * s)) / turn;
          ly = b.len * (Math.cos(a - turn * s) - Math.cos(a)) / turn;
        }
        const z = b.bz + b.zlean * s * s + bb.z * (0.16 * rustle * motion) * Math.pow(s, 1.4);
        return [b.bx + lx, ly, z] as Vec3;
      },
    });
  };
  for (const b of backBlades) addBlade(b);

  // ---- Contact shadows and the runner shapes, at each mouse's own depth; the front rank of grass then overlays them.
  for (const m of miceList) {
    fx.shape(disc, {
      name: 'shadows', at: m.start, dur: m.cross, facing: 'floor',
      pos: (u) => {
        const p = pose(m, u);
        return [p.x, 0.012, p.z] as Vec3;
      },
      size: [(u) => m.mh * 1.05 * lifeEnv(u), (u) => m.mh * 0.46 * lifeEnv(u)],
      color: 'dark', color2: 'dark', alpha: 0.42, glow: 0,
      p: { radius: 0.92, hole: -0.1, bloom: 0 },
    });
    fx.shape(mouseRunner, {
      name: 'mice', at: m.start, dur: m.cross, facing: 'upright',
      pos: (u) => {
        const p = pose(m, u);
        return [p.x, p.y, p.z] as Vec3;
      },
      size: (u) => m.mh * lifeEnv(u),
      rot: (u) => pose(m, u).tilt,
      color: 'core', color2: 'secondary', color3: 'accent', glow: 0.04,
      p: { stride: m.legRate, run: calm ? 0.38 : 1 },
    });
  }

  // ---- Curving tails trailing behind each mouse through depth.
  for (const m of miceList) {
    fx.ribbon({
      name: 'tails', at: m.start, dur: m.cross, segments: TAIL_SEG, glow: 0.06,
      color: ['primary', 'accent'],
      width: (u) => 0.17 * m.mh * lifeEnv(u),
      alpha: (u) => lifeEnv(u),
      taper: (s) => (1 - 0.55 * s) * (0.5 + 0.5 * smooth(s / 0.15)),
      path: (s, u) => {
        const uu = Math.max(0, u - (0.16 * s) / m.cross);
        const p = pose(m, uu);
        const t = u * m.cross;
        const wave = m.mh * 0.20 * s * (0.6 + 0.4 * Math.sin(TAU * 1.3 * s + m.phase + t * 4.2));
        const curl = m.mh * 0.16 * s * s;
        return [p.x - 0.58 * m.mh - 0.10 * m.mh * s, p.y + 0.02 * m.mh + curl + wave * 0.5, p.z + wave] as Vec3;
      },
    });
  }
  for (const b of frontBlades) addBlade(b);

  // ---- Flecks of grass, dust puffs and dew kicked up at the launch of each dart, simulated in space.
  const burstPerBurst = Math.max(1, Math.round((clippings * Math.min(2, fx.intensity)) / (nMice * dartN)));
  const bursts: Burst[] = [];
  for (const m of miceList) {
    for (let d = 0; d < m.dartN; d++) {
      const u0 = (d + 0.05) / m.dartN;
      const t0 = Math.min(DURATION - 0.52, m.start + u0 * m.cross);
      const u0c = clamp01((t0 - m.start) / m.cross);
      const p = pose(m, u0c);
      bursts.push({ t: Math.max(0, t0), x: p.x - 0.10, y: 0.035, z: p.z, nBits: burstPerBurst });
    }
  }
  bursts.sort((a, b) => a.t - b.t);

  const roles: readonly Role[] = ['accent', 'primary', 'secondary'];
  fx.sim<SimState>({
    name: 'clippings', at: 0, facing: 'upright',
    init: (): SimState => ({ live: [], next: 0 }),
    step: (st, dt, t, rng, io) => {
      const dens = io.density;
      if (!io.stopped) {
        while (st.next < bursts.length && (bursts[st.next]?.t ?? Infinity) <= t + 1e-6) {
          const b = bursts[st.next]!;
          st.next += 1;
          const nb = Math.max(1, Math.round(b.nBits * dens));
          for (let i = 0; i < nb; i++) {
            st.live.push({
              kind: 0, x: b.x + rng.range(-0.08, 0.08), y: b.y + rng.range(0, 0.05), z: b.z + rng.range(-0.10, 0.10),
              vx: rng.range(-1.4, 1.0), vy: rng.range(1.1, 2.7), vz: rng.range(-0.9, 0.9),
              age: 0, life: rng.range(0.26, 0.48), size: rng.range(0.04, 0.08), aspect: rng.range(1.5, 2.4),
              rot: rng.range(0, TAU), spin: rng.range(-11, 11), drag: 1.1, fall: 1,
              role: roles[rng.int(3)] ?? 'accent', glow: 0.16, rand: rng.next(),
            });
          }
          if (Math.round(dens) >= 1 || rng.next() < dens) {
            st.live.push({
              kind: 1, x: b.x + rng.range(-0.06, 0.06), y: b.y + rng.range(0, 0.04), z: b.z + rng.range(-0.08, 0.08),
              vx: rng.range(-0.45, 0.45), vy: rng.range(0.35, 0.85), vz: rng.range(-0.35, 0.35),
              age: 0, life: rng.range(0.30, 0.52), size: rng.range(0.06, 0.11), aspect: 1,
              rot: rng.range(0, TAU), spin: rng.range(-1.5, 1.5), drag: 2.4, fall: 0.22,
              role: rng.next() < 0.5 ? 'secondary' : 'primary', glow: 0.04, rand: rng.next(),
            });
          }
          if (Math.round(dens) >= 1 || rng.next() < dens) {
            const rr = rng.next();
            st.live.push({
              kind: 2, x: b.x + rng.range(-0.07, 0.07), y: b.y + rng.range(0, 0.05), z: b.z + rng.range(-0.09, 0.09),
              vx: rng.range(-0.9, 0.9), vy: rng.range(1.4, 2.6), vz: rng.range(-0.6, 0.6),
              age: 0, life: rng.range(0.24, 0.40), size: rng.range(0.025, 0.045), aspect: 1,
              rot: 0, spin: 0, drag: 0.7, fall: 0.9,
              role: rr < 0.45 ? 'core' : rr < 0.72 ? 'accent' : 'primary', glow: 0.7, rand: rng.next(),
            });
          }
        }
      }
      let w = 0;
      for (let i = 0; i < st.live.length; i++) {
        const p = st.live[i]!;
        p.age += dt;
        if (p.age < p.life) {
          const damp = Math.exp(-p.drag * dt);
          p.vx += io.wind * dt;
          p.vy -= GRAVITY * p.fall * io.gravity * dt;
          p.vx *= damp;
          p.vy *= damp;
          p.vz *= damp;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.rot += p.spin * dt;
          const floor = io.floor;
          const fy = floor ? floor.y : 0.025;
          if (p.y < fy && p.vy < 0) {
            p.y = fy;
            const bounce = floor ? floor.bounce : 0.34;
            const friction = floor ? floor.friction : 0.55;
            p.vy = -p.vy * bounce;
            p.vx *= 1 - friction;
            p.vz *= 1 - friction;
            p.spin *= 0.45;
          }
          st.live[w] = p;
          w += 1;
        }
      }
      st.live.length = w;
    },
    draw: (st, pen) => {
      for (const p of st.live) {
        const u = p.age / p.life;
        const fade = 1 - smooth((u - 0.68) / 0.32);
        if (p.kind === 1) {
          const size = p.size * (0.75 + 0.45 * Math.min(1, u * 2.4)) * fade;
          if (size > 0.002) {
            pen.mark({ x: p.x, y: p.y, z: p.z, size, aspect: 1, rot: p.rot, sprite: 'puff', color: p.role, alpha: 1, glow: p.glow, rand: p.rand });
          }
        } else {
          const size = p.size * Math.min(1, u / 0.10) * fade;
          if (size > 0.002) {
            pen.mark({ x: p.x, y: p.y, z: p.z, size, aspect: p.aspect, rot: p.rot, sprite: p.kind === 0 ? 'shard' : 'mote', color: p.role, alpha: 1, glow: p.glow, rand: p.rand });
          }
        }
      }
    },
  });

  // ---- Sounds: the soft rush of the meadow and a tiny whoosh for each mouse's dash.
  fx.sound('wind', { at: 0.05, volume: calm ? 0.12 : 0.2, pitch: 1.35 });
  for (let j = 0; j < miceList.length; j++) {
    const m = miceList[j]!;
    fx.sound('whoosh', { at: m.start + 0.03, volume: calm ? 0.14 : 0.24, pitch: 1.45 + j * 0.07 });
  }
}

export default defineEffect({
  id: 'nature.mice-darting-grass',
  title: 'Mice darting through grass',
  category: 'nature',
  use: 'Play across a stand of grass when a few small mice dart through it in quick zigzags, bending the blades and flicking up bits.',
  find: {
    en: ['mice darting through grass', 'mice running through tall grass', 'field mice zigzag in the meadow', 'rustling grass as mice dart', 'small rodents darting in a lawn'],
    zh: ['老鼠窜过草丛', '小鼠在草中疾跑', '草丛沙沙作响老鼠穿过', '田鼠飞快穿过草地', '老鼠在草里钻来钻去'],
  },
  events: ['dash'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.55],
  extent: 2.05,
  extentMax: 2.9,
  kind: 'figure',
  objects: ['grass'],
  params: {
    mice: { default: 3, min: 1, max: 5, about: 'How many mice dart through the grass.' },
    blades: { default: 34, min: 16, max: 56, about: 'Number of grass blades in the stand.' },
    grassHeight: { default: 1, min: 0.6, max: 1.4, about: 'Height of the grass blades.' },
    mouseSize: { default: 1, min: 0.7, max: 1.4, about: 'Size of each mouse.' },
    darts: { default: 3, min: 2, max: 5, about: 'How many quick darts each mouse makes across the grass.' },
    weave: { default: 0.6, min: 0.2, max: 1, about: 'How far each mouse zigzags side to side and through the grass depth.' },
    rustle: { default: 1, min: 0.35, max: 1.7, about: 'How strongly the grass bends and shakes as a mouse passes.' },
    clippings: { default: 24, min: 6, max: 40, about: 'How many grass bits and dew flecks the mice kick up.' },
  },
  variants: {
    dawnMeadow: {
      about: 'A lush tall green meadow where calm mice dart through dense blades.',
      colors: ['#7bd258', '#1b6b46', '#f0e86a', '#fffbe0'],
      params: { blades: 44, grassHeight: 1.25, weave: 0.5, darts: 3, rustle: 0.85, clippings: 22 },
      speed: 0.88,
    },
    frantic: {
      about: 'Five small mice scatter in rapid zigzags through short grass, kicking up a spray of bits.',
      params: { mice: 5, blades: 26, grassHeight: 0.85, mouseSize: 0.9, darts: 5, weave: 0.95, clippings: 34, rustle: 1.15 },
      speed: 1.2,
    },
    stubble: {
      about: 'A dry golden stubble field where two big mice bolt through short stiff straw.',
      colors: ['#e5b24c', '#8a4a22', '#fff07a', '#fff6d0'],
      params: { mice: 2, blades: 22, grassHeight: 0.66, mouseSize: 1.25, darts: 2, weave: 0.4, rustle: 1.35, clippings: 14 },
      speed: 0.95,
    },
    moonlit: {
      about: 'Cool blue night grass with pale glinting dew as mice dart quickly through.',
      colors: ['#7fd4ff', '#1c2f72', '#e9f6ff', '#ffd76a'],
      params: { blades: 38, grassHeight: 1.15, darts: 4, weave: 0.8, rustle: 1.1, mouseSize: 1.05 },
      speed: 1.05,
      glow: 1.2,
    },
  },
  build(fx) {
    scene(fx, fx.reduced === true);
  },
});
