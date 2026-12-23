// A rounded speech-bubble body for interface effects. The quad is the bubble's own box: the effect sizes it as
// [half-width, half-height], and the corners are worked out in real units, so they stay round at any proportion.
import { defineShape } from '../core/define.ts';

/** A pill or rounded box filling its box: c0 body shading to c2 below, c1 a thin rim inside the edge. `round` is the corner radius as a share of the half-height. */
export const bubble = defineShape({
  name: 'ambient-bubble',
  about: 'A rounded box that fills its quad, round-cornered at any width: body in c0 shading to c2 at the bottom, with a thin rim of c1. round 1 is a pill.',
  params: { round: 1, rim: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 half_ = SIZE;
  float m = 0.12 * half_.y;
  float r = min(half_.x, half_.y) * clamp(p_round, 0.05, 1.0);
  vec2 q = abs(uv * half_) - (half_ - vec2(r + m));
  float dUnits = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  // Distances in uv-like units, taken against the bubble's height so the ink outline stays a sliver.
  float d = dUnits / half_.y;
  vec3 body = mix(c0, c2, 0.75 * (1.0 - smoothstep(-0.9, 0.1, uv.y)));
  vec3 col = mix(c1, body, fill(d + p_rim));
  return vec4(inked(col, d), fill(d));
}`,
});
