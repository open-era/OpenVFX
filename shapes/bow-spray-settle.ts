import { defineShape } from '../core/define.ts';

// Logical deck coordinates span -1..1 and sit inside 86% of the quad, so the outer border stays clear even
// while the deck is shrinking to nothing in a flat theme.
const DECK_UV = `vec2 q = uv * 1.1628;`;

/** A planked boat deck laid flat on the ground: staggered boards, seams, butt joints and wood grain. */
export const deckPlanks = defineShape({
  name: 'bow-deck-planks',
  about: 'A planked boat deck: staggered boards with dark seams, butt joints and streaked grain.',
  params: { planks: 6, phase: 1 },
  glsl: `vec4 shape(vec2 uv) {
  ${DECK_UV}
  float chips = vnoise(q * vec2(9.0, 7.0) + p_phase);
  float edgeD = max(abs(q.x), abs(q.y)) - 0.97 + 0.02 * (chips - 0.5);
  float across = (q.y * 0.5 + 0.5) * p_planks;
  float row = floor(across);
  float fy = fract(across) - 0.5;
  float seam = smoothstep(0.44, 0.495, abs(fy));
  float along = (q.x * 0.5 + 0.5) * 2.0 + mod(row, 2.0) * 0.37;
  float butt = smoothstep(0.475, 0.497, abs(fract(along) - 0.5));
  float grain = vnoise(vec2(q.x * 2.6 + row * 1.9, q.y * 24.0 + row * 4.3) + p_phase);
  float streak = vnoise(vec2(q.x * 8.0 + p_phase, q.y * 40.0 + row));
  float tone = hash21(vec2(row, 5.0) + p_phase);
  vec3 wood = mix(c0, c1, 0.2 + 0.5 * tone + 0.28 * (grain - 0.5));
  wood = mix(wood, c2, 0.3 * smoothstep(0.52, 0.86, grain) + 0.16 * streak);
  wood *= 0.54 + 0.46 * (1.0 - seam) * (1.0 - butt);
  wood *= 0.84 + 0.16 * smoothstep(-0.9, 0.4, q.x + 0.35 * q.y);
  return vec4(inked(wood, edgeD * 2.4), fillw(edgeD, 0.14));
}`,
});

