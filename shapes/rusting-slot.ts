import { defineShape } from '../core/index.ts';

// The frame, oxide and split lips share one coordinate system, even on a game-supplied slot.
export const rustingSlot = defineShape({
  name: 'rusting-slot',
  about: 'A clipped metal cell with a pitted oxide front and four branching edge fractures.',
  params: { pass: 0, rim: 0.22, salt: 0, spread: 0.7, split: 0.5, gap: 0.04, depth: 0.52, sr: 0, sg: 0, sb: 0, pr: 0, pg: 0, pb: 0 },
  glsl: `// The metal face (pass 0) and the oxide deposit (pass 1) also run together as pass 3: the same colours and
// maths, composited into one layer so a flat host shows the two passes in the order it always did.
vec4 slotFace(vec2 uv, vec2 a, float inner, float edge, float tear, float grain, float pits, vec3 k0, vec3 k1, vec3 k2) {
  float key = clamp(0.48 + (uv.y - uv.x) * 0.26 + (grain - 0.5) * 0.11, 0.0, 1.0);
  vec3 steel = mix(k0, k1, key);
  vec3 well = mix(k0, k2, 0.24 + 0.48 * key) * (0.54 + 0.19 * key + 0.06 * pits);
  well *= 0.46 + 0.54 * smoothstep(0.0, 0.14, -inner);
  vec3 plate = mix(steel * 0.48, steel, smoothstep(0.0, 0.045, -edge));
  plate = mix(plate, k2, 0.76 * key * stroke(edge + 0.035, 0.025));
  plate *= 1.0 - 0.56 * stroke(edge + 0.06, 0.013);
  vec2 stud = a - vec2(0.9 - p_rim * 0.66);
  float bolt = length(stud);
  plate = mix(plate, k0 * 0.18, fillw(bolt - 0.052, 0.09));
  plate = mix(plate, mix(k1, k2, step(stud.x, stud.y)), fillw(bolt - 0.035, 0.06));
  plate *= 1.0 - 0.72 * stroke((stud.y + stud.x) * 0.7071, 0.014) * step(bolt, 0.035);
  vec3 metal = mix(well, plate, fillw(edge, 0.2));
  return vec4(inked(metal, tear), fillw(tear, 0.18));
}
vec4 slotOxide(vec2 a, float outer, float inner, float bite, float oxide, float grain, float pits, float fault, vec3 k0, vec3 k1, vec3 k2) {
  float deposit = max(oxide * 0.28, max(outer + bite, -inner - pits * 0.072));
  vec3 crust = mix(k0 * 0.28, k1 * 0.82, smoothstep(0.26, 0.75, pits + 0.23 * (grain - 0.5)));
  crust *= 0.54 + 0.46 * step(0.22, grain);
  crust = mix(crust, k2, 0.68 * stroke(oxide * 0.24 + 0.005, 0.012));
  return vec4(crust, fillw(max(deposit, -fault), 0.08));
}
vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float outer = max(max(a.x, a.y) - 0.9, (a.x + a.y - 1.65) * 0.7071);
  float inner = outer + p_rim;
  vec2 grainPos = uv + vec2(p_salt, -p_salt);
  float grain = vnoise(grainPos * 47.0);
  float pits = vnoise(grainPos * 19.0);
  float stain = vnoise(grainPos * 4.5) * 0.53 + pits * 0.3 + grain * 0.17;
  float oxide = stain + 0.39 - p_spread - 0.09 * (a.x + a.y);
  float bite = (1.0 - smoothstep(-0.27, 0.01, oxide)) * (0.035 + 0.09 * pits);
  float edge = max(outer + bite, -inner + bite * 0.45);

  // Fold the four sides onto the top rail. Each split starts in a different place.
  bool vertical = a.x > a.y;
  vec2 side = vertical ? vec2(-uv.y, uv.x) : uv;
  float face = (vertical ? 2.0 : 0.0) + step(0.0, side.y);
  float twist = sign(side.y);
  float along = side.x * twist;
  float start = 0.36 * sin(p_salt + face * 2.4);
  float z = 0.9 - abs(side.y);
  float run = clamp(p_split * 1.52 - 0.16 * face, 0.0, 1.0);
  float reach = p_depth * (0.86 + 0.14 * cos(face * 4.0)) * run;
  float t = z / p_depth;
  float kink = abs(fract(2.65 * t + 0.08) - 0.5) - 0.42;
  float center = start + (0.22 * kink + 0.12 * t) * twist + 0.034 * (pits - 0.5);
  float jaw = p_gap * run * (1.0 - 0.88 * t) * (0.75 + 0.55 * grain);
  float cut = max(abs(along - center) - jaw, z - reach);
  float forkCenter = start + twist * (0.019 - (t - 0.29) * 0.49) + 0.026 * (pits - 0.5);
  float fork = abs(along - forkCenter);
  float branch = max(fork - jaw * 0.62, max(0.29 * p_depth - z, z - reach * 0.7));
  float fault = run > 0.0 ? max(min(cut, branch), outer) : 1.0;
  float crack = fillw(fault, 0.055);
  float tear = max(-fault, outer + bite);
  if (p_pass < 0.5) {
    return slotFace(uv, a, inner, edge, tear, grain, pits, c0, c1, c2);
  }
  if (p_pass < 1.5) {
    return slotOxide(a, outer, inner, bite, oxide, grain, pits, fault, c0, c1, c2);
  }
  float lip = max(fault - 0.019 * run, max(outer + bite, 0.03 - run));
  if (p_pass < 2.5) {
    vec3 ridge = mix(c1 * 0.36, c2, step(along, center));
    return vec4(mix(ridge, c0 * 0.075, crack), fillw(lip, 0.045));
  }
  // Pass 3: the metal face (with the twin roles given in p_sr/p_pr) under the oxide, as two blended layers were.
  vec4 below = slotFace(uv, a, inner, edge, tear, grain, pits, vec3(p_sr, p_sg, p_sb), vec3(p_pr, p_pg, p_pb), c2);
  vec4 over = slotOxide(a, outer, inner, bite, oxide, grain, pits, fault, c0, c1, c2);
  float alpha = over.a + below.a * (1.0 - over.a);
  if (alpha < 0.0005) return vec4(0.0);
  return vec4((over.rgb * over.a + below.rgb * below.a * (1.0 - over.a)) / alpha, alpha);
}`,
});

