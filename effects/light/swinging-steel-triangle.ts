import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { steelGlint, steelTriangle } from '../../shapes/swinging-steel-triangle.ts';

type Params = 'size' | 'gauge' | 'length' | 'arc' | 'swings' | 'twist' | 'glints' | 'glintSize' | 'sheen' | 'sparkle';

/** Two seconds: 30 whole drawings at 15 fps (toon) and 24 at 12 fps (pixel), and every swing count is whole. */
const PERIOD = 2;
const RELEASE = 0.5;
const ROD = 0.085;
const QUAD = 1.22;
const BEND = 0.14;
const GAP = 0.36;
const SIDE = Math.sqrt(3) / 2;
const APEX_MID = 1 - BEND;

/** Closing curves: everything is gone before the release ends, so flat themes leave no ghost. */
const closeShrink = keys([0, 1], [0.12, 1.02], [0.7, 0.1], [0.86, 0], [1, 0]);
const closeRibbon = keys([0, 1], [0.28, 1], [0.72, 0], [1, 0]);
const closeMote = keys([0, 1], [0.08, 1], [0.36, 0], [1, 0]);

type Pt = readonly [number, number];
const A: Pt = [0, 1];
const BL: Pt = [-SIDE, -0.5];
const BR: Pt = [SIDE, -0.5];

function unit2(x: number, y: number): Pt {
  const d = Math.hypot(x, y) || 1;
  return [x / d, y / d];
}

/** Open centreline of the steel rod: from one end of the gap round the two bends to the other end. */
function buildPath(): { pts: Pt[]; cum: number[]; total: number } {
  const toA = unit2(A[0] - BR[0], A[1] - BR[1]);
  const e1: Pt = [BR[0] - GAP, BR[1]];
  const e2: Pt = [BR[0] + toA[0] * GAP, BR[1] + toA[1] * GAP];
  const pts: Pt[] = [e1];
  const bend = (v: Pt, d1: Pt, d2: Pt): void => {
    const cross = d1[0] * d2[1] - d1[1] * d2[0];
    const dot = d1[0] * d2[0] + d1[1] * d2[1];
    const turn = Math.atan2(cross, dot);
    const tan = BEND * Math.tan(Math.abs(turn) / 2);
    const p1: Pt = [v[0] - d1[0] * tan, v[1] - d1[1] * tan];
    const p2: Pt = [v[0] + d2[0] * tan, v[1] + d2[1] * tan];
    const s = turn < 0 ? -1 : 1;
    const c: Pt = [p1[0] - d1[1] * s * BEND, p1[1] + d1[0] * s * BEND];
    const a1 = Math.atan2(p1[1] - c[1], p1[0] - c[0]);
    const a2 = Math.atan2(p2[1] - c[1], p2[0] - c[0]);
    let sweep = a2 - a1;
    if (s < 0) { while (sweep > 0) sweep -= TAU; } else { while (sweep < 0) sweep += TAU; }
    pts.push(p1);
    const steps = 5;
    for (let i = 1; i < steps; i++) {
      const ang = a1 + sweep * (i / steps);
      pts.push([c[0] + Math.cos(ang) * BEND, c[1] + Math.sin(ang) * BEND]);
    }
    pts.push(p2);
  };
  const d1 = unit2(A[0] - BL[0], A[1] - BL[1]);
  bend(BL, [-1, 0], d1);
  bend(A, d1, unit2(BR[0] - A[0], BR[1] - A[1]));
  pts.push(e2);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  }
  return { pts, cum, total: cum[cum.length - 1]! };
}
const PATH = buildPath();

/** A point on the open rod at share t of its length, in local triangle units. */
function rodAt(t: number): Pt {
  const d = clamp01(t) * PATH.total;
  let i = 1;
  while (i < PATH.cum.length - 1 && PATH.cum[i]! < d) i += 1;
  const a = PATH.pts[i - 1]!, b = PATH.pts[i]!;
  const l0 = PATH.cum[i - 1]!, l1 = PATH.cum[i]!;
  const u = l1 > l0 ? (d - l0) / (l1 - l0) : 0;
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
}

type Solid = { kind: 'custom'; positions: number[]; indices: number[]; normals: number[] };

