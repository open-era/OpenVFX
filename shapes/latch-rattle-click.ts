import { defineShape } from '../core/index.ts';

// The latch is drawn in shape coordinates: half-width 1 is the hardware half span, y up.
// The bolt, knob and pin live in their own frame shifted by p_shift and rocked by p_tilt about the pivot.
export const slideBoltRig = defineShape({
  name: 'latch-rattle-rig',
  about: 'A riveted two-plate slide bolt bridging a door seam, with guide straps, a round pull knob and a bright glint.',
  params: { shift: 0, lift: 0, tilt: 0, bar: 0.09, gleam: 0, shine: -2, band: 0.16 },
  glsl: `float rbox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
vec3 screwAt(vec3 col, vec2 q, vec2 c) {
  vec2 s = q - c;
  float head = length(s) - 0.048;
  float rim = fillw(head, 0.15) - fillw(head + 0.016, 0.15);
  vec2 r = vec2(0.64 * s.x - 0.77 * s.y, 0.77 * s.x + 0.64 * s.y);
  float slot = max(abs(r.x) - 0.009, abs(r.y) - 0.032);
  col = mix(col, c1 * 0.42, fillw(head - 0.018, 0.15) - fillw(head, 0.15));
  col = mix(col, mix(c1 * 0.75, c0, 0.5), fillw(head, 0.15));
  col = mix(col, c2, 0.5 * max(rim, 0.0));
  col = mix(col, c1 * 0.4, 0.9 * fillw(slot, 0.08) * fillw(head + 0.014, 0.12));
  return col;
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  vec2 pivot = vec2(0.03, 0.0);
  float plateL = rbox(q - vec2(-0.36, 0.0), vec2(0.46, 0.36), 0.075);
  float plateR = rbox(q - vec2(0.62, 0.0), vec2(0.27, 0.38), 0.075);
  float plates = min(plateL, plateR);
  float channel = rbox(q - vec2(0.02, 0.0), vec2(0.78, 0.19), 0.06);

  vec2 rel = q - vec2(p_shift, p_lift) - pivot;
  float cs = cos(p_tilt), sn = sin(p_tilt);
  vec2 bq = vec2(cs * rel.x + sn * rel.y, -sn * rel.x + cs * rel.y) + pivot;
  float bar = rbox(bq - vec2(0.03, 0.0), vec2(0.55, p_bar), 0.035);
  vec2 kc = bq - vec2(-0.59, 0.0);
  float klen = length(kc);
  float knob = klen - 0.135;
  float bolt = min(bar, knob);

  float strap1 = rbox(q - vec2(-0.36, 0.0), vec2(0.055, 0.215), 0.045);
  float strap2 = rbox(q - vec2(-0.10, 0.0), vec2(0.055, 0.215), 0.045);
  float strap3 = rbox(q - vec2(0.46, 0.0), vec2(0.062, 0.225), 0.048);
  float straps = min(min(strap1, strap2), strap3);

  vec3 shade = c1 * 0.36;
  float sheen = 0.5 + 0.5 * cos(q.x * 3.4 + q.y * 5.2 + 0.6);
  vec3 col = mix(c1, c0, 0.32);
  // Two mounting plates on either side of the seam.
  vec3 faceL = mix(c1 * 0.86, c0, clamp(0.30 + 0.38 * (q.y / 0.36) + 0.16 * sheen, 0.0, 1.0));
  vec3 faceR = mix(c1 * 0.86, c0, clamp(0.28 + 0.38 * (q.y / 0.38) + 0.16 * sheen, 0.0, 1.0));
  col = mix(col, faceL, fillw(plateL, 0.6));
  col = mix(col, faceR, fillw(plateR, 0.6));
  float rimL = fillw(plateL + 0.032, 0.2) - fillw(plateL + 0.072, 0.2);
  float rimR = fillw(plateR + 0.032, 0.2) - fillw(plateR + 0.072, 0.2);
  col = mix(col, c2, 0.45 * max(rimL, rimR));
  // Recessed slide channel bridging the seam.
  col = mix(col, shade, fillw(channel, 0.4));
  col = mix(col, c1 * 0.58, 0.65 * (fillw(channel + 0.026, 0.2) - fillw(channel + 0.062, 0.2)));

  col = screwAt(col, q, vec2(-0.68, 0.255));
  col = screwAt(col, q, vec2(-0.68, -0.255));
  col = screwAt(col, q, vec2(-0.20, 0.255));
  col = screwAt(col, q, vec2(-0.20, -0.255));
  col = screwAt(col, q, vec2(0.77, 0.265));
  col = screwAt(col, q, vec2(0.77, -0.265));

  // The sliding bolt bar, bright along its top edge.
  float by = bq.y / max(p_bar, 0.012);
  vec3 steel = mix(c1 * 0.9, c2, clamp(0.46 + 0.46 * by, 0.0, 1.0));
  steel = mix(steel, c0, 0.62 * fillw(abs(by - 0.44) - 0.14, 0.18));
  steel = mix(steel, c1 * 0.58, 0.6 * fillw(by + 0.7, 0.2));
  col = mix(col, steel, fillw(bar, 0.3));
  // Round pull knob: outer disc, dark dish, bright pin.
  vec3 knobCol = mix(c1 * 0.84, c2, clamp(0.5 + 0.38 * (kc.y / 0.135), 0.0, 1.0));
  knobCol = mix(knobCol, c1 * 0.48, 0.82 * fillw(klen - 0.088, 0.2));
  knobCol = mix(knobCol, c0, 0.85 * fillw(klen - 0.048, 0.16));
  col = mix(col, knobCol, fillw(knob, 0.3));
  // Straps over the bolt.
  vec3 strapCol = mix(c1 * 0.88, c0, clamp(0.46 + 0.44 * (q.y / 0.22), 0.0, 1.0));
  strapCol = mix(strapCol, c2, 0.6 * fillw(abs(q.y - 0.095) - 0.022, 0.08));
  col = mix(col, shade, 0.8 * (fillw(straps - 0.024, 0.15) - fillw(straps, 0.15)));
  col = mix(col, strapCol, fillw(straps, 0.25));

  // Click glint band sweeping across the metal.
  float diag = q.x - 0.55 * q.y;
  float band = 1.0 - smoothstep(0.0, max(p_band, 0.02), abs(diag - p_shine));
  float flash = clamp(p_gleam, 0.0, 1.0);
  col = mix(col, c2, clamp(0.9 * flash * band + 0.26 * flash, 0.0, 0.94));
  float d = min(min(plates, channel), min(bolt, straps));
  return vec4(inked(col, d), fillw(d, 0.55));
}`,
});

