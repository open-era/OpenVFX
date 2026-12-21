// Solid geometry for the backlit wall: a carved wall slab whose chamfered tiles are joined by thin webs at
// their mid-height, and raised geometric plaques proud of its front face. Coordinates are in spacing units
// (one unit is the distance between neighbouring tile centres), local [right, away, up]. The wall stands in
// front of the depth origin: its front face sits at WALL_FRONT * spacing toward the viewer, and each plaque
// protrudes PLAQUE_DEPTH further. All descriptors are immutable and cached by their dimensions.

type Pt = readonly [number, number];
interface ExtrudeSolid { readonly kind: 'extrude'; readonly outline: readonly Pt[]; readonly depth: number; readonly bevel: number }
interface CustomSolid { readonly kind: 'custom'; readonly positions: readonly number[]; readonly indices: readonly number[] }

/** Tile half-width, half-height and corner chamfer in spacing units, matching backlitWallSequence's GLSL. */
const TILE_HW = 0.4875;
const TILE_HH = 0.66;
const TILE_CUT = 0.095;
/** Wall slab thickness and its centre depth behind the floor origin, in spacing units. */
export const WALL_DEPTH = 0.2;
export const WALL_AWAY = 0.2;
/** Plaque thickness and the local away positions of its front and back faces (negative = toward the viewer). */
export const PLAQUE_DEPTH = 0.075;
const PLAQUE_FRONT = -(WALL_DEPTH / 2 + PLAQUE_DEPTH);
const PLAQUE_BACK = -WALL_DEPTH / 2;
/** Front face of the wall and of the raised plaques in spacing units (negative = toward the viewer). */
export const WALL_FRONT = -(WALL_AWAY - WALL_DEPTH / 2);
export const PLAQUE_FACE = -(WALL_AWAY - WALL_DEPTH / 2 - PLAQUE_DEPTH);
const WALL_BEVEL = 0;
const PLAQUE_BEVEL = 0.016;
const WEB_HALF = 0.06;

function liftFor(lane: number, mid: number, arch: number): number {
  return mid > 0.5 ? arch * (1 - 2 * Math.pow(Math.abs(lane / mid), 2)) : 0;
}

/** Octagon vertices in local (right, up) coordinates, order: bottom-left, bottom-right, right-bottom, ... */
function octagon(cx: number, cz: number): Pt[] {
  return [
    [cx - TILE_HW + TILE_CUT, cz - TILE_HH],
    [cx + TILE_HW - TILE_CUT, cz - TILE_HH],
    [cx + TILE_HW, cz - TILE_HH + TILE_CUT],
    [cx + TILE_HW, cz + TILE_HH - TILE_CUT],
    [cx + TILE_HW - TILE_CUT, cz + TILE_HH],
    [cx - TILE_HW + TILE_CUT, cz + TILE_HH],
    [cx - TILE_HW, cz + TILE_HH - TILE_CUT],
    [cx - TILE_HW, cz - TILE_HH + TILE_CUT],
  ];
}

const wallCache = new Map<string, ExtrudeSolid>();
/** The whole wall as one concave extruded slab: a row of chamfered tiles joined at mid-height by small webs. */
export function wallSolid(count: number, arch: number): ExtrudeSolid {
  const key = `${count}|${arch}`;
  const hit = wallCache.get(key);
  if (hit) return hit;
  const mid = (count - 1) * 0.5;
  const tiles: Pt[][] = [];
  const centres: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const lane = i - mid;
    const cz = liftFor(lane, mid, arch) * 0.5;
    centres.push(cz);
    tiles.push(octagon(lane, cz));
  }
  const pts: Pt[] = [];
  const push = (p: Pt): void => {
    const last = pts[pts.length - 1];
    if (!last || Math.abs(last[0] - p[0]) > 1e-9 || Math.abs(last[1] - p[1]) > 1e-9) pts.push(p);
  };
  // Bottom pass, left to right: each tile's lower outline and the underside of each bridge.
  const first = tiles[0]!;
  push(first[0]!); push(first[1]!); push(first[2]!);
  for (let i = 0; i < count - 1; i += 1) {
    const a = tiles[i]!;
    const b = tiles[i + 1]!;
    const zmid = (centres[i]! + centres[i + 1]!) * 0.5;
    const zb = zmid - WEB_HALF;
    push([a[2]![0], zb]);
    push([b[7]![0], zb]);
    push(b[7]!); push(b[0]!); push(b[1]!); push(b[2]!);
  }
  // Top pass, right to left: each tile's upper outline and the tops of the bridges.
  const lastTile = tiles[count - 1]!;
  push(lastTile[3]!); push(lastTile[4]!); push(lastTile[5]!); push(lastTile[6]!);
  for (let i = count - 1; i >= 1; i -= 1) {
    const b = tiles[i]!;
    const a = tiles[i - 1]!;
    const zmid = (centres[i]! + centres[i - 1]!) * 0.5;
    const zt = zmid + WEB_HALF;
    push([b[6]![0], zt]);
    push([a[3]![0], zt]);
    push(a[3]!); push(a[4]!); push(a[5]!); push(a[6]!);
  }
  push(first[7]!);
  // Drop any repeated point where the loop closes.
  const solid: ExtrudeSolid = { kind: 'extrude', outline: pts, depth: WALL_DEPTH, bevel: WALL_BEVEL };
  wallCache.set(key, solid);
  return solid;
}

