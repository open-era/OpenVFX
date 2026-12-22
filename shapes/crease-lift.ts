import { defineShape } from '../core/define.ts';

/** Orthographic projection of two paper panels hinged along the receding axis. */
export const creaseLift = defineShape({
  name: 'crease-lift',
  about: 'A raised paper fold, its projected shadow, ruling and cut edges.',
  params: { layer: 0, angle: 0.65, depth: 0.66, skew: 0.24, split: 0, rules: 5, trim: 0.06, sweep: 0, side: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y + 0.20 + 0.14 * uv.x);
  vec2 axis = vec2(p_skew, p_depth);
  float rise = 0.62 * sin(p_angle);
  float run = 0.74 * cos(p_angle);
  if (p_layer < 0.5) {
    float x = q.x - q.y * axis.x / axis.y;
    float gap = 1.0 - clamp(abs(x / run + p_split), 0.0, 1.0);
    float d = max(max(q.y, -q.y + 0.46 * rise * gap) - axis.y * 0.5 - 0.012,
                  abs(x + p_split * run) - run - 0.008);
    float shade = 0.43 - 0.21 * gap;
    return vec4(c0 * shade, EDGE < 0.2 ? fill(d) : 0.48 * fillw(d, 0.7));
  }
  // Invert the local basis of the visible wing. Both meet at exactly the same line.
  vec2 local = q - vec2(0.0, rise);
  float across = local.x * axis.y - local.y * axis.x;
  float wing = across < 0.0 ? -1.0 : 1.0;
  vec2 edge = vec2((wing - p_split) * run, -rise);
  float det = edge.x * axis.y - edge.y * axis.x;
  float s = across / det;
  float t = (local.y * edge.x - local.x * edge.y) / det + 0.5;
  float side = abs(det) / length(axis);
  float end = abs(det) / length(edge);
  float d = max((s - 1.0) * side, (abs(t - 0.5) - 0.5) * end);
  float seam = abs(across) / length(axis);
  float keep = abs(p_side) < 0.5 ? 1.0 : step(-0.008, across * p_side / length(axis));
  if (p_layer < 1.5) {
    float light = smoothstep(0.0, 0.85, rise);
    vec3 face = mix(c0, c1, 0.18 + 0.64 * s * s);
    if (wing > 0.0) face = mix(face, c2, 0.35 + 0.64 * light);
    face *= 1.0 - 0.16 * s - 0.11 * (1.0 - t);
    face = mix(face, c2, 0.35 * (1.0 - smoothstep(0.0, 0.055, seam)));
    return vec4(inked(face, d * 2.0), fillw(d, 0.15) * keep);
  }
  if (p_layer < 2.5) {
    float line = abs(fract(t * p_rules + 0.5) - 0.5) * end / p_rules;
    float margin = abs(s - 1.0 + p_trim) * side;
    float rule = stroke(line, 0.013) * fillw(max(s - 0.95 + p_trim, abs(t - 0.5) - 0.42), 0.05);
    float border = stroke(margin, 0.016) * fillw(abs(t - 0.5) - 0.46, 0.06);
    float detail = smoothstep(1.1 * PIXEL, 2.0 * PIXEL + 0.001, end / p_rules);
    return vec4(mix(c0, c1, border), max(rule * step(0.5, detail), border) * fillw(d, 0.08) * keep);
  }
  float glint = 1.0 - smoothstep(0.0, 0.28, abs(t - p_sweep));
  float ridge = stroke(seam, 0.019 + 0.018 * glint);
  float lip = stroke(d + 0.009, 0.015);
  vec3 rim = mix(c1, c0, step(0.5, t));
  return vec4(mix(rim, mix(c0, c2, glint), ridge), max(lip, ridge * fillw(d, 0.09)) * keep);
}`,
});
