import { defineShape } from '../core/define.ts';

type PlateSolid =
  | { kind: 'extrude'; outline: Array<[number, number]>; depth: number; bevel: number }
  | { kind: 'custom'; positions: readonly number[]; indices: readonly number[]; normals: readonly number[] };

/** Build a bevelled extruded capacitor plate with its raised centre terminal lug. */
export function buildCollectorPlateMesh(span: number, thickness: number, side: number): PlateSolid {
  const s = side >= 0 ? 1 : -1;
  const hw = span * 0.97;
  const cw = span * 0.939;
  const hh = thickness * 0.43;
  const lugBaseX = span * 0.095;
  const lugTopX = span * 0.072;
  const lugTopY = thickness * 0.89;
  // Counterclockwise in [right, up] for side=+1; reverse when flipped vertically.
  const pts: Array<[number, number]> = [
    [-cw, -hh * s],
    [cw, -hh * s],
    [hw, 0],
    [cw, hh * s],
    [lugBaseX, hh * s],
    [lugTopX, lugTopY * s],
    [-lugTopX, lugTopY * s],
    [-lugBaseX, hh * s],
    [-cw, hh * s],
    [-hw, 0],
  ];
  if (s < 0) pts.reverse();
  const depth = Math.max(0.48, thickness * 2.1);
  const bevel = Math.min(0.025, thickness * 0.12, depth * 0.2);
  return { kind: 'extrude', outline: pts, depth, bevel };
}

function pushOctaOrb(
  positions: number[], normals: number[], indices: number[],
  cz: number, r: number,
): void {
  const base = positions.length / 3;
  const ring = 6;
  const rows: ReadonlyArray<readonly [number, number]> = [
    [0, -1],
    [0.866, -0.5],
    [0.866, 0.5],
    [0, 1],
  ];
  for (let j = 0; j < rows.length; j++) {
    const [rad, z] = rows[j]!;
    for (let i = 0; i < ring; i++) {
      const a = (i / ring) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      positions.push(r * rad * ca, r * rad * sa, cz + r * z);
      normals.push(rad * ca, rad * sa, z);
    }
  }
  for (let j = 0; j < rows.length - 1; j++) {
    const o0 = base + j * ring, o1 = base + (j + 1) * ring;
    for (let i = 0; i < ring; i++) {
      const k = (i + 1) % ring;
      if (j > 0) indices.push(o0 + i, o0 + k, o1 + k);
      if (j < rows.length - 2) indices.push(o0 + i, o1 + k, o1 + i);
    }
  }
}

function pushBar(
  positions: number[], normals: number[], indices: number[],
  cz: number, hw: number, hh: number, yFront: number,
): void {
  for (const ySign of [-1, 1] as const) {
    const base = positions.length / 3;
    const y = ySign * yFront;
    positions.push(-hw, y, cz - hh, hw, y, cz - hh, hw, y, cz + hh, -hw, y, cz + hh);
    for (let i = 0; i < 4; i++) normals.push(0, ySign, 0);
    if (ySign < 0) indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
}

/** Build one opposing pair of 3D charge orbs (+ above, - below) with raised glyph bars. */
export function buildPolarityPairMesh(seat: number, orbRadius: number): PlateSolid {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  pushOctaOrb(positions, normals, indices, seat, orbRadius);
  pushOctaOrb(positions, normals, indices, -seat, orbRadius);
  const bw = orbRadius * 0.58;
  const bh = orbRadius * 0.16;
  const yf = orbRadius * 1.06;
  // '+' on upper orb, '-' on lower orb.
  pushBar(positions, normals, indices, seat, bw, bh, yf);
  pushBar(positions, normals, indices, seat, bh, bw, yf);
  pushBar(positions, normals, indices, -seat, bw, bh, yf);
  return { kind: 'custom', positions, indices, normals };
}

// The inside edge faces the gap. The contact on the back is part of the same silhouette.
export const collectorPlate = defineShape({
  name: 'collector-plate',
  about: 'A chamfered electrode with a centre lug and a luminous collecting face.',
  params: { side: 1, energy: 0, reach: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y * p_side);
  float d = max(max(q.x - 0.97, abs(q.y) - 0.43), q.x + 0.11 * abs(q.y) - 0.986);
  float lug = max(q.x - 0.115 + 0.048 * q.y, abs(q.y - 0.57) - 0.32);
  d = min(d, lug);
  float bevel = smoothstep(0.22, 0.27, q.y) - smoothstep(0.35, 0.39, q.y);
  float seam = smoothstep(0.91, 0.93, q.x) + 0.45 * bevel;
  vec3 metal = mix(c0, c1, clamp(0.22 - q.y * 0.42 + seam, 0.0, 1.0));
  float face = 1.0 - smoothstep(-0.29, -0.23, q.y);
  float live = 1.0 - smoothstep(p_reach, p_reach + 0.065, q.x);
  metal = mix(metal, mix(c1, c2, p_energy * live), face);
  float contact = max(q.x - 0.06, abs(q.y - 0.68) - 0.055);
  metal = mix(metal, c1, fillw(contact, 0.085));
  return vec4(inked(metal, d * 1.6), fillw(d, 0.33));
}`,
});

export const polarityPair = defineShape({
  name: 'polarity-pair',
  about: 'Two signed charges separating vertically, with a coloured halo around each rim.',
  params: { separation: 1, energy: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Fold the gap along its centre and measure both distances in units of the half-width.
  vec2 q = vec2(uv.x, abs(uv.y) * (1.0 + p_separation) - p_separation);
  float r = length(q);
  float d = r - 0.54;
  vec2 a = abs(q);
  float w = max(0.091, min(0.16, PIXEL * 0.54));
  float mark = max(a.x - 0.34, a.y - w);
  if (uv.y > 0.0) mark = min(mark, max(a.y - 0.34, a.x - w));
  float edge = smoothstep(0.34, 0.48, r);
  vec3 charge = uv.y > 0.0 ? c1 : c0;
  vec3 body = charge * (0.56 + 0.44 * edge);
  body = mix(body, c2, max(fillw(mark, 0.13), 0.46 * edge * p_energy));
  float aura = EDGE * p_energy * halo(max(d, 0.0), 0.32);
  float coverage = max(fillw(d, 0.45), aura) * (1.0 - smoothstep(0.70, 0.96, r));
  return vec4(inked(mix(body, charge, smoothstep(0.53, 0.60, r)), d), coverage);
}`,
});
