import { defineShape } from '../core/define.ts';

/** A rounded glow pool behind text: soft radial light in soft themes, a crisp inked pill in flat ones.
 *  Three colour bands run from the rim (c0) through the middle (c1) to a hot centre (c2). */
export const pulseHalo = defineShape({
  name: 'pulse-cast-glow',
  about: 'A rounded three-band glow pool, soft in light themes and a crisp inked pill in flat ones.',
  params: { power: 1.25, core: 0.65, hot: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.48, 0.16);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.3;
  float r = length(uv);
  float x = clamp(1.0 - r, 0.0, 1.0);
  float fall = pow(x, p_power);
  float w = smoothstep(0.2, 0.65, EDGE);
  float cov = mix(fill(d), fall, w);
  float b0 = smoothstep(0.22, 0.42, x);
  float b1 = smoothstep(0.60, 0.82, x);
  vec3 col = mix(c0, c1, b0);
  col = mix(col, c2, b1 * p_core);
  col = mix(col, c2, smoothstep(0.86, 1.0, x) * p_hot);
  col = mix(inked(col, d), col, w);
  return vec4(col, cov);
}`,
});
