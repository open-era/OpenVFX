import { clamp01, defineEffect, ease, keys, TAU, type Fx, type Role, type Vec2, type Vec3 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { appleFruit, leafSpray, wickerBasket } from '../../shapes/apple-bough-basket.ts';

type Knob = 'count' | 'fruitSize' | 'sag' | 'lowerTime' | 'dropGap' | 'bounce' | 'leafCount' | 'sway' | 'basketSize';

const GRAVITY = 15;
/** Local lathe units of the apple: widest radius and height to the top of its stem. */
const APPLE_RADIUS = 0.58;
const APPLE_HEIGHT = 1.045;

const APPLE_PROFILE: readonly Vec2[] = [
  [0, 0], [0.26, 0.015], [0.46, 0.10], [0.57, 0.275], [0.575, 0.465],
  [0.50, 0.665], [0.345, 0.805], [0.18, 0.86], [0.10, 0.875], [0.065, 0.965], [0, 1.045],
];
const APPLE_SOLID = { kind: 'lathe' as const, profile: APPLE_PROFILE, segments: 10 };

interface SolidGeometry { kind: 'custom'; positions: number[]; indices: number[]; normals: number[] }

/** A thick-walled woven basket with an arched carry handle, in local [right, away, up] units. */
function basketGeometry(): SolidGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const tri = (a: Vec3, b: Vec3, c: Vec3, na: Vec3, nb: Vec3, nc: Vec3): void => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
    const dot = fx * (na[0] + nb[0] + nc[0]) + fy * (na[1] + nb[1] + nc[1]) + fz * (na[2] + nb[2] + nc[2]);
    const i = positions.length / 3;
    if (dot >= 0) {
      positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      normals.push(na[0], na[1], na[2], nb[0], nb[1], nb[2], nc[0], nc[1], nc[2]);
    } else {
      positions.push(a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2]);
      normals.push(na[0], na[1], na[2], nc[0], nc[1], nc[2], nb[0], nb[1], nb[2]);
    }
    indices.push(i, i + 1, i + 2);
  };
  // Bowl shell: bottom centre, out, up the outer wall, over the lip, down the inner wall, to the inner floor centre.
  const profile: readonly (readonly [number, number])[] = [
    [0, 0], [0.30, 0], [0.42, 0.025], [0.52, 0.09], [0.60, 0.19], [0.645, 0.31], [0.665, 0.43],
    [0.66, 0.505], [0.625, 0.545], [0.585, 0.548], [0.575, 0.49], [0.545, 0.38], [0.49, 0.26],
    [0.405, 0.15], [0.30, 0.085], [0.18, 0.072], [0, 0.070],
  ];
  const pnorm: [number, number][] = [];
  for (let j = 0; j < profile.length; j += 1) {
    const a = profile[Math.max(0, j - 1)]!;
    const b = profile[Math.min(profile.length - 1, j + 1)]!;
    const dr = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dr, dz) || 1;
    let nr = dz / len, nz = -dr / len;
    if (j === 0) { nr = 0; nz = -1; }
    if (j === profile.length - 1) { nr = 0; nz = 1; }
    pnorm.push([nr, nz]);
  }
  const SEG = 16;
  const ringPoint = (j: number, i: number): { p: Vec3; n: Vec3 } => {
    const [r, z] = profile[j]!;
    const a = (i / SEG) * TAU;
    const ca = Math.cos(a), sa = Math.sin(a);
    const [nr, nz] = pnorm[j]!;
    return { p: [r * ca, r * sa, z], n: [nr * ca, nr * sa, nz] };
  };
  for (let j = 0; j < profile.length - 1; j += 1) {
    for (let i = 0; i < SEG; i += 1) {
      const k = (i + 1) % SEG;
      const a = ringPoint(j, i), b = ringPoint(j, k), c = ringPoint(j + 1, k), d = ringPoint(j + 1, i);
      if (profile[j]![0] > 0) tri(a.p, b.p, c.p, a.n, b.n, c.n);
      if (profile[j + 1]![0] > 0) tri(a.p, c.p, d.p, a.n, c.n, d.n);
    }
  }
  // Arched handle: a tube rising from one rim to the other in the x-z plane.
  const H_SEG = 12, H_SIDE = 6, TUBE = 0.045, ARC_R = 0.60, ARC_Z = 0.50;
  const arch = (s: number): [number, number] => [-Math.cos((s / H_SEG) * Math.PI) * ARC_R, ARC_Z + Math.sin((s / H_SEG) * Math.PI) * ARC_R];
  const tubePoint = (s: number, m: number): { p: Vec3; n: Vec3 } => {
    const p = arch(s);
    const p0 = arch(s - 0.5), p1 = arch(s + 0.5);
    let tx = p1[0] - p0[0], tz = p1[1] - p0[1];
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl; tz /= tl;
    const ang = (m / H_SIDE) * TAU;
    const c1 = Math.cos(ang), s1 = Math.sin(ang);
    const nx = c1 * tz, ny = s1, nz = -c1 * tx;
    return { p: [p[0] + TUBE * nx, TUBE * ny, p[1] + TUBE * nz], n: [nx, ny, nz] };
  };
  for (let s = 0; s < H_SEG; s += 1) {
    for (let m = 0; m < H_SIDE; m += 1) {
      const m2 = (m + 1) % H_SIDE;
      const a = tubePoint(s, m), b = tubePoint(s, m2), c = tubePoint(s + 1, m2), d = tubePoint(s + 1, m);
      tri(a.p, b.p, c.p, a.n, b.n, c.n);
      tri(a.p, c.p, d.p, a.n, c.n, d.n);
    }
  }
  for (const end of [0, H_SEG] as const) {
    const a = (end / H_SEG) * Math.PI;
    const dir = end === 0 ? -1 : 1;
    const capN: Vec3 = [Math.sin(a) * dir, 0, Math.cos(a) * dir];
    const centre: Vec3 = [arch(end)[0], 0, arch(end)[1]];
    for (let m = 0; m < H_SIDE; m += 1) {
      const p1 = tubePoint(end, m), p2 = tubePoint(end, (m + 1) % H_SIDE);
      tri(centre, p1.p, p2.p, capN, p1.n, p2.n);
    }
  }
  return { kind: 'custom', positions, indices, normals };
}

