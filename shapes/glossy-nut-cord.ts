import { defineShape } from '../core/define.ts';

/** Immutable solid geometry descriptor: positions [right, away, up], triangles wound outward. */
export type NutSolid = { kind: 'custom'; positions: readonly number[]; indices: readonly number[] };

/**
 * A hex nut solid. Local X is the hexagon's right, local Z its up and local Y the bored centreline, so its flat
 * silhouette is the hexagonal face. Outer corners sit at radius 1 in the X-Z plane, the bore runs at 0.46 and both
 * outer rims are chamfered so the facets catch the key light. One hundred triangles at most per copy.
 */
function makeHexNut(): NutSolid {
  const bore = 0.46;                 // hole radius, against a 1.0 outer corner radius
  const half = 0.46;                 // half the thickness along the bore
  const chamfer = 0.08;              // chamfer cut into each outer rim
  const faceR = 1 - chamfer / 0.8660254; // corner radius of the flat face left after the chamfer
  const positions: number[] = [];
  const indices: number[] = [];
  const corner = (r: number, y: number, k: number): number => {
    const a = (k * Math.PI) / 3;
    positions.push(r * Math.cos(a), y, r * Math.sin(a));
    return positions.length / 3 - 1;
  };
  const hexRing = (r: number, y: number): number[] => {
    const out: number[] = [];
    for (let k = 0; k < 6; k++) out.push(corner(r, y, k));
    return out;
  };
  const holeRing = (y: number): number[] => {
    const out: number[] = [];
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6;
      positions.push(bore * Math.cos(a), y, bore * Math.sin(a));
      out.push(positions.length / 3 - 1);
    }
    return out;
  };
  const tri = (a: number, b: number, c: number): void => { indices.push(a, b, c); };
  // A wall band between a lower ring and an upper ring, wound outward.
  const band = (lo: number[], hi: number[]): void => {
    for (let k = 0; k < 6; k++) {
      const n = (k + 1) % 6;
      tri(lo[k]!, hi[n]!, lo[n]!);
      tri(lo[k]!, hi[k]!, hi[n]!);
    }
  };
  const r0 = hexRing(faceR, -half);
  const r1 = hexRing(1, -half + chamfer);
  const r2 = hexRing(1, half - chamfer);
  const r3 = hexRing(faceR, half);
  const top = holeRing(half);
  const bot = holeRing(-half);
  band(r0, r1);
  band(r1, r2);
  band(r2, r3);
  for (let k = 0; k < 6; k++) {
    const n = (k + 1) % 6;
    const j0 = 2 * k, j1 = 2 * k + 1, j2 = (2 * k + 2) % 12;
    // Top face (+Y) and bottom face (-Y), fanned from each hexagon corner across its bore arc.
    tri(r3[k]!, top[j2]!, r3[n]!);
    tri(r3[k]!, top[j1]!, top[j2]!);
    tri(r3[k]!, top[j0]!, top[j1]!);
    tri(r0[k]!, r0[n]!, bot[j2]!);
    tri(r0[k]!, bot[j2]!, bot[j1]!);
    tri(r0[k]!, bot[j1]!, bot[j0]!);
  }
  // Bore wall, its normals pointing into the hole.
  for (let j = 0; j < 12; j++) {
    const n = (j + 1) % 12;
    tri(top[j]!, bot[n]!, top[n]!);
    tri(top[j]!, bot[j]!, bot[n]!);
  }
  return { kind: 'custom', positions, indices };
}

export const hexNutSolid: NutSolid = makeHexNut();

/** A four-point sparkle with a hot centre and short diagonal rays; size is its reach. */
export const nutGlint = defineShape({
  name: 'nut-glint',
  about: 'A camera glint: a four-point sparkle with a bright core and short diagonal rays.',
  params: { core: 0.18, rays: 0.52, sharp: 5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float arms = pow(abs(cos(2.0 * a)), p_sharp);
  float diag = pow(abs(cos(2.0 * (a + 0.7853982))), p_sharp * 2.0);
  float reach = max(mix(p_core, 1.0, arms), mix(p_core, p_rays, diag));
  float d = r - reach;
  vec3 col = mix(c1, c0, smoothstep(0.0, p_core, r));
  return vec4(inked(col, d), fill(d));
}`,
});
