import { defineShape } from '../core/define.ts';

// Work in the moving air's coordinates so individual grains return on the in-breath.
export const pollenVeil = defineShape({
  name: 'breathing-pollen-veil',
  about: 'An airy scatter of scalloped pollen grains with offset pores and a soft skirt of dust.',
  params: { rows: 6, grain: 0.2, swirl: 0, sway: 0, salt: 1, detail: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 air = rot2(p_salt + p_swirl * (1.0 - r)) * uv;
  air += 0.046 * vec2(sin(air.y * 6.0 + p_salt), cos(air.x * 7.0)) * (0.82 + 0.34 * p_sway);
  vec2 grid = air * p_rows + vec2(p_salt, 0.37 * p_salt);
  vec2 cell = floor(grid);
  vec2 id = cell + vec2(p_salt, PLAY * 7.0);
  float roll = hash21(id + 4.3);
  vec2 offset = vec2(hash21(id), hash21(id + 19.1)) - 0.5;
  vec2 local = fract(grid) - 0.5 - offset * 0.46;
  vec2 center = air - local / p_rows;
  float radius = length(center);
  float fringe = 0.81 + 0.095 * sin(5.0 * center.x + p_salt) * cos(6.0 * center.y);
  float rim = 1.0 - smoothstep(fringe - 0.17, fringe, radius);
  float hollow = 0.42 + 0.58 * smoothstep(0.05, 0.34, radius);
  float weight = hollow * rim * smoothstep(0.06, 0.26, roll);
  float size = min(0.255, p_grain * (0.52 + 0.57 * roll)) * weight;
  vec2 q = rot2(roll * 6.283 + p_swirl) * local;
  float lobes = cos(7.0 * atan(q.y, q.x) + roll * 3.0);
  float d = length(q) - size * (0.91 + p_detail * 0.09 * lobes);
  float pore = 1.0 - smoothstep(0.17, 0.39, length(q / max(size, 0.001) - vec2(-0.25, 0.25)));
  vec3 body = mix(c0, c1, smoothstep(0.35, 0.88, hash21(id + 7.2)));
  vec3 paint = mix(body, c2, pore * p_detail);
  float a = fillw(d / p_rows, size / p_rows) * smoothstep(0.0, 0.025, size);
  float dust = EDGE * 0.38 * weight * halo(max(0.0, d), 0.19);
  return vec4(inked(paint, d / max(0.01, size)), max(a, dust));
}`,
});
