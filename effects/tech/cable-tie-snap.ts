import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { snapCrack, snapHead, snapScuff, tieHeadSolid } from '../../shapes/tech-cable-tie-snap.ts';

type Knobs = 'radius' | 'strapWidth' | 'headSize' | 'tension' | 'count' | 'size' | 'burst' | 'curl' | 'chips';

const DURATION = 1.45;
const FRAG_DRAG = 1.8;
const FRAG_GRAVITY = 12;

const sm = (x: number): number => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};

interface Throw { pos: Vec3; hit: boolean; }

/** Closed-form throw until the floor, then a short damped slide and settle. */
function throwArc(t: number, p0: Vec3, v: Vec3, gravity: number, floorY: number): Throw {
  const h = Math.max(0, p0[1] - floorY);
  const hitT = (v[1] + Math.sqrt(Math.max(0, v[1] * v[1] + 2 * gravity * h))) / gravity;
  if (t <= hitT) {
    return { pos: [p0[0] + v[0] * t, p0[1] + v[1] * t - 0.5 * gravity * t * t, p0[2] + v[2] * t], hit: false };
  }
  const rest = t - hitT;
  const slide = (1 - Math.exp(-rest * 7)) / 7;
  return {
    pos: [
      p0[0] + v[0] * hitT + v[0] * 0.42 * slide,
      floorY + 0.015 * Math.exp(-rest * 9) * Math.abs(Math.sin(rest * 21)),
      p0[2] + v[2] * hitT + v[2] * 0.42 * slide,
    ],
    hit: true,
  };
}

