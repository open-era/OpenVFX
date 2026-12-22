import { defineShape } from '../core/define.ts';

/** One solid bar block seen three-quarter in the flat view: front face, bright top face and shaded side face. */
export const stackedBar = defineShape({
  name: 'stacked-bar-climb',
  about: 'A solid bar block seen three-quarter: front, top and side faces with a vertical shade on the front.',
  params: { cx: -0.1, cy: -0.15, a: 0.78, b: 0.55, dx: 0.2, dy: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  // Front face rectangle.
  float dF = max(abs(p.x - p_cx) - p_a, abs(p.y - p_cy) - p_b);
  // Top face parallelogram above the front top edge, shifted by (dx, dy).
  float t = (p.y - (p_cy + p_b)) / max(p_dy, 1e-4);
  float s = (p.x - (p_cx - p_a) - t * p_dx) / max(2.0 * p_a, 1e-4);
  float dT = max(max(-s, s - 1.0), max(-t, t - 1.0)) * min(2.0 * p_a, p_dy);
  // Side face parallelogram right of the front right edge, shifted by (dx, dy).
  float s2 = (p.x - (p_cx + p_a)) / max(p_dx, 1e-4);
  float t2 = (p.y - (p_cy - p_b) - s2 * p_dy) / max(2.0 * p_b, 1e-4);
  float dS = max(max(-s2, s2 - 1.0), max(-t2, t2 - 1.0)) * min(p_dx, 2.0 * p_b);
  float dU = min(dF, min(dT, dS));
  float mT = fillw(dT, 0.2);
  float mS = fillw(dS, 0.2);
  float shade = smoothstep(p_cy - p_b, p_cy + p_b, p.y);
  vec3 front = mix(mix(c0, c2, 0.42), c0, shade);
  vec3 col = mix(front, c1, mT);
  col = mix(col, mix(c2, c1, 0.14), mS * (1.0 - mT));
  return vec4(inked(col, dU), fill(dU));
}`,
});
