import { defineShape } from '../core/define.ts';

// A single signed distance keeps the strip unbroken around all four bends.
export const floorBorder = defineShape({
  name: 'floor-border',
  about: 'A recessed strip of light around a foreshortened floor, with a soft reflection on the paving.',
  params: { span: 0.7, depth: 0.4, corner: 0.06, perspective: 0.16, width: 0.05,
    inset: 0, spill: 0, phase: 0, highlights: 0, power: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float slope = p_span * p_perspective / p_depth;
  float side = (abs(uv.x) - p_span + slope * uv.y) * inversesqrt(1.0 + slope * slope);
  vec2 q = vec2(side, abs(uv.y) - p_depth) + p_corner;
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - p_corner + p_inset;
  float band = abs(d) - p_width * 0.5;
  float a = stroke(d, p_width);
  if (p_spill > 0.0 && EDGE > 0.2) {
    float distanceToRail = max(band, 0.0) * (d < 0.0 ? 0.72 : 1.25);
    a = max(a, 0.88 * halo(distanceToRail, p_spill));
  }
  float roll = dot(uv, vec2(1.3, 0.83)) + p_phase;
  float gleam = pow(0.5 + 0.5 * cos(6.2831853 * roll), 6.0);
  float bevel = smoothstep(-0.5, 0.5, d / max(p_width, 0.0001));
  vec3 paint = mix(c0, c1, bevel * p_power);
  paint = mix(paint, c2, p_highlights * gleam);
  return vec4(paint, a);
}`,
});
