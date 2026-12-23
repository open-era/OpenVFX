// Ground-space shapes for water.whirlpool-net-cinch: the swirling water funnel, the diamond
// fishing net that draws shut, its rim of float beads and the gathered knot at the cinch.
import { defineShape } from '../core/define.ts';

/** Swirling water funnel on the ground: spiral current bands dipping into a deep throat. */
export const netBasin = defineShape({
  name: 'whirlpool-net-basin',
  about: 'Swirling liquid funnel on the floor, spiralling into a dark throat with a bright eye lip.',
  params: { phase: 0, twist: 5, eye: 0.28, arms: 5, chop: 1, grip: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 1e-5);
  float wobble = 0.018 * sin(7.0 * a - 3.0 * p_phase) + 0.012 * sin(11.0 * a + 2.0 * p_phase);
  float rim = 0.91 + wobble * p_chop;
  float d = r - rim;
  if (d > 0.12) return vec4(c0, 0.0);
  float rr = max(r, 0.03);
  float logR = log(rr);
  float spiral = a + p_phase - p_twist * logR * (1.0 + 0.25 * p_grip);
  float band = 0.5 + 0.5 * cos(p_arms * spiral + 0.6);
  float depth = smoothstep(p_eye * 0.6, 0.95, r);
  vec3 water = mix(c1, c0, depth);
  water *= 0.80 + 0.24 * band;
  float ridge = smoothstep(0.80, 0.97, band) * smoothstep(p_eye * 1.25, p_eye * 1.9, r)
    * (1.0 - smoothstep(0.82, 0.96, r));
  water = mix(water, c2, ridge * 0.65);
  float throat = smoothstep(p_eye * 0.32, p_eye * 1.20, r);
  water = mix(c1 * 0.16, water, throat);
  float lipt = (r - p_eye * 1.12) / max(0.05, p_eye * 0.24);
  float lip = exp(-lipt * lipt);
  water = mix(water, c2, lip * (0.55 + 0.25 * p_grip));
  water = mix(water, c1 * 0.65, p_grip * 0.25 * smoothstep(0.62, 0.95, r));
  return vec4(inked(water, d * 1.7), fillw(d, 0.3));
}`,
});

/** Diamond fishing net with a twisted head rope, gathering and twisting shut. */
export const netMesh = defineShape({
  name: 'whirlpool-net-mesh',
  about: 'A circular diamond-mesh fishing net with a twisted head rope that draws in and twists shut.',
  params: { rim: 0.9, rope: 0.042, cord: 0.04, cells: 5, turn: 0, gather: 0, ribs: 7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 1e-5);
  float g = clamp(p_gather, 0.0, 1.0);
  float ca = cos(p_turn), sa = sin(p_turn);
  vec2 q = vec2(uv.x * ca - uv.y * sa, uv.x * sa + uv.y * ca);
  q *= 1.0 + g * (0.07 * sin(7.0 * a + p_turn * 3.0) + 0.03 * sin(11.0 * a - p_turn * 2.0));
  float rims = p_rim - 0.055 * g * (0.5 + 0.5 * cos(a * p_ribs + p_turn * 0.7));
  float reg = fillw(r - rims, 0.4);
  float sc = p_cells * 0.5;
  vec2 m = vec2(q.x + q.y, q.x - q.y) * sc;
  vec2 fr = abs(fract(m + 0.5) - 0.5);
  float unit = sc * 1.41421356;
  float lineD = min(fr.x, fr.y) / unit;
  float knotD = length(fr) / unit;
  float cordW = p_cord * (1.0 + 1.05 * g);
  float dCord = lineD - cordW;
  float covCord = fillw(dCord, 0.2) * reg;
  float knotR = cordW * (1.08 + 0.3 * g);
  float covKnot = fillw(knotD - knotR, 0.09) * reg;
  float dr = abs(r - rims) - p_rope * (1.0 + 0.55 * g);
  float covRope = fillw(dr, 0.22);
  float cov = max(max(covCord, covKnot), covRope);
  if (cov <= 0.003) return vec4(c0, 0.0);
  float across = clamp(lineD / max(cordW, 1e-4), 0.0, 1.0);
  vec3 cordCol = mix(c1, c0, 1.0 - 0.78 * across);
  vec3 knotCol = mix(c0, c2, 0.72);
  float twist = 0.5 + 0.5 * sin(a * 24.0 + p_turn * 5.0);
  vec3 ropeCol = mix(c1, c0, 0.30 + 0.70 * twist);
  ropeCol = mix(ropeCol, c2, 0.38 * smoothstep(0.68, 0.96, twist));
  float kMix = clamp(covKnot / max(covCord + covKnot, 1e-4), 0.0, 1.0);
  vec3 col = mix(cordCol, knotCol, kMix);
  float rMix = clamp(covRope / max(max(covCord, covKnot) + covRope, 1e-4), 0.0, 1.0);
  col = mix(col, ropeCol, rMix);
  return vec4(col, cov);
}`,
});

/** A ring of round float beads sitting on the head rope. */
export const netBeads = defineShape({
  name: 'whirlpool-net-beads',
  about: 'Round float beads spaced evenly along a circle, each with a wet highlight.',
  params: { ring: 0.9, count: 10, bead: 0.062, shine: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 1e-5);
  float n = max(2.0, floor(p_count + 0.5));
  float sec = 6.2831853 / n;
  float da = fract((a - p_phase) / sec + 0.5) * sec - sec * 0.5;
  vec2 q = vec2(r - p_ring, p_ring * da);
  float d = length(q) - p_bead;
  if (d > 0.08) return vec4(c0, 0.0);
  vec2 v = q / max(p_bead, 1e-4);
  float lit = smoothstep(-0.65, 0.55, dot(v, vec2(-0.52, 0.68)));
  vec3 col = mix(c1, c0, lit);
  float glint = (1.0 - smoothstep(0.06, 0.42, length(v - vec2(-0.30, 0.34)))) * p_shine;
  col = mix(col, c2, glint);
  return vec4(col, fillw(d, 0.11));
}`,
});

/** Gathered bundle of netting tied shut at the cinch. */
export const netKnot = defineShape({
  name: 'whirlpool-net-knot',
  about: 'A lumpy gathered bundle of wet netting wrapped in twisted cords and bound by a tie.',
  params: { twist: 0, tangle: 1, shine: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 1e-5);
  float lump = 0.77 + 0.03 * sin(5.0 * a + p_twist) + 0.022 * sin(8.0 * a - 2.0 * p_twist)
    + 0.018 * sin(3.0 * a + 1.3 * p_twist);
  float d = r - lump;
  if (d > 0.14) return vec4(c0, 0.0);
  float wrap = 0.5 + 0.5 * cos(5.0 * a + 11.0 * r + p_twist * 2.0 + 1.5 * sin(2.0 * a + p_twist));
  float cord = smoothstep(0.36, 0.50, wrap);
  float bulge = smoothstep(0.0, 0.82, 1.0 - r / max(lump, 0.25));
  vec3 col = mix(c1, c0, cord);
  col *= 0.80 + 0.22 * bulge;
  float glint = smoothstep(0.78, 0.96, wrap) * smoothstep(0.2, 0.75, bulge) * p_shine;
  col = mix(col, c2, glint * 0.9 * p_tangle);
  float bt = (r - 0.24) / 0.065;
  col = mix(col, c2, exp(-bt * bt) * 0.75);
  return vec4(inked(col, d * 1.6), fillw(d, 0.3));
}`,
});
