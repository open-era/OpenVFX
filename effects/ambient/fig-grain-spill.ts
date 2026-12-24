import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Controls = 'count' | 'figSize' | 'spill' | 'bounce' | 'tumble' | 'grain' | 'grainSize' | 'dust' | 'fan';

const DURATION = 2.4;
/** Seconds at the end over which everything shuts away. */
const TAIL = 0.45;

const BOWL_R = 0.46;
const BOWL_H = 0.54;
const BOWL_SEG = 14;
/** Bowl wall: outer foot up over the rolled rim and down the inside to the well, [radius / R, height / H]. */
const BOWL_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [0.27, 0.01], [0.55, 0.07], [0.8, 0.2], [0.95, 0.38], [1, 0.58],
  [1.01, 0.78], [0.99, 0.92], [0.95, 0.96], [0.89, 0.93],
  [0.9, 0.8], [0.85, 0.62], [0.75, 0.45], [0.59, 0.3], [0.4, 0.19], [0.2, 0.14], [0, 0.13],
];

/** Full height of a fig before figSize, in effect units. */
const FIG_H = 0.38;
/** Half-height of the fig lathe profile in its own local units. */
const FIG_HALF = 0.5;
/** Fig body bottom to stem nub, centred on its middle so it tumbles about its body. */
const FIG_PROFILE: readonly (readonly [number, number])[] = [
  [0, -0.5], [0.24, -0.475], [0.385, -0.39], [0.445, -0.24], [0.445, -0.06],
  [0.405, 0.11], [0.335, 0.26], [0.235, 0.385], [0.135, 0.47],
  [0.082, 0.525], [0.09, 0.57], [0.055, 0.605], [0, 0.62],
];
const FIG_SOLID = { kind: 'lathe' as const, profile: FIG_PROFILE, segments: 8 };

/** Colour roles of each fig in turn: body, shaded side and rim light. */
const FIG_ROLES: readonly (readonly [Role, Role, Role])[] = [
  ['primary', 'secondary', 'core'],
  ['accent', 'secondary', 'core'],
  ['secondary', 'primary', 'accent'],
  ['primary', 'accent', 'core'],
  ['accent', 'primary', 'core'],
  ['secondary', 'accent', 'primary'],
  ['primary', 'secondary', 'accent'],
];

