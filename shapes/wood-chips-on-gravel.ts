import { defineShape } from '../core/define.ts';

export const crushedGravel = defineShape({
  name: 'crushed-gravel',
  about: 'A loose bank of individually chipped stones with shaded facets and a broken edge.',
  params: { across: 14, reveal: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 grid = uv * vec2(p_across, p_across * 0.36) * 0.5;
  grid.y += 0.29 * sin(2.8 * grid.x + PLAY * 6.0) + 0.13 * grid.x;
  grid.x += 0.47 * floor(grid.y);
  vec2 cell = floor(grid);
  float h = hash21(cell + PLAY * 19.0);
  float j = hash21(cell.yx + vec2(13.4, 6.1) + PLAY * 7.0);
  vec2 q = fract(grid) - 0.5;
  vec2 centre = uv - q * 2.0 / vec2(p_across, p_across * 0.36);
  float bank = 1.0 - smoothstep(0.58, 0.99, length(centre) + 0.22 * (h - 0.5));
  float r = (0.28 + 0.18 * j) * bank * p_reveal;
  if (r < 0.01) return vec4(c0, 0.0);
  q -= (vec2(h, j) - 0.5) * 0.16;
  vec2 p = rot2((h - 0.5) * 2.4) * q;
  float chip = max(abs(p.x + 0.17 * p.y), abs(p.y - 0.1 * p.x) * (1.02 + 0.38 * h));
  float d = max(chip, (abs(p.x) + abs(p.y)) * (0.66 + 0.1 * j)) - r;
  float face = smoothstep(-0.05, 0.03, q.y - 0.38 * q.x + 0.12 * r);
  vec3 rock = mix(c1, c0, 0.15 + 0.48 * j) * (0.34 + 0.42 * face);
  rock = mix(rock, c2, 0.62 * smoothstep(0.14, 0.48, (q.y - 0.55 * q.x) / r));
  return vec4(inked(rock, d), fillw(d, 0.28));
}`,
});
