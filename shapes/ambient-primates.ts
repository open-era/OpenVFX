// Shapes for the swinging long-armed primate: a row of thin branches that scrolls past, and the figure itself.
import { defineShape } from '../core/define.ts';

/**
 * A row of thin branches along y = 0, one every `gap` units, each crossing the line at its middle (where a hand
 * grips it). `off` slides the row: the branches stand at off + n x gap. `par` is the parity of the world number of
 * the branch at n = 0, so each branch keeps its own length and slope as the row slides. The row thins away toward
 * both ends of the quad, so it never ends in a cut.
 */
export const primateBranches = defineShape({
  name: 'primate-branches',
  about: 'A row of thin, slightly tilted branches with a leaf at each end and a knot where a hand grips: c0 wood, c1 leaves, c2 knots. gap, off and thick are in units.',
  params: { gap: 2.2, off: 0, par: 0, thick: 0.07, tilt: 0.3, leaf: 1 },
  glsl: `float primSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float g = p_gap;
  float n = floor((q.x - p_off) / g + 0.5);
  float lx = q.x - p_off - n * g;
  float key = mod(n + p_par, 2.0);
  float h1 = hash21(vec2(key, 3.7));
  float h2 = hash21(vec2(key, 9.1));
  float slope = (h1 - 0.5) * p_tilt;
  float hl = g * (0.27 + 0.08 * h2);
  vec2 a = vec2(-hl, -slope * hl);
  vec2 b = vec2(hl, slope * hl);
  vec2 p = vec2(lx, q.y);
  // thin away toward the ends of the quad
  float fadeX = 1.0 - smoothstep(0.55, 1.0, abs(uv.x));
  float th = p_thick * fadeX;
  float s = SIZE.y;
  float dB = (primSeg(p, a, b) - th * 0.5) / s;
  // a leaf at each end of the branch, leaning outward and up
  vec2 la = a + vec2(-0.02, 0.05 + 0.03 * h2);
  vec2 lb = b + vec2(0.02, 0.05 + 0.03 * h1);
  float lr = 0.085 * p_leaf * fadeX;
  float dL = min(length((p - la) * vec2(1.0, 0.65)), length((p - lb) * vec2(1.0, 0.65))) - lr;
  dL = dL / s;
  // the knot a hand holds
  float dK = (length(p) - 0.06 * fadeX) / s;
  float aB = fillw(dB, 0.06);
  float aL = fillw(dL, 0.1);
  float aK = fillw(dK, 0.1);
  vec3 col = c0;
  col = mix(col, inked(c1, dL), step(dL, dB));
  col = mix(col, inked(c2, dK), step(dK, min(dB, dL) + 0.02));
  return vec4(col, max(aB, max(aL, aK)));
}`,
});

/**
 * A long-armed ape drawn upright and facing +x: a head with a pale face, a slim body and two trailing legs. The arms
 * are drawn separately (ribbons) from the shoulder, which is at 0.34 of the half-size above the centre.
 * kick tucks the legs back (1) or lets them hang (0).
 * part -1 draws the whole ape in one layer (the original drawing); 0 draws the torso, 1 the trailing legs, 2 the
 * head and 3 the pale face patch. The split parts composite back to the single drawing, so the figure can stand in
 * space with its torso, legs and head on layers of their own.
 */
export const primateBody = defineShape({
  name: 'primate-body',
  about: 'A slim long-armed ape seen from the side, upright, facing +x: c0 body and head, c1 legs, c2 face. kick trails the legs backward.',
  params: { kick: 0.5, part: -1 },
  glsl: `float primCap(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec4 shape(vec2 uv) {
  float k = p_kick;
  float dT = primCap(uv, vec2(-0.03, 0.34), vec2(0.0, -0.14), 0.17);
  float dH = length(uv - vec2(0.08, 0.6)) - 0.15;
  float dF = length((uv - vec2(0.15, 0.59)) * vec2(1.0, 1.1)) - 0.085;
  float dL1 = primCap(uv, vec2(-0.02, -0.12), vec2(-0.1 - 0.3 * k, -0.52), 0.08);
  float dL2 = primCap(uv, vec2(0.02, -0.12), vec2(0.0 - 0.2 * k, -0.6), 0.08);
  float dBody = min(dT, dH);
  float dLegs = min(dL1, dL2);
  float dAll = min(dBody, dLegs);
  vec3 col = c0;
  col = mix(col, c1, (1.0 - fill(dBody)) * fill(dLegs));
  col = mix(col, c2, fill(dF) * fill(dH));
  if (p_part < -0.5) return vec4(inked(col, dAll), fill(dAll));
  // Split layers hard-owned by region so their union is the original drawing: the face patch sits on the head,
  // the head and torso share c0, and the legs show only where they reach out past the body. Every part keeps the
  // union outline in inked(dAll), so no seam is drawn inside the figure.
  float owner = 0.0;
  if (dF < 0.0 && dH < 0.0) owner = 3.0;
  else if (dBody < 0.0) owner = dH < dT ? 2.0 : 0.0;
  else if (dLegs < 0.0) owner = 1.0;
  if (abs(owner - p_part) > 0.5) return vec4(0.0);
  vec3 partCol = owner < 0.5 ? c0 : owner < 1.5 ? c1 : owner < 2.5 ? c0 : c2;
  return vec4(inked(partCol, dAll), fill(dAll));
}`,
});
