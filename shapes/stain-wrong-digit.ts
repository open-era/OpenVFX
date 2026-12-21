import { defineShape } from '../core/define.ts';

// Shapes for a paper slip with an ink stain spreading around a wrong digit on it.
// uv spans -1..1 across the quad; the paper fills to about 0.9 of it, deckled by fibre noise.

/** Soft contact shadow cast on the floor beneath a paper slip. */
export const slipShadow = defineShape({
  name: 'stain-slip-shadow',
  about: 'Soft contact shadow under a paper slip.',
  params: { feather: 0.16 },
  glsl: `float swdShadowBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float d = swdShadowBox(uv, vec2(0.88), 0.06);
  float a = 1.0 - smoothstep(-p_feather, p_feather * 0.7, d);
  return vec4(c0, a * 0.55);
}`,
});

/** A deckled sheet of ruled paper lying flat, with fibre grain and a narrow torn margin. */
export const paperSlip = defineShape({
  name: 'stain-paper-slip',
  about: 'A deckled sheet of ruled paper lying flat, with fibre grain and a narrow torn margin.',
  params: { torn: 0.62, rules: 0.6, shade: 0.7, seed: 0 },
  glsl: `float swdBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 seedv = vec2(p_seed * 5.7 + 1.3, p_seed * 2.9 + 0.7);
  float grain = fbm(uv * vec2(24.0, 29.0) + seedv);
  float fibre = vnoise(vec2(uv.x * 58.0 + seedv.x, uv.y * 8.0 + seedv.y));
  float bite = p_torn * (0.05 * (fbm(uv * vec2(5.0, 6.0) + seedv) - 0.5)
    + 0.025 * (fbm(uv * vec2(19.0, 15.0) - seedv) - 0.5));
  float d = swdBox(uv, vec2(0.9), 0.05) + bite;
  float rim = smoothstep(-0.22, 0.0, d);
  vec3 col = mix(c0, c1, 0.22 * rim + 0.12 * grain + 0.06 * fibre);
  // Ruled lines across the sheet and a thin margin down the left.
  float rows = 4.0;
  float yl = fract((uv.y + 0.9) / 1.8 * rows);
  float ruled = 1.0 - smoothstep(0.012, 0.028, min(yl, 1.0 - yl));
  ruled *= step(abs(uv.y), 0.83);
  float margin = 1.0 - smoothstep(0.01, 0.024, abs(uv.x + 0.66));
  margin *= step(abs(uv.y), 0.84);
  col = mix(col, c1, clamp(0.46 * ruled * p_rules + 0.55 * margin * p_rules, 0.0, 0.85));
  col = mix(col, c2, 0.24 * smoothstep(0.58, 0.96, fibre) * p_shade);
  return vec4(inked(col, d), fillw(d, 0.4));
}`,
});

/** The ink blot: a ragged ring that creeps outward around the wrong digit and stops at the paper edge. */
export const inkStain = defineShape({
  name: 'stain-ink-ring',
  about: 'A ragged ink blot with a clear centre and fingers, spreading around a digit on paper.',
  params: {
    clearX: 0.3, clearY: 0.3, grow: 1, spread: 0.3, ragged: 0.6, fingers: 10, fingerLen: 0.1,
    seed: 0, paperX: 0.8, paperY: 0.7, wet: 0.85,
  },
  glsl: `float swdBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 seedv = vec2(p_seed * 7.31 + 0.4, p_seed * 3.17 + 1.2);
  float g = clamp(p_grow, 0.0, 1.1);
  vec2 oc = vec2(p_clearX, p_clearY) + g * p_spread;
  float dO = swdBox(uv, oc, min(oc.x, oc.y) * 0.78);
  // Uneven lobes drifting around the ring, then finger-like blots creeping outward.
  float ang = atan(uv.y, uv.x);
  float ang01 = ang / 6.2831853 + 0.5;
  float lobe = 0.62 * sin(ang * 2.0 + p_seed * 5.3) + 0.38 * sin(ang * 3.0 - p_seed * 3.1);
  dO -= p_ragged * 0.11 * g * lobe;
  float fgrow = 0.0;
  if (p_fingers > 0.5) {
    float cell = floor(ang01 * p_fingers);
    float lc = fract(ang01 * p_fingers) - 0.5;
    float rnd = hash21(vec2(cell, p_seed * 13.7));
    float taper = max(0.0, 1.0 - abs(lc * 3.4));
    fgrow = taper * taper * (0.25 + 0.75 * rnd);
  }
  float nA = fbm(uv * 2.1 + seedv);
  float nB = fbm(uv * 6.3 - seedv);
  dO += p_ragged * (0.34 * (nA - 0.5) + 0.16 * (nB - 0.5));
  dO -= fgrow * p_fingerLen * g;
  // The clear pocket around the digit, wobbling slightly so it is not a hard mask.
  float dI = swdBox(uv, vec2(p_clearX, p_clearY), min(p_clearX, p_clearY) * 0.45);
  dI += p_ragged * 0.12 * (fbm(uv * 4.6 + seedv * 2.3) - 0.5);
  // A few small satellite blotches thrown just beyond the creeping front.
  float sat = 1.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float aa = hash21(vec2(fi + 3.1, p_seed * 4.7)) * 6.2831853;
    float rr = 1.05 + 0.17 * hash21(vec2(fi + 9.3, p_seed * 2.3));
    vec2 sc = vec2(cos(aa), sin(aa)) * (vec2(p_clearX, p_clearY) + g * p_spread) * rr;
    float sr = (0.018 + 0.032 * hash21(vec2(fi + 5.7, p_seed * 6.1))) * smoothstep(0.22, 0.62, g);
    sat = min(sat, length(uv - sc) - sr);
  }
  float d = min(max(dO, -dI), sat);
  // The paper edge stops the ink.
  float dP = swdBox(uv, vec2(p_paperX, p_paperY), 0.06) - 0.01;
  d = max(d, dP);
  // Pigment: deep near the digit, main colour mid, a dark tide ring and a wet glint at the front.
  float fromIn = clamp(dI / max(0.02, p_spread * g), 0.0, 1.0);
  float fromOut = clamp(-dO / max(0.02, 0.3 * p_spread * g), 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.35, 0.98, fromIn));
  float mot = fbm(uv * 8.5 + seedv * 2.0);
  col = mix(col, c1, 0.35 * smoothstep(0.32, 0.78, mot));
  float ring = (1.0 - smoothstep(0.0, 0.18, fromOut)) * p_wet;
  col = mix(col, c1, 0.45 * ring);
  float glint = smoothstep(0.05, 0.13, fromOut) * (1.0 - smoothstep(0.13, 0.24, fromOut)) * p_wet;
  col = mix(col, c2, 0.68 * glint);
  return vec4(inked(col, d), fillw(d, 0.45));
}`,
});

