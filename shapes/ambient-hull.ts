// A long wooden hull seen from above, for ambient.polynesian.
import { defineShape } from '../core/define.ts';

/**
 * A long pointed-ended plank of wood from above: c0 the wood, c2 its grain lines, c1 a lit edge along one side. `bow`
 * shapes the ends (2 is a pointed canoe, 6 is nearly square ended). The quad is stretched to the hull, so uv runs
 * -1..1 along its length and across its width. The hull fills 0.92 of its quad so its outline is never cut off. With
 * grain at 0 it is a plain bar in c0 (a seam of light, or a gap).
 */
export const hull = defineShape({
  name: 'hull',
  about: 'A long hull from above: c0 wood, c2 grain, c1 a lit edge. bow 2 pointed .. 6 square ended; grain 0 for a plain bar.',
  params: { bow: 3, grain: 5, lit: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  uv /= 0.92;
  vec2 a = max(abs(uv), vec2(1e-3));
  float f = pow(a.x, p_bow) + pow(a.y, p_bow) - 1.0;
  float g = length(vec2(p_bow * pow(a.x, p_bow - 1.0), p_bow * pow(a.y, p_bow - 1.0)));
  float d = f / max(g, 0.6);
  vec3 col = c0;
  if (p_grain > 0.5) {
    float line = abs(fract(uv.y * p_grain * 0.5 + 0.08 * sin(uv.x * 3.0 + p_grain) + 0.5) - 0.5);
    col = mix(c0, c2, (1.0 - smoothstep(0.05, 0.14, line)) * 0.7);
    col = mix(col, c1, p_lit * (1.0 - smoothstep(0.0, 0.35, -d)) * step(0.0, uv.y));
  }
  return vec4(inked(col, d), fill(d));
}`,
});
