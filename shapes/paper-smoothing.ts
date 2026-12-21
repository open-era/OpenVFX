import { defineShape } from '../core/define.ts';

/** All the printing and the cut edge use the same inverse displacement as the paper. */
export const pressedLeaf = defineShape({
  name: 'pressed-leaf',
  about: 'A punched sheet with travelling relief, a ruled face and a turned corner.',
  params: { layer: 0, front: 0, height: 0.05, waves: 3, aspect: 0.64, rows: 7, fold: 0.2, salt: 0, drift: 0.35 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x - uv.y * 0.075, uv.y);
  vec2 v = q - vec2(0.07 * sin(p_salt), 0.04 * cos(p_salt));
  v.y *= 1.14;
  float r = length(v) + 0.031 * sin(v.x * 7.0 + p_salt) * sin(v.y * 8.0)
    + 0.016 * sin(9.0 * v.y + v.x * 4.0 + p_salt);
  // Ahead of the press are old wrinkles. Its leading lip picks them up and runs them out.
  float gap = r - p_front;
  float raised = smoothstep(-0.06, 0.14, gap) * (0.62 + 0.38 * (1.0 - smoothstep(0.16, 0.46, gap)));
  float phase = (r - p_front * p_drift) * p_waves * 6.2831853 + p_salt;
  // Keep the inverse map single-valued even where very tight folds meet a cut edge.
  float bend = p_height / (1.0 + 1.24 * p_height * p_waves * 6.2831853);
  float lift = raised * bend * sin(phase);
  q.y -= lift;
  q.x -= lift * v.x * 0.55;
  vec2 edge = vec2(0.765, p_aspect) - q;
  float cut = (p_fold - edge.x - edge.y) * 0.7071;
  float page = max(max(abs(q.x) - 0.765, abs(q.y) - p_aspect), cut);
  float slot = p_aspect * 0.67;
  float hole = length(vec2(q.x + 0.689, abs(abs(q.y) - slot * step(slot * 0.5, abs(q.y))))) - 0.032;
  page = max(page, -hole);
  float mask = fillw(page, 0.13);
  float flap = max(cut, max(edge.x, edge.y) - p_fold);
  if (p_layer < 0.5) {
    float fibre = vnoise(vec2(q.x * 52.0, q.y * 133.0) + p_salt);
    float tint = 0.15 + 0.08 * fibre + 0.11 * (0.6 - q.y);
    vec3 stock = mix(c0, c1, tint);
    stock = mix(stock, c2, 0.64 * fillw(abs(page + 0.027) - 0.012, 0.03));
    return vec4(inked(stock, page * 2.0), mask);
  }
  if (p_layer < 1.5) {
    float incidence = dot(v, vec2(-0.56, 0.83)) / max(length(v), 0.08);
    float slope = cos(phase) * incidence - 0.24 * sin(phase);
    float strength = raised * p_height * 17.0;
    float band = smoothstep(0.035, 0.93, abs(slope) * strength);
    vec3 face = mix(c0, c1, smoothstep(-0.36, 0.48, slope));
    face = mix(face, c2, 0.8 * smoothstep(0.35, 0.95, slope));
    return vec4(face, mask * band);
  }
  if (p_layer < 2.5) {
    float pitch = 1.55 * p_aspect / p_rows;
    float row = (q.y + 0.8 * p_aspect) / pitch;
    float rule = abs(fract(row + 0.5) - 0.5) * pitch;
    float line = stroke(rule, 0.016) * fillw(max(abs(q.x) - 0.637, max(-row - 0.2, row - p_rows + 0.8)), 0.05);
    float binding = fillw(q.x + 0.565, 0.08);
    float eyelet = stroke(hole - 0.01, 0.016);
    float margin = max(binding, stroke(q.x + 0.531, 0.015));
    vec3 printColor = mix(c0, c1, margin * (1.0 - eyelet));
    return vec4(inked(printColor, page * 2.0), mask * max(line, margin));
  }
  vec3 back = mix(c0, c1, smoothstep(0.0, p_fold * 0.68, -cut));
  return vec4(inked(back, flap * 2.7), mask * fillw(flap, 0.08));
}`,
});