function unit3(x: number, y: number, z: number): Vec3 {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

// The tipped bowl's mouth axis in [right, away, height]: tipped onto its side, opening rightward and slightly up,
// so the narrow rim ellipse and the outer bowl wall behind it read as a tipped bowl from the camera.
const MOUTH_D = unit3(0.95, -0.18, 0.26);
// Two axes across the bowl: U lies flat in the floor plane, V completes a right-handed frame (U, V, D).
const MOUTH_U = unit3(MOUTH_D[1], -MOUTH_D[0], 0);
const MOUTH_V: Vec3 = [
  MOUTH_D[1] * MOUTH_U[2] - MOUTH_D[2] * MOUTH_U[1],
  MOUTH_D[2] * MOUTH_U[0] - MOUTH_D[0] * MOUTH_U[2],
  MOUTH_D[0] * MOUTH_U[1] - MOUTH_D[1] * MOUTH_U[0],
];

interface Bowl {
  geometry: { kind: 'custom'; positions: number[]; indices: number[]; normals: number[] };
  /** A raised rim band around the mouth, so the bowl's opening reads in every theme. */
  rim: { kind: 'custom'; positions: number[]; indices: number[]; normals: number[] };
  /** Centre of the mouth opening in [right, away, height], bowl standing on the floor over the origin. */
  mouth: Vec3;
}

/** Revolves the bowl profile into a hollow, tipped bowl resting on the floor over the origin. */
function bowlSolid(): Bowl {
  const P = BOWL_PROFILE;
  const last = P.length - 1;
  const n = BOWL_SEG;
  const segN: [number, number][] = [];
  for (let j = 0; j < last; j += 1) {
    const [r0, h0] = P[j]!;
    const [r1, h1] = P[j + 1]!;
    const dr = r1 - r0;
    const dh = h1 - h0;
    const len = Math.hypot(dr, dh) || 1;
    segN.push([dh / len, -dr / len]);
  }
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const rings: number[][] = [];
  const raw: Vec3[] = [];
  for (let j = 0; j <= last; j += 1) {
    const [rp, hp] = P[j]!;
    const r = rp * BOWL_R;
    const h = hp * BOWL_H;
    const a = segN[Math.max(0, j - 1)]!;
    const b = segN[Math.min(last - 1, j)]!;
    const nr0 = a[0] + b[0];
    const nh0 = a[1] + b[1];
    const nl = Math.hypot(nr0, nh0) || 1;
    const nR = rp === 0 ? 0 : nr0 / nl;
    const nH = rp === 0 ? (j === 0 ? -1 : 1) : nh0 / nl;
    const ring: number[] = [];
    for (let i = 0; i < n; i += 1) {
      const th = (i / n) * Math.PI * 2;
      const cx = Math.cos(th);
      const sy = Math.sin(th);
      const rx = MOUTH_U[0] * cx + MOUTH_V[0] * sy;
      const ry = MOUTH_U[1] * cx + MOUTH_V[1] * sy;
      const rz = MOUTH_U[2] * cx + MOUTH_V[2] * sy;
      const px = rx * r + MOUTH_D[0] * h;
      const py = ry * r + MOUTH_D[1] * h;
      const pz = rz * r + MOUTH_D[2] * h;
      const nx = rx * nR + MOUTH_D[0] * nH;
      const ny = ry * nR + MOUTH_D[1] * nH;
      const nz = rz * nR + MOUTH_D[2] * nH;
      const n3 = Math.hypot(nx, ny, nz) || 1;
      ring.push(positions.length / 3);
      positions.push(px, py, pz);
      normals.push(nx / n3, ny / n3, nz / n3);
      raw.push([px, py, pz]);
    }
    rings.push(ring);
  }
  for (let j = 0; j < last; j += 1) {
    const r0 = P[j]![0];
    const r1 = P[j + 1]![0];
    const A = rings[j]!;
    const B = rings[j + 1]!;
    for (let i = 0; i < n; i += 1) {
      const k = (i + 1) % n;
      const ai = A[i]!;
      const ak = A[k]!;
      const bi = B[i]!;
      const bk = B[k]!;
      if (r0 === 0 && r1 > 0) indices.push(ai, bk, bi);
      else if (r1 === 0 && r0 > 0) indices.push(ai, ak, bi);
      else if (r0 > 0 && r1 > 0) indices.push(ai, ak, bk, ai, bk, bi);
    }
  }
  let minH = Infinity;
  let maxH = -Infinity;
  let minX = Infinity;
  let maxX = -Infinity;
  let minA = Infinity;
  let maxA = -Infinity;
  for (const p of raw) {
    minH = Math.min(minH, p[2]);
    maxH = Math.max(maxH, p[2]);
    minX = Math.min(minX, p[0]);
    maxX = Math.max(maxX, p[0]);
    minA = Math.min(minA, p[1]);
    maxA = Math.max(maxA, p[1]);
  }
  const dx = -(minX + maxX) / 2;
  const da = -(minA + maxA) / 2;
  const dh = -minH;
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = positions[i]! + dx;
    positions[i + 1] = positions[i + 1]! + da;
    positions[i + 2] = positions[i + 2]! + dh;
  }
  const at = (hf: number): Vec3 => [
    MOUTH_D[0] * hf * BOWL_H + dx,
    MOUTH_D[1] * hf * BOWL_H + da,
    MOUTH_D[2] * hf * BOWL_H + dh,
  ];
  const rc = at(0.94);
  const major = BOWL_R * 0.97;
  const tube = 0.05;
  const rimPos: number[] = [];
  const rimNrm: number[] = [];
  const rimIdx: number[] = [];
  for (let i = 0; i < 12; i += 1) {
    const th = (i / 12) * Math.PI * 2;
    const cx = Math.cos(th);
    const sy = Math.sin(th);
    const rx = MOUTH_U[0] * cx + MOUTH_V[0] * sy;
    const ry = MOUTH_U[1] * cx + MOUTH_V[1] * sy;
    const rz = MOUTH_U[2] * cx + MOUTH_V[2] * sy;
    for (let j = 0; j < 5; j += 1) {
      const ph = (j / 5) * Math.PI * 2;
      const cr = Math.cos(ph);
      const sr = Math.sin(ph);
      const rr = major + tube * cr;
      rimPos.push(
        rc[0] + rx * rr + MOUTH_D[0] * tube * sr,
        rc[1] + ry * rr + MOUTH_D[1] * tube * sr,
        rc[2] + rz * rr + MOUTH_D[2] * tube * sr,
      );
      rimNrm.push(rx * cr + MOUTH_D[0] * sr, ry * cr + MOUTH_D[1] * sr, rz * cr + MOUTH_D[2] * sr);
    }
  }
  for (let i = 0; i < 12; i += 1) {
    const k = (i + 1) % 12;
    for (let j = 0; j < 5; j += 1) {
      const l = (j + 1) % 5;
      const a = i * 5 + j;
      const b = k * 5 + j;
      const c = i * 5 + l;
      const d = k * 5 + l;
      rimIdx.push(a, b, d, a, d, c);
    }
  }
  return {
    geometry: { kind: 'custom', positions, indices, normals },
    rim: { kind: 'custom', positions: rimPos, indices: rimIdx, normals: rimNrm },
    mouth: at(0.94),
  };
}
const BOWL = bowlSolid();

