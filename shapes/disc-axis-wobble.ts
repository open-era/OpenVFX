import { defineShape } from '../core/define.ts';

export const axisPlate = defineShape({
  name: 'axis-plate', about: 'A graduated disc with a wedge of reflected light under the leaning spindle.',
  params: { bearing: 0, ticks: 24, offset: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.9;
  float angle = atan(uv.y, uv.x + 0.00001);
  float shine = max(0.0, cos(angle - p_bearing));
  float face = 0.13 + 0.54 * pow(shine, 6.0) + 0.32 * (1.0 - smoothstep(0.18, 0.67, r));
  vec3 col = mix(c0, c1, face);
  float tick = abs(fract((angle - p_offset) * p_ticks / 6.2831853 + 0.5) - 0.5);
  float marks = fillw(max((tick - 0.12) * 4.6 / p_ticks, abs(r - 0.72) - 0.071), 0.08);
  float edge = stroke(r - 0.843, 0.054);
  float trace = stroke(r - 0.59, 0.032);
  col = mix(col, c1, max(edge, trace));
  col = mix(col, c2, max(marks, edge * pow(shine, 12.0)));
  return vec4(inked(col, d), fill(d));
}`,
});

export const axisRay = defineShape({
  name: 'axis-ray', about: 'A projected light spindle, tapering from a fixed point to a hot tip.',
  params: { dx: 0, dy: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 tip = vec2(p_dx, p_dy) / 1.36;
  float f = clamp(dot(uv, tip) / max(dot(tip, tip), 0.0001), 0.0, 1.0);
  float w = mix(0.105, 0.013, f);
  float r = length(uv - f * tip);
  float d = r - w;
  vec3 col = mix(c0, mix(c1, c2, f), smoothstep(0.12, 0.86, r / w));
  return vec4(inked(col, d * 3.0), max(fillw(d, w), EDGE * 0.6 * halo(max(d, 0.0), 0.11)));
}`,
});
