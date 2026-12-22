import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { bentBark, bentLeaves, tornSoil } from '../../shapes/tree-bent-by-rope.ts';

/** Whole play in seconds: the tree stands, the rope snaps taut and bows it, holds strained, then eases back. */
const D = 2.9;

type Params = 'span' | 'height' | 'girth' | 'gauge' | 'pull' | 'strain' | 'hold' | 'leaves' | 'dust';

/** Tapered anchor stake with a waist the rope knots around and a flared head; local units before `size`. */
const ANCHOR_POST: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [
    [-0.10, 0], [0.10, 0], [0.09, 0.12], [0.045, 0.58], [0.085, 0.68], [0.085, 0.80],
    [0.0, 0.84], [-0.085, 0.80], [-0.085, 0.68], [-0.045, 0.58], [-0.09, 0.12],
  ],
  depth: 0.16,
  bevel: 0.018,
};

interface Clump { x: number; y: number; z: number; r: number; ph: number }

function compose(fx: Fx<Params>, calm: boolean): void {
  const { span, height, girth, gauge, pull, strain, hold, leaves, dust } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;

  // ---- Timeline: rope snaps taut, tree bows, holds strained, then springs back and settles.
  const T0 = 0.16;
  const bendEnd = T0 + strain;
  const releaseAt = bendEnd + hold;
  const relDur = 0.72;
  const fadeStart = D - 0.38;
  const phase = fx.rand.range(0, TAU);
  const lean = fx.rand.range(-0.045, 0.045);
  const soilPhase = fx.rand.range(0, TAU);

  const tautAt = (t: number): number => {
    if (t <= 0.07) return 0;
    const snap = ease.outCubic(clamp01((t - 0.07) / 0.2));
    if (t <= releaseAt) return snap;
    return snap * (1 - ease.smooth(clamp01((t - releaseAt) / 0.5)));
  };
  const bendAt = (t: number): number => {
    let v: number;
    if (t <= T0) v = 0;
    else if (t <= bendEnd) v = ease.outCubic(clamp01((t - T0) / strain));
    else if (t <= releaseAt) v = 1;
    else {
      const s = clamp01((t - releaseAt) / relDur);
      v = 1 - ease.smooth(clamp01(s / 0.72));
      if (!calm) v -= 0.13 * Math.sin(Math.PI * clamp01((s - 0.38) / 0.62));
    }
    if (!calm) {
      const env = t < T0 ? 0 : t <= releaseAt ? clamp01((t - T0) / strain) : Math.exp(-(t - releaseAt) * 5.5);
      v += 0.032 * env * Math.sin(TAU * 7.5 * t + phase);
    }
    return v;
  };
  const endScale = (t: number): number => 1 - ease.smooth(clamp01((t - fadeStart) / 0.30));
  const treeK = (t: number): number => ease.outCubic(clamp01(t / 0.07)) * endScale(t);

  // ---- Tree dimensions in world units (the trunk quad is ASPECT 1.30 wide; shader draws in its own p space).
  const HS = height;
  const SY = 1.12 * HS * k;
  const SX = 1.34 * SY;
  const baseY = 0.955 * SY;
  const hAt = (y: number): number => clamp01(y / (SY * 1.8));
  const bendShift = (y: number, t: number): number => {
    const h = hAt(y);
    return (-0.46 * bendAt(t) * pull * Math.pow(h, 1.6) - lean * h) * SY;
  };

  // ---- 1. Bending trunk and limbs, rooted at the origin.
  fx.shape(bentBark, {
    name: 'tree', dur: D,
    pos: (u): Vec3 => [0, baseY * treeK(u * D), 0],
    size: [(u): number => SX * treeK(u * D), (u): number => SY * treeK(u * D)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { bend: (u) => bendAt(u * D) * pull, lean, girth, phase },
  });

  // ---- 2. Crown clumps at distinct depths so the foliage has volume; each rides the bent trunk height.
  const clumpBase = [
    { x: 0.02, y: 2.06, z: -0.34, r: 0.76 },
    { x: -0.46, y: 1.80, z: -0.10, r: 0.60 },
    { x: 0.50, y: 1.86, z: 0.10, r: 0.63 },
    { x: 0.07, y: 1.74, z: 0.32, r: 0.68 },
    { x: -0.05, y: 2.34, z: 0.02, r: 0.54 },
  ];
  const clumps: Clump[] = clumpBase.map((c) => ({
    x: c.x + fx.rand.range(-0.045, 0.045),
    y: c.y + fx.rand.range(-0.045, 0.045),
    z: c.z + fx.rand.range(-0.04, 0.04),
    r: c.r * fx.rand.range(0.94, 1.06),
    ph: fx.rand.range(0, TAU),
  }));
  for (const c of clumps) {
    fx.shape(bentLeaves, {
      name: 'tree', dur: D,
      pos: (u): Vec3 => {
        const t = u * D;
        const tk = treeK(t);
        const yFull = c.y * HS * k;
        const drop = 0.075 * SY * bendAt(t) * pull * Math.min(1, Math.pow(hAt(yFull), 0.8));
        const xFull = c.x * k + bendShift(yFull, t);
        return [xFull * tk, (yFull - drop) * tk, c.z * k * tk];
      },
      size: (u): number => c.r * k * treeK(u * D),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.12 : 0,
      p: { bend: (u) => bendAt(u * D) * pull, phase: c.ph },
    });
  }

  // ---- 3. Torn soil and root cracks lying on the ground under the trunk.
  const sweepAt = (t: number): number => ease.outCubic(clamp01((t - 0.10) / 0.78));
  const scuffR = 1.20 * k;
  fx.shape(tornSoil, {
    name: 'scuff', space: 'ground', dur: D,
    pos: [-0.06 * k, 0],
    size: (u): number => {
      const t = u * D;
      const sweep = sweepAt(t);
      return scuffR * (0.50 + 0.50 * sweep) * treeK(t);
    },
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.05 : 0,
    p: { sweep: (u) => sweepAt(u * D), drag: (u) => 0.05 * bendAt(u * D) * pull, phase: soilPhase },
  });

  // ---- 4. Anchor stake (solid), leaning toward the tree as the rope strains.
  const tiltAt = (t: number): number => {
    const taut = tautAt(t);
    const hum = calm ? 0 : 0.015 * taut * Math.sin(TAU * 7.1 * t + phase * 3) * (t <= releaseAt ? 1 : Math.exp(-(t - releaseAt) * 4));
    return 0.105 * taut + hum;
  };
  fx.mesh({
    name: 'anchor', geometry: ANCHOR_POST,
    size: (u): number => k * treeK(u * D),
    pos: [-span * k, 0, 0],
    tilt: (u): number => tiltAt(u * D),
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.55, emissive: 0.12, variation: 0, fallback: 'none',
  });

  // ---- 5. Scuffed ground ring at the anchor stake's foot.
  const ringGrow = (t: number): number => ease.outCubic(clamp01((t - 0.07) / 0.32));
  fx.shape(ring, {
    name: 'scuff', space: 'ground', dur: D,
    pos: [-span * k, 0],
    size: (u): number => {
      const t = u * D;
      return (0.38 + 0.10 * tautAt(t)) * k * ringGrow(t) * treeK(t);
    },
    color: 'secondary', color2: 'primary', glow: soft ? 0.15 : 0,
    p: { radius: 0.68, width: 0.14, bloom: soft ? 0.3 : 0 },
  });

  // ---- 6. The taut rope, its slack sag and tension shudder, drawn in space with a braided strand.
  const phi0 = 2.30;
  const phi1 = 4.10;
  const sMain = 0.93;
  const collarFull = (t: number): Vec3 => {
    const pb = bendAt(t) * pull;
    const h = 0.935 / 1.8;
    const yFull = (0.935 - 0.06 * Math.min(1.2, pb)) * SY;
    const xFull = (-0.46 * pb * Math.pow(h, 1.6) - lean * h) * SY;
    const tk = treeK(t);
    return [xFull * tk, yFull * tk, 0];
  };
  const collarWrap = (t: number): number => {
    const tk = treeK(t);
    const h = 0.935 / 1.8;
    const trunkR = girth * (0.135 - 0.078 * h + 0.23 * Math.exp(-h * 15)) * SY * tk;
    return trunkR + gauge * k * tk * 0.52;
  };
  const ropeAt = (s: number, t: number): Vec3 => {
    const tk = treeK(t);
    const C = collarFull(t);
    const R = collarWrap(t);
    const taut = tautAt(t);
    if (s <= sMain) {
      const w = s / sMain;
      const cx = C[0] + R * Math.cos(phi0);
      const cy = C[1] + 0.014 * SY * tk * Math.sin(phi0);
      const cz = R * Math.sin(phi0);
      const tilt = tiltAt(t);
      const ax = -span * k + 0.60 * k * tk * Math.sin(tilt);
      const ay = 0.60 * k * tk * Math.cos(tilt);
      const az = 0.015 * k * tk;
      let x = ax + (cx - ax) * w;
      let y = ay + (cy - ay) * w;
      let z = az + (cz - az) * w;
      const slack = (1 - taut) * 0.24 * SY * tk;
      y -= slack * 4 * w * (1 - w);
      z += (1 - taut) * 0.16 * k * tk * 4 * w * (1 - w);
      const dx = cx - ax;
      const dy = cy - ay;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const sinceSnap = Math.max(0, t - 0.27);
      const env = taut * (0.070 * Math.exp(-sinceSnap * 2.8) + 0.020)
        + (t > releaseAt && !calm ? 0.050 * Math.exp(-(t - releaseAt) * 4.5) : 0);
      const vib = (calm ? 0.18 : 1) * env * k * tk;
      const bow = Math.sin(Math.PI * w);
      const wave = Math.sin(TAU * 8.5 * t - 4.6 * w + phase * 5)
        + 0.35 * Math.sin(TAU * 14.0 * t - 8.5 * w + phase * 11);
      x += nx * vib * bow * wave;
      y += ny * vib * bow * wave;
      z += vib * bow * 0.55 * Math.sin(TAU * 6.5 * t - 3.4 * w + phase * 7);
      return [x, y, z];
    }
    const w = clamp01((s - sMain) / (1 - sMain));
    const phi = phi0 + (phi1 - phi0) * w;
    return [
      C[0] + R * Math.cos(phi),
      C[1] + 0.014 * SY * tk * Math.sin(phi) - 0.02 * SY * tk * w,
      R * Math.sin(phi),
    ];
  };
  const turns = Math.max(4, Math.round((span * k + 0.9) / (gauge * k * 2.0)));
  const strandAt = (s: number, t: number): Vec3 => {
    const c = ropeAt(s, t);
    const e = 0.004;
    const a = ropeAt(Math.max(0, s - e), t);
    const b = ropeAt(Math.min(1, s + e), t);
    let tx = b[0] - a[0];
    let ty = b[1] - a[1];
    let tz = b[2] - a[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;
    let x1 = -ty;
    let y1 = tx;
    const l1 = Math.hypot(x1, y1) || 1;
    x1 /= l1; y1 /= l1;
    let x2 = -tz * y1;
    let y2 = tz * x1;
    let z2 = tx * y1 - ty * x1;
    const l2 = Math.hypot(x2, y2, z2) || 1;
    x2 /= l2; y2 /= l2; z2 /= l2;
    const phi = TAU * turns * s + phase * 3;
    const amp = 0.32 * gauge * k * treeK(t);
    const sn = Math.sin(phi);
    const cs = Math.cos(phi);
    return [
      c[0] + (x1 * sn + x2 * cs) * amp,
      c[1] + (y1 * sn + y2 * cs) * amp,
      c[2] + z2 * cs * amp,
    ];
  };
  const ropeW = (u: number): number => {
    const t = u * D;
    return gauge * k * treeK(t);
  };
  const bandTail = (u: number): number => ease.smooth(clamp01((u * D - (D - 0.42)) / 0.30));
  fx.ribbon({
    name: 'rope', dur: D, segments: 72,
    path: (s, u): Vec3 => ropeAt(s, u * D),
    width: ropeW, tail: bandTail,
    taper: (s: number): number => {
      const knotA = (s - 0.02) / 0.025;
      const knotC = (s - 0.94) / 0.025;
      return 0.86 + 0.30 * Math.exp(-knotA * knotA) + 0.28 * Math.exp(-knotC * knotC);
    },
    color: ['secondary', 'primary', 'accent'], glow: soft ? 0.25 : 0,
  });
  fx.ribbon({
    name: 'rope', dur: D, segments: 96,
    path: (s, u): Vec3 => strandAt(s, u * D),
    width: (u): number => ropeW(u) * 0.34, tail: bandTail,
    taper: (s: number): number => 0.42 + 0.58 * Math.pow(Math.abs(Math.cos(Math.PI * turns * s)), 0.7),
    color: 'core', glow: soft ? 0.3 : 0,
  });

  // ---- 7. Leaves shaken loose from the bowed crown, tumbling in 3D.
  const leafX = 0.02 * k - 0.46 * pull * SY * Math.pow(hAt(1.86 * HS * k), 1.6) * 0.95;
  const leafY = 1.86 * HS * k;
  fx.field({
    name: 'leaves', sprite: 'shard', dur: D,
    count: Math.max(1, Math.round(leaves * fx.intensity)),
    at: Math.max(0.2, bendEnd - 0.14), emit: 0.50,
    life: [0.74, 1.10],
    from3d: { shape: 'box', at: [leafX, leafY, 0], w: 1.20 * k, h: 0.50 * k, d: 0.72 * k },
    dir: -Math.PI / 2, spread: 1.75, speed: [0.2 * k, 1.1 * k],
    gravity: 2.9 * k, drag: 1.65,
    flow: { strength: 0.42 * k, scale: 0.55 * k, scroll: 1.7, z: 0.22 },
    size: [0.075 * k, 0.13 * k], aspect: [1.3, 1.8],
    spin: [-7, 7],
    sizeOver: (u): number => 0.78 + 0.36 * Math.sin(Math.PI * Math.pow(u, 0.7)) * (1 - 0.15 * u),
    alpha: 1,
    alphaOver: (u): number => Math.min(1, u / 0.07) * Math.pow(1 - u, 1.4),
    color: ['core', 'primary', 'accent'], glow: soft ? 0.3 : 0,
  });

  // ---- 8. Dust kicked up around the roots and at the anchor stake.
  fx.field({
    name: 'dust', sprite: 'puff', dur: D,
    count: Math.max(1, Math.round(dust * fx.intensity)), at: 0.11, emit: 0.55,
    life: [0.55, 0.95],
    from3d: { shape: 'box', at: [-0.18 * k, 0.07 * k, 0], w: 1.25 * k, h: 0.10 * k, d: 0.55 * k },
    dir: Math.PI / 2, spread: 2.5, speed: [0.06 * k, 0.34 * k],
    gravity: -0.30 * k, drag: 1.9,
    flow: { strength: 0.18 * k, scale: 0.6 * k, scroll: 1.2, z: 0.12 },
    size: [0.13 * k, 0.26 * k],
    sizeOver: (u): number => 0.55 + 0.78 * Math.pow(u, 0.62),
    alpha: 0.95,
    alphaOver: (u): number => Math.min(1, u / 0.12) * Math.pow(1 - u, 1.5),
    color: ['primary', 'secondary', 'accent'], glow: soft ? 0.05 : 0,
  });
  fx.field({
    name: 'dust', sprite: 'puff', dur: D,
    count: Math.max(1, Math.round(dust * 0.42 * fx.intensity)), at: 0.12, emit: 0.4,
    life: [0.48, 0.85],
    from3d: { shape: 'box', at: [-span * k + 0.10 * k, 0.06 * k, 0], w: 0.45 * k, h: 0.08 * k, d: 0.36 * k },
    dir: 0.35, spread: 2.2, speed: [0.04 * k, 0.24 * k],
    gravity: -0.24 * k, drag: 2.0,
    flow: { strength: 0.14 * k, scale: 0.5 * k, scroll: 1.1, z: 0.10 },
    size: [0.10 * k, 0.20 * k],
    sizeOver: (u): number => 0.55 + 0.75 * Math.pow(u, 0.62),
    alpha: 0.9,
    alphaOver: (u): number => Math.min(1, u / 0.12) * Math.pow(1 - u, 1.5),
    color: ['primary', 'secondary', 'accent'], glow: soft ? 0.05 : 0,
  });

  // ---- Sounds and feel: rope draws tight, fibres strain, tree springs back.
  fx.sound('charge', { at: 0.09, pitch: 0.78, volume: 0.24 });
  fx.sound('hiss', { at: 0.30, pitch: 1.12, volume: 0.16 });
  fx.sound('whoosh', { at: releaseAt, pitch: 0.86, volume: 0.22 });
  fx.sound('wind', { at: releaseAt + 0.04, pitch: 0.8, volume: 0.18 });
  fx.feel({ at: 0.26, shake: 0.22 });
}

export default defineEffect({
  id: 'nature.tree-bent-by-rope',
  category: 'nature',
  title: 'Tree bends under rope tension',
  use: 'Place at a tree’s roots when a taut haul rope snaps tight and pulls the trunk sideways, bowing the crown and shaking leaves loose.',
  find: {
    en: [
      'tree bends under rope tension', 'taut rope pulling tree sideways', 'rope bending a tree trunk',
      'strained tree creaking under rope', 'tree bows under rope pull', 'rope pulled taut against tree',
    ],
    zh: ['绳索拉弯树木', '绳子拉紧树干弯曲', '树被绳索拉向一侧', '紧绷的绳子拉弯树'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: D,
  center: [-0.55, 1.35],
  extent: 2.6,
  extentMax: 3.0,
  kind: 'cord',
  objects: ['tree', 'anchor'],
  params: {
    span: { default: 2.0, min: 1.5, max: 2.45, about: 'Distance from the tree’s roots to the anchor stake at the end of the rope.' },
    height: { default: 1.0, min: 0.82, max: 1.22, about: 'Height of the tree; the crown and rope collar rise with it.' },
    girth: { default: 1.08, min: 0.72, max: 1.35, about: 'Thickness of the trunk, limbs and root flare.' },
    gauge: { default: 0.17, min: 0.10, max: 0.26, about: 'Width of the haul rope.' },
    pull: { default: 1.1, min: 0.5, max: 1.5, about: 'How far the rope bends the trunk and crown sideways.' },
    strain: { default: 0.62, min: 0.32, max: 0.85, about: 'Seconds the rope takes to draw taut and bend the tree.' },
    hold: { default: 0.85, min: 0.3, max: 1.0, about: 'Seconds the bent tree stays strained before the rope eases.' },
    leaves: { default: 24, min: 6, max: 34, about: 'Leaves shaken loose from the crown.' },
    dust: { default: 13, min: 4, max: 20, about: 'Dust puffs kicked up at the roots and the stake.' },
  },
  variants: {
    gale: {
      about: 'A long thin rope snaps tight in a heartbeat and drags the tree far over, shaking loose a storm of leaves.',
      colors: ['#8fe36b', '#2f6a3a', '#ffe37a', '#fbfff0'],
      params: { span: 2.35, height: 1.16, girth: 0.82, gauge: 0.11, pull: 1.48, strain: 0.36, hold: 0.42, leaves: 33, dust: 16 },
    },
    heavy: {
      about: 'A thick haul rope strains a stout, short tree with deep roots and only a few heavy leaves; pick for a slow winch pull.',
      colors: ['#c98d4a', '#4a2d17', '#ffd27a', '#fff1cf'],
      params: { span: 1.72, height: 0.86, girth: 1.33, gauge: 0.25, pull: 0.75, strain: 0.8, hold: 0.96, leaves: 7, dust: 9 },
    },
    mini: {
      about: 'A small sapling gets a quick sharp tug, a handful of leaves and a short scuff; pick for a light or distant tree.',
      scale: 0.6,
      colors: ['#ff8fc9', '#7b2e5c', '#ffe6a3', '#fff5fb'],
      params: { height: 0.84, pull: 0.85, strain: 0.34, hold: 0.32, leaves: 8, dust: 6 },
    },
    slowSettle: {
      about: 'The rope draws taut slowly, holds a shivering bent tree for a long moment, then lets it spring back with a light leaf fall.',
      colors: ['#7ad8ff', '#2c4f8a', '#d8f6ff', '#ffffff'],
      params: { strain: 0.84, hold: 1.0, pull: 1.2, leaves: 24, dust: 14 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