interface Seg { t0: number; t1: number; kind: 'hold' | 'fly' | 'slide'; p: Vec3; v: Vec3; g: number; k: number }
interface Bounce { t: number; p: Vec3; power: number; fig: number; radius: number }
interface FigPlan { start: Vec3; segs: Seg[]; launch: number; bounces: Bounce[]; spin: number; rest: number; radius: number }
interface Puff { born: number; x: number; a: number; h: number; vx: number; va: number; vh: number; size: number; life: number; role: Role }

/** Where a fig is at time t: its hold before launch, its flights and its slide to rest, plus the wind drift. */
function figAt(plan: FigPlan, t: number, wind: number): Vec3 {
  let x = plan.start[0];
  let a = plan.start[1];
  let h = plan.start[2];
  let live = true;
  for (const s of plan.segs) {
    if (live && t > s.t0) {
      const tau = Math.min(t, s.t1) - s.t0;
      if (s.kind === 'fly') {
        x = s.p[0] + s.v[0] * tau;
        a = s.p[1] + s.v[1] * tau;
        h = s.p[2] + s.v[2] * tau - 0.5 * s.g * tau * tau;
      } else if (s.kind === 'slide') {
        const f = (1 - Math.exp(-s.k * tau)) / s.k;
        x = s.p[0] + s.v[0] * f;
        a = s.p[1] + s.v[1] * f;
        h = s.p[2];
      } else {
        x = s.p[0];
        a = s.p[1];
        h = s.p[2];
      }
      live = t > s.t1;
    } else {
      live = false;
    }
  }
  const dt = Math.max(0, t - plan.launch);
  return [x + 0.5 * wind * dt * dt, a, h];
}

type Move = (t: number) => number;

