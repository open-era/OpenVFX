import { defineShape } from '../core/index.ts';

export const mudTerrace = defineShape({
  name: 'mud-terrace',
  about: 'A cut bank with a rolled lip, a pitted top and damp bands of silt under the overhang.',
  params: { grit: 1, span: 3, wet: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_span, uv.y);
  vec2 seed = vec2(SEED * 25.0, PLAY * 17.0);
  float lumps = vnoise(vec2(q.x * 3.2, 0.0) + seed) - 0.5;
  float grain = vnoise(q * 6.5 + seed);
  float bend = p_grit * (0.14 * lumps + 0.07 * (grain - 0.5));
  float y = uv.y + bend;
  float x = q.x - 0.17 * y;
  float outside = abs(x) - p_span + 0.36 + bend;
  vec2 edge = vec2(outside, abs(y) - 0.78);
  float d = length(max(edge + 0.24, 0.0)) + min(max(edge.x,edge.y) + 0.24, 0.0) - 0.24;
  float cap = smoothstep(0.24,0.34,y + lumps * 0.18);
  float seam = smoothstep(0.05,0.14,abs(y - 0.15 - lumps * 0.17));
  float layers = vnoise(vec2(q.x, y * 5.0) + seed);
  float pit = smoothstep(0.66,0.8,grain);
  vec3 clay = mix(c1, c0, 0.18 + 0.28 * layers + cap * 0.49);
  clay *= (0.48 + 0.29 * seam + cap * 0.19) * (1.0 - 0.38 * pit);
  clay = mix(clay, c2, p_wet * (0.12 + 0.24 * cap) * seam);
  return vec4(inked(clay,d),fillw(d,0.18));
}`,
});
