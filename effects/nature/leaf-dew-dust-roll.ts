import { clamp01, defineEffect, fade, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { dewBead, dewContact, leafBlade } from '../../shapes/nature-leaf-dew-dust-roll.ts';

// One play, in seconds: the bead rests, rolls across the leaf (rollTime), slips off the tip, then everything
// dissolves in the last FADE_TIME seconds so the stepped themes have nothing left on their last drawing.
const DUR = 2.8;
const T_REST = 0.16;
const FADE_TIME = 0.36;
const END_GAP = 0.06;
const BEAD_R = 0.62; // bead radius as a fraction of its quad, matched by the dewBead shader
const GRAV = 7.0; // pull on the bead once it slips off the leaf tip

type Params = 'leafLength' | 'leafWidth' | 'dropSize' | 'dustCount' | 'grainSize' | 'rollTime' | 'trailWidth' | 'gather';

// Grain states in the dust simulation.
const REST = 0;
const WAIT_COLLECT = 1;
const WAIT_PUSH = 2;
const PULL = 3;
const AIR = 4;
const RIDGE = 5;
const GONE = 6;

interface Grain {
  x: number; y: number; z: number;
  ox: number; oy: number; oz: number;
  vx: number; vy: number; vz: number;
  r: number; size: number;
  role: Role;
  mode: number;
  age: number;
  seed: number;
  side: number;
}

function sm(t: number): number {
  const s = clamp01(t);
  return s * s * (3 - 2 * s);
}

/** Half-width profile of the leaf along its length, -1 at the stem end to 1 at the tip, peaking at 1. */
function leafProfile(x: number): number {
  const t = clamp01((x + 1) / 2);
  return Math.pow(Math.max(Math.sin(Math.PI * t), 0.0001), 0.8) * (1 - 0.18 * t) * 1.1;
}

/** The leaf as a solid plate in ground-local units (right, away, up): folded midrib with smooth normals and a rim. */
function leafSolid(
  halfLen: number, halfW: number, top: (x: number, y: number) => number,
): { kind: 'custom'; positions: number[]; indices: number[]; normals: number[] } {
  const NX = 18;
  const NY = 6;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const hwAt = (i: number): number => Math.max(0.025, halfW * leafProfile(-1 + (2 * i) / NX));
  const xAt = (i: number): number => -halfLen + (2 * halfLen * i) / NX;
  const H = 0.004;
  const topNormal = (x: number, y: number): [number, number, number] => {
    const dx = (top(x + H, y) - top(x - H, y)) / (2 * H);
    const dy = (top(x, y + H) - top(x, y - H)) / (2 * H);
    const l = Math.hypot(dx, dy, 1);
    return [-dx / l, -dy / l, 1 / l];
  };
  // top surface with smooth normals
  for (let i = 0; i <= NX; i++) {
    const x = xAt(i);
    const hw = hwAt(i);
    for (let j = 0; j <= NY; j++) {
      const y = -hw + (2 * hw * j) / NY;
      positions.push(x, y, top(x, y));
      normals.push(...topNormal(x, y));
    }
  }
  const id = (i: number, j: number): number => i * (NY + 1) + j;
  for (let i = 0; i < NX; i++) {
    for (let j = 0; j < NY; j++) {
      const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1);
      indices.push(a, b, c, a, c, d);
    }
  }
  // rim ring, counterclockwise seen from above
  const ring: number[] = [];
  for (let i = 0; i <= NX; i++) ring.push(id(i, 0));
  for (let j = 1; j <= NY; j++) ring.push(id(NX, j));
  for (let i = NX - 1; i >= 0; i--) ring.push(id(i, NY));
  for (let j = NY - 1; j >= 1; j--) ring.push(id(0, j));
  const L = ring.length;
  const xyOf = (vi: number): [number, number] => [positions[vi * 3]!, positions[vi * 3 + 1]!];
  const segOut = (k: number): [number, number] => {
    const [x0, y0] = xyOf(ring[k]!);
    const [x1, y1] = xyOf(ring[(k + 1) % L]!);
    const dx = x1 - x0, dy = y1 - y0;
    const l = Math.hypot(dx, dy) || 1;
    return [dy / l, -dx / l];
  };
  const rimBase = positions.length / 3;
  for (let k = 0; k < L; k++) {
    const vi = ring[k]!;
    const x = positions[vi * 3]!, y = positions[vi * 3 + 1]!, z = positions[vi * 3 + 2]!;
    const a = segOut((k + L - 1) % L), b = segOut(k);
    const nx = a[0] + b[0], ny = a[1] + b[1];
    const l = Math.hypot(nx, ny) || 1;
    positions.push(x, y, z);
    normals.push(nx / l, ny / l, 0);
    positions.push(x, y, 0.006);
    normals.push(nx / l, ny / l, 0);
  }
  for (let k = 0; k < L; k++) {
    const t0 = rimBase + 2 * k, b0 = t0 + 1;
    const t1 = rimBase + 2 * ((k + 1) % L), b1 = t1 + 1;
    indices.push(t0, b0, b1, t0, b1, t1);
  }
  return { kind: 'custom', positions, indices, normals };
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { leafLength, leafWidth, dropSize, dustCount, grainSize, rollTime, trailWidth, gather } = fx.p;
  const halfLen = leafLength / 2;
  const halfW = leafWidth;
  const S_leaf = halfLen * 1.1;
  const xStart = -0.6 * halfLen;
  const xEnd = 0.8 * halfLen;
  const rollEnd = T_REST + rollTime;
  const fadeStart = DUR - END_GAP - FADE_TIME;
  const fadeEnd = DUR - END_GAP;
  const trailHalf = Math.min(trailWidth / 2, halfW * 0.62);
  const vanish = (t: number): number => sm(clamp01((t - fadeStart) / FADE_TIME));

  // Seeded shape of the roll path across the leaf, so different seeds sweep different swathes.
  const arc = fx.rand.range(0.16, 0.32) * fx.rand.sign();
  const drift = fx.rand.range(-0.07, 0.07);
  const trackY = (p: number): number => halfW * (arc * Math.sin(Math.PI * p) + drift);
  const leafHalfAt = (x: number): number => Math.max(0.025, halfW * leafProfile(x / halfLen));
  const leafTop = (x: number, y: number): number => {
    const t = clamp01((x / halfLen + 1) / 2);
    const arch = 0.05 * Math.pow(Math.max(Math.sin(Math.PI * t), 0.0001), 0.85);
    const hw = leafHalfAt(x);
    const yn = clamp01(Math.abs(y) / hw);
    const fold = 0.05 * (1 - Math.pow(yn, 1.4));
    return 0.012 + arch + fold;
  };
  const rollP = (t: number): number => sm(clamp01((t - T_REST) / rollTime));

  interface Bead { x: number; y: number; z: number; surface: number; r: number; roll: number; mud: number; size: number; alpha: number; }
  const beadAt = (t: number): Bead => {
    const p = rollP(t);
    const r = dropSize * (1 + 0.24 * gather * p);
    const tf = Math.max(0, t - rollEnd);
    const creep = 0.08 * halfLen * sm(clamp01(tf / 0.22));
    const x = xStart + (xEnd - xStart) * p + creep;
    const y = trackY(p);
    const surface = leafTop(x, y);
    const fallT = Math.max(0, tf - 0.06);
    const drop = 0.5 * GRAV * fallT * fallT;
    const z = Math.max(r * 0.62, surface + r - drop);
    const van = vanish(t);
    const shrink = sm(clamp01((van - 0.4) / 0.6));
    const alpha = 1 - sm(clamp01((van - 0.55) / 0.45));
    return {
      x, y, z, surface, r,
      roll: ((x - xStart) / Math.max(0.06, dropSize)) * 2.6,
      mud: gather * p,
      size: (r / BEAD_R) * (1 - shrink),
      alpha,
    };
  };
  const contactZ = (b: Bead, t: number): number => {
    const fallT = Math.max(0, t - rollEnd - 0.06);
    return 0.014 + Math.max(0, b.surface + 0.006 - 0.012) * (1 - sm(clamp01(fallT / 0.35)));
  };

  // ---- 1. The leaf: a real folded leaf plate lying on the floor (object). Flat hosts draw the leaf blade shape.
  fx.mesh({
    name: 'leaf',
    geometry: leafSolid(halfLen, halfW, leafTop),
    size: 1, count: 1, variation: 0, pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.45, emissive: 0.1,
    erode: u => vanish(u * DUR),
    fallback: {
      shape: leafBlade,
      spec: {
        space: 'ground', pos: [0, 0, 0], size: S_leaf,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06,
        p: { ratio: halfW / halfLen, vein: 1, wear: u => vanish(u * DUR) },
      },
    },
  });

  // ---- 2. The cleaned wet trail the bead leaves behind, laid on the leaf along its roll track.
  fx.ribbon({
    name: 'trail',
    space: 'ground',
    path: (s) => {
      const x = xStart + (xEnd - xStart) * s;
      const y = trackY(s);
      return [x, y, leafTop(x, y) + 0.008];
    },
    head: u => Math.max(0.0001, rollP(u * DUR)),
    tail: 0,
    width: (u) => {
      const t = u * DUR;
      return trailWidth * sm(clamp01((t - T_REST) / 0.14)) * (1 - vanish(t));
    },
    taper: s => 0.3 + 0.7 * sm(clamp01(s / 0.22)),
    color: ['secondary', 'accent', 'core'],
    alpha: u => 1 - vanish(u * DUR),
    glow: 0.25,
    segments: 24,
  });

  // ---- 3. The rolling dew bead and its contact mark on the leaf surface.
  fx.shape(dewContact, {
    name: 'droplet',
    space: 'ground',
    facing: 'floor',
    pos: (u) => {
      const t = u * DUR;
      const b = beadAt(t);
      return [b.x, b.y, contactZ(b, t)];
    },
    size: (u) => {
      const t = u * DUR;
      const b = beadAt(t);
      return b.r * 1.55 * (1 - sm(clamp01((vanish(t) - 0.38) / 0.62)));
    },
    color: 'secondary', color2: 'accent', color3: 'core',
    alpha: (u) => {
      const van = vanish(u * DUR);
      return 1 - sm(clamp01((van - 0.6) / 0.4));
    },
    glow: 0.08,
    p: { wet: 0.65 },
  });
  fx.shape(dewBead, {
    name: 'droplet',
    space: 'ground',
    facing: 'camera',
    pos: (u) => {
      const b = beadAt(u * DUR);
      return [b.x, b.y, b.z];
    },
    size: u => beadAt(u * DUR).size,
    color: 'core', color2: 'secondary', color3: 'accent',
    alpha: u => beadAt(u * DUR).alpha,
    glow: 0.38,
    p: { roll: u => beadAt(u * DUR).roll, mud: u => beadAt(u * DUR).mud, gleam: 1 },
  });

  // ---- 4. Dust grains resting on the leaf: the bead sweeps the middle ones into itself and pushes the edge ones
  //         into two little ridges beside the clean trail.
  fx.sim<Grain[]>({
    name: 'dust',
    space: 'ground',
    init: (rng) => {
      const n = Math.max(6, Math.round(dustCount * fx.intensity * (calm ? 0.72 : 1)));
      const grains: Grain[] = [];
      for (let i = 0; i < n; i++) {
        const gx = xStart + (xEnd * 0.97 - xStart) * rng.next();
        const pAt = clamp01((gx - xStart) / (xEnd - xStart));
        const ty = trackY(pAt);
        const hw = leafHalfAt(gx) * 0.88;
        const gy = (rng.next() * 2 - 1) * hw;
        const lat = gy - ty;
        const absLat = Math.abs(lat);
        const r = grainSize * (0.72 + 0.56 * rng.next());
        const pick = rng.next();
        const role: Role = pick < 0.55 ? 'accent' : pick < 0.8 ? 'primary' : pick < 0.93 ? 'core' : 'secondary';
        let mode = REST;
        if (absLat <= trailHalf * 0.94 && rng.next() < gather * 0.94) mode = WAIT_COLLECT;
        else if (absLat <= trailHalf + 0.22) mode = WAIT_PUSH;
        const z = leafTop(gx, gy) + r * 0.55;
        grains.push({
          x: gx, y: gy, z, ox: gx, oy: gy, oz: z,
          vx: 0, vy: 0, vz: 0,
          r, size: r, role, mode, age: 0,
          seed: rng.next(),
          side: lat < 0 ? -1 : 1,
        });
      }
      return grains;
    },
    step: (grains, dt, t, rng, io) => {
      const rolling = t >= T_REST && t <= rollEnd;
      const b0 = beadAt(Math.min(t, rollEnd));
      const front = b0.x + b0.r * 0.9;
      for (const g of grains) {
        if (g.mode === WAIT_COLLECT || g.mode === WAIT_PUSH) {
          if (rolling && front >= g.x && Math.abs(b0.y - g.y) <= trailHalf + 0.28) {
            if (g.mode === WAIT_COLLECT) {
              g.mode = PULL;
              g.age = 0;
              g.ox = g.x; g.oy = g.y; g.oz = g.z;
            } else {
              g.mode = AIR;
              g.age = 0;
              const hop = calm ? 0.55 : 1;
              g.vx = (rng.next() * 2 - 1) * 0.12;
              g.vy = g.side * (0.55 + 0.45 * rng.next()) * hop;
              g.vz = (0.3 + 0.35 * rng.next()) * hop;
            }
          }
        } else if (g.mode === PULL) {
          g.age += dt;
          const b = beadAt(t);
          const k = clamp01(g.age / 0.24);
          const s = k * k * (3 - 2 * k);
          const ang = g.seed * TAU + k * (calm ? 2.4 : 6.4);
          const rad = (1 - s) * 0.2;
          g.x = g.ox + (b.x - g.ox) * s + Math.cos(ang) * rad;
          g.y = g.oy + (b.y - g.oy) * s + Math.sin(ang) * rad;
          g.z = g.oz + (b.z - g.oz) * s + Math.sin(ang * 1.3) * rad * 0.6;
          if (k >= 1) g.mode = GONE;
        } else if (g.mode === AIR) {
          g.age += dt;
          g.vz -= 3.4 * io.gravity * dt;
          g.vx += io.wind * dt;
          g.x += g.vx * dt;
          g.y += g.vy * dt;
          g.z += g.vz * dt;
          const hw = leafHalfAt(g.x) * 0.94;
          g.y = Math.max(-hw, Math.min(hw, g.y));
          g.x = Math.max(xStart - 0.08 * halfLen, Math.min(xEnd + 0.12 * halfLen, g.x));
          const surf = leafTop(g.x, g.y) + g.r * 0.55;
          if (g.z <= surf) {
            g.z = surf;
            g.mode = RIDGE;
            g.vx = 0; g.vy = 0; g.vz = 0;
          }
        }
      }
    },
    draw: (grains, pen, t) => {
      const fadeOut = 1 - vanish(t);
      for (const g of grains) {
        if (g.mode !== GONE) {
          let a = fadeOut;
          let sz = g.size;
          if (g.mode === PULL) {
            const k = clamp01(g.age / 0.24);
            sz *= 1 - 0.6 * k;
            a *= 1 - sm(clamp01((k - 0.55) / 0.45));
          }
          if (a > 0.01 && sz > 0.001) {
            pen.mark({ x: g.x, y: g.y, z: g.z, size: sz, sprite: 'mote', color: g.role, alpha: a, glow: 0.14 });
          }
        }
      }
    },
  });

  // ---- 5. Fine dust motes kicked up around the roll track, hanging in the air over the leaf.
  fx.field({
    name: 'puffs',
    at: T_REST,
    dur: rollTime + 0.58,
    emit: rollTime,
    sprite: 'mote',
    count: Math.max(4, Math.round(dustCount * 0.85 * fx.intensity * (calm ? 0.45 : 1))),
    life: [0.28, 0.5],
    from3d: {
      shape: 'box',
      w: (xEnd - xStart) * 0.92,
      h: 0.1,
      d: Math.max(trailWidth * 1.7, 0.26),
      at: [(xStart + xEnd) / 2, 0.12, 0],
    },
    speed: calm ? [0.05, 0.22] : [0.12, 0.6],
    gravity: 0.9,
    drag: 2.4,
    size: [grainSize * 0.55, grainSize * 1.15],
    sizeOver: u => 1 - 0.5 * u,
    color: ['accent', 'primary', 'core'],
    alphaOver: fade(0.06, 0.38),
    glow: 0.16,
  });

  fx.sound('drip', { at: T_REST, volume: 0.13 });
  fx.sound('splash', { at: rollEnd + 0.1, volume: 0.08 });
}

