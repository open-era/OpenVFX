import { defineShape } from '../core/define.ts';

// A cell belongs to a stationary node, not to a moving flake. Its grain can
// rattle inside the cell, then stop at the same place on every later beat.
export const glitterNodes = defineShape({
  name: 'glitter-nodes',
  about: 'Faceted grains drawn into the quiet lines of a standing wave.',
  params: { rows: 5, columns: 30, gap: 0.3, grain: 0.03, phase: 0, drive: 0.3, settle: 0.6, calm: 0, weight: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float row = floor(uv.y / p_gap + 0.5 * p_rows);
  float mid = row - 0.5 * (p_rows - 1.0);
  float span = 0.89 - 0.16 * pow(abs(2.0 * mid / p_rows), 2.0);
  float stepX = 2.0 * span / p_columns;
  float here = floor(uv.x / stepX + 0.5 * p_columns);
  float coverage = 0.0;
  vec3 tint = c0;
  for (int i = -1; i <= 1; i++) {
    float col = here + float(i);
    vec2 key = vec2(col + p_phase, row * 3.1 + PLAY);
    float a = hash21(key);
    float b = hash21(key + vec2(2.37, 3.41));
    float f = hash21(key + vec2(5.08, 0.61));
    float x = stepX * (col + 0.5 - 0.5 * p_columns + (b - 0.5) * 0.62);
    float locked = smoothstep(0.07, p_settle, U - 0.10 * abs(x) + (f - 0.5) * 0.09);
    float loose = (1.0 - locked) * (1.0 - 0.79 * p_calm);
    float phase = T * 33.0 + p_phase + x * 5.0 + row * 3.14159;
    float shake = p_drive * loose * (1.0 - p_calm);
    x += stepX * shake * 0.33 * sin(phase + a * 6.28);
    float dy = (a - 0.5) * (0.93 * loose + 0.06) + shake * (0.15 * sin(phase) + 0.09 * sin(phase * 1.6 + b * 6.28));
    vec2 d = uv - vec2(x, (mid + clamp(dy, -0.44, 0.44)) * p_gap);
    float lit = pow(max(0.0, 1.0 - abs(U - 0.16 - 0.59 * f) * 10.0), 2.0) * (1.0 - p_calm);
    float r = p_weight * max(PIXEL * 0.68, p_grain * (0.63 + 0.62 * b + 0.32 * lit));
    vec2 v = abs(rot2(f * 2.0 + loose * 3.0) * d);
    float edge = max(v.x, v.y) + min(v.x, v.y) * 0.44 - r;
    vec2 star = abs(d);
    float rays = max(star.x, star.y) + 4.3 * min(star.x, star.y) - r * 2.5 * lit;
    float dist = min(edge, rays);
    float body = fillw(dist, r);
    float shine = EDGE * 0.46 * halo(max(0.0, dist), 1.7 * r + 0.001);
    float opacity = max(body, shine);
    if (col >= 0.0 && col < p_columns && row >= 0.0 && row < p_rows && opacity > coverage) {
      vec3 base = f < 0.34 ? c0 : (f < 0.69 ? c1 : c2);
      tint = inked(mix(base, c2, lit * 0.7), dist * 0.21 / max(0.001, r));
      coverage = opacity;
    }
  }
  return vec4(tint, coverage * smoothstep(0.0, 0.18, p_weight));
}`,
});