/** A round steel rod swept along the open triangle centreline, with flat cut ends at the gap. */
function steelRod(rod: number): Solid {
  const { pts } = PATH;
  const n = pts.length;
  const sides = 10;
  const positions: number[] = [];
  const indices: number[] = [];
  const normals: number[] = [];
  const add = (x: number, y: number, z: number, nx: number, ny: number, nz: number): number => {
    positions.push(x, y, z);
    normals.push(nx, ny, nz);
    return positions.length / 3 - 1;
  };
  const tri = (a: number, b: number, c: number, nx: number, ny: number, nz: number): void => {
    const ax = positions[a * 3]!, ay = positions[a * 3 + 1]!, az = positions[a * 3 + 2]!;
    const bx = positions[b * 3]!, by = positions[b * 3 + 1]!, bz = positions[b * 3 + 2]!;
    const cx = positions[c * 3]!, cy = positions[c * 3 + 1]!, cz = positions[c * 3 + 2]!;
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
    if (fx * nx + fy * ny + fz * nz >= 0) indices.push(a, b, c); else indices.push(a, c, b);
  };
  const rings: number[][] = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[Math.max(0, i - 1)]!, p1 = pts[Math.min(n - 1, i + 1)]!;
    const t = unit2(p1[0] - p0[0], p1[1] - p0[1]);
    const nx = -t[1], ny = t[0];
    const ring: number[] = [];
    for (let j = 0; j < sides; j++) {
      const ang = (j / sides) * TAU;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      ring.push(add(pts[i]![0] + rod * ca * nx, pts[i]![1] + rod * ca * ny, rod * sa, ca * nx, ca * ny, sa));
    }
    rings.push(ring);
  }
  for (let i = 0; i < n - 1; i++) {
    const r0 = rings[i]!, r1 = rings[i + 1]!;
    const p0 = pts[i]!, p1 = pts[i + 1]!;
    const t = unit2(p1[0] - p0[0], p1[1] - p0[1]);
    const nx = -t[1], ny = t[0];
    for (let j = 0; j < sides; j++) {
      const j1 = (j + 1) % sides;
      const a0 = (j / sides) * TAU, a1 = (j1 / sides) * TAU;
      const mx = (Math.cos(a0) + Math.cos(a1)) * 0.5;
      const my = (Math.sin(a0) + Math.sin(a1)) * 0.5;
      const ox = nx * mx, oy = ny * mx, oz = my;
      tri(r0[j]!, r0[j1]!, r1[j1]!, ox, oy, oz);
      tri(r0[j]!, r1[j1]!, r1[j]!, ox, oy, oz);
    }
  }
  for (const at of [0, n - 1] as const) {
    const p0 = pts[Math.max(0, at - 1)]!, p1 = pts[Math.min(n - 1, at + 1)]!;
    const t = unit2(p1[0] - p0[0], p1[1] - p0[1]);
    const sgn = at === 0 ? -1 : 1;
    const nx = sgn * t[0], ny = sgn * t[1];
    const c = add(pts[at]![0], pts[at]![1], 0, nx, ny, 0);
    const r = rings[at]!;
    for (let j = 0; j < sides; j++) {
      tri(c, r[j]!, r[(j + 1) % sides]!, nx, ny, 0);
    }
  }
  return { kind: 'custom', positions, indices, normals };
}

type Rig = { px: number; py: number; rot: number; tilt: number; S: number };

/** World point of a point in the triangle's own frame, matching the view-space solid mesh's transform. */
function toWorld(rig: Rig, lx: number, ly: number, lz: number): [number, number, number] {
  const c = Math.cos(rig.rot), s = Math.sin(rig.rot);
  const t = Math.cos(rig.tilt), h = Math.sin(rig.tilt);
  return [
    rig.px + rig.S * (lx * c * t - ly * s + lz * c * h),
    rig.py + rig.S * (lx * s * t + ly * c + lz * s * h),
    rig.S * (-lx * h + lz * t),
  ];
}