function compose(fx: Fx<Controls>, calm: boolean): void {
  const { count, figSize, spill, bounce, tumble, grain, grainSize, dust, fan } = fx.p as Record<Controls, number>;
  const total = DURATION;
  const calmK = calm ? 0.68 : 1;
  const g = 10.2 * Math.max(0.28, fx.look.gravity);
  const wind = fx.look.wind;
  const flat = fx.look.solid > 0;
  const sK = Math.min(1.5, 0.74 + 0.26 * fx.intensity);
  const mouth = BOWL.mouth;
  const mouthF: Vec3 = [mouth[0], mouth[2], -mouth[1]]; // field axes: right, height, depth toward the viewer

  const wipe: Move = (t) => clamp01((total - 0.04 - t) / TAIL) ** 1.25;

  // 1. Contact shadow and the tipped bowl standing on the floor, both shutting away at the end.
  const bowlShade: Role = fx.recoloured('bowl') ? 'secondary' : 'dark';
  fx.shape(disc, {
    name: 'bowl', space: 'ground', pos: [0.02, 0],
    size: [(u: number) => 0.6 * wipe(u * total), (u: number) => 0.36 * wipe(u * total)],
    color: bowlShade, color2: bowlShade, alpha: 0.5, glow: 0,
    p: { radius: 0.86, hole: -0.12, bloom: 0.22 },
  });
  fx.mesh({
    name: 'bowl', geometry: BOWL.geometry, count: 1, variation: 0,
    pos: [0, 0, 0], size: (u: number) => wipe(u * total),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.4, emissive: 0.05, fallback: 'none',
  });
  fx.mesh({
    name: 'bowl', geometry: BOWL.rim, count: 1, variation: 0,
    pos: [0, 0, 0], size: (u: number) => wipe(u * total),
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.35, emissive: 0.08, fallback: 'none',
  });

  // 2. Plan each fig: launch from the bowl mouth, bounce off the floor, slide to rest.
  const n = Math.max(1, Math.min(16, Math.round(count * (calm ? 0.55 : 1) * Math.min(1.9, Math.sqrt(fx.intensity)))));
  const fh = FIG_H * figSize;
  const rest = FIG_HALF * fh;
  const radius = 0.45 * fh;
  const plans: FigPlan[] = [];
  const bounces: Bounce[] = [];
  for (let i = 0; i < n; i += 1) {
    const j1 = fx.rand.range(-1, 1);
    const j2 = fx.rand.range(-1, 1);
    const back = 0.04 + 0.1 * fx.rand.next();
    const start: Vec3 = [
      mouth[0] - MOUTH_D[0] * back + (MOUTH_U[0] * j1 + MOUTH_V[0] * j2) * 0.1,
      mouth[1] - MOUTH_D[1] * back + (MOUTH_U[1] * j1 + MOUTH_V[1] * j2) * 0.1,
      Math.max(rest + 0.02, mouth[2] - MOUTH_D[2] * back + (MOUTH_U[2] * j1 + MOUTH_V[2] * j2) * 0.1),
    ];
    const t0 = 0.05 + i * 0.095 + fx.rand.range(0, 0.03);
    const vx = spill * calmK * fx.rand.range(1.2, 2.0);
    const vh = spill * calmK * fx.rand.range(2.9, 3.9);
    const va = spill * calmK * fx.rand.range(-0.7, 0.5);
    const restit = 0.5 * bounce * (calm ? 0.82 : 1);
    const fric = 0.6;
    const segs: Seg[] = [{ t0: 0, t1: t0, kind: 'hold', p: start, v: [0, 0, 0], g, k: 0 }];
    const own: Bounce[] = [];
    let t = t0;
    let p: Vec3 = start;
    let v: Vec3 = [vx, va, vh];
    let flying = true;
    let slid = false;
    for (let b = 0; b < 4 && flying; b += 1) {
      const h0 = p[2] - rest;
      const vy = v[2];
      const tau = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * g * h0))) / g;
      if (tau > 0.01) {
        segs.push({ t0: t, t1: t + tau, kind: 'fly', p, v, g, k: 0 });
        const xl = p[0] + v[0] * tau;
        const al = p[1] + v[1] * tau;
        const power = Math.max(0, g * tau - vy);
        t += tau;
        const hit: Bounce = { t, p: [xl, al, rest], power, fig: i, radius };
        own.push(hit);
        bounces.push(hit);
        const rebound = power * restit;
        if (rebound < 0.85 || b === 3) {
          segs.push({ t0: t, t1: total + 1, kind: 'slide', p: [xl, al, rest], v: [v[0] * fric * 0.9, v[1] * fric * 0.9, 0], g, k: 2.8 });
          slid = true;
          flying = false;
        } else {
          p = [xl, al, rest];
          v = [v[0] * fric, v[1] * fric, rebound];
        }
      } else {
        flying = false;
      }
    }
    if (!slid) segs.push({ t0: t, t1: total + 1, kind: 'slide', p: [p[0], p[1], rest], v: [v[0] * fric * 0.9, v[1] * fric * 0.9, 0], g, k: 2.8 });
    plans.push({
      start, segs, launch: t0, bounces: own, rest, radius,
      spin: tumble * calmK * fx.rand.sign() * fx.rand.range(3.2, 6.2),
    });
  }

  // 3. Floor contact, under everything that rolls on it: a soft shadow under each fig and a small ring where
  //    it strikes the floor. They belong to the figs, so switching the figs off takes their marks with them.
  fx.sim({
    name: 'figs',
    space: 'ground',
    init: () => null,
    step() {},
    draw(_state, pen, t, io) {
      if (io.partOff('figs')) return;
      const shade: Role = fx.recoloured('figs') ? 'secondary' : 'dark';
      // Soft themes get a soft shadow under each fig; flat themes only the ring where it strikes the floor,
      // because a solid dark disc there would hide the fig itself.
      if (!flat) {
        for (const plan of plans) {
          if (t >= plan.launch) {
            const p = figAt(plan, t, wind);
            const hgt = Math.max(0, p[2] - plan.rest);
            const size = plan.radius * (1.0 - 0.38 * clamp01(hgt / 0.9)) * wipe(t);
            if (size > 0.01) pen.mark({ x: p[0], y: p[1], z: 0.004, size, aspect: 1.05, sprite: 'disc', color: shade, alpha: 0.34, glow: 0 });
          }
        }
      }
      for (const e of bounces) {
        const age = t - e.t;
        const span = 0.24;
        if (e.power >= 1.1 && age > 0 && age < span) {
          const f = age / span;
          const grow = 1 - (1 - f) ** 3;
          const size = e.radius * (0.5 + 0.75 * grow) * clamp01((1 - f) / 0.3) * wipe(t);
          if (size > 0.01) {
            pen.mark({
              x: e.p[0], y: e.p[1], z: 0.006, size, sprite: 'ring',
              color: e.fig % 2 ? 'accent' : 'primary', alpha: flat ? 1 : 0.75 * (1 - f), glow: 0.2,
            });
          }
        }
      }
    },
  });

  // 4. The figs themselves: solid lathe bodies hopping out of the bowl.
  for (let i = 0; i < plans.length; i += 1) {
    const plan = plans[i]!;
    const roles = FIG_ROLES[i % FIG_ROLES.length]!;
    const squash = (t: number): number => {
      let pulse = 0;
      for (const e of plan.bounces) pulse += Math.exp(-(((t - e.t) / 0.05) ** 2)) * (0.1 + 0.1 * Math.min(1, e.power));
      return 1 + Math.min(0.32, pulse);
    };
    fx.mesh({
      name: 'figs', geometry: FIG_SOLID, count: 1, variation: 0,
      pos: (u: number) => figAt(plan, u * total, wind),
      size: (u: number) => {
        const t = u * total;
        const emerge = clamp01((t - plan.launch + 0.02) / 0.07) ** 0.7;
        return fh * emerge * squash(t) * wipe(t);
      },
      spin: plan.spin,
      color: roles[0], color2: roles[1], color3: roles[2], rim: 0.36, emissive: 0.06, fallback: 'none',
    });
  }

  // 5. Grain: a spray out of the mouth, a layer of kernels hopping off the floor, and the scatter settling on it.
  const spraySpeed = spill * calmK;
  const gs = grainSize * sK;
  const grainTotal = Math.max(1, Math.round(grain * fx.intensity * (calm ? 0.62 : 1)));
  fx.field({
    name: 'grain', sprite: 'mote', count: Math.max(1, Math.round(grainTotal * 0.5)), emit: 0.3,
    life: [0.33, 0.52],
    from3d: { shape: 'sphere', at: mouthF, r: 0.11 },
    dir: 0.36, spread: 0.46 * fan, tilt: 0.15,
    speed: [1.35 * spraySpeed, 2.7 * spraySpeed],
    gravity: 11.5, drag: 0.5, dragZ: 0.5,
    size: [0.042 * gs, 0.07 * gs],
    sizeOver: keys([0, 0.85], [0.2, 1], [1, 0.9]),
    aspect: [1.25, 1.75], rot: [-3.1, 3.1], spin: [-9, 9],
    color: ['core', 'accent', 'primary', 'secondary'],
    alphaOver: keys([0, 1], [0.68, 1], [1, 0]),
  });
  fx.field({
    name: 'grain', sprite: 'mote', count: Math.max(1, Math.round(grainTotal * 0.22)), at: 0.26, emit: 0.38,
    life: [0.26, 0.52],
    from3d: { shape: 'box', at: [0.85 * spill, 0.07, -0.02], w: 0.85 * spill, h: 0.12, d: 0.5 * fan },
    dir: 1.0, spread: 0.8, tilt: 0.18,
    speed: [1.1 * spraySpeed, 2.4 * spraySpeed],
    gravity: 10.5, drag: 0.35, dragZ: 0.35,
    size: [0.04 * gs, 0.066 * gs],
    sizeOver: keys([0, 1], [0.75, 1], [1, 0.8]),
    aspect: [1.25, 1.75], rot: [-3.1, 3.1], spin: [-8, 8],
    color: ['accent', 'core', 'primary', 'secondary'],
    alphaOver: keys([0, 1], [0.7, 1], [1, 0]),
  });
  fx.field({
    name: 'grain', sprite: 'mote', count: Math.max(1, Math.round(grainTotal * 0.42)), at: 0.3, emit: 0.62,
    life: [1.12, 1.32],
    space: 'ground',
    from3d: { shape: 'box', at: [1.0 * spill, 0, 0.012], w: 1.1 * spill, h: 0.56 * fan, d: 0.024 },
    speed: [0.06, 0.42], dir: 0, spread: 2.2, drag: 5,
    size: [0.038 * gs, 0.062 * gs],
    sizeOver: keys([0, 0.85], [0.25, 1], [1, 0.85]),
    aspect: [1.2, 1.7], rot: [-3.1, 3.1],
    color: ['primary', 'secondary', 'accent', 'core'],
    alphaOver: keys([0, 1], [0.8, 1], [1, 0]),
  });

  // 6. Dust: puffs gusting from the mouth and off each landing, rising and thinning away.
  const puffs: Puff[] = [];
  const puffsN = Math.max(2, Math.round(dust * 0.65 * (calm ? 0.5 : 1)));
  for (let i = 0; i < puffsN; i += 1) {
    const born = 0.02 + 0.34 * (i / Math.max(1, puffsN - 1)) + fx.rand.range(0, 0.04);
    const sp = spill * fx.rand.range(0.5, 1.2);
    puffs.push({
      born, x: mouth[0] + fx.rand.range(-0.1, 0.1), a: mouth[1] + fx.rand.range(-0.12, 0.12),
      h: mouth[2] + fx.rand.range(-0.06, 0.08),
      vx: sp * fx.rand.range(0.5, 1.35), va: sp * fx.rand.range(-0.45, 0.45), vh: sp * fx.rand.range(0.1, 0.7),
      size: fx.rand.range(0.06, 0.125) * sK, life: fx.rand.range(0.28, 0.48),
      role: i % 3 === 0 ? 'primary' : i % 3 === 1 ? 'accent' : 'secondary',
    });
  }
  const impactPuffs: Puff[] = [];
  for (const e of bounces) {
    if (e.power >= 0.7) {
      const howMany = Math.round((dust / 8) * (e.power > 1.8 ? 2 : 1) * (calm ? 0.5 : 1));
      for (let j = 0; j < howMany; j += 1) {
        const side = Math.sign(e.p[0] - mouth[0]) || 1;
        const spreadA = fx.rand.range(-1, 1);
        impactPuffs.push({
          born: e.t + 0.005 * j, x: e.p[0] + fx.rand.range(-0.08, 0.08), a: e.p[1] + spreadA * 0.1, h: 0.05,
          vx: side * fx.rand.range(0.25, 0.95) * (0.55 + 0.25 * Math.min(2.4, e.power)),
          va: spreadA * fx.rand.range(0.15, 0.6), vh: fx.rand.range(0.28, 0.85),
          size: fx.rand.range(0.05, 0.105) * sK, life: fx.rand.range(0.22, 0.4),
          role: j % 2 ? 'secondary' : 'accent',
        });
      }
    }
  }
  fx.sim({
    name: 'dust',
    init: () => null,
    step() {},
    draw(_state, pen, t, io) {
      if (io.partOff('dust')) return;
      const show = (p: Puff): void => {
        const age = t - p.born;
        if (age <= 0 || age >= p.life) return;
        const f = age / p.life;
        const shrink = clamp01((1 - f) / 0.35);
        const size = p.size * (0.45 + 1.15 * f) * shrink;
        if (size <= 0.005) return;
        pen.mark({
          x: p.x + p.vx * age + 0.5 * io.wind * age * age,
          y: p.h + p.vh * age - 1.6 * age * age,
          z: -p.a - p.va * age,
          size, sprite: 'puff', color: p.role, alpha: flat ? 1 : 0.5 * (1 - f) * shrink,
          rot: f * 1.2, glow: 0.25,
        });
      };
      for (const p of puffs) show(p);
      for (const p of impactPuffs) show(p);
    },
  });

  // 7. Sounds and feel: a jostle of the bowl, figs leaving it and landing, grain pattering down.
  fx.sound('whoosh', { at: 0, volume: 0.2, pitch: 1.15 });
  for (let i = 0; i < plans.length; i += 1) {
    const plan = plans[i]!;
    fx.sound('pop', { at: plan.launch, volume: 0.09, pitch: 0.95 + 0.06 * i });
    const first = plan.bounces[0];
    if (first) fx.sound('hit', { at: first.t, volume: 0.11 + 0.05 * Math.min(1, first.power / 3), pitch: 1.25 - 0.08 * i });
    const second = plan.bounces[1];
    if (second) fx.sound('tick', { at: second.t, volume: 0.1, pitch: 1.05 + 0.05 * i });
    const third = plan.bounces[2];
    if (third) fx.sound('tick', { at: third.t, volume: 0.06, pitch: 1.25 + 0.05 * i });
  }
  for (let i = 0; i < 4; i += 1) {
    fx.sound('tick', { at: 0.34 + i * 0.11, volume: 0.05, pitch: 1.5 + 0.08 * i });
  }
  fx.feel({ at: 0.05, shake: 0.06 });
  fx.feel({ at: 0.62, shake: 0.025 });
}