export default defineEffect({
  id: 'nature.leaf-dew-dust-roll',
  title: 'Rolling dew gathers leaf dust',
  category: 'nature',
  use: 'Place centred on a dusty leaf when a dewdrop rolls across it, gathering the dust and leaving a clean wet trail behind.',
  find: {
    en: [
      'rolling droplet collects leaf dust', 'dew rolls across a leaf picking up dust', 'dewdrop sweeps dust off a leaf',
      'rolling dew cleans leaf dust', 'droplet rolls over dusty leaf',
    ],
    zh: ['露珠滚过叶片收集灰尘', '水珠滚过叶子带走叶尘', '露水滚过叶片留下干净水痕', '滚动水珠收集叶面尘埃', '叶片上的露珠滚过灰尘'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DUR,
  extent: 1.5,
  extentMax: 2.0,
  kind: 'drops',
  objects: ['leaf'],
  elemental: true,
  params: {
    leafLength: { default: 2.3, min: 1.6, max: 3.0, about: 'Full length of the leaf from stem to pointed tip.' },
    leafWidth: { default: 0.56, min: 0.36, max: 0.8, about: 'Half-width of the leaf at its widest point.' },
    dropSize: { default: 0.16, min: 0.1, max: 0.22, about: 'Radius of the rolling dew bead before it gathers dust.' },
    dustCount: { default: 80, min: 20, max: 160, about: 'Number of dust grains resting on the leaf and motes in the air.' },
    grainSize: { default: 0.035, min: 0.02, max: 0.055, about: 'Size of each dust grain and of the motes it kicks up.' },
    rollTime: { default: 1.5, min: 0.9, max: 1.9, about: 'Seconds the bead takes to roll across the leaf.' },
    trailWidth: { default: 0.34, min: 0.18, max: 0.5, about: 'Width of the clean wet swath the bead leaves behind.' },
    gather: { default: 0.85, min: 0, max: 1, about: 'Share of dust the bead takes in; 0 leaves it clean and pushes every grain aside.' },
  },
  variants: {
    morningDew: {
      about: 'A large clear bead rolls slowly along a broad green leaf, picking up only a few bright grains.',
      colors: ['#5fae4b', '#2c6e33', '#ffd25e', '#f6ffe0'],
      params: { leafLength: 2.6, leafWidth: 0.62, dropSize: 0.19, dustCount: 46, grainSize: 0.028, rollTime: 1.8, trailWidth: 0.36, gather: 0.9 },
      speed: 0.9,
    },
    dustyLeaf: {
      about: 'A small quick bead sweeps a dry dusty leaf, leaving two ridges of pushed grains.',
      colors: ['#b07a3c', '#5e3d22', '#e9d9a6', '#fff5d8'],
      params: { leafLength: 1.9, leafWidth: 0.5, dropSize: 0.12, dustCount: 150, grainSize: 0.04, rollTime: 1.0, trailWidth: 0.28, gather: 0.55 },
      speed: 1.1,
    },
    cleanSweep: {
      about: 'A wide heavy bead clears a broad swath of a big leaf with almost no spray.',
      params: { leafLength: 2.8, leafWidth: 0.72, dropSize: 0.2, dustCount: 70, grainSize: 0.03, rollTime: 1.3, trailWidth: 0.48, gather: 0.95 },
      speed: 0.95,
    },
    heavyRaindrop: {
      about: 'A heavy fast drop thunders across a small leaf in a cloud of kicked-up dust.',
      params: { leafLength: 1.8, leafWidth: 0.46, dropSize: 0.22, dustCount: 130, grainSize: 0.05, rollTime: 0.9, trailWidth: 0.3, gather: 0.8 },
      speed: 1.15,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
