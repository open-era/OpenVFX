import { defineShape } from '../core/define.ts';

/** Sample the lattice in the unbent sheet, so the holes follow the same fold as the welds. */
export const fusedHeart = defineShape({
  name: 'fused-heart',
  about: 'A stepped heart made of heat-welded tubular beads, with a bowed cross section.',
  params: { bend: 0, bore: 0.18, weld: 0.35, depth: 0, sheen: -2, slant: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Keep a margin for the sidewalls and edge filtering as the charm shrinks.
  vec2 panel = uv * (7.35 / 6.15);
  float x = panel.x / (1.0 - 0.24 * p_bend);
  float lift = p_bend * (1.24 * x * x / (1.0 + 0.94 * x * x) - 0.13 + p_slant * x);
  float y = (panel.y - lift + p_depth) / (1.0 - 0.35 * p_bend);
  vec2 grid = vec2(x, y) * 6.15 - vec2(0.0, 0.5);
  vec2 cell = floor(grid + 0.5);
  vec2 q = grid - cell;
  float i = abs(cell.x);
  float j = cell.y;
  float span = min(5.0, 5.0 + j) - max(0.0, j - 2.0);
  float notch = max(0.0, j - 2.0);
  float inside = step(i, span) * step(notch, i) * step(j, 4.0);
  float border = max(step(span, i), step(3.0, j) * step(i, notch));
  border = max(border, max(step(4.0, j), step(2.0, j) * step(i, 0.0)));
  float heart = step(i, min(2.0, 2.0 + j)) * step(j, 1.0) * step(max(0.0, j), i);
  vec3 plastic = mix(mix(c0, c1, border), c2, heart);

  // Molten shoulders spread to the adjacent bead but leave small gaps at four-way joins.
  float r = length(q);
  float lip = mix(r, length(max(abs(q) - 0.27, 0.0)) + 0.27, p_weld) - 0.512;
  float hole = p_bore - r;
  float d = max(lip, hole);
  float bevel = smoothstep(-0.115, 0.0, d);
  float key = dot(q, vec2(-0.74, 0.67)) / max(r, 0.01);
  float slope = key * (lip > hole ? 1.0 : -1.0);
  float lightness = 0.91 + 0.08 * key - 0.13 * p_bend * x + bevel * (0.31 * slope - 0.26);
  float shine = 1.0 - smoothstep(0.0, 0.24, abs(x - 0.36 * y - p_sheen));
  float glint = smoothstep(0.72, 0.99, key) * (1.0 - smoothstep(0.025, 0.085, abs(lip + 0.105)));
  vec3 paint = plastic * (lightness + 0.28 * shine) + c2 * glint * (0.35 + 0.56 * shine);
  if (p_depth > 0.0) paint = mix(plastic, c1, 0.3) * 0.48;
  return vec4(inked(paint, d * 0.56), inside * fillw(d / 7.35, 0.065));
}`,
});
