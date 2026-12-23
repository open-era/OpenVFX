// Ceiling plaster slab and its soot deposit for ambient.ceiling-soot-fade.
import { defineShape } from '../core/define.ts';

const ROUND = `float csfRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
`;

/** A plastered ceiling slab with a moulded cornice along its top and right joints, erased by a ragged closing sweep. */
export const ceilingPanel = defineShape({
  name: 'ceiling-soot-panel',
  about: 'A plastered ceiling slab: stucco grain, a moulded cornice running along the top and right joints, and a ragged sweep that erases it at the close.',
  params: { band: 0.13, phase: 0, close: 0, lit: 0 },
  thin: '',
  glsl: `${ROUND}vec4 shape(vec2 uv) {
  float dPanel = csfRound(uv, vec2(0.97), 0.06);
  vec2 p = uv / 0.97;
  float ph = fract(p_phase) * 13.7 + 1.3;
  float dWall = min(1.0 - p.y, 1.0 - p.x);
  // Subtle stucco grain on the plaster.
  float tex = 0.55 * vnoise(vec2(p.x * 9.0, p.y * 6.0) + ph) + 0.45 * vnoise(vec2(p.x * 24.0, p.y * 17.0) - ph);
  vec3 plaster = mix(c0, c2, 0.30 + 0.25 * tex);
  plaster = mix(plaster, c1, 0.20 + 0.22 * tex);
  // Cornice moulding band along the top and right joints (wall side to the seam).
  float band = max(0.03, p_band);
  float inBand = fillw(dWall - band, 0.08);
  float face = clamp(dWall / band, 0.0, 1.0);
  vec3 mould = mix(c1, c0, 0.10 + 0.16 * tex);
  mould *= 0.62 + 0.22 * smoothstep(0.05, 0.62, face);
  vec3 col = mix(plaster, mould, inBand);
  // Chamfer highlight along the moulding and a dark seam where it meets the ceiling.
  vec3 hi = mix(c2, c0, clamp(p_lit, 0.0, 1.0));
  float ridge = stroke(dWall - band * 0.48, max(0.6 * PIXEL, 0.011));
  col = mix(col, hi, ridge * 0.55);
  float seam = stroke(dWall - band * 0.96, max(0.6 * PIXEL, 0.011));
  col = mix(col, mix(c1, c0, 0.2) * 0.38, seam * 0.85);
  float lip = halo(abs(dWall - band - 0.028), 0.06);
  col *= 1.0 - 0.15 * lip;
  // Soft edge line along the two plain cut sides of the slab.
  float rim = stroke(dPanel + 0.02, max(0.6 * PIXEL, 0.014));
  col = mix(col, plaster * 0.62, rim * (1.0 - inBand) * 0.5);
  // Ragged sweep away from the bottom-left corner toward the joint corner as it closes.
  float n = fbm(p * vec2(2.8, 2.2) + ph * 0.7);
  float order = (p.x * 0.42 + p.y * 0.58) * 0.5 + 0.5;
  float dKeep = p_close * 2.35 - 0.6 - (order * 0.8 + 0.62 * n + 0.22 * vnoise(p * 8.0 + ph));
  float d = max(dPanel, dKeep);
  return vec4(inked(col, d), fillw(d, 0.22));
}`,
});