const BASKET_SOLID = basketGeometry();

interface AppleRig {
  H: number;
  sizeK: number;
  lean: number;
  tLand: number;
  baseAt: (t: number) => Vec3;
  tiltAt: (t: number) => number;
  rotAt: (t: number) => number;
}

function build(fx: Fx<Knob>, calm: boolean): void {
  const p = fx.p;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(1, Math.round(p.count));
  const bs = p.basketSize;
  const grav = fx.look.gravity;
  const raw = fx.rand;
  const phaseA = raw.range(0, TAU);
  const phaseB = raw.range(0, TAU);
  const phaseC = raw.range(0, TAU);
  const swayAmt = p.sway * (calm ? 0.42 : 1);
  const endAt = D - 0.02;
  const presence = (t: number): number => ease.outCubic(clamp01(t / 0.14)) * ease.smooth(clamp01((endAt - t) / 0.32));

  // ---- Timeline: the bough lowers under its load, lets the apples go one by one, then springs back.
  const relAt = (i: number): number => p.lowerTime + i * p.dropGap;
  const lastRel = relAt(n - 1);
  const lowerAt = (t: number): number => ease.inOut(clamp01(t / Math.max(0.05, p.lowerTime)));
  const recoilAt = (t: number): number => 0.40 * ease.outCubic(clamp01((t - lastRel - 0.03) / 0.48));
  const joltAt = (t: number): number => {
    let sum = 0;
    for (let i = 0; i < n; i += 1) {
      const dt = t - relAt(i);
      if (dt > 0) sum += Math.sin(dt * 11.5) * Math.exp(-5.4 * dt);
    }
    return sum * (calm ? 0.35 : 1);
  };

  // ---- The bough in world space: right, height, depth toward the viewer.
  const sagCurve = (s: number): number => ease.smooth(clamp01(s / 0.24)) * (0.72 + 0.28 * Math.sin(Math.PI * s));
  const boughAt = (s: number, t: number): Vec3 => {
    const bx = -1.55 + 2.85 * s;
    const by = 2.15 - 0.72 * s - 0.34 * Math.sin(Math.PI * s * 0.9);
    const bz = -0.66 + 1.30 * s;
    const dip = p.sag * sagCurve(s) * (lowerAt(t) - 0.90 * recoilAt(t) - joltAt(t));
    const sw = Math.sin(t * 2.35 + phaseA) * swayAmt * (0.25 + 0.75 * s);
    const sw2 = Math.sin(t * 1.85 + phaseB + s * 2.2) * swayAmt * (0.35 + 0.65 * s);
    return [bx + 0.10 * dip * Math.sin(Math.PI * s) + sw * 0.40, by - dip + sw * 0.50, bz + sw2];
  };
  const TWIG_S = 0.36;
  const twigAt = (q: number, t: number): Vec3 => {
    const a = boughAt(TWIG_S, t);
    const lag = Math.sin(t * 2.05 + phaseC - q * 1.3) * swayAmt * (0.2 + 0.8 * q);
    return [
      a[0] + 0.74 * q + 0.10 * Math.sin(Math.PI * q),
      a[1] + 0.26 * Math.sin(Math.PI * q * 0.86) + 0.06 * q + lag * 0.55,
      a[2] + 0.36 * q - 0.10 * Math.sin(Math.PI * q) + lag,
    ];
  };

  // ---- Apple seats in the basket and hang points along the bough.
  const fruitRadius = p.fruitSize * bs;
  const bottomBase = 0.085 * bs;
  const topN = n === 5 ? 2 : 1;
  const botN = n - topN;
  const seats: { x: number; z: number; top: boolean }[] = [];
  if (botN === 2) {
    seats.push({ x: -0.21, z: 0.04, top: false }, { x: 0.21, z: -0.04, top: false });
  } else {
    seats.push({ x: -0.23, z: 0.08, top: false }, { x: 0.0, z: -0.14, top: false }, { x: 0.23, z: 0.06, top: false });
  }
  if (topN === 2) {
    seats.push({ x: -0.11, z: 0.05, top: true }, { x: 0.13, z: -0.08, top: true });
  } else {
    seats.push({ x: 0.0, z: -0.02, top: true });
  }
  // Hang points spread evenly in x over the basket; bottom apples take the outer hangers, top apples the inner ones.
  const hangStep = Math.min(0.34, 1.0 / Math.max(1, n - 1));
  const hangX = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * hangStep);
  const bottomHang: number[] = [];
  if (botN > 1) for (let b = 0; b < botN; b += 1) bottomHang.push(Math.floor((b * (n - 1)) / (botN - 1)));
  const spareHang = Array.from({ length: n }, (_, i) => i).filter((i) => !bottomHang.includes(i));
  const hangForApple = (i: number): number => (i < botN ? bottomHang[i]! : spareHang[i - botN]!);
  const apples: AppleRig[] = [];
  for (let i = 0; i < n; i += 1) {
    const seat = seats[i]!;
    const sizeK = raw.range(0.93, 1.05);
    const radius = fruitRadius * sizeK;
    const H = APPLE_HEIGHT * (radius / APPLE_RADIUS);
    const baseZ = (seat.top ? bottomBase + H * 0.60 : bottomBase) + raw.range(-0.008, 0.008) * H;
    const sx = seat.x * bs + raw.range(-0.018, 0.018);
    const sz = seat.z * bs + raw.range(-0.018, 0.018);
    const hx = hangX[hangForApple(i)]! + raw.range(-0.022, 0.022);
    const sHang = Math.min(0.82, Math.max(0.26, (hx + 1.55) / 2.85));
    const ph = raw.range(0, TAU);
    const swing = 0.40 * (calm ? 0.5 : 1), swing2 = 0.30 * (calm ? 0.5 : 1);
    const hangAt = (t: number): Vec3 => {
      const b = boughAt(sHang, t);
      const sw = swayAmt * swing * Math.sin(t * 2.5 + ph);
      const swz = swayAmt * swing2 * Math.sin(t * 2.1 + ph + 1.1);
      return [b[0] + sw * 0.65, b[1] - 0.085 - H, b[2] + swz];
    };
    const rel = Math.min(relAt(i), Math.max(0.1, D - 0.8));
    const start = hangAt(rel);
    const dropH = Math.max(0.04, start[1] - baseZ);
    const fallT = Math.sqrt((2 * dropH) / (GRAVITY * Math.max(0.25, grav)));
    const tLand = rel + fallT;
    const bounceAmp = p.bounce * (calm ? 0.35 : 1);
    const baseAt = (t: number): Vec3 => {
      if (t <= rel) return hangAt(t);
      if (t < tLand) {
        const f = (t - rel) / fallT;
        return [start[0] + (sx - start[0]) * f, start[1] - dropH * f * f, start[2] + (sz - start[2]) * f];
      }
      const tau = t - tLand;
      const hop = bounceAmp * Math.exp(-5.2 * tau) * Math.abs(Math.sin(8.8 * tau));
      return [sx, baseZ + hop, sz];
    };
    const turnSign = raw.sign();
    const turns = raw.int(2) === 0 ? 1 : 2;
    const relax = calm ? 0.4 : 1;
    const relSway = Math.sin(rel * 2.4 + ph) * 0.08 * relax;
    const tiltAt = (t: number): number => {
      const swayT = Math.sin(t * 2.4 + ph) * 0.08 * relax;
      if (t <= rel) return swayT;
      if (t < tLand) {
        const f = (t - rel) / fallT;
        return relSway * (1 - f) + turnSign * TAU * turns * f;
      }
      const tau = t - tLand;
      return turnSign * TAU * turns + 0.13 * relax * Math.exp(-4.6 * tau) * Math.sin(14.5 * tau);
    };
    const yaw = raw.range(-0.7, 0.7);
    const yawSpin = raw.range(-1.4, 1.4);
    const relYawSway = Math.sin(rel * 1.8 + ph) * 0.10 * relax;
    const rotAt = (t: number): number => {
      const swayY = Math.sin(t * 1.8 + ph) * 0.10 * relax;
      if (t <= rel) return yaw + swayY;
      const f = t < tLand ? (t - rel) / fallT : 1;
      return yaw + yawSpin * f + relYawSway * (1 - f);
    };
    apples.push({ H, sizeK, lean: raw.sign(), tLand, baseAt, tiltAt, rotAt });
  }
  const firstLand = Math.min(...apples.map((a) => a.tLand));
  const lastLand = Math.max(...apples.map((a) => a.tLand));

  // ---- Basket rocking from the thumps of landing apples.
  const rockAmp = 0.020 * (calm ? 0.3 : 1);
  const rockAt = (t: number): number => {
    let a = 0;
    for (let i = 0; i < apples.length; i += 1) {
      const tau = t - apples[i]!.tLand;
      if (tau > 0) a += (i % 2 === 0 ? 1 : -1) * rockAmp * Math.sin(14.5 * tau) * Math.exp(-5.2 * tau);
    }
    return a;
  };

  // ---- Contact shadow on the floor under the basket (part of the basket object).
  fx.shape(disc, {
    name: 'basket', space: 'ground', at: 0, dur: D, pos: [0, 0, 0.004],
    size: [u => 0.95 * bs * presence(u * D), u => 0.40 * bs * presence(u * D)],
    color: 'secondary', color2: 'secondary', alpha: 0.32, glow: 0,
    p: { radius: 0.86, hole: -0.1, bloom: 0.35 },
  });

  // ---- Wicker basket: a real thick-walled solid on the floor, with a drawn card in the flat 2D projection.
  fx.mesh({
    name: 'basket', space: 'ground', at: 0, dur: D, geometry: BASKET_SOLID, variation: 0, spin: 0,
    size: u => bs * presence(u * D),
    pos: [0, 0, 0],
    tilt: u => rockAt(u * D),
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.14,
    fallback: {
      shape: wickerBasket,
      spec: {
        at: 0, dur: D,
        pos: [0, 0.58 * bs, 0],
        size: u => 0.72 * bs * presence(u * D),
        rot: u => rockAt(u * D),
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      },
    },
  });

  // ---- A soft ring of contact light on the floor when the last apple thumps home.
  const ringGrow = (u: number): number => (0.42 + 0.86 * ease.outCubic(u)) * (1 - ease.inCubic(clamp01((u - 0.62) / 0.38)));
  const ringW = (u: number): number => ringGrow(u) * bs;
  const ringH = (u: number): number => ringGrow(u) * bs * 0.42;
  fx.shape(ring, {
    name: 'basket', space: 'ground', at: lastLand, dur: 0.52, pos: [0, 0, 0.006],
    size: [ringW, ringH],
    color: 'primary', color2: 'accent', alpha: 1, glow: 0.55,
    p: { radius: 0.66, width: 0.14, bloom: 1 },
  });

  // ---- The main bough and its twig, each a band through the scene with real depth.
  fx.ribbon({
    name: 'bough', at: 0, dur: D, segments: 22,
    path: (s, u) => boughAt(s, u * D),
    width: u => 0.155 * presence(u * D),
    alpha: u => presence(u * D),
    taper: s => 1 - 0.42 * s,
    color: ['secondary', 'primary', 'accent'] as Role[], glow: 0.35,
  });
  fx.ribbon({
    name: 'bough', at: 0, dur: D, segments: 16,
    path: (q, u) => twigAt(q, u * D),
    width: u => 0.076 * presence(u * D),
    alpha: u => presence(u * D),
    taper: q => 1 - 0.46 * q,
    color: ['primary', 'accent'] as Role[], glow: 0.32,
  });

  // ---- Leaf sprays riding the twig tip and the sagging bough.
  fx.shape(leafSpray, {
    name: 'foliage', at: 0, dur: D, facing: 'camera',
    pos: (u): Vec3 => { const q = twigAt(0.94, u * D); return [q[0] + 0.04, q[1] + 0.12, q[2] + 0.02]; },
    size: u => 0.50 * presence(u * D),
    rot: u => 0.34 + 0.15 * Math.sin(u * D * 2.3 + phaseC),
    color: 'accent', color2: 'secondary', color3: 'primary', glow: 0.28,
  });
  fx.shape(leafSpray, {
    name: 'foliage', at: 0, dur: D, facing: 'camera',
    pos: (u): Vec3 => { const q = boughAt(0.83, u * D); return [q[0] + 0.05, q[1] + 0.14, q[2] + 0.05]; },
    size: u => 0.38 * presence(u * D),
    rot: u => -0.48 - 0.14 * Math.sin(u * D * 2.1 + phaseA),
    color: 'accent', color2: 'secondary', color3: 'primary', glow: 0.24,
  });

  // ---- Apples: lathe solids tumbling from the lowered bough into the basket.
  for (const rig of apples) {
    fx.mesh({
      name: 'apples', space: 'ground', at: 0, dur: D, geometry: APPLE_SOLID, variation: 0, spin: 0,
      size: u => (fruitRadius * rig.sizeK / APPLE_RADIUS) * presence(u * D),
      pos: (u): Vec3 => { const q = rig.baseAt(u * D); return [q[0], -q[2], q[1]]; },
      rot: u => rig.rotAt(u * D),
      tilt: u => rig.tiltAt(u * D),
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.68, emissive: 0.12,
      fallback: {
        shape: appleFruit,
        spec: {
          at: 0, dur: D,
          pos: (u): Vec3 => { const q = rig.baseAt(u * D); return [q[0], q[1] + rig.H * 0.47, q[2]]; },
          size: u => (fruitRadius * rig.sizeK * 1.42) * presence(u * D),
          rot: u => rig.tiltAt(u * D),
          color: 'primary', color2: 'secondary', color3: 'core', glow: 0.10,
          p: { lean: rig.lean },
        },
      },
    });
    fx.sound('hit', { at: rig.tLand, pitch: 1.02 + apples.indexOf(rig) * 0.075, volume: 0.28 });
  }

  // ---- Loose leaves shaken from the bough, scattered through the volume around it.
  const leafPaint: readonly Role[] = ['accent', 'primary', 'secondary'];
  fx.field({
    name: 'leaves', at: 0.36, emit: 0.98,
    count: Math.max(4, Math.round(p.leafCount * fx.intensity)),
    sprite: 'petal', life: [0.82, 1.18], size: [0.048 * k, 0.095 * k],
    from3d: { shape: 'box', at: [0.02, 1.24, 0.04], w: 1.7, h: 0.46, d: 0.80 },
    dir: Math.PI / 2, spread: 2.5, tilt: 0.22, speed: [0.25 * k, 0.85 * k],
    gravity: 1.8, drag: 1.5, flow: { strength: 0.32, scale: 0.55, scroll: 0.9, z: 0.10 },
    spin: [-3.6, 3.6], aspect: [1.25, 1.9],
    sizeOver: keys([0, 0.45], [0.12, 1], [0.78, 0.85], [1, 0.25]),
    alphaOver: keys([0, 0.1], [0.12, 1], [0.74, 0.86], [1, 0]),
    color: leafPaint, glow: 0.35,
  });

  // ---- Small warm glints rising off the basket mouth as the apples settle.
  const glintPaint: readonly Role[] = ['core', 'accent', 'primary'];
  fx.field({
    name: 'glints', at: Math.max(0.05, firstLand - 0.02), emit: Math.max(0.12, lastLand - firstLand + 0.08),
    count: Math.max(6, Math.round((4 + 2 * n) * fx.intensity)),
    sprite: 'flare', life: [0.30, 0.54], size: [0.038 * k, 0.072 * k],
    from3d: { shape: 'box', at: [0, 0.46 * bs, 0], w: 0.82 * bs, h: 0.20 * bs, d: 0.44 * bs },
    dir: Math.PI / 2, spread: 2.3, tilt: 0.30, speed: [0.3 * k, 0.95 * k],
    gravity: -0.5, drag: 2.1, spin: [-2.4, 2.4],
    sizeOver: u => Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.02)), 0.8),
    alphaOver: keys([0, 0], [0.14, 1], [0.68, 0.82], [1, 0]),
    color: glintPaint, glow: 0.9,
  });

  fx.sound('whoosh', { at: 0.03, pitch: 0.62, volume: 0.32 });
  fx.sound('sparkle', { at: lastLand + 0.08, pitch: 1.12, volume: 0.22 });
}

