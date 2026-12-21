import { defineShape } from '../core/define.ts';

/**
 * The rounded pale mound under the flame. Used as the ordinary 2D fallback of the ground dome mesh:
 * c0 = hot warm-white crown lit by the flame, c1 = cool shaded flank, c2 = warm mid-tone bounce.
 */
export const whiteMound = defineShape({
  name: 'white-mound',
  about: 'A rounded white mound whose crown glows warm under a flame on its crest and whose flank falls into cool shade.',
  params: { lit: 1, wash: 1, sway: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float rx = 0.92;
  float ry = 0.86;
  vec2 q = vec2(uv.x / rx, uv.y / ry);
  vec2 aq = abs(q);
  float p = 2.35;
  float f = pow(max(aq.x, 0.0), p) + pow(max(aq.y, 0.0), p);
  vec2 gr = p * vec2(sign(q.x) * pow(max(aq.x, 0.0), p - 1.0) / rx, sign(q.y) * pow(max(aq.y, 0.0), p - 1.0) / ry);
  float d = (f - 1.0) / max(length(gr), 0.4);
  // Outward normal of the dome face and the flame standing just above the crest.
  vec2 nrm = normalize(vec2(uv.x / (rx * rx), uv.y / (ry * ry)) + vec2(1e-4, 0.0));
  vec2 lp = vec2(p_sway * 0.08, 1.26 + 0.08 * p_sway);
  vec2 ld = lp - uv;
  float dist = length(ld);
  float diff = max(dot(nrm, ld / max(dist, 1e-4)), 0.0);
  float warm = clamp(0.08 + diff * p_lit * p_wash * 1.35 / (1.0 + 1.1 * dist * dist), 0.0, 1.0);
  float softMix = smoothstep(0.15, 0.35, EDGE);
  // Soft themes shade smoothly from the cool flank through the warm mid-tone to the white-hot crown.
  float t1 = smoothstep(0.08, 0.36, warm);
  float t2 = smoothstep(0.42, 0.74, warm);
  vec3 softCol = mix(c1, c2, t1);
  softCol = mix(softCol, c0, t2);
  // Flat themes draw crisp cel bands of the same light.
  float b2 = fillw(0.18 - warm, 0.35);
  float b1 = fillw(0.34 - warm, 0.35);
  float b0 = fillw(0.58 - warm, 0.35);
  vec3 flatCol = mix(c1, mix(c1, c2, 0.6), b2);
  flatCol = mix(flatCol, c2, b1);
  flatCol = mix(flatCol, c0, b0);
  vec3 col = mix(flatCol, softCol, softMix);
  // Cool contact shade along the base rim where the mound meets the ground.
  float contact = mix(step(uv.y, -0.56), 1.0 - smoothstep(-0.74, -0.40, uv.y), softMix);
  col = mix(col, c1, contact * mix(0.55, 0.3, softMix));
  if (EDGE > 0.2) col *= 0.93 + 0.12 * fbm(uv * 4.6 + 11.0 * PLAY);
  col = inked(col, d);
  return vec4(col, fillw(d, 0.85));
}`,
});

/**
 * The warm light the flame throws across the mound face, clipped to the same dome silhouette as whiteMound so it
 * sits on the mound surface exactly: additive glow in soft themes, crisp cel bands in flat ones.
 * c0 = hot core light, c1 = warm main light, c2 = deeper warm falloff.
 */
export const warmMoundLight = defineShape({
  name: 'warm-mound-light',
  about: 'Warm firelight falling across the lit face of the mound, aligned with its dome silhouette.',
  params: { lit: 1, wash: 1, sway: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float rx = 0.92;
  float ry = 0.86;
  vec2 q = vec2(uv.x / rx, uv.y / ry);
  vec2 aq = abs(q);
  float p = 2.35;
  float f = pow(max(aq.x, 0.0), p) + pow(max(aq.y, 0.0), p);
  vec2 gr = p * vec2(sign(q.x) * pow(max(aq.x, 0.0), p - 1.0) / rx, sign(q.y) * pow(max(aq.y, 0.0), p - 1.0) / ry);
  float d = (f - 1.0) / max(length(gr), 0.4);
  vec2 nrm = normalize(vec2(uv.x / (rx * rx), uv.y / (ry * ry)) + vec2(1e-4, 0.0));
  vec2 lp = vec2(p_sway * 0.08, 1.26 + 0.08 * p_sway);
  vec2 ld = lp - uv;
  float dist = length(ld);
  float diff = max(dot(nrm, ld / max(dist, 1e-4)), 0.0);
  float warm = clamp(0.08 + diff * p_lit * p_wash * 1.35 / (1.0 + 1.1 * dist * dist), 0.0, 1.0);
  float domeA = fillw(d, 0.85);
  float softMix = smoothstep(0.15, 0.35, EDGE);
  // Soft themes: a smooth additive wash over the lit face.
  vec3 softCol = mix(c2, c1, smoothstep(0.18, 0.46, warm));
  softCol = mix(softCol, c0, smoothstep(0.46, 0.78, warm));
  float softA = domeA * smoothstep(0.02, 0.30, warm) * 0.85;
  // Flat themes: crisp cel bands of warm light, the cool flank left to the mound underneath.
  float b2 = fillw(0.18 - warm, 0.35);
  float b1 = fillw(0.34 - warm, 0.35);
  float b0 = fillw(0.58 - warm, 0.35);
  vec3 flatCol = mix(c2, c1, b1);
  flatCol = mix(flatCol, c0, b0);
  float flatA = domeA * b2;
  vec3 col = mix(flatCol, softCol, softMix);
  float a = mix(flatA, softA, softMix);
  return vec4(col, a);
}`,
});