export default defineEffect({
  id: 'ambient.fig-grain-spill',
  title: 'Figs and grain spilling out',
  category: 'ambient',
  use: 'Place on a tipped bowl of figs and grain when it is jostled and both bounce out across the floor.',
  find: {
    en: ['figs and grain spilling out', 'figs bouncing out of a bowl', 'grain and figs spilling from a tipped bowl', 'bowl of figs knocked over', 'fruit and grain scattering', 'figs tumbling out with kernels'],
    zh: ['无花果和谷物洒出', '无花果滚落', '谷粒蹦出碗', '翻倒的果碗', '水果和谷物掉落弹跳'],
  },
  events: ['item.drop', 'hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 1.6,
  extentMax: 3.3,
  center: [1.0, 0.55],
  kind: 'debris',
  objects: ['bowl'],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'How many figs bounce out of the bowl.' },
    figSize: { default: 1, min: 0.78, max: 1.28, about: 'Size of each fig relative to the bowl.' },
    spill: { default: 1, min: 0.8, max: 1.2, about: 'How hard the jostle throws the figs and grain out and how far they carry.' },
    bounce: { default: 1, min: 0.68, max: 1.3, about: 'How high the figs rebound off the floor.' },
    tumble: { default: 1, min: 0.4, max: 1.8, about: 'How fast the figs turn as they tumble.' },
    grain: { default: 260, min: 140, max: 440, about: 'How many grain kernels spill out with the figs.' },
    grainSize: { default: 1, min: 0.72, max: 1.35, about: 'Size of each grain kernel.' },
    fan: { default: 1, min: 0.65, max: 1.35, about: 'How widely the grain fans out as it leaves the bowl.' },
    dust: { default: 7, min: 3, max: 15, about: 'How many dust puffs mark the spill and its landings.' },
  },
  variants: {
    golden: {
      about: 'Ripe golden figs and a heavy flood of bright grain spill from the bowl.',
      colors: ['#f2a13c', '#8a4a12', '#ffe58a', '#fff3d0'],
      params: { grain: 400, grainSize: 0.85, fan: 1.2, spill: 1.12, bounce: 1.12 },
    },
    heavy: {
      about: 'A few big, heavy figs barely hop from the bowl with a short scatter of grain.',
      colors: ['#a05ac8', '#4d2468', '#e7b6ff', '#f7e8ff'],
      speed: 0.92,
      params: { count: 3, figSize: 1.28, bounce: 0.7, spill: 0.82, grain: 150, tumble: 0.7, dust: 4 },
    },
    fountain: {
      about: 'A lively hard spill flings figs and grain high and far across the floor.',
      colors: ['#e0567a', '#7a2238', '#ffb199', '#fff0e6'],
      speed: 1.06,
      params: { spill: 1.2, bounce: 1.3, tumble: 1.6, grain: 420, fan: 1.25, dust: 14 },
    },
    quiet: {
      about: 'A slow, gentle tip-over with few puffs and a light scattering of grain.',
      colors: ['#7fa650', '#3c5626', '#d8f0a4', '#f5ffe6'],
      speed: 0.88,
      params: { spill: 0.84, bounce: 0.78, tumble: 0.5, grain: 150, dust: 3, fan: 0.75 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