/** Glossy wet patches and shallow puddles spreading over the boards as the bow spray lands. */
export const deckWet = defineShape({
  name: 'bow-deck-wet',
  about: 'Wet patches and glistening puddles spreading across the deck, with damp edges and board streaks.',
  params: { grow: 0.7, phase: 1, gloss: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  ${DECK_UV}
  float chips = vnoise(q * vec2(8.0, 7.0) + p_phase);
  float edgeD = max(abs(q.x), abs(q.y)) - 0.97 + 0.02 * (chips - 0.5);
  float n1 = vnoise(q * vec2(2.4, 3.2) + p_phase * 1.7);
  float n2 = vnoise(q * vec2(6.5, 8.0) + p_phase * 3.1);
  vec2 c = vec2((q.x - 0.08) * 0.78, q.y * 1.16);
  float fall = 1.0 - smoothstep(0.32, 1.36, length(c));
  float field = 0.58 * n1 + 0.24 * n2 + 0.3 * fall;
  field *= 1.0 - 0.85 * smoothstep(0.80, 0.97, max(abs(q.x), abs(q.y)));
  float thr = 1.1 - 0.62 * p_grow;
  float wetD = thr - field;
  float cover = fillw(max(edgeD, wetD), 0.16);
  float wet = smoothstep(-0.02, 0.06, -wetD);
  float puddle = smoothstep(0.1, 0.24, -wetD);
  float row = floor((q.y * 0.5 + 0.5) * 6.0);
  float soak = vnoise(vec2(q.x * 3.2 + p_phase, row * 3.7 + 0.5 * sin(q.x * 4.0)));
  float sheen = smoothstep(0.52, 0.86, 0.68 * vnoise(vec2(q.x * 4.4 + p_phase, q.y * 19.0 + row)) + 0.32 * soak);
  vec3 body = mix(c0, c1, 0.24 + 0.44 * puddle + 0.2 * (1.0 - wet));
  body = mix(body, c2, (0.6 * sheen + 0.18 * puddle) * wet * p_gloss);
  body *= 0.7 + 0.3 * wet;
  return vec4(inked(body, max(edgeD, wetD) * 2.4), cover);
}`,
});

/**
 * Splat rings and settled beads on the deck boards: each cell of a grid fires its ring and grows its bead at its
 * own moment, so the drops keep visibly landing and resting on the wet planks.
 */
export const deckSplash = defineShape({
  name: 'bow-deck-splash',
  about: 'Splat rings that expand and thin out, and glistening beads that grow and wobble on the boards.',
  params: { phase: 1, ring: 1, drop: 1 },
  glsl: `vec4 shape(vec2 uv) {
  ${DECK_UV}
  vec2 unit = vec2(1.0, 0.8);
  float edgeFade = fillw(max(abs(q.x), abs(q.y)) - 0.97, 0.14);
  vec3 col = vec3(0.0);
  float a = 0.0;
  // Splat rings: one per cell of a 5 x 4 grid.
  vec2 gr = vec2(5.0, 4.0);
  vec2 cr = floor((q * 0.5 + 0.5) * gr);
  float hr0 = hash21(cr + p_phase + 3.0);
  float hr1 = hash21(cr + p_phase + 17.0);
  float hr2 = hash21(cr + p_phase + 41.0);
  vec2 ctrR = ((cr + 0.5 + (vec2(hr0, hr1) - 0.5) * 0.34) / gr) * 2.0 - 1.0;
  float ageR = T - (0.52 + 0.62 * hr2);
  float qR = clamp(ageR / 0.34, 0.0, 1.0);
  float radR = p_ring * (0.012 + 0.068 * (1.0 - (1.0 - qR) * (1.0 - qR)));
  float widR = p_ring * 0.015 * (1.0 - qR);
  float dR = abs(length((q - ctrR) * unit) - radR) - widR;
  float cR = step(0.0, ageR) * step(ageR, 0.34) * fillw(dR, 0.16) * edgeFade;
  vec3 ringCol = mix(c2, c1, qR);
  float aR = cR + a * (1.0 - cR);
  col = (ringCol * cR + col * a * (1.0 - cR)) / max(aR, 1e-4);
  a = aR;
  // Settled beads: one per cell of a 7 x 5 grid.
  vec2 gb = vec2(7.0, 5.0);
  vec2 cb = floor((q * 0.5 + 0.5) * gb);
  float hb0 = hash21(cb + p_phase + 59.0);
  float hb1 = hash21(cb + p_phase + 73.0);
  float hb2 = hash21(cb + p_phase + 97.0);
  float hb3 = hash21(cb + p_phase + 113.0);
  vec2 ctrB = ((cb + 0.5 + (vec2(hb0, hb1) - 0.5) * 0.3) / gb) * 2.0 - 1.0;
  float ageB = T - (0.55 + 0.62 * hb2);
  float growB = clamp(ageB / 0.12, 0.0, 1.0);
  float rB = p_drop * (0.028 + 0.038 * hb3) * (1.0 - (1.0 - growB) * (1.0 - growB) * (1.0 - growB));
  rB *= 0.9 + 0.1 * sin(ageB * 9.0 + hb0 * 6.283);
  float drB = length((q - ctrB) * unit);
  float cB = step(0.0, ageB) * step(0.0001, rB) * fillw(drB - rB, 0.16) * edgeFade;
  vec3 bead = mix(c0, c1, smoothstep(rB * 0.5, rB, drB));
  bead = mix(bead, c2, smoothstep(rB * 0.45, 0.0, drB));
  float aB = cB + a * (1.0 - cB);
  col = (bead * cB + col * a * (1.0 - cB)) / max(aB, 1e-4);
  a = aB;
  return vec4(col, a);
}`,
});
