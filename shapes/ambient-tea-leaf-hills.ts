import type { Vec2 } from '../core/index.ts';

/** Local solid coordinates are right, away, up. All geometry here is immutable and shared. */

/**
 * A slim round lacquer tea tray: flat board with a low bevelled lip, standing on the floor.
 * Local radius reaches 1 and the top sits near height 0.13, so `size` reads as the tray radius.
 */
export const traySolid = {
  kind: 'lathe' as const,
  profile: [
    [0.0, 0.0],
    [0.84, 0.0],
    [0.93, 0.03],
    [0.98, 0.09],
    [1.0, 0.15],
    [0.95, 0.192],
    [0.6, 0.205],
    [0.0, 0.212],
  ] as readonly Vec2[],
  segments: 28,
};

/** Lobed rings of a tiny heap of tea leaves: base radius near 1, soft rounded summit at about 0.86. */
const HILL_SEGS = 12;
const HILL_RINGS: readonly (readonly [number, number])[] = [
  [1.0, 0.0],
  [0.88, 0.12],
  [0.72, 0.27],
  [0.54, 0.43],
  [0.35, 0.6],
  [0.17, 0.75],
];
const HILL_TOP = 0.86;

function shapeHill(): { positions: number[]; indices: number[]; normals: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j < HILL_RINGS.length; j += 1) {
    const [r, h] = HILL_RINGS[j]!;
    for (let i = 0; i < HILL_SEGS; i += 1) {
      const t = (i / HILL_SEGS) * Math.PI * 2;
      // A lumpy outline shared by every ring, with only a faint drift, so the heap reads as a soft mound.
      const lobe = 1 + 0.055 * Math.cos(3 * t + 0.8) + 0.03 * Math.cos(5 * t + 2.2) + 0.016 * Math.cos(4 * t + j * 1.3);
      const rr = r * lobe;
      const hh = h * (1 + 0.03 * Math.cos(2 * t + 1.1 + j * 0.4));
      positions.push(rr * Math.cos(t), rr * Math.sin(t), hh);
    }
  }
  const apex = positions.length / 3;
  positions.push(0.014, 0.006, HILL_TOP);
  for (let j = 0; j < HILL_RINGS.length - 1; j += 1) {
    for (let i = 0; i < HILL_SEGS; i += 1) {
      const a = j * HILL_SEGS + i;
      const b = j * HILL_SEGS + ((i + 1) % HILL_SEGS);
      const c = (j + 1) * HILL_SEGS + i;
      const d = (j + 1) * HILL_SEGS + ((i + 1) % HILL_SEGS);
      indices.push(a, b, d, a, d, c);
    }
  }
  const topRing = (HILL_RINGS.length - 1) * HILL_SEGS;
  for (let i = 0; i < HILL_SEGS; i += 1) {
    indices.push(topRing + i, topRing + ((i + 1) % HILL_SEGS), apex);
  }
  // Smooth vertex normals: average the outward face normals shared by each vertex.
  const normals = new Array<number>(positions.length).fill(0);
  for (let i = 0; i < indices.length; i += 3) {
    const ia = indices[i]! * 3, ib = indices[i + 1]! * 3, ic = indices[i + 2]! * 3;
    const ux = positions[ib]! - positions[ia]!, uy = positions[ib + 1]! - positions[ia + 1]!, uz = positions[ib + 2]! - positions[ia + 2]!;
    const vx = positions[ic]! - positions[ia]!, vy = positions[ic + 1]! - positions[ia + 1]!, vz = positions[ic + 2]! - positions[ia + 2]!;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const base of [ia, ib, ic]) {
      normals[base] = normals[base]! + nx;
      normals[base + 1] = normals[base + 1]! + ny;
      normals[base + 2] = normals[base + 2]! + nz;
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const len = Math.hypot(normals[i]!, normals[i + 1]!, normals[i + 2]!) || 1;
    normals[i] = normals[i]! / len;
    normals[i + 1] = normals[i + 1]! / len;
    normals[i + 2] = normals[i + 2]! / len;
  }
  return { positions, indices, normals };
}

const HILL = shapeHill();

/** One tiny lumpy hill of tea leaves, standing on its base at height 0. */
export const hillSolid = {
  kind: 'custom' as const,
  positions: HILL.positions,
  indices: HILL.indices,
  normals: HILL.normals,
};