function make(fx: Fx<Knobs>, calm: boolean): void {
  const p = fx.p;
  const R = p.radius;
  const strapW = p.strapWidth;
  const headSz = p.headSize;
  const tension = p.tension;
  const fragSize = p.size;
  const burst = p.burst;
  const curl = p.curl;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;

  // ---- Shared geometry: a cinched loop standing on the floor, its locking head and break at the upper right.
  // The loop plane is yawed about the vertical so the near and far arcs sit at different depths.
  const yaw = 0.54 + fx.rand.range(-0.1, 0.1);
  const aH = 0.88 + fx.rand.range(-0.05, 0.05);
  const eUx = Math.cos(yaw);
  const eUz = Math.sin(yaw);
  const Nx = -Math.sin(yaw);
  const Nz = Math.cos(yaw);
  const baseY = 0.06;
  const preTip = 0.05;
  const restTip = 1.15;
  const Cy = baseY + R * Math.cos(preTip) * 0.995;
  const hFloor = 0.055 + strapW * 0.5;
  const headRest: Vec3 = [eUx * R * Math.cos(aH), Cy + R * Math.sin(aH), eUz * R * Math.cos(aH)];
  // Screen-space direction of the strap through the head (the loop's tangent there).
  const tangentAngle = Math.atan2(Math.cos(aH), -Math.sin(aH) * eUx);
  const dirX = -Math.sin(aH) * eUx;
  const dirY = Math.cos(aH);
  const dirZ = -Math.sin(aH) * eUz;

  const fallT = 0.42;

  /** The main nylon loop: closed and trembling before the snap, then broken open, ends curling, falling flat. */
  const loopPath = (s: number, u: number): Vec3 => {
    const t = u * DURATION;
    const tau = Math.max(0, t - tension);
    const pre = clamp01(t / tension);
    const opened = ease.outCubic(clamp01(tau / (calm ? 0.55 : 0.4)));
    const gap = 1.22 * curl * opened;
    const a0 = aH + gap * 0.5;
    const a1 = aH + TAU - gap * 0.5;
    const ang = a0 + (a1 - a0) * s;
    const tremble = calm ? 0 : 0.012 * pre * pre * pre * Math.sin(t * 88 + s * 37);
    const Rt = R * (1 - 0.035 * sm(pre) + 0.045 * opened) + tremble;
    let lx = Rt * Math.cos(ang);
    let ly = Rt * Math.sin(ang);
    const hook = 0.2;
    const Lh = 0.34 * curl * opened;
    const q0 = clamp01(1 - s / hook) * (opened > 0 ? 1 : 0);
    const q1 = clamp01((s - (1 - hook)) / hook) * (opened > 0 ? 1 : 0);
    const bend = 1.45 * curl;
    if (q0 > 0) {
      const b0 = bend * q0;
      lx += q0 * Lh * Math.sin(a0 + b0);
      ly -= q0 * Lh * Math.cos(a0 + b0);
    }
    if (q1 > 0) {
      const b1 = bend * q1;
      lx -= q1 * Lh * Math.sin(a1 - b1);
      ly += q1 * Lh * Math.cos(a1 - b1);
    }
    let lz = (q0 * q0 - q1 * q1) * Lh * 0.35;
    // The loop tips over about its bottom contact on the floor and settles with a small rebound.
    let tip = preTip;
    if (tau > 0) {
      tip = preTip + (restTip - preTip) * ease.inOut(clamp01(tau / fallT));
      if (tau > fallT) {
        const rest = tau - fallT;
        tip = restTip - 0.05 * Math.exp(-rest * 8) * Math.cos(rest * 17);
        lz += 0.02 * Math.exp(-rest * 7) * Math.sin(rest * 23 + s * 6);
      }
    }
    const ct = Math.cos(tip);
    const st = Math.sin(tip);
    let yc = baseY + ct * Rt * 0.995;
    if (tau > fallT) yc += 0.03 * Math.exp(-(tau - fallT) * 9) * Math.abs(Math.sin((tau - fallT) * 17));
    const cx = 0.07 * opened;
    const cz = 0.08 * opened;
    return [
      cx + eUx * lx + Nx * (st * ly + lz),
      yc + ct * ly,
      cz + eUz * lx + Nz * (st * ly + lz),
    ];
  };

  const snapU = clamp01(tension / DURATION);
  const snapPos: Vec3 = loopPath(0, snapU);

  // ---- 1. The nylon strap loop: a single continuous band that breaks at the head and curls apart.
  const loopW = keys([0, 1], [0.62, 1], [0.8, 0.82], [0.93, 0.5], [0.97, 0]);
  const loopA = keys([0, 1], [0.82, 1], [0.94, 0.35], [0.962, 0]);
  fx.ribbon({
    name: 'strap', dur: DURATION, segments: 56,
    path: loopPath,
    width: (u) => strapW * loopW(u),
    taper: (s) => (s < 0.05 ? 0.5 + 0.5 * (s / 0.05) : s > 0.95 ? 0.5 + 0.5 * ((1 - s) / 0.05) : 1),
    color: ['secondary', 'secondary', 'primary', 'accent', 'core', 'accent', 'primary', 'secondary', 'secondary'],
    alpha: loopA, glow: soft ? 0.22 : 0.05,
  });

  // ---- 2. The trimmed tail: a short straight stub along the tangent that flicks off and curls in the air.
  const tailL = R * 0.8;
  const tailDur = tension + 0.62;
  const uSnap = clamp01(tension / tailDur);
  const tailW = keys([0, 1], [uSnap, 1], [Math.min(0.9, uSnap + 0.34), 0.82], [1, 0]);
  const tailA = keys([0, 1], [Math.min(0.94, uSnap + 0.42), 1], [1, 0]);
  // The trimmed tail sits a little outside the tangent so it reads against the loop before the snap.
  const theta0 = Math.atan2(dirY, dirX) - 0.42;
  const vt = burst * 0.42 + 0.9;
  const tailV: Vec3 = [Math.cos(theta0) * vt * 0.5 + 0.85, 1.55 + burst * 0.13 + curl * 0.25, dirZ * vt * 0.45 + 0.3];
  const tailPath = (s: number, u: number): Vec3 => {
    const t = u * tailDur;
    const tau = Math.max(0, t - tension);
    const pre = clamp01(t / tension);
    const flick = ease.outCubic(clamp01(tau / (calm ? 0.5 : 0.32)));
    let root: Vec3;
    if (tau <= 0) {
      const neck = loopPath(0, clamp01(t / DURATION));
      const tr = calm ? 0 : 0.012 * pre * pre * pre * Math.sin(t * 92 + 2.1);
      root = [neck[0] + tr * 0.7, neck[1] + tr * 0.4, neck[2] + tr * 0.5];
    } else {
      root = throwArc(tau, snapPos, tailV, 8.6, hFloor + 0.02).pos;
    }
    const whip = calm ? 0.4 : 1.15;
    const heading = theta0 - whip * flick + (calm ? 0 : 0.04 * pre * pre * pre * Math.sin(t * 80));
    const kappa = 0.9 + 2.6 * curl * flick;
    const l = (1 - s) * tailL; // s = 1 at the root, s = 0 at the free tip
    const dx = (Math.sin(heading + kappa * l) - Math.sin(heading)) / kappa;
    const dy = (-Math.cos(heading + kappa * l) + Math.cos(heading)) / kappa;
    const slope = tau <= 0 ? dirZ : dirZ * (1 - 0.7 * flick) + 0.22 * flick * Math.sin(l * 5 + s * 3);
    return [root[0] + dx, root[1] + dy, root[2] + l * slope - 0.14 * flick * l * l];
  };
  fx.ribbon({
    name: 'strap', dur: tailDur, segments: 26,
    path: tailPath,
    width: (u) => strapW * 0.94 * tailW(u),
    taper: (s) => (s < 0.2 ? 0.42 + 0.58 * (s / 0.2) : 1),
    color: ['secondary', 'secondary', 'primary', 'accent'],
    alpha: tailA, glow: soft ? 0.2 : 0.05,
  });

  // ---- 3. The crack of light across the break: a quick jagged star that bursts and shrinks away.
  fx.shape(snapCrack, {
    name: 'crack', at: tension, dur: 0.24,
    pos: [snapPos[0], snapPos[1], snapPos[2]],
    rot: tangentAngle + fx.rand.range(-0.5, 0.5),
    size: (u) => (R * 0.72 + headSz * 0.85) * keys([0, 0.5], [0.16, 1], [0.7, 1], [1, 0.92])(u),
    color: 'core', color2: 'accent', color3: 'primary',
    glow: soft ? 0.5 : 0.12,
    alpha: keys([0, 0.45], [0.1, 1], [0.58, 0.72], [1, 0]),
    p: {
      reach: keys([0, 0.55], [0.22, 0.9], [1, 0.86]),
      width: keys([0, 0.05], [0.25, 0.11], [0.7, 0.085], [1, 0.015]),
      core: keys([0, 0.12], [0.14, 0.3], [0.7, 0.22], [1, 0.02]),
      jag: 0.24,
    },
  });

  // ---- 4. The locking head before the snap: a flat collar with slot, bevel and pawl, trembling under strain.
  fx.shape(snapHead, {
    name: 'head', dur: tension,
    pos: (u) => {
      const t = u * tension;
      const neck = loopPath(0, clamp01(t / DURATION));
      const e = calm ? 0 : Math.pow(clamp01(u), 3);
      return [
        neck[0] + e * 0.016 * Math.sin(t * 94 + 1.3),
        neck[1] + e * 0.013 * Math.cos(t * 86 + 0.4),
        neck[2],
      ];
    },
    size: [headSz * 0.76, headSz * 0.8],
    rot: (u) => {
      const t = u * tension;
      const e = calm ? 0 : Math.pow(clamp01(u), 3);
      return tangentAngle + e * 0.05 * Math.sin(t * 78);
    },
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { strain: (u) => clamp01(u) },
  });

  // ---- 5. The locking head torn off at the snap: a solid collar tumbling away through space.
  fx.mesh({
    name: 'head', at: tension, dur: 0.86,
    geometry: tieHeadSolid,
    pos: [snapPos[0], -snapPos[2], snapPos[1]],
    size: (u) => headSz * keys([0, 1], [0.66, 1], [0.9, 0.78], [1, 0])(u),
    rot: -0.22 + fx.rand.range(-0.08, 0.08),
    tilt: 0.62,
    speed: burst * 0.68,
    lift: burst * 0.42 + 1.1,
    gravity: 9.5,
    drag: 1.1,
    spin: calm ? 4.5 : 8.5,
    variation: 0,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.62, emissive: 0.16,
    fallback: 'none',
  });

  // ---- 6. Tumbling nylon fragments thrown off the break in every direction, arcing down toward the floor.
  const fragDur = 0.82 + 0.1 * clamp01((burst - 2.6) / 1.6);
  fx.mesh({
    name: 'fragments', geometry: 'shards', at: tension, dur: fragDur,
    count: Math.max(4, Math.round(p.count * fx.intensity)),
    pos: [snapPos[0], -snapPos[2], snapPos[1]],
    radius: 0.08 + headSz * 0.18,
    size: (u) => fragSize * k * keys([0, 0.75], [0.04, 1], [0.55, 1], [0.82, 0.72], [1, 0])(u),
    variation: 0.48,
    speed: burst * 0.9,
    lift: burst * 0.55 + 1.0,
    gravity: FRAG_GRAVITY,
    drag: FRAG_DRAG,
    spin: calm ? 5.5 : 11,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.55, emissive: 0.32,
    fallback: 'none',
  });

  // ---- 7. Tiny plastic filings and ratchet teeth spinning through the volume in 3D.
  fx.field({
    name: 'chips', sprite: 'shard', at: tension, dur: 0.78,
    count: Math.max(4, Math.round(p.chips * fx.intensity)),
    from: { shape: 'disc', r: headSz * 0.4, at: [snapPos[0], snapPos[1]] },
    from3d: { shape: 'sphere', at: [snapPos[0], snapPos[1], snapPos[2]], r: headSz * 0.42 },
    life: [0.28, 0.66],
    speed: [0.9, burst * 1.45],
    gravity: 8.5, drag: 1.6, dragZ: 1.6,
    size: [0.05 * k, 0.095 * k],
    aspect: [1.3, 2.2],
    spin: [-9, 9],
    sizeOver: keys([0, 0.65], [0.12, 1], [0.66, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.62, 0.9], [1, 0]),
    color: ['core', 'secondary', 'accent', 'primary'],
    glow: soft ? 0.55 : 0.15,
  });

  // ---- 8. Brief hot spark streaks flung from the break as the plastic snaps.
  fx.sprites({
    name: 'sparks', sprite: 'spark', at: tension, dur: 0.5,
    count: Math.max(3, Math.round(p.count * 0.65 * fx.intensity)),
    life: [0.18, 0.4],
    from: { shape: 'disc', r: headSz * 0.32, at: [snapPos[0], snapPos[1]] },
    flight: { from3d: { shape: 'sphere', at: [snapPos[0], snapPos[1], snapPos[2]], r: headSz * 0.32 }, tilt: 0.22, dragZ: 1.3 },
    speed: [burst * 1.1, burst * 1.9],
    gravity: 6.5, drag: 3.4,
    size: [0.045 * k, 0.085 * k],
    aspect: [1.8, 3.6],
    sizeOver: keys([0, 1], [0.55, 0.75], [1, 0]),
    alphaOver: keys([0, 0.5], [0.08, 1], [0.6, 0.8], [1, 0]),
    color: ['core', 'accent', 'secondary'],
    glow: soft ? 0.85 : 0.3,
  });

  // ---- 9. Contact marks on the floor: a dusty scuff ring where the loop and fragments land.
  const scuffSize = R * 1.0 + 0.9;
  fx.shape(snapScuff, {
    name: 'dust', space: 'ground', at: tension + 0.52, dur: 0.45,
    pos: [0.18, -0.04],
    size: (u) => scuffSize * keys([0, 0.35], [0.15, 1], [0.8, 1], [1, 1.02])(u),
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0,
    alpha: keys([0, 0.12], [0.16, 0.8], [0.66, 0.62], [1, 0]),
    p: {
      radius: keys([0, 0.26], [0.3, 0.64]),
      breadth: keys([0, 0.1], [0.3, 0.055], [1, 0.02]),
      grit: keys([0, 0.9], [0.5, 0.65], [1, 0.15]),
      turn: 0.4 + fx.rand.range(-0.25, 0.25),
    },
  });

  // ---- 10. Dust puffs kicked off the floor as the pieces land.
  fx.sprites({
    name: 'dust', sprite: 'puff', at: tension + 0.5, dur: 0.44,
    count: Math.max(4, Math.round(p.count * 0.35 * fx.intensity)),
    life: [0.28, 0.42],
    from: { shape: 'disc', r: 0.26, at: [0.18, 0.14] },
    flight: { from3d: { shape: 'sphere', at: [0.18, 0.22, -0.04], r: 0.2 }, tilt: 0.3, dragZ: 2.0 },
    dir: Math.PI / 2, spread: 1.35,
    speed: [0.28, 0.66],
    gravity: 1.8, drag: 2.6,
    size: [0.11 * k, 0.21 * k],
    sizeOver: keys([0, 0.35], [0.16, 0.9], [0.55, 1], [1, 0.35]),
    alphaOver: keys([0, 0], [0.14, 0.85], [0.55, 0.6], [1, 0]),
    rot: [-0.5, 0.5], spin: [-0.9, 0.9],
    color: ['primary', 'secondary', 'accent'],
    glow: soft ? 0.12 : 0,
  });

  // ---- Sound, feel and the marked snap moment.
  fx.sound('tick', { at: Math.max(0.02, tension * 0.5), pitch: 1.7, volume: 0.3 });
  fx.sound('hit', { at: tension, pitch: 1.42, volume: 0.72 });
  fx.sound('pop', { at: tension, pitch: 1.55, volume: 0.5 });
  fx.sound('click', { at: tension + 0.52, pitch: 0.86, volume: 0.26 });
  fx.feel({ at: tension, shake: 0.16, hitstop: 20 });
  fx.signal('snap', tension);
}

