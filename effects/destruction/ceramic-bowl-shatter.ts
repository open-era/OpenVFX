import { clamp01, defineEffect, ease, fall, ramp, TAU } from '../../core/index.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';

/**
 * A ceramic bowl on the floor trembles, cracks in a flash and bursts into shards. The whole bowl is a turned
 * solid (a revolved ceramic shell), the flying pieces are thick extruded wall shards, and the settled pieces are
 * flat-lying solids on the floor, so the lit 3D floor view has real thickness, contact shadows and a dust ring
 * on the ground. The flat 2D view is the same action projected straight on.
 */

type Solid = { kind: 'custom'; positions: number[]; indices: number[]; normals?: number[] };

/** Closed [radius, height] profile of a footed bowl: outer bottom, foot, belly, rim, then the inner floor. */
const BOWL_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [0.24, 0], [0.29, 0.035], [0.52, 0.17], [0.78, 0.42],
  [0.98, 0.72], [1.045, 0.95], [1.03, 1], [0.99, 0.985],
  [0.94, 0.83], [0.86, 0.61], [0.7, 0.39], [0.47, 0.2], [0.26, 0.105], [0, 0.085],
];

/** Angular outline of one broken bowl-wall shard in [right, up], sharp corners like a snapped ceramic plate. */
const SHARD_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.48, -0.05], [-0.18, -0.2], [0.1, -0.14], [0.42, -0.04], [0.34, 0.14],
  [0.14, 0.28], [-0.1, 0.24], [-0.34, 0.18], [-0.42, 0.06],
];

/** Revolves a closed [radius, height] profile into a smooth solid shell, right/away/up. */
function turnedSolid(profile: readonly (readonly [number, number])[], segments: number): Solid {
  const last = profile.length - 1;
  const edges: [number, number][] = [];
  for (let j = 0; j < last; j += 1) {
    const a = profile[j]!;
    const b = profile[j + 1]!;
    const dr = b[0] - a[0];
    const dh = b[1] - a[1];
    const len = Math.hypot(dr, dh) || 1;
    edges.push([dh / len, -dr / len]);
  }
  const normals2 = profile.map((_, j) => {
    const a = edges[Math.max(0, j - 1)]!;
    const b = edges[Math.min(last - 1, j)]!;
    const nr = a[0] + b[0];
    const nh = a[1] + b[1];
    const len = Math.hypot(nr, nh) || 1;
    return [nr / len, nh / len] as const;
  });
  const positions: number[] = [];
  const normals: number[] = [];
  const start: number[] = [];
  for (let j = 0; j <= last; j += 1) {
    const [r, h] = profile[j]!;
    const [nr, nh] = normals2[j]!;
    start.push(positions.length / 3);
    if (r === 0) {
      positions.push(0, 0, h);
      normals.push(0, 0, nh >= 0 ? 1 : -1);
    } else {
      for (let i = 0; i < segments; i += 1) {
        const t = (i * TAU) / segments;
        const c = Math.cos(t);
        const s = Math.sin(t);
        positions.push(r * c, r * s, h);
        normals.push(nr * c, nr * s, nh);
      }
    }
  }
  const indices: number[] = [];
  for (let j = 0; j < last; j += 1) {
    const r0 = profile[j]![0];
    const r1 = profile[j + 1]![0];
    for (let i = 0; i < segments; i += 1) {
      const k = (i + 1) % segments;
      const a = start[j]! + (r0 === 0 ? 0 : i);
      const b = start[j]! + (r0 === 0 ? 0 : k);
      const c = start[j + 1]! + (r1 === 0 ? 0 : k);
      const d = start[j + 1]! + (r1 === 0 ? 0 : i);
      if (r0 > 0 && r1 > 0) indices.push(a, c, d, a, b, c);
      else if (r0 === 0) indices.push(a, c, d);
      else indices.push(a, b, c);
    }
  }
  return { kind: 'custom', positions, indices, normals };
}

/** A thick broken piece resting on the floor: the shard outline as a low pedestal chunk, top tapered in. */
function chunkSolid(outline: readonly (readonly [number, number])[], height: number, taper: number): Solid {
  const n = outline.length;
  const positions: number[] = [];
  for (const [x, y] of outline) positions.push(x, y, 0);
  for (const [x, y] of outline) positions.push(x * taper, y * taper, height);
  const indices: number[] = [];
  for (let i = 1; i < n - 1; i += 1) {
    indices.push(n, n + i, n + i + 1);
    indices.push(0, i + 1, i);
  }
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    indices.push(i, j, n + j);
    indices.push(i, n + j, n + i);
  }
  return { kind: 'custom', positions, indices };
}

const BOWL_SOLID = turnedSolid(BOWL_PROFILE, 16);
const SHARD_SOLID = { kind: 'extrude' as const, depth: 0.075, outline: SHARD_OUTLINE };
const RUBBLE_SOLID = chunkSolid(SHARD_OUTLINE, 0.36, 0.55);

