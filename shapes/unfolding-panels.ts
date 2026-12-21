import { defineShape } from '../core/define.ts';

export const foldingScreen = defineShape({
  name: 'unfolding-panels',
  about: 'A chain of vertical hinged leaves and their directional projection on the floor.',
  params: { layer: 0, pairs: 3, height: 0.74, angle: 0.52, travel: 0, cast: 0.81, slant: 0.32, border: 0.09, phase: 0, fold: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Each pair returns to the back rail. Keep its real leaf length constant
  // as rotation trades projected width for depth about the vertical axis.
  float leaf = 0.75 / p_pairs;
  float left = -p_cast * p_height * p_slant * 0.36;
  vec4 angles = vec4(0.0);
  for (int i = 0; i < 4; ++i) {
    float order = float(i) / max(p_pairs - 1.0, 1.0);
    float start = (0.34 + p_phase) * order;
    float t = smoothstep(start, start + 0.66 - p_phase, p_travel);
    float a = mix(p_angle, 1.39 + p_phase * 0.4, (1.0 - t) * p_fold);
    angles[i] = a;
    if (float(i) < p_pairs) left -= leaf * cos(a);
  }
  vec3 rgb = c0;
  float best = 2.0;
  bool shade = p_layer < 0.5;
  // The same point at height h projects upward on the screen or down-light
  // onto the floor. Invert these two bases to address a leaf in local UV.
  vec2 rise = shade ? vec2(p_slant, -1.0) * p_cast * p_height : vec2(0.0, p_height);
  for (int j = 0; j < 8; ++j) {
    if (float(j) < p_pairs * 2.0) {
      float a = angles[j / 2];
      bool lit = j == (j / 2) * 2;
      float dx = leaf * cos(a);
      float depth = leaf * sin(a);
      vec3 hinge = vec3(left, 0.0, lit ? 0.0 : -depth);
      vec3 span = vec3(dx, 0.0, lit ? -depth : depth);
      float pitch = min(0.42, 0.19 / leaf);
      vec2 edge = vec2(span.x, span.z * pitch);
      vec2 delta = uv - vec2(hinge.x, hinge.y + hinge.z * pitch);
      left += dx;
      float det = edge.x * rise.y - edge.y * rise.x;
      if (abs(det) > 0.00001) {
        float s = (delta.x * rise.y - delta.y * rise.x) / det;
        float h = (edge.x * delta.y - edge.y * delta.x) / det;
        vec2 margin = 0.5 - abs(vec2(s,h) - 0.5);
        vec2 dist = margin * abs(det) / vec2(length(rise), length(edge));
        float d = -min(dist.x, dist.y);
        vec3 paint;
        if (shade) {
          // Extend adjacent silhouettes through their shared seam. Only the
          // outline of the union should catch light, not each internal hinge.
          float overlap = min(0.026, 0.32 * dx);
          float side = abs(det) / length(rise);
          float nearLeft = s * side + (j > 0 ? overlap : 0.0);
          float nearRight = (1.0 - s) * side + (float(j + 1) < 2.0 * p_pairs ? overlap : 0.0);
          float join = min(nearLeft, nearRight);
          d = -min(min(join, dist.y + 0.005), min(h, 1.0 - h) * length(rise) + 0.005);
          float farEdge = smoothstep(0.56, 1.0, h);
          paint = mix(c0, c1, 0.12 * farEdge) * (0.22 + 0.29 * h + 0.09 * farEdge);
        } else if (p_layer < 1.5) {
          float sheen = 1.0 - smoothstep(0.0, 0.15, abs(s - 0.34 * h - 0.21 - p_phase));
          paint = mix(c1, c0, lit ? 0.88 : 0.22);
          // A continuous inlaid chevron crosses the seams at matching heights.
          float ridge = mix(0.33, 0.60, lit ? s : 1.0 - s);
          float inlay = 1.0 - smoothstep(0.125, 0.14, abs(h - ridge));
          paint = mix(paint, c2, max(0.94 * inlay, (lit ? 0.38 : 0.15) * sheen));
          paint *= (0.68 + 0.32 * h) * (lit ? 1.0 : 0.72);
        } else {
          float rail = min(margin.x, margin.y * p_height / leaf);
          float rim = (rail - p_border) * dx;
          float cap = max(margin.x - p_border * 1.55, abs(abs(h - 0.5) - 0.32) - 0.05);
          float crossbar = (abs(h - 0.24) - 0.014) * p_height;
          d = max(d - 0.004, min(min(rim, cap * dx), crossbar));
          paint = mix(c1, c0, lit ? 0.9 : 0.53);
          if (s < p_border * 0.48 || cap < 0.0) paint = c2;
        }
        if (d < best) {
          best = d;
          rgb = paint;
        }
      }
    }
  }
  if (shade) return vec4(rgb, fillw(best * 3.0, 0.08) * (1.0 - 0.28 * EDGE * smoothstep(0.15, 0.95, uv.y / rise.y)));
  return vec4(inked(rgb, best * 6.0), fillw(best, 0.08));
}`,
});
