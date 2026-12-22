import { defineShape } from '../core/index.ts';

/** One segmented spinning ring: main dashed band, counter-rotating inner guide, radial ticks and an arrival ripple. */
export const spinStackRing = defineShape({
  name: 'spin-stack-ring',
  about: 'One segmented spinning ring with a counter-rotating inner guide, outer ticks and an arrival ripple that expands from its slot.',
  params: {
    radius: 0.6,
    width: 0.08,
    dashes: 5,
    gap: 0.36,
    spin: 0,
    hot: 0,
    ripple: 1,
    close: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  float closeP = clamp(p_close, 0.0, 1.0);
  if (closeP > 0.96) return vec4(0.0);
  float hot = clamp(p_hot, 0.0, 1.0);
  float rip = clamp(p_ripple, 0.0, 1.0);
  vec2 q = rot2(p_spin) * uv;
  float r = length(q);
  float ang = atan(q.y, q.x + 0.000001);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float R = p_radius * (1.0 - 0.12 * closeP * closeP) * (1.0 + 0.04 * hot);
  float wBase = p_width * (1.0 - 0.9 * closeP);
  float wMin = soft > 0.5 ? 0.0 : 0.9 * px * (1.0 - closeP);
  float w = max(wBase, wMin);
  if (w <= 0.0005) return vec4(0.0);

  // Main segmented band, shaded across its width and lit by a rotating runner highlight.
  float n = clamp(floor(p_dashes + 0.5), 1.0, 8.0);
  float gapF = clamp(p_gap, 0.0, 0.85);
  float seg = fract(ang / TAU * n + 0.5);
  float dArc = (abs(seg - 0.5) - 0.5 * (1.0 - gapF)) * (TAU * R / n);
  float dBand = abs(r - R) - 0.5 * w;
  float dMain = max(dBand, dArc);
  float covMain = fillw(dMain, max(w * 1.2, 0.022));

  float across = clamp((r - (R - 0.5 * wBase)) / max(wBase, 1e-4), 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.62, across));
  col = mix(col, c2, smoothstep(0.66, 1.0, across) * (0.28 + 0.5 * hot));
  float centerLine = 1.0 - smoothstep(0.0, max(wBase * 0.26, 1e-4), abs(r - R));
  col = mix(col, c2, centerLine * (0.35 + 0.6 * hot));
  float runner = pow(max(0.0, cos(ang - 0.35)), 10.0);
  col = mix(col, c2, runner * 0.82);
  float a = covMain;
  float glowAmt = soft * halo(max(dMain, 0.0), wBase * 1.7 + 0.05) * (0.42 + 0.32 * hot);

  // Counter-rotating inner guide ring.
  vec2 q2 = rot2(-2.0 * p_spin) * uv;
  float a2 = atan(q2.y, q2.x + 0.000001);
  float R2 = R * 0.72;
  float w2 = max(wBase * 0.42, wMin * 0.8);
  float n2 = n * 2.0;
  float seg2 = fract(a2 / TAU * n2 + 0.5);
  float dA2 = (abs(seg2 - 0.5) - 0.225) * (TAU * R2 / n2);
  float d2 = max(abs(r - R2) - 0.5 * w2, dA2);
  float cov2 = fillw(d2, max(w2 * 1.1, 0.018)) * 0.8;
  vec3 col2 = mix(c2, c0, 0.35 + 0.3 * hot);
  col = mix(col, col2, cov2);
  a = max(a, cov2);
  glowAmt += soft * halo(max(d2, 0.0), w2 * 2.0 + 0.035) * 0.22;

  // Radial ticks just outside the band.
  float R3 = R * 1.13;
  float w3 = max(wBase * 0.5, wMin * 0.9);
  float n3 = n * 2.0;
  float seg3 = fract(ang / TAU * n3 + 0.5);
  float dA3 = (abs(seg3 - 0.5) - 0.16) * (TAU * R3 / n3);
  float d3 = max(abs(r - R3) - 0.5 * w3, dA3);
  float cov3 = fillw(d3, max(w3 * 1.1, 0.016)) * 0.88;
  col = mix(col, mix(c2, c0, 0.25), cov3);
  a = max(a, cov3);

  // Arrival ripple expanding out from the slot.
  if (rip > 0.001 && rip < 0.999) {
    float Rr = p_radius * (1.02 + 0.42 * rip);
    float wR = max(p_width * 0.6 * (1.0 - 0.72 * rip), max(wMin, px * 0.8));
    float dR = abs(r - Rr) - 0.5 * wR;
    float fadeR = (1.0 - rip) * (1.0 - rip) * smoothstep(0.0, 0.08, rip);
    float covR = fillw(dR, max(wR, 0.016)) * fadeR;
    col = mix(col, mix(c2, c0, 0.3), covR);
    a = max(a, covR);
    glowAmt += soft * halo(max(dR, 0.0), wR * 2.2 + 0.05) * fadeR * 0.5;
  }

  return vec4(col, max(a, glowAmt));
}`,
});
