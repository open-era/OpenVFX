import { defineShape } from '../core/index.ts';

export const pipeStainPool = defineShape({
  name: 'pipe-leak-stain-pool',
  about: 'An irregular pooled leak stain with lobed edges and a brighter wet rim.',
  params: { radius: 0.72, lobes: 5, irregular: 0.26, rim: 0.16, phase: 0, spin: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x) + p_phase + p_spin * U;
  float w = 1.0 + p_irregular * (0.5 * sin(a * p_lobes) + 0.32 * sin(a * (p_lobes + 2.0) + 1.9) + 0.5 * (vnoise(vec2(cos(a), sin(a)) * 2.2 + p_phase) - 0.5));
  float edge = p_radius * w;
  float d = r - edge;
  float body = fill(d);
  float rimD = abs(r - edge * 0.84) - p_rim * 0.38;
  float rim = fillw(rimD, 0.12);
  float t = 1.0 - smoothstep(edge * 0.3, edge, r);
  vec3 col = mix(c1, c0, t);
  col = mix(col, c2, rim * 0.7);
  return vec4(inked(col, d), body);
}`,
});