/** Places along the open rod where glints catch the light: apex, bottom-left bend, right side, bottom side, gap ends. */
const SPOT_T: readonly number[] = [0.5, 0.312, 0.72, 0.14, 0.035, 0.965];
const SPARK_COLORS: readonly Role[] = ['core', 'accent', 'primary'];
const SHEEN_COLORS: readonly Role[] = ['primary', 'core', 'primary'];
const CORD_COLORS: readonly Role[] = ['secondary', 'primary'];

/** Shared builder for the normal play and the calm (reduced motion) play. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const S = p.size * k;
  const gauge = p.gauge;
  const rodLocal = ROD * gauge;
  const Lc = p.length * k;
  const arc = p.arc;
  const swings = Math.max(1, Math.round(p.swings));
  const twist = p.twist;
  const glintN = Math.max(2, Math.min(SPOT_T.length, Math.round(p.glints)));
  const glintSize = p.glintSize * k;
  const sheenSpan = Math.max(0.05, p.sheen);
  const sparkleRate = p.sparkle * fx.intensity;
  const phase = fx.rand.range(0, TAU);
  const phase2 = fx.rand.range(0, TAU);
  const phase3 = fx.rand.range(0, TAU);

  const apexY = APEX_MID + rodLocal;
  const R = Lc + S * apexY;

  // The pendulum swings in the picture plane while its face turns in depth to catch the light.
  const swingAt = (u: number): number => calm
    ? arc * (0.1 + 0.05 * Math.sin(TAU * u + phase))
    : arc * Math.sin(TAU * swings * u + phase);
  const yawAt = (u: number): number => calm
    ? twist * (0.28 + 0.07 * Math.sin(TAU * u + phase2))
    : twist * Math.sin(TAU * swings * u + phase2);
  const centreAt = (u: number): [number, number, number] => {
    const a = swingAt(u);
    return [R * Math.sin(a), -R * Math.cos(a), 0];
  };
  const rigAt = (u: number): Rig => {
    const a = swingAt(u);
    return { px: R * Math.sin(a), py: -R * Math.cos(a), rot: a, tilt: yawAt(u), S };
  };
  // The reflection sliding along the rod; calm holds it near the upper-left shoulder.
  const tCentre = (u: number): number => calm
    ? 0.44 + 0.05 * Math.sin(TAU * u + phase3)
    : 0.5 - 0.47 * Math.cos(TAU * u + phase3);
  const flareWidth = Math.max(0.02, sheenSpan * (calm ? 0.95 : 0.6));
  const flareAt = (tSpot: number, u: number): number => {
    const d = (tCentre(u) - tSpot) / flareWidth;
    return Math.exp(-d * d);
  };

  // ---- 1. The steel triangle: a solid round rod bent into an open triangle, swinging on its cord.
  // 3D-first: the rod is a solid view-space mesh turning in depth; the fallback draws the same outline flat.
  fx.mesh({
    name: 'triangle', dur: PERIOD, space: 'view', geometry: steelRod(rodLocal), size: S,
    pos: centreAt, rot: swingAt, tilt: yawAt, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.68, emissive: 0.16,
    close: { size: closeShrink },
    fallback: {
      shape: steelTriangle,
      spec: {
        dur: PERIOD, pos: centreAt, size: S * QUAD, rot: swingAt,
        color: 'primary', color2: 'secondary', color3: 'accent',
        glow: soft ? 0.4 : 0.12,
        p: { rod: rodLocal, quad: QUAD, glow: soft ? 0.55 : 0 },
        close: { size: closeShrink },
      },
    },
  });

  // ---- 2. The cord from the mount down to the apex; it leaves the pivot and follows the pendulum.
  const apexAt = (u: number): [number, number, number] => toWorld(rigAt(u), 0, apexY, 0);
  fx.ribbon({
    name: 'cord', dur: PERIOD, segments: 8,
    path: (s: number, u: number): [number, number, number] => {
      const a = apexAt(u);
      return [a[0] * s, a[1] * s, 0];
    },
    width: 0.07 * S + 0.022,
    taper: (s: number) => 0.78 + 0.22 * Math.sin(Math.PI * s),
    color: CORD_COLORS,
    glow: soft ? 0.35 : 0.1,
    close: { size: closeRibbon, alpha: closeRibbon },
  });

  // ---- 3. The mount: a small steel eyelet at the pivot where the cord is tied.
  fx.shape(ring, {
    name: 'mount', dur: PERIOD, pos: [0, 0, 0], size: 0.15 * k,
    color: 'primary', color2: 'secondary', rot: (u: number) => 0.18 * Math.sin(TAU * u + phase3),
    glow: soft ? 0.35 : 0.08,
    p: { radius: 0.56, width: 0.3, bloom: 0.25 },
    close: { size: closeShrink },
  });

  // ---- 4. The sheen: a bright band riding the rod's front surface as the light slips along the steel.
  const sheenZ = rodLocal + 0.06;
  fx.ribbon({
    name: 'sheen', dur: PERIOD, segments: 14,
    path: (s: number, u: number): [number, number, number] => {
      const t = clamp01(tCentre(u) + (s - 0.5) * sheenSpan);
      const pt = rodAt(t);
      return toWorld(rigAt(u), pt[0], pt[1], sheenZ);
    },
    width: 2 * rodLocal * S * 0.82,
    taper: (s: number) => Math.pow(Math.sin(Math.PI * s), 1.35),
    color: SHEEN_COLORS,
    glow: soft ? 0.8 : 0.28,
    close: { size: closeRibbon, alpha: closeRibbon },
  });

  // ---- 5. Star glints: each one flares as the reflection passes it on the rod.
  const glintGain = glintSize * (calm ? 0.85 : 1);
  for (let i = 0; i < glintN; i++) {
    const tSpot = SPOT_T[i]!;
    const pt = rodAt(tSpot);
    const tint = fx.rand.range(0.85, 1.12);
    const angle = fx.rand.range(-0.42, 0.42);
    const gz = rodLocal + 0.07;
    const base = calm ? 0.42 : 0.2;
    const dim = calm ? 0.55 : 0.18;
    fx.shape(steelGlint, {
      name: 'glints', dur: PERIOD,
      pos: (u: number): [number, number, number] => toWorld(rigAt(u), pt[0], pt[1], gz),
      size: (u: number) => glintGain * tint * (base + (1 - base) * Math.pow(flareAt(tSpot, u), 1.25)),
      alpha: (u: number) => clamp01(dim + (1 - dim) * Math.pow(flareAt(tSpot, u), 0.85)),
      rot: (u: number) => angle + (calm ? 0.06 : 0.2) * Math.sin(TAU * u + phase3 + i * 1.7),
      color: 'core', color2: 'accent', color3: 'primary',
      glow: soft ? 0.9 : 0.32,
      close: { size: closeShrink },
    });
  }

  // ---- 6. Sparkles shed from the polished steel, drifting through a shallow 3D pocket round the swing.
  if (sparkleRate > 0) {
    const sweep = R * Math.sin(arc);
    const boxW = 2 * (S * 0.8 + sweep);
    const boxH = S * 1.55;
    const boxD = S * 0.6 + 0.14;
    const cy = -R * Math.cos(arc * 0.55);
    fx.field({
      name: 'sparkles', sprite: 'flare', dur: PERIOD,
      rate: sparkleRate, life: [0.55, 1.0],
      from3d: { shape: 'box', at: [0, cy, 0], w: boxW, h: boxH, d: boxD },
      speed: [0.04, 0.26], drag: 2.0, tilt: 0.3, dragZ: 1.6,
      flow: { strength: 0.05, scale: 0.55, scroll: 0.7, z: 0.03 },
      size: [0.035 + 0.05 * glintSize, 0.065 + 0.1 * glintSize],
      sizeOver: keys([0, 0], [0.12, 1], [0.62, 0.86], [1, 0]),
      alphaOver: keys([0, 0], [0.1, 1], [0.58, 0.9], [1, 0]),
      aspect: [1, 1.4], rot: [0, TAU], spin: [-1.4, 1.4],
      color: SPARK_COLORS, glow: 0.85,
      close: { size: closeMote },
    });
  }

  // ---- 7. A soft light at the triangle so lit hosts see the steel catch the light.
  fx.light({
    name: 'glints', dur: PERIOD, color: 'accent', radius: 2.1 * S + 0.4, pos: [0, -R, 0.08],
    intensity: (u: number) => (calm ? 0.4 : 0.35 + 0.6 * Math.pow(0.5 + 0.5 * Math.cos(TAU * 2 * u + phase3), 2)) * k,
  });

  fx.sound('chime', { volume: 0.24, pitch: 1.24 });
  fx.sound('sparkle', { at: 0.08, volume: 0.14, pitch: 1.08 });
}

export default defineEffect({
  id: 'light.swinging-steel-triangle',
  title: 'Glint on a swinging steel triangle',
  category: 'light',
  use: 'Place at the anchor where an open steel triangle hangs on a cord; it swings, turns to the light and flashes in glints along its rod.',
  find: {
    en: ['glint on swinging steel triangle', 'swinging steel triangle', 'open steel triangle catching light', 'hanging triangle instrument glint', 'pendulum steel triangle shine', 'swaying steel triangle reflection'],
    zh: ['摆动的钢三角闪光', '悬挂三角铁反光', '摇摆的钢制三角形', '三角铁闪光', '钢三角高光'],
  },
  events: ['objective', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.85,
  extentMax: 3.15,
  center: [0, -1.15],
  kind: 'glints',
  objects: ['triangle', 'cord', 'mount'],
  elemental: true,
  params: {
    size: { default: 0.82, min: 0.62, max: 1.05, about: 'How big the steel triangle is, in units.' },
    gauge: { default: 1, min: 0.72, max: 1.3, about: 'Thickness of the steel rod.' },
    length: { default: 0.8, min: 0.45, max: 1.25, about: 'Length of the hanging cord from the mount to the apex, in units.' },
    arc: { default: 0.42, min: 0.18, max: 0.62, about: 'How wide the triangle swings each side of vertical, in radians.' },
    swings: { default: 1, min: 1, max: 3, about: 'How many swings in each two seconds.' },
    twist: { default: 0.42, min: 0.12, max: 0.7, about: 'How far the triangle turns in depth to catch the light, in radians.' },
    glints: { default: 4, min: 2, max: 6, about: 'How many star glints flash on the rod.' },
    glintSize: { default: 0.34, min: 0.18, max: 0.46, about: 'Size of each star glint.' },
    sheen: { default: 0.13, min: 0.06, max: 0.26, about: 'Length of the reflection sliding along the steel, as a share of the rod.' },
    sparkle: { default: 7, min: 0, max: 18, about: 'Sparkles shed from the steel each second; 0 for none.' },
  },
  variants: {
    brass: {
      about: 'A warm polished brass triangle, slow and broad, with large glints and a long sheen.',
      colors: ['#e8a23c', '#8a4f1d', '#ffdc8a', '#fff6d8'],
      params: { size: 0.92, gauge: 1.18, length: 0.95, arc: 0.38, twist: 0.5, glints: 5, glintSize: 0.4, sheen: 0.2, sparkle: 10 },
      speed: 0.82,
    },
    tinyChime: {
      about: 'A small bright steel triangle swinging quickly on a short cord with many quick small glints.',
      colors: ['#4f9ce8', '#1c3260', '#9bd6ff', '#f5fbff'],
      params: { size: 0.72, gauge: 0.85, length: 0.55, arc: 0.36, swings: 2, twist: 0.32, glints: 6, glintSize: 0.24, sheen: 0.1, sparkle: 16 },
      speed: 1.25,
    },
    heavySwing: {
      about: 'A big heavy steel triangle on a long cord making wide slow swings with a broad sheen.',
      colors: ['#a9bdd2', '#3c4d68', '#d7ecff', '#ffffff'],
      params: { size: 1.0, gauge: 1.25, length: 1.2, arc: 0.58, swings: 1, twist: 0.56, glints: 3, glintSize: 0.36, sheen: 0.23, sparkle: 4 },
      speed: 0.7,
    },
    calmHang: {
      about: 'A calm hanging steel triangle with a small slow sway and steady twinkling glints, no sparkles.',
      params: { size: 0.78, length: 0.8, arc: 0.2, swings: 1, twist: 0.16, glints: 5, glintSize: 0.26, sheen: 0.15, sparkle: 0 },
      speed: 0.6,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