export default defineEffect({
  id: 'destruction.ceramic-bowl-shatter',
  title: 'Ceramic bowl breaking into shards',
  category: 'destruction',
  use: 'Play on the floor or table where a ceramic bowl sits when a blow cracks it and the bowl bursts into shards.',
  find: {
    en: ['ceramic bowl breaking into shards', 'ceramic bowl shatter', 'pottery bowl smashed', 'bowl breaking into pieces', 'breaking a porcelain bowl'],
    zh: ['陶瓷碗破碎成碎片', '瓷碗摔碎', '陶碗打碎', '碗碎成瓷片'],
  },
  events: ['break.glass', 'hit.heavy'],
  timing: 'once',
  duration: 1.6,
  center: [0, 0.5],
  extent: 1.6,
  extentMax: 2.1,
  kind: 'debris',
  objects: ['bowl'],
  elemental: true,
  params: {
    size: { default: 0.62, min: 0.46, max: 0.86, about: 'Height of the bowl in effect units; its rim width follows.' },
    count: { default: 14, min: 8, max: 22, about: 'Number of large ceramic shards thrown from the bowl.' },
    reach: { default: 1.05, min: 0.65, max: 1.6, about: 'How fast the shards fly outward and how far chips and rubble scatter.' },
    loft: { default: 1.6, min: 1.05, max: 2.2, about: 'Upward kick of the flying shards before they fall.' },
    chips: { default: 240, min: 90, max: 420, about: 'Number of small ceramic chips and splinters sprayed out.' },
    dust: { default: 1, min: 0.4, max: 1.6, about: 'Amount and size of the pale dust cloud.' },
    crackAt: { default: 0.34, min: 0.2, max: 0.55, about: 'Seconds the whole bowl trembles before it bursts.' },
    ringReach: { default: 1.15, min: 0.75, max: 1.7, about: 'How far the floor dust ring spreads.' },
  },
  variants: {
    terracotta: {
      about: 'A heavy earthenware bowl cracks slowly and drops into a few big pieces with a warm dust ring.',
      colors: ['#d9783f', '#7a3424', '#f2c078', '#ffe9c2'],
      params: { size: 0.7, count: 9, reach: 0.78, loft: 1.25, dust: 1.3, ringReach: 1.1, crackAt: 0.44 },
    },
    porcelain: {
      about: 'A tall white porcelain bowl with blue glaze bursts into many fine shards and a cloud of splinters.',
      colors: ['#eef7ff', '#3d6db3', '#1f3f96', '#ffffff'],
      params: { size: 0.78, count: 22, reach: 1.5, loft: 2.05, chips: 400, dust: 0.8, ringReach: 1.45, crackAt: 0.28 },
    },
    lowSlam: {
      about: 'A squat bowl is slammed flat at once, throwing a wide low spray and a heavy ring across the floor.',
      params: { size: 0.5, count: 18, reach: 1.55, loft: 1.1, dust: 1.55, ringReach: 1.66, crackAt: 0.2 },
    },
  },
  build(fx) {
    const { size, count, reach, loft, chips, dust, crackAt, ringReach } = fx.p as Record<
      'size' | 'count' | 'reach' | 'loft' | 'chips' | 'dust' | 'crackAt' | 'ringReach', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const fly = calm ? 0.5 : 1;
    const spinK = calm ? 0.35 : 1;
    const end = fx.duration;
    const height = size;
    const rimR = height * 1.045;
    const turn = fx.rand.next() * TAU;
    const shardSize = height * 0.68;
    const burstAt = crackAt;

    // Floor contact shadow under the bowl; after the burst it holds the lighter shadow of the settled rubble.
    fx.shape(disc, {
      name: 'shadow', space: 'ground', dur: end, pos: [0, 0],
      size: [rimR * 1.3, rimR * 0.62],
      color: 'secondary', color2: 'secondary', glow: 0,
      alpha: u => {
        const t = u * end;
        const rest = t < burstAt ? 1 : Math.max(0, 1 - (t - burstAt) / Math.max(0.2, end - burstAt));
        return (0.26 + 0.1 * rest) * rest;
      },
      p: { hole: -0.1, radius: 0.84, bloom: 0.4 },
    });

    // Pale dust ring racing outward over the floor as the bowl opens.
    fx.shape(ring, {
      name: 'ring', space: 'ground', at: burstAt + 0.02, dur: 0.62,
      pos: [0, 0], size: [ringReach * 1.05 * k, ringReach * 0.5 * k],
      color: 'accent', color2: 'secondary', glow: 0.3,
      alpha: fall(0.1, ease.out),
      p: { radius: ramp(0.2, 0.94, ease.outCubic), width: ramp(0.3, 0.05, ease.out), bloom: 0.7 },
    });

    // The crack flash right at the bowl's middle as the wall gives way.
    fx.shape(burst, {
      name: 'flash', at: burstAt - 0.02, dur: 0.16,
      pos: [0, height * 0.58], rot: turn,
      size: ramp(height * 0.7, height * 1.12, ease.outCubic),
      color: 'core', color2: 'primary', glow: 0.85,
      alpha: fall(0.05, ease.out),
      p: { spikes: 9, sharp: 2.1, inner: 0.16, jitter: 0.5 },
    });

    // The whole ceramic bowl: one turned solid sitting on the floor, trembling then eroding away at the burst.
    fx.mesh({
      name: 'bowl', geometry: BOWL_SOLID, dur: burstAt + 0.1, pos: [0, 0, 0],
      rot: u => turn + 0.05 * Math.sin(u * Math.PI * 6) * (1 - u),
      tilt: u => 0.02 * Math.sin(u * Math.PI * 9) * (1 - u),
      size: u => height * (1 + 0.025 * Math.sin(u * Math.PI * 7) * (1 - u)),
      erode: u => clamp01((u - 0.7) / 0.22),
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.5, emissive: 0.16, fallback: 'none',
    });

    // Thick ceramic wall shards thrown radially in every direction, arcing up and falling back to the floor.
    fx.mesh({
      name: 'shards', geometry: SHARD_SOLID, at: burstAt, dur: 0.8,
      pos: [0, 0, height * 0.46], radius: rimR * 0.62,
      count: Math.max(4, Math.round(count * fx.intensity)),
      rot: turn, speed: reach * 1.35 * fly, lift: loft, gravity: 8.5, drag: 1.1,
      spin: 7.5 * spinK, variation: 0.14,
      size: u => shardSize * (u < 0.76 ? 1 : Math.max(0, 1 - (u - 0.76) / 0.24) ** 2),
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.45, emissive: 0.12, fallback: 'none',
    });

    // Small splinters and ceramic chips sprayed up and out from the bowl wall through space.
    fx.field({
      name: 'chips', at: burstAt, sprite: 'shard',
      count: Math.max(20, Math.round(chips * fx.intensity)),
      life: [0.3, 0.58],
      from3d: { shape: 'cone', at: [0, height * 0.28, 0], r: rimR * 0.86, h: height * 0.55 },
      speed: [reach * 0.5 * fly, reach * 1.6 * fly],
      gravity: 6.5, drag: 1.4,
      size: [height * 0.04, height * 0.11], aspect: [1.2, 2.1],
      spin: [-11 * spinK, 11 * spinK],
      sizeOver: fall(0.4, ease.in), alphaOver: fall(0.55),
      color: ['accent', 'primary', 'core', 'secondary'], glow: 0.26,
    });

    // Pale dust puffs billowing up around the burst.
    fx.field({
      name: 'dust', at: burstAt + 0.01, sprite: 'puff',
      count: Math.max(6, Math.round(18 * dust * fx.intensity)),
      life: [0.45, 0.86],
      from3d: { shape: 'cone', at: [0, height * 0.12, 0], r: rimR * 0.95, h: height * 0.45 },
      speed: [0.24 * fly, 0.85 * fly], gravity: 0.35, drag: 2.4,
      size: [rimR * 0.14 * dust, rimR * 0.32 * dust],
      sizeOver: ramp(0.6, 1.2, ease.outCubic), alphaOver: fall(0.2, ease.out),
      color: ['primary', 'secondary'], glow: 0.14,
      flow: { strength: 0.16, z: 0.08, scale: 0.6 },
    });

    // Flat-lying ceramic pieces skidding out over the floor and settling, then shrinking away at the end.
    const rubbleAt = burstAt + 0.5;
    const rubbleDur = Math.max(0.32, end - rubbleAt);
    fx.mesh({
      name: 'rubble', geometry: RUBBLE_SOLID, at: rubbleAt, dur: rubbleDur,
      pos: [0, 0, 0.03],
      count: Math.max(4, Math.round(count * 0.8 * fx.intensity)),
      rot: turn + 0.5,
      radius: u => rimR * 0.34 + reach * 0.72 * fly * ease.outCubic(u),
      speed: 0, lift: 0, gravity: 0, spin: 0.35 * spinK,
      variation: 0.75,
      size: u => {
        const grow = u < 0.1 ? ease.outCubic(u / 0.1) : 1;
        const leave = u < 0.84 ? 1 : Math.max(0, 1 - (u - 0.84) / 0.16);
        return shardSize * 0.66 * grow * leave;
      },
      color: 'accent', color2: 'primary', color3: 'secondary',
      rim: 0.38, emissive: 0.06, fallback: 'none',
    });

    fx.feel({ at: burstAt, shake: calm ? 0.04 : 0.16, zoom: calm ? 0 : 0.05 });
    fx.sound('hit', { at: burstAt, pitch: 1.08, volume: 0.62 });
    fx.sound('pop', { at: burstAt + 0.02, pitch: 1.62, volume: 0.34 });
    fx.sound('hit', { at: rubbleAt + 0.12, pitch: 0.72, volume: 0.22 });
    fx.signal('burst', burstAt);
  },
});
