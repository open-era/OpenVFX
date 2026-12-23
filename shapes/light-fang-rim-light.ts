import { defineShape } from '../core/define.ts';

// Shared fang geometry: a pair of curved tapering fangs hanging from a root line near the top of the quad.
// fangT(): 0 at the root, 1 at the tip. fangD(): signed distance to the nearer fang (negative inside).
const FANG_GLSL = `
const float ROOT_Y = 0.62;

vec3 fangD(vec2 uv, float sep, float len, float girth, float curve) {
  float tipY = ROOT_Y - (0.55 + 0.75 * len);
  float best = 1e3;
  float bestT = 0.0;
  float bestSide = 0.0;
  for (int i = 0; i < 2; i++) {
    float s = i == 0 ? -1.0 : 1.0;
    float t = clamp((ROOT_Y - uv.y) / (ROOT_Y - tipY), 0.0, 1.0);
    float cx = s * (sep - curve * 0.22 * t * t);
    float hw = girth * 0.17 * pow(1.0 - t, 0.85) + 0.004;
    float dx = uv.x - cx;
    float d = (abs(dx) - hw) * 0.92;
    d = max(d, tipY - uv.y);
    d = max(d, uv.y - ROOT_Y);
    if (d < best) { best = d; bestT = t; bestSide = s * sign(dx + 1e-5); }
  }
  return vec3(best, bestT, bestSide);
}
`;

/**
 * Two curved fangs hanging from a gum line: a dark enamel silhouette with a faint inner sheen.
 * c0: enamel body (secondary), c1: soft sheen toward the tips (primary).
 */
export const fangBody = defineShape({
  name: 'fang-body',
  about: 'A pair of curved tapering fangs, drawn as a dark silhouette with a faint sheen toward the tips.',
  params: { sep: 0.42, len: 0.7, girth: 1.0, curve: 0.8, glow: 0.0 },
  glsl: `${FANG_GLSL}
vec4 shape(vec2 uv) {
  vec3 f = fangD(uv, clamp(p_sep, 0.2, 0.7), clamp(p_len, 0.3, 1.2), clamp(p_girth, 0.5, 1.8), clamp(p_curve, 0.0, 1.6));
  float sheen = smoothstep(0.0, 1.0, f.y) * 0.7;
  vec3 col = mix(c0 * 0.5, c1 * 0.85, sheen);
  return vec4(inked(col, f.x), fill(f.x));
}`,
});

/**
 * The thin rim light only: a hairline on the lit side of each fang plus a bright travelling glint.
 * p_phase 0..1 is the glint's place along the edge; p_lit (-1..1) chooses which side faces the light.
 * c0: rim line (primary), c1: wider soft edge tone (accent), c2: hot core of the glint (core).
 */
export const fangRim = defineShape({
  name: 'fang-rim',
  about: 'A hairline of rim light along the lit edge of a pair of fangs, with a brighter glint travelling along it.',
  params: { sep: 0.42, len: 0.7, girth: 1.0, curve: 0.8, thin: 1.0, phase: 0.0, lit: 0.0, flare: 0.8, glow: 0.8 },
  glsl: `${FANG_GLSL}
vec4 shape(vec2 uv) {
  float softMix = smoothstep(0.15, 0.35, EDGE);
  vec3 f = fangD(uv, clamp(p_sep, 0.2, 0.7), clamp(p_len, 0.3, 1.2), clamp(p_girth, 0.5, 1.8), clamp(p_curve, 0.0, 1.6));
  float d = f.x;
  float t = f.y;
  // Lit share: 1 on the outer edge when lit = 1, on the inner edge when lit = -1, both when 0.
  float lit = clamp(p_lit, -1.0, 1.0);
  float facing = lit == 0.0 ? 1.0 : smoothstep(-0.3, 0.7, f.z * lit);
  facing = max(facing, 0.28 * smoothstep(0.55, 1.0, t));
  // Hairline hugging the inside of the edge. Never thinner than one art pixel.
  float w = max(0.016 * clamp(p_thin, 0.3, 3.0), PIXEL * 1.0);
  float line = fillw(abs(d + w * 0.6) - w * 0.6, 0.05) * facing;
  // Glint travelling root-to-tip and back along the edge.
  float pos = 0.5 - 0.5 * cos(p_phase * 6.2831853);
  float g = exp(-pow(abs((t - pos) * 4.2), 2.0));
  float flare = clamp(p_flare, 0.0, 1.6);
  float wG = w * (1.0 + 1.6 * flare * g);
  float line2 = fillw(abs(d + wG * 0.6) - wG * 0.6, 0.05) * facing;
  float core = fillw(abs(d + w * 0.5) - w * 0.4, 0.03) * facing * smoothstep(0.25, 0.9, g) * flare;
  vec3 col = mix(c0, c1, 0.25 * (1.0 - g));
  col = mix(col, c2, 0.45 * (1.0 - smoothstep(0.0, 1.0, t)) + 0.3 * g);
  col = mix(col, c2, clamp(core, 0.0, 1.0));
  float a = max(line, line2);
  float outside = max(d, 0.0);
  float bloom = softMix * p_glow * facing * (0.22 + 0.9 * g * flare) * halo(outside, 0.07 + 0.05 * flare) * (1.0 - smoothstep(0.0, 0.01, -d)) * 0.5;
  // The glow also lights a short stretch of the rim just inside the fang.
  float inner = softMix * p_glow * facing * (0.12 + 0.7 * g * flare) * smoothstep(-0.09, 0.0, d) * fill(d);
  float aa = max(max(a, bloom), inner);
  vec3 outCol = mix(c1, col, clamp(a / max(aa, 1e-4), 0.0, 1.0));
  return vec4(outCol, aa);
}`,
});
