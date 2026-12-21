import { defineShape } from '../core/define.ts';

export const sillShadow = defineShape({
  name: 'potted-plant-sway',
  about: 'Skewed window light, bowed petioles with drooping blades and the fixed shadow of a rimmed flowerpot.',
  params: { pass: 0, leaves: 7, breadth: 0.091, spread: 0.69, height: 1.07, potWidth: 0.29,
    slant: 0.13, turn: 0, drift: 0, flutter: 0, tone: 0.22 },
  glsl: `float potBox(vec2 q, vec2 h, float r) {
  vec2 e = abs(q) - h + r;
  return length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - r;
}
float potBlade(vec2 q, vec2 a, vec2 b, float width, float curl) {
  vec2 axis = b - a;
  float len = max(length(axis), 0.01);
  vec2 along = axis / len;
  float x = dot(q - a, along);
  float t = clamp(x / len, 0.0, 1.0);
  float bulge = 4.0 * t * (1.0 - t);
  float y = dot(q - a, vec2(-along.y, along.x)) - curl * bulge;
  return max(abs(y) - width * bulge * (1.22 - 0.52 * t), max(-x, x - len));
}
vec4 shape(vec2 uv) {
  if (p_pass < 0.5) {
    vec2 q = vec2(uv.x - 0.115 * uv.y, uv.y - p_slant * uv.x);
    float pane = potBox(q, vec2(0.792, 0.812), 0.027);
    float bar = min(abs(q.x + 0.48) - 0.021, abs(q.y - 0.57) - 0.018);
    float d = max(pane, -bar);
    vec3 light = mix(c0, c2, smoothstep(-0.69, 0.78, q.x + 0.56 * q.y));
    light = mix(light, c1, 0.48 * smoothstep(0.23, 0.84, -q.y));
    return vec4(inked(light, d), fill(d) * (EDGE > 0.2 ? 0.63 : 1.0));
  }
  vec2 q = uv - vec2(0.0, -0.292);
  float d = 2.0;
  if (p_pass < 1.5) {
    for (int i = 0; i < 8; i++) {
      float j = float(i);
      if (j < p_leaves) {
        float side = mod(j, 2.0) < 0.5 ? -1.0 : 1.0;
        float tier = floor((j + 1.0) * 0.5);
        float levels = floor((p_leaves - (side < 0.0 ? 1.0 : 0.0)) * 0.5);
        float f = pow(tier / levels, 0.76);
        float shift = side * f;
        float h = 1.0 - 0.79 * f * f - 0.085 * side * f;
        float breeze = p_drift * h + p_flutter * (0.12 * side - 0.07 * f);
        vec2 root = vec2(0.11 * shift, -0.034);
        vec2 end = vec2(p_spread * shift + breeze + p_turn * h, p_height * h - breeze * shift * 0.38);
        vec2 joint = vec2(end.x * 0.53, p_height * (0.60 - 0.29 * f * f) - 0.045 * side * f);
        if (j == 0.0) joint.x -= 0.025;
        float t = clamp((q.y - root.y) / (joint.y - root.y), 0.0, 1.0);
        vec2 stem = mix(root, joint, t);
        stem.x -= (shift * 0.06 + 0.22 * breeze) * 4.0 * t * (1.0 - t);
        float stalk = length(q - stem) - max(PIXEL * 0.76, mix(0.029, 0.019, t) * (1.0 + 0.42 * f * f));
        float blade = potBlade(q, mix(joint, root, 0.035), end, p_breadth * (1.0 + 0.09 * side), side * (0.02 + 0.058 * f) + 0.12 * p_flutter);
        d = min(d, min(stalk, blade));
      }
    }
  } else {
    float w = p_potWidth;
    float body = max(abs(q.x) - w * (0.92 + 0.76 * q.y), abs(q.y + 0.215) - 0.177);
    float lip = potBox(q + vec2(0.0, 0.04), vec2(w, 0.055), 0.019);
    float saucer = potBox(q + vec2(0.0, 0.407), vec2(0.82 * w, 0.031), 0.025);
    d = min(body, min(lip, saucer));
  }
  vec3 shade = mix(c1, c0, 0.12) * p_tone;
  float edge = halo(max(d, 0.0), 0.048) * 0.31 * EDGE;
  return vec4(inked(shade, d), max(fillw(d, 0.21), edge));
}`,
});