export default defineEffect({
  id: 'tech.cable-tie-snap',
  title: 'Cable tie snaps apart',
  category: 'tech',
  use: 'Play at a cinched nylon cable tie when it snaps under strain, breaking its loop apart and scattering fragments.',
  find: {
    en: [
      'cable tie snaps scattering fragments', 'zip tie snaps apart', 'nylon cable tie breaks and flies apart',
      'plastic tie snaps under tension', 'cable tie shatters into fragments', 'over-tightened zip tie breaks',
    ],
    zh: ['扎带崩断碎片飞散', '束线带断裂飞溅', '尼龙扎带拉断', '扎带崩开碎片四散', '拉紧的扎带断裂'],
  },
  events: ['hit.heavy'],
  kind: 'debris',
  objects: ['strap', 'head'],
  source: 'cable-tie-lacing-run/snapped-strap-crack-flash',
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  extentMax: 3.7,
  center: [0.45, 1.05],
  params: {
    radius: { default: 0.86, min: 0.68, max: 1.08, about: 'Radius of the cinched cable-tie loop in world units.' },
    strapWidth: { default: 0.17, min: 0.11, max: 0.24, about: 'Width of the flat nylon strap.' },
    headSize: { default: 0.44, min: 0.3, max: 0.6, about: 'Size of the ratchet locking head.' },
    tension: { default: 0.28, min: 0.18, max: 0.44, about: 'Seconds the tie strains and trembles before it snaps.' },
    count: { default: 22, min: 8, max: 40, about: 'Number of tumbling nylon fragments thrown off by the break.' },
    size: { default: 0.13, min: 0.08, max: 0.2, about: 'Size of each tumbling fragment.' },
    burst: { default: 2.6, min: 1.6, max: 4.2, about: 'Outward launch speed of the fragments and the torn head.' },
    curl: { default: 1, min: 0.4, max: 1.6, about: 'How far the cut strap ends curl away from each other.' },
    chips: { default: 46, min: 12, max: 90, about: 'Number of tiny plastic filings scattered from the break.' },
  },
  variants: {
    micro: {
      about: 'A tiny thin harness tie snaps in a hurry with a tight scatter of specks and little fragments.',
      colors: ['#6fd7ff', '#1a4f7a', '#e8fbff'], speed: 1.22,
      params: { radius: 0.7, strapWidth: 0.12, headSize: 0.32, tension: 0.2, count: 10, size: 0.095, burst: 1.9, curl: 0.6, chips: 18 },
    },
    reinforced: {
      about: 'A thick heavy-duty tie strains long, then throws big chunks and a wide shower of plastic filings.',
      colors: ['#ff9b3a', '#6e2d12', '#ffe27a'], speed: 0.85,
      params: { radius: 1.06, strapWidth: 0.23, headSize: 0.58, tension: 0.4, count: 36, size: 0.19, burst: 3.4, curl: 1.45, chips: 80 },
    },
    cleanSnip: {
      about: 'A pale nylon tie pops cleanly apart with its locking head left off and only fine pale fragments.',
      colors: ['#7fe0c0', '#1f6b58', '#d8fff0'], speed: 1.15,
      params: { radius: 0.82, tension: 0.22, count: 16, size: 0.11, burst: 2.9, curl: 0.75, chips: 34 },
      parts: { head: { off: true } },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