/** A closed solid mesh for the painted slot: local [right, away, up], lying in the ground plane and rising along up. */
export type SlotSolid = { kind: 'custom'; positions: readonly number[]; indices: readonly number[] };

/** Depth of the solid socket body in painted-quad units (the painted outer rim sits at 0.9 from the centre). */
export const SLOT_DEPTH = 0.42;
/** Height of the plinth step where the lower foot of the socket gives way to the narrower upper rim. */
const SLOT_STEP = 0.24;
// The solid outline sits inside the painted rim edge far enough to clear the bitten notches the painted face
// opens along its rim: those notches must keep showing the bare backdrop in a flat host.
const SOLID_INSET = 0.14;
// The upper rim of the socket steps in from the foot by this much, so the side catches the key light twice.
const SOLID_STEP_IN = 0.08;

type Pt = [number, number];

/** Convex prism: walls outward and both caps, built from a polygon in [right, away] lifted from z0 to z1. */
function prism(outline: readonly Pt[], z0: number, z1: number, positions: number[], indices: number[]): void {
  let area = 0;
  for (let i = 0; i < outline.length; i += 1) {
    const a = outline[i]!, b = outline[(i + 1) % outline.length]!;
    area += a[0] * b[1] - a[1] * b[0];
  }
  const poly = area < 0 ? [...outline].reverse() : [...outline];
  const n = poly.length;
  const vert = (x: number, y: number, z: number): number => {
    positions.push(x, y, z);
    return positions.length / 3 - 1;
  };
  const lo = poly.map(([x, y]) => vert(x, y, z0));
  const hi = poly.map(([x, y]) => vert(x, y, z1));
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    // Side wall, normal outward.
    indices.push(lo[i]!, lo[j]!, hi[j]!, lo[i]!, hi[j]!, hi[i]!);
  }
  for (let i = 1; i + 1 < n; i += 1) {
    indices.push(hi[0]!, hi[i]!, hi[i + 1]!, lo[0]!, lo[i + 1]!, lo[i]!);
  }
}

/** The clipped-square outline of the painted face inset by `inset`, counterclockwise in [right, away]. */
function clippedSquare(inset: number): Pt[] {
  const half = 0.9 - inset;
  const clip = 1.65 - inset * Math.SQRT2;
  if (clip >= half * 2) return [[half, half], [-half, half], [-half, -half], [half, -half]];
  const cut = clip - half;
  return [[half, cut], [cut, half], [-cut, half], [-half, cut], [-half, -cut], [-cut, -half], [cut, -half], [half, -cut]];
}

/** The solid socket: a stepped foot and rim, cut from the painted face's own clipped-square outline. */
export function slotSolid(): SlotSolid {
  const positions: number[] = [];
  const indices: number[] = [];
  prism(clippedSquare(SOLID_INSET), 0, SLOT_STEP, positions, indices);
  prism(clippedSquare(SOLID_INSET + SOLID_STEP_IN), SLOT_STEP, SLOT_DEPTH, positions, indices);
  return { kind: 'custom', positions, indices };
}