/** Outline of one plaque form in local (right, up) coordinates, matching backlitWallSequence's GLSL forms. */
function plaqueOutline(form: number, radius: number): Pt[] {
  const r = radius;
  if (form === 0) {
    const R = r * 1.23;
    return [[R, 0], [0, R], [-R, 0], [0, -R]];
  }
  if (form === 1) {
    const q = r * 0.63;
    const w = q * 1.7320508075688772;
    return [[-w, -q], [w, -q], [0, 2 * q]];
  }
  if (form === 2) {
    const v = r * 0.5773502691896258;
    return [[r, v], [0, 2 * v], [-r, v], [-r, -v], [0, -2 * v], [r, -v]];
  }
  if (form === 3) {
    const h = r * 0.89;
    return [[h, h], [-h, h], [-h, -h], [h, -h]];
  }
  const n = 18;
  const pts: Pt[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

function inwardInset(pts: Pt[], centroid: [number, number], bevel: number): Pt[] {
  let rIn = Infinity;
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i]!, b = pts[(i + 1) % pts.length]!;
    const ex = b[0] - a[0], ez = b[1] - a[1];
    const len = Math.hypot(ex, ez);
    if (len >= 1e-9) {
      const d = Math.abs(ex * (centroid[1] - a[1]) - ez * (centroid[0] - a[0])) / len;
      if (d < rIn) rIn = d;
    }
  }
  const f = Math.max(0.25, 1 - bevel / Math.max(1e-4, rIn));
  return pts.map(([x, z]) => [centroid[0] + (x - centroid[0]) * f, centroid[1] + (z - centroid[1]) * f]);
}

const plaqueCache = new Map<string, CustomSolid>();
/**
 * One raised plaque as a convex beveled solid in local spacing coordinates, placed at its lane's x and rise.
 * Its front face is proud of the wall front; its back face sits flush on the wall face (both negative away).
 */
export function plaqueSolid(index: number, count: number, offset: number, radius: number, arch: number): CustomSolid {
  const key = `${index}|${count}|${offset}|${radius}|${arch}`;
  const hit = plaqueCache.get(key);
  if (hit) return hit;
  const mid = (count - 1) * 0.5;
  const lane = index - mid;
  const lift = liftFor(lane, mid, arch) * 0.5;
  const form = ((index + offset) % 5 + 5) % 5;
  const base = plaqueOutline(form, radius * 0.5).map(([x, z]): Pt => [x + lane, z + lift]);
  const cx = base.reduce((sum, p) => sum + p[0], 0) / base.length;
  const cz = base.reduce((sum, p) => sum + p[1], 0) / base.length;
  const rings: { y: number; pts: Pt[] }[] = [];
  const inset = inwardInset(base, [cx, cz], PLAQUE_BEVEL);
  rings.push({ y: PLAQUE_FRONT, pts: inset });
  rings.push({ y: PLAQUE_FRONT + PLAQUE_BEVEL, pts: base });
  rings.push({ y: PLAQUE_BACK, pts: base });
  const positions: number[] = [];
  const indices: number[] = [];
  const centers: [number, number, number][] = [];
  const totalY = rings.reduce((sum, r) => sum + r.y, 0) / rings.length;
  const addVertex = (p: Pt, y: number): number => {
    const id = positions.length / 3;
    positions.push(p[0], y, p[1]);
    centers.push([p[0], y, p[1]]);
    return id;
  };
  const ringIds: number[][] = rings.map(r => r.pts.map(p => addVertex(p, r.y)));
  const n = base.length;
  // Front cap (fan from vertex 0; the inset outline is convex).
  const front = ringIds[0]!;
  for (let i = 1; i < n - 1; i += 1) indices.push(front[0]!, front[i]!, front[i + 1]!);
  // Side walls between consecutive rings.
  for (let k = 0; k < rings.length - 1; k += 1) {
    const a = ringIds[k]!, b = ringIds[k + 1]!;
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % n;
      indices.push(a[i]!, b[i]!, b[j]!);
      indices.push(a[i]!, b[j]!, a[j]!);
    }
  }
  // Back cap.
  const back = ringIds[rings.length - 1]!;
  for (let i = 1; i < n - 1; i += 1) indices.push(back[0]!, back[i]!, back[i + 1]!);
  // Orient every triangle outward from the convex solid's centre.
  const solidCenter: [number, number, number] = [cx, totalY, cz];
  for (let t = 0; t < indices.length; t += 3) {
    const ia = indices[t]! * 3, ib = indices[t + 1]! * 3, ic = indices[t + 2]! * 3;
    const ax = positions[ia]!, ay = positions[ia + 1]!, az = positions[ia + 2]!;
    const bx = positions[ib]!, by = positions[ib + 1]!, bz = positions[ib + 2]!;
    const cx2 = positions[ic]!, cy = positions[ic + 1]!, cz2 = positions[ic + 2]!;
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx2 - ax, vy = cy - ay, vz = cz2 - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const mx = (ax + bx + cx2) / 3 - solidCenter[0];
    const my = (ay + by + cy) / 3 - solidCenter[1];
    const mz = (az + bz + cz2) / 3 - solidCenter[2];
    if (nx * mx + ny * my + nz * mz < 0) {
      const tmp = indices[t + 1]!;
      indices[t + 1] = indices[t + 2]!;
      indices[t + 2] = tmp;
    }
  }
  const solid: CustomSolid = { kind: 'custom', positions, indices };
  plaqueCache.set(key, solid);
  return solid;
}