export default defineEffect({
  id: 'nature.apple-bough-basket',
  title: 'Bough lowering apples into a basket',
  category: 'nature',
  use: 'Play over a resting harvest basket when an orchard bough bends down under its apples and drops them inside.',
  find: {
    en: ['branches lowering apples into basket', 'bough lowering apples', 'apple branch into basket', 'orchard bough basket', 'apples lowered into basket', 'harvest apple drop basket'],
    zh: ['树枝把苹果放进篮子', '枝头苹果落入篮子', '苹果树枝低垂入篮', '果园摘苹果入篮', '苹果降到篮子', '枝条下垂送苹果'],
  },
  events: ['pickup.item', 'item.drop'],
  timing: 'once',
  duration: 2.8,
  extent: 1.8,
  extentMax: 1.95,
  center: [0, 0.98],
  kind: 'debris',
  objects: ['basket', 'bough', 'foliage'],
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of apples the bough lowers into the basket.' },
    fruitSize: { default: 0.20, min: 0.15, max: 0.25, about: 'Radius of each apple before the basket scales it.' },
    sag: { default: 0.44, min: 0.28, max: 0.60, about: 'How far the bough bends down under its hanging apples.' },
    lowerTime: { default: 0.64, min: 0.48, max: 0.78, about: 'Seconds the bough takes to lower its load over the basket.' },
    dropGap: { default: 0.20, min: 0.13, max: 0.25, about: 'Seconds between one apple letting go and the next.' },
    bounce: { default: 0.075, min: 0.025, max: 0.14, about: 'Height in units each apple rebounds after landing.' },
    leafCount: { default: 10, min: 4, max: 22, about: 'Loose leaves shaken off the bough as it bends.' },
    sway: { default: 0.08, min: 0.03, max: 0.15, about: 'Sideways sway of the bough and its apples, in units.' },
    basketSize: { default: 1, min: 0.85, max: 1.15, about: 'Scale of the wicker basket, its handle and the apples inside.' },
  },
  variants: {
    heavyHarvest: {
      about: 'Five big apples weigh the bough down deeper into a broad basket in a slow, heavy harvest.',
      params: { count: 5, fruitSize: 0.235, sag: 0.58, lowerTime: 0.76, dropGap: 0.24, leafCount: 16, basketSize: 1.12 },
    },
    windfall: {
      about: 'A gusty quick drop: the bough swings wide and three small apples tumble quickly into a narrow basket.',
      params: { count: 3, fruitSize: 0.17, sag: 0.34, lowerTime: 0.48, dropGap: 0.13, sway: 0.15, leafCount: 20, basketSize: 0.88 },
      speed: 1.1,
    },
    goldenBough: {
      about: 'An autumn-gold orchard look with broad ripe apples and a warm glow.',
      colors: ['#e39a2e', '#7c3d1d', '#ffd66b', '#fff0b8'],
      params: { fruitSize: 0.225, sag: 0.50, lowerTime: 0.68, leafCount: 13 },
    },
    miniOrchard: {
      about: 'A miniature take: three small apples and a few leaves settle into a tiny basket with a lively bounce.',
      params: { count: 3, fruitSize: 0.15, sag: 0.30, lowerTime: 0.55, dropGap: 0.24, bounce: 0.12, leafCount: 5, sway: 0.04, basketSize: 0.85 },
    },
  },
  build(fx) { build(fx, false); },
  reduced(fx) { build(fx, true); },
});
