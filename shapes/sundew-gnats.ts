import { defineShape } from '../core/define.ts';

export const sundewGnat = defineShape({
  name: 'sundew-gnat',
  about: 'Two beating, veined wings above a segmented abdomen, round head and splayed legs.',
  params: { beat: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  vec2 axis = normalize(vec2(0.87 - p_beat * 0.45, 0.4 + p_beat * 0.54));
  vec2 wing = vec2(dot(q, axis), dot(q, vec2(-axis.y, axis.x)));
  float wingD = length((wing - vec2(0.49, 0.0)) * vec2(0.54, 1.0)) - 0.212;
  float vein = abs(wing.y + 0.05 * sin(wing.x * 5.0)) - 0.018;
  vec3 wings = mix(c2, c1, 0.68 * smoothstep(0.24, 0.84, wing.x) + 0.26 * fillw(vein, 0.08));
  float back = length((uv - vec2(-0.27, -0.08 + 0.22 * uv.x)) * vec2(0.42, 1.0)) - 0.145;
  float chest = length(uv - vec2(0.035, -0.04)) - 0.19;
  float head = length(uv - vec2(0.29, -0.065)) - 0.143;
  float legs = max(abs(q.y + 0.16 + abs(q.x - 0.26) * 1.35) - max(0.038, PIXEL * 0.52), abs(q.x - 0.27) - 0.18);
  float body = min(min(back, chest), min(head, legs));
  float d = min(wingD, body);
  vec3 shell = mix(c0, c2, 0.28 * smoothstep(-0.18, 0.12, uv.y));
  shell = mix(shell, c1, fillw(length(uv - vec2(0.33, -0.02)) - 0.053, 0.08));
  vec3 col = mix(wings, shell, fillw(body, 0.16));
  return vec4(inked(col, d * 1.8), fillw(d, 0.23));
}`,
});

export const sundewMoon = defineShape({
  name: 'sundew-moon',
  about: 'A slim crescent with a soft outer penumbra.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float d = max(length(uv) - 0.66, 0.63 - length(uv - vec2(0.33, 0.24)));
  vec3 col = mix(c0, c1, smoothstep(-0.52, 0.26, uv.y));
  return vec4(inked(col, d), max(fillw(d, 0.21), 0.23 * EDGE * halo(max(d, 0.0), 0.18)));
}`,
});
