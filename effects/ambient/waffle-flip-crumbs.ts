import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { wafflePrint } from '../../shapes/waffle-flip-crumbs.ts';

type Params = 'flight' | 'height' | 'width' | 'turns' | 'twist' | 'crumbs' | 'crumbSize' | 'scatter' | 'chunks';

interface MeshData { positions: number[]; indices: number[]; }

/** Extrude a flat simple polygon (counterclockwise in right/away) between two heights. */
function addPrism(g: MeshData, poly: readonly (readonly [number, number])[], z0: number, z1: number): void {
  const base = g.positions.length / 3;
  const n = poly.length;
  for (const [x, y] of poly) g.positions.push(x, y, z0);
  for (const [x, y] of poly) g.positions.push(x, y, z1);
  for (let i = 1; i < n - 1; i++) g.indices.push(base + n, base + n + i, base + n + i + 1);
  for (let i = 1; i < n - 1; i++) g.indices.push(base, base + i + 1, base + i);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const a0 = base + i, b0 = base + j, a1 = base + n + i, b1 = base + n + j;
    g.indices.push(a0, b0, b1, a0, b1, a1);
  }
}

function addBox(g: MeshData, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void {
  addPrism(g, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1);
}

/** A square grid waffle, centred on its own middle, 2 units across in right and away, 0.26 thick in up. */
function buildWaffle(): MeshData {
  const g: MeshData = { positions: [], indices: [] };
  const rim = 0.12;
  const inner = 1 - rim;
  // Beveled slab: underside, body and top lip stacked so the edge catches light on both faces.
  addBox(g, -0.94, 0.94, -0.94, 0.94, -0.16, -0.12);
  addBox(g, -1, 1, -1, 1, -0.12, 0.03);
  addBox(g, -0.96, 0.96, -0.96, 0.96, 0.03, 0.06);
  // Raised border frame.
  addBox(g, -1, 1, inner, 1, 0.05, 0.16);
  addBox(g, -1, 1, -1, -inner, 0.05, 0.16);
  addBox(g, -1, -inner, -inner, inner, 0.05, 0.16);
  addBox(g, inner, 1, -inner, inner, 0.05, 0.16);
  // Criss-cross grid ridges, sunk a little into the frame and the slab.
  const ridges = 4;
  const half = 0.06;
  const span = inner * 1.06;
  for (let i = 0; i < ridges; i++) {
    const c = -inner + ((i + 1) * 2 * inner) / (ridges + 1);
    addBox(g, c - half, c + half, -span, span, 0.05, 0.15);
    addBox(g, -span, span, c - half, c + half, 0.05, 0.15);
  }
  return g;
}

/** A small broken-off crumb: an irregular five-sided nugget. */
function buildCrumb(): MeshData {
  const g: MeshData = { positions: [], indices: [] };
  addPrism(g, [[-0.9, -0.65], [0.75, -0.85], [1.0, 0.25], [0.2, 0.9], [-0.75, 0.6]], -0.45, 0.45);
  return g;
}

const custom = (data: MeshData) => ({ kind: 'custom' as const, positions: data.positions, indices: data.indices });
const WAFFLE = custom(buildWaffle());
const CRUMB = custom(buildCrumb());

const D = 2.3;
const GRAV = 7.5;

function sequence(calm: boolean) {
  return function build(fx: Fx<Params>): void {
    const { flight, height, width, turns, twist, crumbs, crumbSize, scatter, chunks } = fx.p as Record<Params, number>;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const T = flight;
    const H = height * (calm ? 0.55 : 1);
    const restH = 0.16 * width;
    // One ballistic toss that peaks at H halfway and comes back to its rest height exactly at T.
    const lift = (4 * H) / T;
    const grav = (8 * H) / (T * T);
    const finalTurns = Math.max(0.5, Math.round(turns * 2) / 2);
    const finalTilt = TAU * finalTurns;
    const phase = fx.rand.range(0, TAU);
    const twistTurns = twist * (calm ? 0.3 : 1);
    const finalRot = phase + TAU * twistTurns;
    const flightAt = (t: number): number => restH + lift * t - 0.5 * grav * t * t;
    const settleDur = D - T;

    // ---- 1. The waffle itself: a solid grid waffle tossed up from the floor and flipped over in the air.
    fx.mesh({
      name: 'waffle', geometry: WAFFLE, dur: T, pos: [0, 0, restH],
      size: width, lift, gravity: grav, drag: 0, count: 1, variation: 0,
      rot: (u) => phase + TAU * twistTurns * ease.inOut(clamp01(u)),
      tilt: (u) => finalTilt * ease.inOut(clamp01(u)),
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.8, emissive: 0.24,
      fallback: 'none',
    });
    // It settles flat on the floor with a small squash, then crumbles away leaving nothing behind.
    const settleSize = (u: number): number => {
      const dip = 1 - 0.09 * Math.sin(Math.PI * clamp01(u / 0.2));
      const gone = 1 - ease.smooth(clamp01((u - 0.56) / 0.38));
      return width * dip * gone;
    };
    fx.mesh({
      name: 'waffle', geometry: WAFFLE, at: T, dur: settleDur, pos: [0, 0, restH],
      size: settleSize, rot: finalRot, tilt: finalTilt, count: 1, variation: 0,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.8, emissive: 0.24,
      fallback: 'none',
    });

    // ---- 2. Fine crumbs shed through the toss: a 3D cloud in space that falls under gravity and wind.
    const crumbCount = Math.max(4, Math.round(crumbs * k));
    const crumbSpeed = 2.5 * scatter * (calm ? 0.55 : 1);
    const columnMid = restH + H * 0.55;
    fx.field({
      name: 'crumbs', sprite: 'shard', count: crumbCount, emit: T * 0.85,
      life: [0.5, 0.92],
      from3d: { shape: 'box', at: [0, columnMid, 0], w: 1.5 * width, h: H * 0.92, d: 0.85 * width },
      from: { shape: 'box', w: 1.5 * width, h: H * 0.92, at: [0, columnMid] },
      dir: Math.PI / 2, spread: 2.6, tilt: 0.35,
      speed: [0.45 * crumbSpeed, crumbSpeed],
      gravity: 7.2, drag: 0.9, gravityZ: 0, dragZ: 0.9,
      size: [crumbSize * 0.55, crumbSize], aspect: [1.0, 1.6], spin: [-9, 9],
      sizeOver: keys([0, 0.4], [0.12, 1], [0.78, 0.85], [1, 0]),
      alphaOver: flat ? 1 : keys([0, 0.15], [0.1, 1], [1, 0]),
      color: ['accent', 'primary', 'secondary', 'core'],
      glow: flat ? 0 : 0.55,
    });

    // ---- 3. Solid crumb pieces that break away at takeoff and at the top of the flip, then land on the floor.
    const restZ = Math.max(0.02, crumbSize * 0.35);
    const burstAt = (tb: number, share: number): void => {
      const hb = flightAt(tb);
      const count = Math.max(2, Math.round(chunks * share * k * 0.5));
      const liftC = (1.2 + 0.45 * scatter) * (calm ? 0.6 : 1);
      const speedC = 1.7 * scatter * (calm ? 0.6 : 1);
      const tFall = (liftC + Math.sqrt(liftC * liftC + 2 * GRAV * Math.max(0, hb - restZ))) / GRAV;
      const durB = Math.min(tFall, D - tb - 0.02);
      fx.mesh({
        name: 'crumbs', geometry: CRUMB, at: tb, dur: durB, count,
        pos: [0, 0, hb], radius: 0.3 * width,
        speed: speedC, lift: liftC, gravity: GRAV * (calm ? 0.75 : 1), drag: 0.35,
        spin: calm ? 3 : 7.5, variation: 0.6,
        size: (u) => crumbSize * 1.35 * (1 - ease.smooth(clamp01((u - 0.82) / 0.18))),
        color: 'primary', color2: 'secondary', color3: 'core', rim: 0.4, emissive: 0.2,
        fallback: 'none',
      });
    };
    burstAt(0.1 * T, 1);
    burstAt(0.5 * T, 1);

    // ---- 4. Crumb pieces that come to rest on the floor and skitter outward as the waffle lands.
    const groundCount = Math.max(3, Math.round(chunks * 0.8 * k));
    fx.mesh({
      name: 'crumbs', geometry: CRUMB, at: T * 0.78, dur: D - T * 0.78, count: groundCount,
      pos: [0, 0, restZ],
      radius: (u) => 0.24 + (1.45 * scatter + 0.3 * width) * ease.outCubic(clamp01(u / 0.45)),
      spin: 0, variation: 0.75,
      size: (u) => crumbSize * 0.9 * (1 - ease.smooth(clamp01((u - 0.72) / 0.26))),
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.35, emissive: 0.12,
      fallback: 'none',
    });

    // ---- 5. Waffle imprint and landing ring on the floor: the only contact marks, lying flat in the world.
    const printAlpha = (u: number): number => {
      const t = u * D;
      const open = ease.outCubic(clamp01(t / 0.12));
      const pulse = t >= T ? 0.3 * Math.exp(-(t - T) * 7) : 0;
      const gone = 1 - ease.smooth(clamp01((t - (D - 0.42)) / 0.38));
      return Math.min(1, 0.62 * open * gone + pulse * gone);
    };
    fx.shape(wafflePrint, {
      name: 'floor', space: 'ground', dur: D, size: (u) => 1.15 * width * (0.86 + 0.14 * ease.outCubic(clamp01(u * D / 0.25))),
      rot: (u) => finalRot * ease.smooth(clamp01((u * D) / T)),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.45, alpha: printAlpha,
      p: { radius: 0.84, cells: 5, ridge: 0.16, bloom: 1 },
    });
    fx.shape(ring, {
      name: 'floor', space: 'ground', at: T, dur: 0.62, size: 1.55 * width + 0.6,
      color: 'accent', color2: 'core', glow: 0.6, alpha: fade(0.12, 0.55),
      p: { radius: ramp(0.5, 0.86, ease.outCubic), width: ramp(0.18, 0.02, ease.out), bloom: 0.65 },
    });

    // ---- 6. Golden glints shed along the toss, in the same spatial column as the crumbs.
    const glintCount = Math.max(2, Math.round(crumbs * 0.22 * k));
    fx.field({
      name: 'glints', sprite: 'flare', count: glintCount, emit: T * 0.85,
      life: [0.3, 0.6],
      from3d: { shape: 'box', at: [0, columnMid, 0], w: 1.3 * width, h: H * 0.92, d: 0.8 * width },
      from: { shape: 'box', w: 1.3 * width, h: H * 0.92, at: [0, columnMid] },
      dir: Math.PI / 2, spread: 2.8, tilt: 0.4,
      speed: [0.3 * scatter, 1.2 * scatter], gravity: 2.2, drag: 1.4, gravityZ: 0, dragZ: 1.4,
      size: [0.05, 0.1], sizeOver: keys([0, 0.5], [0.15, 1], [0.7, 0.8], [1, 0]),
      alphaOver: flat ? 1 : keys([0, 0.12], [0.1, 1], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: flat ? 0 : 0.9,
    });

    fx.sound('whoosh', { at: 0, volume: 0.45, pitch: 1.1 });
    fx.sound('sparkle', { at: T * 0.5, volume: 0.3, pitch: 1.15 });
    fx.sound('pop', { at: T, volume: 0.5, pitch: 1.05 });
  };
}

export default defineEffect({
  id: 'ambient.waffle-flip-crumbs',
  title: 'Waffle flip and crumbs',
  category: 'ambient',
  use: 'Play at a kitchen or café spot when a golden grid waffle is tossed up, flips in the air and rains crumbs onto the floor.',
  find: {
    en: ['waffle flips and scatters crumbs', 'flipping waffle with crumbs', 'waffle toss', 'grid waffle flip', 'waffle crumbs scatter'],
    zh: ['华夫饼翻面撒屑', '翻转华夫饼', '华夫饼掉渣', '抛华夫饼'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: D,
  extent: 3,
  extentMax: 4.2,
  center: [0, 1.4],
  kind: 'debris',
  objects: ['waffle'],
  params: {
    flight: { default: 1.15, min: 0.85, max: 1.5, about: 'Seconds the waffle spends in the air before it lands.' },
    height: { default: 1.7, min: 0.9, max: 2.5, about: 'How high the waffle is tossed, in units.' },
    width: { default: 0.86, min: 0.55, max: 1.12, about: 'Half-width of the waffle, in units.' },
    turns: { default: 1, min: 0.5, max: 2, about: 'How many flips the waffle makes; it lands flat on the nearest half turn.' },
    twist: { default: 0.35, min: 0, max: 0.8, about: 'Yaw turns the waffle makes while airborne; 0 keeps it straight.' },
    crumbs: { default: 54, min: 16, max: 90, about: 'How many fine crumbs fly off the waffle.' },
    crumbSize: { default: 0.06, min: 0.035, max: 0.095, about: 'Half-size of the largest flying crumb.' },
    scatter: { default: 1, min: 0.55, max: 1.7, about: 'How far and fast the crumbs scatter.' },
    chunks: { default: 10, min: 4, max: 18, about: 'How many solid crumb pieces break off and land on the floor.' },
  },
  variants: {
    halfFlip: {
      about: 'A short low toss that flips half a turn and lands upside down with a tight crumb scatter.',
      params: { turns: 0.5, height: 1.15, flight: 0.95, twist: 0.15, scatter: 0.7, crumbs: 30, chunks: 6 },
    },
    doubleFlip: {
      about: 'A high wide toss with two full flips and crumbs thrown far across the floor.',
      params: { turns: 2, height: 2.4, flight: 1.45, twist: 0.7, scatter: 1.6, crumbs: 84, chunks: 16, crumbSize: 0.08 },
    },
    crumbShower: {
      about: 'A modest toss that sheds a dense shower of tiny crumbs and many landing pieces.',
      params: { crumbs: 90, crumbSize: 0.038, chunks: 18, scatter: 1.25, height: 1.4, turns: 1, twist: 0.5 },
    },
    quickToss: {
      about: 'A quick small flip of a small waffle with only a few crumbs.',
      params: { flight: 0.85, height: 1.05, width: 0.62, crumbs: 16, crumbSize: 0.04, chunks: 4, scatter: 0.6, turns: 0.5 },
    },
  },
  build: sequence(false),
  reduced: sequence(true),
});