/**
 * The warm glow of the flame itself in the air: a soft radial halo in soft themes, crisp cel bands in flat ones.
 * c0 = white-hot heart, c1 = warm amber halo, c2 = deep warm outer glow.
 */
export const flameAura = defineShape({
  name: 'flame-aura',
  about: 'A warm halo of firelight around the flame.',
  params: { glow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 c = vec2(uv.x, uv.y * 0.92);
  float ang = atan(c.y, c.x);
  float wob = 0.025 * sin(ang * 3.0 + PLAY * 6.2831853) + 0.015 * sin(ang * 5.0 - PLAY * 4.1);
  float r = length(c) + wob;
  float g = clamp(p_glow, 0.25, 2.2);
  float softMix = smoothstep(0.15, 0.35, EDGE);
  float fall = clamp(1.0 - r / 0.90, 0.0, 1.0);
  float softA = pow(fall, 1.25) * (0.36 + 0.26 * g);
  vec3 softCol = mix(c2, c1, smoothstep(0.18, 0.52, fall));
  softCol = mix(softCol, c0, smoothstep(0.5, 0.9, fall));
  float r0 = (0.20 + 0.03 * g) + wob;
  float r1 = (0.36 + 0.04 * g) + wob;
  float r2 = (0.52 + 0.05 * g) + wob;
  float b0 = fillw(r - r0, 0.5);
  float b1 = fillw(r - r1, 0.5);
  float b2 = fillw(r - r2, 0.5);
  vec3 flatCol = mix(c2, c1, b1);
  flatCol = mix(flatCol, c0, b0);
  vec3 col = mix(flatCol, softCol, softMix);
  float a = mix(b2, softA, softMix);
  return vec4(col, a);
}`,
});

/**
 * Warm pool of firelight spilled on the ground around the mound base (space: 'ground').
 * c0 = warm main light, c1 = hot core close to the mound, c2 = deeper warm fringe.
 */
export const warmPool = defineShape({
  name: 'warm-pool',
  about: 'A pool of warm firelight spilled on the ground around the foot of the mound.',
  params: { glow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 c = vec2(uv.x, uv.y * 1.04);
  float ang = atan(c.y, c.x);
  float wob = 0.03 * sin(ang * 3.0 + PLAY * 6.2831853) + 0.02 * cos(ang * 5.0 - PLAY * 3.3);
  float r = length(c) + wob;
  float g = clamp(p_glow, 0.25, 2.2);
  float softMix = smoothstep(0.15, 0.35, EDGE);
  float fall = clamp(1.0 - r / 0.90, 0.0, 1.0);
  float softA = pow(fall, 1.2) * (0.5 + 0.3 * g);
  vec3 softCol = mix(c2, c0, smoothstep(0.22, 0.62, fall));
  softCol = mix(softCol, c1, smoothstep(0.55, 0.9, fall));
  float r1 = (0.28 + 0.05 * g) + wob;
  float r2 = (0.62 + 0.06 * g) + wob;
  float b1 = fillw(r - r1, 0.55);
  float b2 = fillw(r - r2, 0.55);
  vec3 flatCol = mix(c0, c1, b1);
  flatCol = mix(flatCol, c2, b2 * (1.0 - b1) * 0.68);
  vec3 col = mix(flatCol, softCol, softMix);
  float a = mix(b2, softA, softMix);
  return vec4(col, a);
}`,
});