/** Matte soot caked along the cornice joint and corner, feathering inward in ragged plumes and thinning back to the joint. */
export const sootDeposit = defineShape({
  name: 'ceiling-soot-deposit',
  about: 'A matte soot deposit thickest along the ceiling joint and corner, stretching into ragged plumes with ashy speckle, receding and thinning as it clears.',
  params: { reach: 0.55, mottle: 0.55, streaks: 0.6, grain: 1, band: 0.13, phase: 0, clear: 0, lit: 0 },
  thin: '',
  glsl: `${ROUND}vec4 shape(vec2 uv) {
  float dPanel = csfRound(uv, vec2(0.97), 0.06);
  vec2 p = uv / 0.97;
  float ph = fract(p_phase) * 17.3 + 4.1;
  vec2 q = p * vec2(0.84, 1.0);
  float band = max(0.03, p_band);
  float eTop = 1.0 - p.y;
  float eRight = 1.0 - p.x;
  float dJoint = min(eTop, eRight);
  // Distance inward from the cornice seam.
  float ds = max(0.0, dJoint - band * 0.35);
  // Which joint is nearer, so the plume noise runs along it.
  float sideMix = smoothstep(-0.12, 0.12, eRight - eTop);
  float along = mix(p.x, p.y, sideMix);
  float n1 = fbm(q * vec2(2.3, 2.7) + vec2(ph, 2.7));
  float n2 = fbm(q * vec2(5.4, 4.8) - vec2(3.1, ph));
  float n3 = vnoise(q * vec2(25.0, 21.0) * max(0.4, p_grain) + ph);
  // Plumes along the joint: broad lumps, sharper tongues, and thin fingers across the front.
  float lump = fbm(vec2(along * 2.3 + ph * 1.3, 4.4));
  float gt = fbm(vec2(p.x * 5.2 + ph, 1.7));
  float gr = fbm(vec2(7.3, p.y * 5.0 - ph));
  float tongue = mix(gt, gr, sideMix);
  float ft = fbm(vec2(p.x * 13.0 + ph, 2.2));
  float fr = fbm(vec2(5.5, p.y * 13.0 - ph));
  float finger = mix(ft, fr, sideMix);
  // The top-right corner gathers the deepest deposit.
  float corner = exp(-length(vec2(max(eTop, 0.0), max(eRight, 0.0))) * 2.8);
  float reachJ = p_reach * (0.58 + 1.16 * lump + 1.35 * tongue * tongue) * (0.80 + 0.55 * corner);
  reachJ = min(1.9, reachJ + p_streaks * 0.22 * (finger - 0.48));
  // Mottle moves the isocontours around, and clumps break the body into sooty patches.
  float wob = p_mottle * (0.34 * (n1 - 0.5) + 0.22 * (n2 - 0.5) + 0.10 * (n3 - 0.5));
  float raw = (reachJ + wob - ds) / max(0.07, 0.10 + reachJ * 0.22);
  float clump = 0.72 + 0.62 * fbm(q * vec2(4.6, 4.0) + vec2(ph * 0.7, 1.3)) - 0.3 * p_mottle * (1.0 - smoothstep(0.34, 0.58, n2));
  float t = clamp(raw * clump, 0.0, 1.0);
  // Dense caked seam along the cornice and corner.
  float cling = exp(-ds / (0.04 + 0.05 * p_reach)) * (0.82 + 0.18 * corner);
  t = max(t, clamp(cling * 1.15, 0.0, 1.0));
  // Fine speckle scattered ahead of the front.
  float speck = smoothstep(0.80, 0.93, n3) * clamp(1.0 - abs(ds - reachJ - 0.05) * 7.0, 0.0, 1.0) * p_mottle;
  t = max(t, speck * 0.3);
  // Clearing: the thinnest parts go first and the front recedes into the joint and corner.
  float cov = t - p_clear * 1.04;
  float sd = max(dPanel, 0.006 - cov * 0.42);
  float base = fillw(sd, 0.22);
  float deep = clamp(cov * 2.0, 0.0, 1.0);
  float feather = (0.5 + 0.5 * deep) * (0.8 + 0.2 * n3) * (0.82 + 0.18 * smoothstep(0.28, 0.78, n1));
  float soft = step(0.2, EDGE);
  float a = base * mix(1.0, feather, soft);
  // Colour: deep carbon in the thick crust, dusty grey mantle where it thins, pale ashy specks at the edges.
  float ta = clamp(t - p_clear * 0.45, 0.0, 1.0);
  float l0 = (c0.r + c0.g + c0.b) / 3.0;
  vec3 carbon = mix(c0, vec3(l0), 0.40) * (0.16 + 0.10 * n3) * (1.0 - 0.32 * p_lit);
  vec3 mantle = mix(c1, c2, 0.35 + 0.35 * n2) * 0.42 * (1.0 - 0.15 * p_lit);
  vec3 col = mix(mantle, carbon, smoothstep(0.2, 0.75, ta));
  float ash = smoothstep(0.55, 0.86, n3) * (1.0 - smoothstep(0.3, 0.8, ta));
  col = mix(col, c2 * 0.5, ash * 0.45);
  return vec4(inked(col, sd), a);
}`,
});
