import type { MeshSpec, Vec2 } from '../core/index.ts';

// Solids for the honey pour: the coil rings of the stack, the spoon's bowl and its handle.
// Flat hosts squash a solid's upright axis to cos(30 deg), so heights are pre-divided by ZK and the 2D silhouette
// of every solid lands where the drawn part was.
type Solid = Exclude<MeshSpec['geometry'], string>;
const ZK = Math.sqrt(0.75);
const TAU = Math.PI * 2;

/**
 * One coil of the stack: a horizontal torus ring whose outer radius is 1 in its local right/away plane, so a layer's
 * `size` is the coil's half-width. `rho` is the tube radius as a share of that radius; the local height is divided by
 * ZK so the front silhouette in 2D is a capsule of half-height `rho` times `size`.
 */
export function coilSolid(rho: number): Solid {
  const A = 1 - rho, B = rho, Bz = rho / ZK;
  const NU = 14, NV = 5;
  const positions: number[] = [], normals: number[] = [], indices: number[] = [];
  for (let i = 0; i <= NU; i++) {
    const th = (i / NU) * TAU, ct = Math.cos(th), st = Math.sin(th);
    for (let j = 0; j <= NV; j++) {
      const ph = (j / NV) * TAU, cp = Math.cos(ph), sp = Math.sin(ph);
      const rr = A + B * cp;
      positions.push(rr * ct, rr * st, Bz * sp);
      // Outward normal of the vertically squashed torus.
      normals.push(cp * ct, cp * st, ZK * sp);
    }
  }
  const row = NV + 1;
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    const a = i * row + j, b = (i + 1) * row + j, c = (i + 1) * row + j + 1, d = i * row + j + 1;
    indices.push(a, b, c, a, c, d);
  }
  return { kind: 'custom', positions, indices, normals };
}

/**
 * The spoon's bowl: a rounded oval bowl turned by `tilt` in its upright plane. `a` is its half-length along the
 * tilt, `c` the drawn half-thickness across it (before the flat view's squash) and `b` its half-width in depth.
 */
export function bowlSolid(a: number, c: number, b: number, tilt: number): Solid {
  const NT = 12, NP = 5;
  const ct = Math.cos(tilt), sn = Math.sin(tilt);
  const positions: number[] = [], normals: number[] = [], indices: number[] = [];
  const point = (u1: number, u2: number, u3: number): void => {
    positions.push(
      a * u1 * ct - c * u2 * sn,
      b * u3,
      (a * u1 * sn + c * u2 * ct) / ZK,
    );
    normals.push(
      ct * u1 / a - sn * u2 / c,
      u3 / b,
      ZK * (sn * u1 / a + ct * u2 / c),
    );
  };
  // Two poles along the depth axis, and rings between them.
  point(0, 0, 1);
  for (let j = 1; j < NP; j++) {
    const phi = -Math.PI / 2 + (j / NP) * Math.PI;
    const cp = Math.cos(phi), sp = Math.sin(phi);
    for (let i = 0; i < NT; i++) {
      const th = (i / NT) * TAU;
      point(cp * Math.cos(th), cp * Math.sin(th), sp);
    }
  }
  point(0, 0, -1);
  const ringAt = (j: number, i: number): number => 1 + j * NT + (i % NT);
  for (let i = 0; i < NT; i++) {
    indices.push(0, ringAt(0, i + 1), ringAt(0, i));
    for (let j = 0; j < NP - 2; j++) {
      const a0 = ringAt(j, i), b0 = ringAt(j, i + 1), a1 = ringAt(j + 1, i), b1 = ringAt(j + 1, i + 1);
      indices.push(a0, b0, b1, a0, b1, a1);
    }
    indices.push(ringAt(NP - 2, i), ringAt(NP - 2, i + 1), 1 + (NP - 1) * NT);
  }
  return { kind: 'custom', positions, indices, normals };
}

/**
 * The spoon's handle: a slim rounded bar turned by `tilt` in its upright plane, cut from that outline with depth
 * across the plane. `half` is its drawn half-length and `radius` its drawn half-thickness.
 */
export function handleSolid(half: number, radius: number, tilt: number, depth: number, bevel: number): Solid {
  const ct = Math.cos(tilt), sn = Math.sin(tilt);
  const straight = half - radius;
  const outline: Vec2[] = [];
  const arc = 4;
  const put = (s: number, t: number): void => {
    outline.push([s * ct - t * sn, (s * sn + t * ct) / ZK]);
  };
  for (let k = 0; k <= arc; k++) {
    const ang = -Math.PI / 2 + (k / arc) * Math.PI;
    put(straight + radius * Math.cos(ang), radius * Math.sin(ang));
  }
  for (let k = 0; k <= arc; k++) {
    const ang = Math.PI / 2 + (k / arc) * Math.PI;
    put(-straight + radius * Math.cos(ang), radius * Math.sin(ang));
  }
  return { kind: 'extrude', outline, depth, bevel };
}