/**
 * The standing warm flame. Used as the ordinary fallback of the fire volume and animated from U so it loops
 * seamlessly: whole flicker cycles per layer period, with a white-hot heart and a bending tip.
 * c0 = hot heart, c1 = warm body, c2 = deep outer edge.
 */
export const warmFlame = defineShape({
  name: 'warm-flame',
  about: 'A looping warm flame with a white-hot heart, licking sides and a bending tip.',
  params: { width: 0.5, sway: 0.7, flicker: 0.7, phase: 0, lean: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float h = clamp((uv.y + 0.86) / 1.70, 0.0, 1.0);
  float a1 = 6.2831853 * U * 2.0 + p_phase;
  float a2 = 6.2831853 * U * 3.0 + p_phase * 1.7;
  float lic = p_flicker;
  float bend = p_sway * h * h * (0.30 * sin(a1 - 4.0 * h) + 0.12 * sin(a2 - 8.0 * h) * h) + p_lean * h * h;
  float x = uv.x - bend;
  float taper = pow(max(1.0 - h, 0.0), 0.72);
  float w0 = p_width * 0.80 * taper * smoothstep(0.0, 0.14, h);
  float bodyW = w0 * (1.0 + 0.20 * lic * sin(a2 - 10.0 * h) * h * (1.0 - h) * 4.0);
  float d = abs(x) - bodyW;
  d = max(d, -0.86 - uv.y);
  d = max(d, uv.y - 0.84);
  float radial = clamp(1.0 - abs(x) / max(bodyW, 1e-3), 0.0, 1.0);
  float lift = 1.0 - smoothstep(0.22, 0.95, h);
  float heat = radial * (0.55 + 0.45 * lift);
  float softMix = smoothstep(0.15, 0.35, EDGE);
  vec3 softCol = mix(c2, c1, smoothstep(0.06, 0.40, heat));
  softCol = mix(softCol, c0, smoothstep(0.40, 0.78, heat));
  float q = heat < 0.28 ? 0.0 : (heat < 0.60 ? 0.5 : 1.0);
  vec3 flatCol = mix(c2, c1, clamp(q * 2.0, 0.0, 1.0));
  flatCol = mix(flatCol, c0, clamp(q * 2.0 - 1.0, 0.0, 1.0));
  vec3 col = mix(flatCol, softCol, softMix);
  float a = fillw(d, 0.5);
  a = max(a, EDGE * 0.35 * halo(max(d, 0.0), 0.14));
  col = inked(col, d);
  return vec4(col, a);
}`,
});
