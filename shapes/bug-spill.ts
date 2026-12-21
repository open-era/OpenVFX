import { defineShape } from '../core/define.ts';

export const burrow = defineShape({
  name: 'beetle-burrow',
  about: 'A tapered split in the ground with a chipped lip and a recessed centre.',
  params: { kink: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float x = uv.x + 0.16 * sin(8.0 * y + p_kink) + 0.085 * sin(22.0 * y);
  float edge = abs(x) + 0.82 * abs(y) + 0.08 * sin(34.0 * y + sign(x)) * abs(x) - 0.72;
  float d = max(edge, abs(y) - 0.89);
  vec3 lip = mix(c0, c2, smoothstep(-0.3, 0.3, x));
  vec3 col = mix(c1 * 0.18, lip, smoothstep(-0.21, -0.12, d));
  return vec4(inked(col, d), fillw(d, 0.32));
}`,
});

export const runner = defineShape({
  name: 'scuttling-beetle',
  about: 'Six knees in alternating tripods, two feelers and a split pair of glossy wing cases.',
  params: { phase: 0, stride: 0, reach: 1, drift: 0, members: 4 },
  glsl: `float bugLine(vec2 q, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(q - a - v * clamp(dot(q - a, v) / dot(v, v), 0.0, 1.0));
}
vec4 beetle(vec2 uv, float stride) {
  vec2 q = vec2(uv.x, abs(uv.y));
  float stepX = sign(uv.y) * stride * 0.11;
  float limb = 2.0;
  for (int i = 0; i < 3; i++) {
    float side = float(i) - 1.0;
    float swing = stepX * (2.0 * abs(side) - 1.0);
    vec2 joint = vec2(0.36 * side + swing, 0.44 * p_reach);
    vec2 foot = vec2(0.55 * side + swing - 0.12, (0.63 + 0.1 * abs(side)) * p_reach);
    limb = min(limb, min(bugLine(q, vec2(0.21 * side, 0.1), joint), bugLine(q, joint, foot)));
  }
  float antenna = bugLine(q, vec2(0.47, 0.10), vec2(0.84 + 0.4 * stepX, 0.39));
  float legs = min(limb - 0.073, antenna - 0.057);
  float shell = length((q - vec2(-0.18, 0.0)) * vec2(0.76, 1.0)) - 0.365;
  float head = length(q - vec2(0.395, 0.0)) - 0.235;
  float body = min(shell, head);
  float seam = min(q.y - 0.029, 0.21 - q.x);
  float shellSpot = length((q - vec2(-0.24, 0.19)) * vec2(0.63, 1.0)) - 0.095;
  vec3 coat = mix(c0, c2, fillw(shellSpot, 0.09));
  vec3 col = mix(c1 * 0.55, coat, fillw(max(shell + 0.065, -seam), 0.16));
  col = mix(col, c2, fillw(length(q - vec2(0.47, 0.12)) - 0.065, 0.06));
  float d = min(legs, body);
  return vec4(inked(col, d * 1.65), fillw(d, 0.14));
}
vec4 shape(vec2 uv) {
  vec4 result = vec4(0.0);
  for (int j = 0; j < 3; j++) {
    float k = float(j);
    float wave = p_phase + 2.09 * k;
    float lag = k * 0.052;
    float growth = clamp(min((U - lag) * 10.0, (1.0 - U - 0.035 * k) * 5.0), 0.0, 1.0);
    float magnitude = (1.0 - 0.11 * k) * growth;
    vec2 offset = vec2(0.85 - k * 0.86, sin(3.8 * k) * 1.06);
    offset += vec2(0.45 * sin(wave), 0.48 * cos(wave + k)) * p_drift;
    offset.y *= 0.93 + 0.15 * cos(p_phase * 0.36);
    offset *= smoothstep(0.0, 0.36, U);
    vec2 local = rot2(0.34 * cos(wave)) * (2.75 * uv - offset) / max(0.001, magnitude);
    if (k < p_members && magnitude > 0.0 && max(abs(local.x), abs(local.y)) < 1.0) {
      vec4 bug = beetle(local, sin(p_stride + k * 2.3));
      if (bug.a > result.a) result = bug;
    }
  }
  return result;
}`,
});