/** The wet soak halo: a pale chromatographic band that runs ahead of the ink front. */
export const inkHalo = defineShape({
  name: 'stain-ink-halo',
  about: 'A pale soaked band leading ahead of the spreading ink stain.',
  params: {
    clearX: 0.3, clearY: 0.3, grow: 1, spread: 0.3, lead: 0.08, ragged: 0.6,
    seed: 0, paperX: 0.8, paperY: 0.7,
  },
  glsl: `float swdBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 seedv = vec2(p_seed * 4.1 + 2.2, p_seed * 6.3 + 0.8);
  float g = clamp(p_grow, 0.0, 1.05);
  vec2 oc = vec2(p_clearX, p_clearY) + g * p_spread + p_lead;
  float dO = swdBox(uv, oc, min(oc.x, oc.y) * 0.78);
  float ang = atan(uv.y, uv.x);
  float lobe = 0.62 * sin(ang * 2.0 + p_seed * 5.3) + 0.38 * sin(ang * 3.0 - p_seed * 3.1);
  dO -= p_ragged * 0.11 * g * lobe;
  float nA = fbm(uv * 2.4 + seedv);
  float nB = fbm(uv * 7.0 - seedv);
  dO += p_ragged * (0.34 * (nA - 0.5) + 0.16 * (nB - 0.5));
  float dI = swdBox(uv, vec2(p_clearX, p_clearY), min(p_clearX, p_clearY) * 0.35);
  float d = max(dO, -dI);
  float dP = swdBox(uv, vec2(p_paperX, p_paperY), 0.06) - 0.005;
  d = max(d, dP);
  float cov = max(fillw(d, 0.35), EDGE * 0.45 * halo(max(d, 0.0), 0.045));
  float m = fbm(uv * 8.5 + seedv * 1.9);
  vec3 col = mix(c0, c1, 0.45 * smoothstep(0.35, 0.9, m));
  return vec4(col, min(cov, 1.0));
}`,
});

/** Capillary veins wicking out from the stain front along the paper fibres. */
export const inkTendrils = defineShape({
  name: 'stain-ink-tendrils',
  about: 'Thin wavy capillary veins wicking outward from the ink stain toward the paper edge.',
  params: {
    count: 9, outerX: 0.5, outerY: 0.4, grow: 1, len: 0.2, width: 0.01, seed: 0, paperX: 0.8, paperY: 0.7,
  },
  glsl: `float swdBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  if (p_count < 0.5) return vec4(0.0);
  float n = max(1.0, floor(p_count + 0.5));
  float g = clamp(p_grow, 0.0, 1.0);
  float a01 = atan(uv.y, uv.x) / 6.2831853 + 0.5;
  float cell = floor(a01 * n);
  float lc = fract(a01 * n) - 0.5;
  float rnd = hash21(vec2(cell + 1.0, p_seed * 19.3));
  float rnd2 = hash21(vec2(cell + 5.0, p_seed * 7.1));
  float ang = (cell + 0.5) / n * 6.2831853 - 3.14159265;
  vec2 dir = vec2(cos(ang), sin(ang));
  float r = length(uv);
  vec2 ob = max(vec2(p_outerX, p_outerY), vec2(0.03));
  float r0 = 1.0 / max(length(dir / ob), 0.05);
  float len = p_len * (0.35 + 0.65 * rnd) * g;
  float t = (r - r0 + 0.03) / max(len + 0.03, 0.001);
  float inRange = step(0.0, t) * step(t, 1.0);
  float arc = lc * (6.2831853 * max(r, 0.02) / n);
  float wig = (sin(t * 5.2 + rnd * 21.0) * 0.5 + sin(t * 12.0 + rnd2 * 17.0) * 0.25) * p_len * g;
  float w = p_width * (1.0 - t * 0.85) * (0.5 + 0.5 * rnd);
  float d = abs(arc - wig) - max(w, 0.0008);
  float dP = swdBox(uv, vec2(p_paperX, p_paperY), 0.06) - 0.012;
  d = max(d, dP);
  float cov = fillw(d, 0.12) * inRange * step(0.0001, len);
  vec3 col = mix(c1, c0, smoothstep(0.15, 1.0, t));
  return vec4(col, cov);
}`,
});
