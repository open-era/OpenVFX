import { defineShape } from '../core/define.ts';

// Each tongue leaves the same round coal, then curls away from it as it thins.
export const tossedFlame = defineShape({
  name: 'tossed-flame',
  about: 'A round coal wrapped in three flickering, hooked tongues of fire.',
  params: { beat: 0, bend: 0 },
  glsl: `float lick(vec2 q, float h, float spread, float root, float lean) {
  float t = clamp(q.y / h, 0.0, 1.0);
  float x = root + lean * t + t * (0.10 * sin(p_beat - 5.2*t + root*6.0) + p_bend*t);
  float w = spread * (1.0 - t) * (1.0 + 0.23*sin(8.0*t - p_beat));
  return length(vec2(q.x - x, q.y - t*h)) - w;
}
vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.0, 0.23);
  float coal = length(q) - 0.46;
  float middle = lick(q, 1.08 + 0.09*sin(p_beat), 0.44, 0.0, 0.06);
  float left = lick(q, 0.64 + 0.1*cos(p_beat), 0.21, -0.24, -0.25);
  float right = lick(q, 0.77 - 0.13*sin(p_beat), 0.20, 0.25, 0.19);
  float d = min(min(left, right), min(middle, coal));
  float inner = min(length(q + vec2(0.035, 0.06)) - 0.31, lick(q, 0.67, 0.25, -0.04, 0.03));
  float hot = length(q + vec2(0.045, 0.09)) - 0.19;
  vec3 col = mix(c2, c1, fillw(inner, 0.55));
  col = mix(col, c0, fillw(hot, 0.38));
  return vec4(inked(col, d), fillw(d, 0.53));
}`,
});
