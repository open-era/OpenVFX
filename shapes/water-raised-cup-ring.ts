import { defineShape } from '../core/define.ts';

/** A circle line like ring, drawn in the middle of a quad twice its size. */
export const cupRipple = defineShape({
  name: 'cup-ripple',
  about: 'A circle line like ring, drawn in the middle of a quad twice its size.',
  params: { radius: 0.7, width: 0.12, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 2.0;
  float d = abs(length(q) - p_radius) - p_width * 0.5;
  float a = max(fill(d), EDGE * 0.55 * p_bloom * halo(max(d, 0.0), p_width * 1.5 + 0.02));
  float inkD = d * max(1.0, 0.12 / max(p_width, 1e-4));
  return vec4(inked(mix(c0, c1, clamp(d / max(p_width, 0.001) + 0.5, 0.0, 1.0)), inkD), a);
}`,
});
