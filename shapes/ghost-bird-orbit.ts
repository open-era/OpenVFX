import { defineShape } from '../core/define.ts';

export const ghostBird = defineShape({
  name: 'ghost-bird-orbit',
  about: 'A banking swallow seen from above, with swept flight feathers and two streaming tail tips.',
  params: { beat: 0.5, fork: 0.7 },
  glsl: `float quill(vec2 p, vec2 a, vec2 b, float r, float tip) {
  vec2 v = b - a;
  float t = clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0);
  return length(p - a - t * v) - mix(r, tip, t);
}
vec4 shape(vec2 uv) {
  // Reserve a soft border for the outer primaries and their rim light during shrinkage.
  vec2 p = 1.23 * vec2(uv.x, abs(uv.y));
  float chest = quill(p, vec2(0.12, 0.0), vec2(-0.46, 0.0), 0.148, 0.048);
  float head = length(p - vec2(0.33, 0.0)) - 0.116;
  float beak = quill(p, vec2(0.39, 0.0), vec2(0.59, 0.0), 0.066, 0.004);
  float body = min(min(chest, head), beak);
  vec2 t = p;
  t.y -= 0.34 * pow(max(0.0, -p.x - 0.31), 2.0);
  float tail = quill(t, vec2(-0.27, 0.018), vec2(-p_fork, 0.12), 0.086, 0.002);
  vec2 w = p;
  w.y /= 0.65 + 0.35 * p_beat;
  w.x += (1.05 - 0.42 * p_beat) * w.y * w.y - 0.39 * w.y;
  float wing = quill(w, vec2(-0.015, 0.11), vec2(0.065, 0.47), 0.207, 0.16);
  float plume = 1.0;
  for (int i = 0; i < 5; i++) {
    float j = float(i);
    float f = quill(w, vec2(0.132 - 0.068*j, 0.47 - 0.048*j),
      vec2(0.102 - 0.127*j, 0.925 - 0.106*j), 0.102 - j*0.006, 0.018);
    plume = min(plume, f);
  }
  float d = min(min(body, tail), min(wing, plume));
  float inner = smoothstep(0.0, 0.115, -d);
  vec3 col = mix(c2, c0, smoothstep(-0.35, 0.16, w.x));
  col = mix(col, c1, 0.84 * (1.0 - inner));
  col = mix(col, c1, fillw(body + 0.03, 0.12));
  col = mix(col, c2, fillw(length(p - vec2(0.356, 0.048)) - 0.026, 0.04));
  float aura = 0.33 * smoothstep(0.2, 0.8, EDGE) * halo(max(d, 0.0), 0.115);
  return vec4(inked(col, d), max(fillw(d, 0.19), aura));
}`,
});
