import { defineShape } from '../core/define.ts';

export const oakBlade = defineShape({
  name: 'water-oak-blade',
  about: 'A round-lobed oak blade, with paired side veins, a folded midrib and a bare stalk.',
  params: { breadth: 1, curl: 0.05 },
  glsl: `float oakBranch(vec2 q, vec2 a, vec2 b, float root, float tip) {
  vec2 axis = b - a;
  float along = clamp(dot(q - a, axis) / dot(axis, axis), 0.0, 1.0);
  return length(q - a - along * axis) - mix(root, tip, along);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, (uv.y - p_curl * (uv.x * uv.x - 0.24)) / p_breadth);
  vec2 halfBlade = vec2(q.x + q.y * 0.095, abs(q.y));
  float stem = oakBranch(q, vec2(-0.91, 0.0), vec2(-0.45, 0.0), 0.034, 0.022);
  float blade = oakBranch(q, vec2(-0.51, 0.0), vec2(0.69, 0.0), 0.148, 0.201);
  float veins = oakBranch(q, vec2(-0.60, 0.0), vec2(0.79, 0.0), 0.025, 0.006);
  for (int i = 0; i < 3; i++) {
    float n = float(i);
    float x = -0.54 + n * 0.355;
    float y = 0.225 + n * 0.056 + (i == 1 ? 0.091 : 0.0);
    vec2 base = vec2(x, 0.0);
    vec2 endLobe = vec2(x + 0.125 + n * 0.075, y);
    float branch = oakBranch(halfBlade, base, endLobe, 0.083, 0.128 + n * 0.013);
    blade = min(blade, branch) - 0.023 * pow(max(0.0, 1.0 - abs(blade-branch) / 0.092), 2.0);
    veins = min(veins, oakBranch(halfBlade, base, endLobe, 0.016, 0.004));
  }
  float d = min(stem, blade);
  vec3 face = mix(c1, c0, 0.24 + 0.62 * smoothstep(-0.035, 0.025, q.y) + 0.12 * q.x);
  face = mix(face, c2, 0.38 * smoothstep(-0.10, -0.015, blade) * smoothstep(-0.1, 0.35, q.y));
  face = mix(face, c2, fillw(min(veins, stem), 0.024));
  return vec4(inked(face, d * 1.85), fillw(d, 0.26));
}`,
});
