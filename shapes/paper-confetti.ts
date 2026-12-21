import { defineShape } from '../core/define.ts';

/** The centre of each cut drives both the hole in the page and the launch of its scrap. */
export const partingPage = defineShape({
  name: 'parting-page',
  about: 'A dog-eared note with a short heading and ruled lines, cut away from the middle out.',
  params: { columns: 6, fold: 0.42, cut: -1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 page = uv / 0.92;
  vec2 grid = vec2(p_columns, p_columns + 1.0);
  vec2 cell = (page + 1.0) * 0.5 * grid;
  vec2 centre = (floor(cell) + 0.5) * 2.0 / grid - 1.0;
  float stagger = mod(dot(floor(cell), vec2(3.0, 5.0)), 7.0) / 6.0;
  float arrival = 0.8 * length(centre * vec2(0.7, 1.0)) + 0.24 * stagger;
  vec2 corner = (1.0 - page) * vec2(0.7, 1.0);
  float bevel = (p_fold - corner.x - corner.y) * 0.8;
  float border = max((abs(page.x) - 1.0) * 0.7, abs(page.y) - 1.0);
  float d = max(border, bevel);
  float flap = max(corner.x, corner.y) - p_fold;
  float row = floor((0.39 - page.y) / 0.20 + 0.5);
  float end = 0.68 - 0.48 * step(4.5, row) - 0.21 * step(1.5, row) * step(row, 2.5);
  float lines = max(abs(page.y - 0.39 + 0.20 * row) - 0.028, max(-0.72 - page.x, page.x - end));
  lines = max(lines, max(-row, row - 5.0) - 0.1);
  float title = max(abs(page.x + 0.32) - 0.40, abs(page.y - 0.68) - 0.065);
  vec3 paper = mix(c0, c1, 0.13 * (1.0 - page.y));
  vec3 col = mix(paper, c1, fillw(lines, 0.06));
  col = mix(col, c2, fillw(title, 0.13));
  col = mix(c1, col, fillw(d + 0.043, 0.08));
  col = mix(col, c1, fillw(flap - 0.048, 0.09));
  col = mix(col, c2, fillw(flap, 0.10));
  float parting = smoothstep(arrival - 0.24, arrival, p_cut);
  vec2 gap = (abs(fract(cell) - 0.5) - 0.5) * 2.0 / grid;
  float edge = max(gap.x * 0.7, gap.y);
  col = mix(col, c2, parting * fillw(-edge - 0.036, 0.06));
  float coverage = fillw(d, 0.17) * (1.0 - step(arrival, p_cut));
  return vec4(inked(col, d), coverage);
}`,
});
