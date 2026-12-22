import { defineShape } from '../core/index.ts';

// A four-point twinkle for a needle tip: two crossed slender diamonds meeting at a hot core.
export const needleTipGlint = defineShape({
  name: 'needle-tip-glint',
  about: 'A four-point glint star with long crossed rays and a hot core.',
  params: { reach: 0.84, waist: 0.125, tall: 0.66, core: 0.17, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float lenH = clamp(p_reach, 0.05, 1.0);
  float lenV = lenH * clamp(p_tall, 0.1, 1.0);
  float hw = clamp(p_waist, 0.015, 0.4) * lenH;
  vec2 a = abs(uv);
  float dH = (hw * a.x + lenH * a.y - lenH * hw) / sqrt(lenH * lenH + hw * hw);
  float dV = (lenV * a.x + hw * a.y - lenV * hw) / sqrt(lenV * lenV + hw * hw);
  float r = length(uv);
  float dC = r - p_core;
  float d = min(min(dH, dV), dC);
  float edgeFade = 1.0 - smoothstep(0.66, 0.97, max(a.x, a.y));
  float faint = EDGE * p_bloom * 0.5 * halo(max(d, 0.0), 0.26) * edgeFade;
  float alpha = max(fill(d), faint);
  float along = smoothstep(p_core * 0.5, lenH * 0.85, r);
  vec3 col = mix(c1, c0, along);
  float hot = 1.0 - smoothstep(0.0, p_core, r);
  col = mix(col, c2, hot);
  return vec4(inked(col, d), alpha);
}`,
});
