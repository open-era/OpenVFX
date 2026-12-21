import { defineShape } from '../core/define.ts';

export const teaChina = defineShape({
  name: 'swinging-teacups-china',
  about: 'Fluted china on a small foot, with an open loop handle, rolled lip and painted blossom.',
  params: { glint: 0, flower: 0, handle: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.14, 0.0);
  float x = abs(q.x);
  float h = clamp((0.38 - q.y) / 0.83, 0.0, 1.0);
  float hull = max(length(vec2(q.x, (q.y - 0.38) * 0.85)) - 0.72, q.y - 0.38);
  float foot = length(vec2(max(x - 0.26, 0.0), q.y + 0.46)) - 0.067;
  vec2 grip = vec2((q.x - 0.71) / p_handle, q.y - 0.035);
  grip.x -= grip.y * 0.32;
  float ear = abs(length(vec2(grip.x, grip.y * 0.96)) - 0.233) - 0.066;
  float lip = (length(vec2(q.x, (q.y - 0.38) * 4.5)) - 0.74) / 4.5;
  float outer = min(min(hull, foot), min(ear, lip));
  float shade = smoothstep(-0.55, 0.85, q.x + 0.55 * h);
  vec3 porcelain = mix(c0, c1, 0.12 + 0.72 * shade);
  float band = q.y - 0.22 - 0.16 * q.x * q.x;
  porcelain = mix(porcelain, c2, stroke(band + 0.09, 0.075));
  vec2 petal = q.xy + vec2(0.04, 0.125);
  float bloom = length(petal) - 0.131 - 0.036 * cos(5.0 * atan(petal.y, petal.x + 0.0001) + p_flower);
  porcelain = mix(porcelain, c2, fillw(bloom, 0.14));
  porcelain = mix(porcelain, c1, fillw(length(petal) - 0.051, 0.06));
  float gleam = length(vec2((q.x + 0.46 - h * h * 0.3 - p_glint) * 2.6, q.y + 0.005)) - 0.123;
  porcelain = mix(porcelain, c0, fillw(gleam, 0.1));
  vec3 loopPaint = mix(c2, c0, smoothstep(-0.18, 0.25, grip.y));
  vec3 col = mix(loopPaint, porcelain, fillw(hull, 0.16));
  col = mix(col, mix(c1, c2, 0.72), fillw(foot, 0.08));
  col = mix(col, c2, fillw(lip, 0.14));
  float well = (length(vec2(q.x, (q.y - 0.38) * 5.6)) - 0.637) / 5.6;
  col = mix(col, mix(c1, c0, smoothstep(0.33, 0.57, q.y) * 0.45), fillw(well, 0.12));
  return vec4(inked(col, outer * 1.45), fillw(outer, 0.32));
}`,
});
