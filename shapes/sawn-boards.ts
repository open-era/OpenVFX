import { defineShape } from '../core/define.ts';

/** Two sawn boards seen from above the near edge. The same shear locates the dust contacts. */
export const sawnBoards = defineShape({
  name: 'sawn-boards',
  about: 'A pair of timber boards with a bevel, flowing fibres and an eye knot in each plank.',
  params: { cut: 0.5, figure: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y - 0.17 * uv.x;
  float z = clamp(y, -0.54, 0.72);
  float x = uv.x - 0.12 * z;
  float side = abs(x) - (0.851 - 0.047 * z);
  float d = max(side, abs(y + 0.025) - 0.745);
  float row = step(0.09, y);
  float v = (y - 0.09) / 0.63 - row + 0.5;
  float k = mix(-0.47, 0.36, row) + (p_cut - 0.5) * 0.34;
  vec2 q = vec2((x - k) * 3.5, (v + 0.055 - 0.11 * row) * 2.2);
  float r = length(q);
  float bend = 0.63 * q.y * exp(-1.5 * r * r);
  float wave = 0.065 * sin(x * 6.1 + row * 3.8 + p_cut * 4.0) + 0.016 * sin(x * 13.1 + v * 6.0);
  float line = (v - bend + wave) * p_figure;
  float early = sin(line * 18.0 + sin(line * 7.1 + x * 2.1));
  float fine = sin(line * 49.0 + x * 3.7);
  float rings = sin(r * 21.0 + wave * 12.0);
  float fibre = mix(early * 0.8 + fine * 0.2, rings, 1.0 - smoothstep(0.29, 0.73, r));
  float shade = 0.59 + 0.13 * row - 0.16 * fibre - 0.31 * smoothstep(0.49, 0.85, fibre);
  vec3 wood = mix(c1 * 0.55, c0, shade);
  wood = mix(wood, c2, 0.14 + 0.34 * smoothstep(0.12, 0.93, -fibre));
  wood = mix(wood, c1 * 0.52, 1.0 - smoothstep(0.12, 0.2, r));
  float groove = abs(y - 0.09);
  wood = mix(wood, c1 * 0.44, fillw(groove - 0.022, 0.02));
  if (y < -0.54) {
    float bark = sin(83.0 * y + 2.2 * sin(x * 4.3) + 1.3 * sin(x * 12.0));
    wood = mix(c1, c0, 0.23 + 0.11 * bark) * 0.66;
  }
  float lip = min(abs(y + 0.523), abs(y - 0.132));
  vec3 bevel = mix(c0, c2, PIXEL > 0.0 ? 0.22 : 0.62);
  wood = mix(wood, bevel, fillw(lip - max(0.016, 0.5 * PIXEL), 0.02));
  return vec4(inked(wood, d), fillw(d, 0.1));
}`,
});

export interface BoardsCustomSolid {
  readonly kind: 'custom';
  readonly positions: readonly number[];
  readonly indices: readonly number[];
}

type P3 = readonly [number, number, number];

/** Solid 3D bevelled pair of sawn timber boards extending back along +away behind the painted wood grain. */
export function buildBoardsSolid(span = 2.15, depth = 0.83, thick = 0.44): BoardsCustomSolid {
  const positions: number[] = [];
  const indices: number[] = [];
  const add = (p: P3): number => {
    const id = positions.length / 3;
    positions.push(p[0], p[1], p[2]);
    return id;
  };
  const tri = (ia: number, ib: number, ic: number, ref: P3): void => {
    const ax = positions[ia * 3] ?? 0, ay = positions[ia * 3 + 1] ?? 0, az = positions[ia * 3 + 2] ?? 0;
    const ux = (positions[ib * 3] ?? 0) - ax, uy = (positions[ib * 3 + 1] ?? 0) - ay, uz = (positions[ib * 3 + 2] ?? 0) - az;
    const vx = (positions[ic * 3] ?? 0) - ax, vy = (positions[ic * 3 + 1] ?? 0) - ay, vz = (positions[ic * 3 + 2] ?? 0) - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * ref[0] + ny * ref[1] + nz * ref[2] >= 0) indices.push(ia, ib, ic);
    else indices.push(ia, ic, ib);
  };
  const quad = (a: number, b: number, c: number, d: number, ref: P3): void => {
    tri(a, b, c, ref);
    tri(a, c, d, ref);
  };
  // Slightly inset from sawnBoards's exact skewed trapezoid so 2D silhouettes never poke past the inked bevel.
  const corner = (sx: number, sy: number, away: number): number => {
    const vNorm = sy === -1 ? -0.64 : 0.54;
    const xNorm = sx * (0.78 - 0.045 * vNorm) + 0.115 * vNorm;
    const yNorm = vNorm + 0.17 * xNorm;
    return add([xNorm * span, away, yNorm * depth]);
  };
  const f0 = corner(-1, -1, 0), f1 = corner(1, -1, 0), f2 = corner(1, 1, 0), f3 = corner(-1, 1, 0);
  const b0 = corner(-1, -1, thick), b1 = corner(1, -1, thick), b2 = corner(1, 1, thick), b3 = corner(-1, 1, thick);
  quad(f0, f1, f2, f3, [0, -1, 0]);
  quad(b0, b3, b2, b1, [0, 1, 0]);
  quad(f0, f3, b3, b0, [-1, 0, 0]);
  quad(f1, b1, b2, f2, [1, 0, 0]);
  quad(f0, b0, b1, f1, [0, 0, -1]);
  quad(f3, f2, b2, b3, [0, 0, 1]);
  return { kind: 'custom', positions, indices };
}
