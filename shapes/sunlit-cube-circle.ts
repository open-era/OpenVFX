import { defineShape } from '../core/define.ts';

// Orthographic box in local space. The eye sees the -X, +Y and +Z planes;
// yaw and elevation stay in the first quadrant so no ray is parallel to a face.
export const sunCube = defineShape({
  name: 'sun-cube',
  about: 'A sunlit box with a polished upper bevel and a cool shaded face.',
  params: { yaw: 0.78, elevation: 0.55, gleam: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float a = cos(p_yaw), b = sin(p_yaw);
  float h = sin(p_elevation), v = cos(p_elevation);
  float r = 0.55;
  vec3 base = vec3(a * uv.x + b * h * uv.y, v * uv.y, b * uv.x - a * h * uv.y);
  vec3 eye = vec3(-b * v, h, a * v);
  vec3 reach = (vec3(-r, r, r) - base) / eye;
  float t = min(min(reach.x, reach.z), reach.y);
  vec3 hit = base + eye * t;
  // Three pairs of parallel silhouette edges in the projection.
  float side = abs(uv.x) - r * (a + b);
  float slopeA = (abs(a * uv.y - b * h * uv.x) - r * (a * v + h)) / length(vec2(a, b * h));
  float slopeB = (abs(b * uv.y + a * h * uv.x) - r * (b * v + h)) / length(vec2(b, a * h));
  float d = max(side, max(slopeA, slopeB));
  float up = smoothstep(-0.012, 0.012, min(reach.x, reach.z) - reach.y);
  float sun = smoothstep(-0.012, 0.012, reach.z - reach.x);
  vec3 shade = c1 * (0.42 + 0.24 * (hit.y + r));
  vec3 wall = mix(shade, c0 * (0.74 + 0.21 * (hit.y + r)), sun);
  vec3 cap = mix(c0, c2, 0.55 + 0.25 * p_gleam - 0.13 * hit.x);
  vec3 col = mix(wall, cap, up);
  float ridge = abs(min(reach.x, reach.z) - reach.y) * h;
  float bevel = 1.0 - smoothstep(0.012, 0.046, ridge);
  float streak = 1.0 - smoothstep(0.0, 0.19, abs(hit.x + 0.34 * hit.z + 0.7 - 1.4 * p_gleam));
  col = mix(col, c2, bevel * 0.84 + (1.0 - bevel) * up * streak * 0.55);
  return vec4(inked(col, d), fillw(d, 0.28));
}`,
});

export const sunCatch = defineShape({
  name: 'sun-catch',
  about: 'A cross of reflected sunlight on a box corner.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float d = sqrt(q.x) + sqrt(q.y) - 0.94;
  return vec4(mix(c0, c1, smoothstep(0.0, 0.65, length(q))), fillw(d, 0.35));
}`,
});