export const rattleMarks = defineShape({
  name: 'latch-rattle-marks',
  about: 'Short pairs of vibration arcs above and below the knob and keeper that flicker with every knock.',
  params: { amount: 1, phase: 0, shift: 0 },
  glsl: `float arcPair(vec2 q, float cx, float span, float rr) {
  vec2 p = vec2(q.x - cx, q.y);
  float ring = abs(length(p) - rr) - 0.022;
  float lateral = abs(q.x - cx) - span;
  float top = max(max(ring, lateral), 0.10 - q.y);
  float bottom = max(max(ring, lateral), q.y + 0.10);
  return max(fillw(top, 0.12), fillw(bottom, 0.12));
}
vec4 shape(vec2 uv) {
  float amt = clamp(p_amount, 0.0, 1.0);
  float span = 0.225 * (0.4 + 0.6 * amt);
  float cxKnob = -0.40 + p_shift * 0.55;
  float cov = 0.0;
  // Knob side.
  float f1 = 0.5 + 0.5 * sin(6.2831853 * (p_phase + 0.02));
  if (f1 > 0.34) cov = max(cov, arcPair(uv, cxKnob, span, 0.455 + 0.04 * f1));
  float g1 = 0.5 + 0.5 * sin(6.2831853 * (p_phase * 1.07 + 0.29));
  if (g1 > 0.5) cov = max(cov, arcPair(uv, cxKnob, span, 0.57 + 0.035 * g1));
  // Keeper side.
  float f2 = 0.5 + 0.5 * sin(6.2831853 * (p_phase + 0.31));
  if (f2 > 0.34) cov = max(cov, arcPair(uv, 0.46, span, 0.455 + 0.04 * f2));
  float g2 = 0.5 + 0.5 * sin(6.2831853 * (p_phase * 1.07 + 0.58));
  if (g2 > 0.5) cov = max(cov, arcPair(uv, 0.46, span, 0.57 + 0.035 * g2));
  float rr = length(uv);
  vec3 col = mix(c0, c1, clamp((rr - 0.42) / 0.22, 0.0, 1.0));
  return vec4(col, cov);
}`,
});

export const clickStar = defineShape({
  name: 'latch-click-star',
  about: 'A hot four-point click star with short diagonal rays and a bright solid centre.',
  params: { reach: 1, slim: 0.16, core: 0.26 },
  glsl: `float ray(vec2 q, float len, float halfw) {
  float t = clamp(1.0 - q.x / max(len, 0.001), 0.0, 1.0);
  return max(q.x - len, q.y - halfw * t);
}
vec4 shape(vec2 uv) {
  float len = max(p_reach, 0.04);
  float w = p_slim * len;
  vec2 q = abs(uv);
  vec2 dq = abs(vec2(uv.x + uv.y, uv.y - uv.x) * 0.70710678);
  float d1 = ray(q, len, w);
  float d2 = ray(vec2(q.y, q.x), len, w);
  float d3 = ray(dq, len * 0.56, w * 0.66);
  float d4 = ray(vec2(dq.y, dq.x), len * 0.56, w * 0.66);
  float d = min(min(d1, d2), min(d3, d4));
  float r = length(uv);
  float coreR = max(p_core * len, 0.02);
  float hot = 1.0 - smoothstep(coreR * 0.5, coreR * 1.25, r);
  vec3 col = mix(c1, c2, clamp(r / max(len, 0.001), 0.0, 1.0));
  col = mix(col, c0, hot);
  return vec4(col, fillw(d, 0.3));
}`,
});
