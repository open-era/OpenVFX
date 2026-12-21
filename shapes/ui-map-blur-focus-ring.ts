import { defineShape } from '../core/define.ts';

// The tip stays at the origin even as the pin grows. The two flanks meet
// the circular head at its lower tangents, leaving the map visible through it.
export const waypointPin = defineShape({
  name: 'map-focus-pin',
  about: 'Hollow location pin with a bevel around the opening and a pointed foot.',
  params: { eye: 0.14 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv - vec2(0.0, 0.62));
  float wall = uv.y < 0.475 ? abs(uv.x) * 0.875 - uv.y * 0.484 : r - 0.30;
  float d = max(wall, p_eye - r);
  vec3 face = mix(c1, c0, smoothstep(-0.18, 0.30, uv.y * 0.52 - uv.x - 0.18));
  face = mix(c2, face, smoothstep(p_eye + 0.018, p_eye + 0.045, r));
  return vec4(inked(face, d * 2.0), fillw(d, 0.28));
}`,
});

export const approachDots = defineShape({
  name: 'map-focus-route',
  about: 'A dotted approach curving from the edge of the map window to the selected point.',
  params: { count: 6, progress: 1, bend: 0.14 },
  glsl: `vec4 shape(vec2 uv) {
  float pathD = 2.0;
  for (int i = 0; i < 8; i++) {
    float j = float(i);
    float t = 1.0 - j / p_count;
    float curve = p_bend * (1.0 - cos(6.2831853 * t)) * (t - 0.26) * 1.8;
    vec2 point = vec2(-0.68 * t - curve * 0.61, -0.53 * t + curve * 0.79);
    float arrive = clamp(p_progress * p_count - j, 0.0, 1.0);
    if (j < p_count && arrive > 0.0) {
      float radius = max(0.046, PIXEL * 0.65) * arrive;
      pathD = min(pathD, length(uv - point) - radius);
    }
  }
  float endD = abs(length(uv) - 0.079) - max(0.024, PIXEL * 0.5);
  float d = min(pathD, endD);
  return vec4(mix(c0, c1, step(endD, pathD)), fillw(d, 0.085));
}`,
});

export const mapRim = defineShape({
  name: 'map-focus-rim',
  about: 'A crisp two-tone boundary separating the readable map from the blurred outskirts.',
  params: { width: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  float dist = length(uv) - 1.0 / 1.3;
  float width = max(p_width, PIXEL * 1.3);
  float d = abs(dist) - 0.5 * width;
  vec3 face = mix(c0, c1, smoothstep(-0.02, 0.30, dist / width));
  return vec4(face, fillw(d, 0.09));
}`,
});

export const compassScale = defineShape({
  name: 'map-focus-compass',
  about: 'Bearing marks on a broken outer dial with a long north arrow.',
  params: { radius: 0.73, span: 0.38 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float r = length(uv);
  float along = max(q.x, q.y) - p_radius;
  float across = min(q.x, q.y);
  float rail = max(abs(r - p_radius) - max(0.018, PIXEL * 0.5), across - p_span);
  float tick = max(abs(along - 0.015) - 0.067, across - 0.023);
  float arrow = max(abs(uv.x) + (uv.y - p_radius) * 0.46 - 0.072, p_radius - uv.y - 0.045);
  float d = min(rail, min(arrow, tick));
  vec3 paint = mix(c0, c1, step(min(arrow, tick), rail));
  if (arrow < 0.0 && uv.x < 0.0) paint = c2;
  return vec4(paint, fillw(d, 0.12));
}`,
});
