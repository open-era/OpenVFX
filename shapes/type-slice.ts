import { defineShape } from '../core/define.ts';

// A column holds one letter's rows in base 32, starting at the top of this cut.
export const typeSlice = defineShape({
  name: 'type-slice',
  about: 'A horizontal cut through block lettering with a bright lip and shaded lower face.',
  params: { a: 0, b: 0, c: 0, d: 0, e: 0, f: 0, g: 0, h: 0, count: 1, rows: 1, bevel: 0.2 },
  glsl: `float printed(float code, vec2 cell) {
  if (cell.x < 0.0 || cell.x >= 5.0 || cell.y < 0.0 || cell.y >= p_rows) return 0.0;
  return mod(floor(code / exp2(5.0 * cell.y + 4.0 - cell.x)), 2.0);
}
vec4 shape(vec2 uv) {
  vec2 span = vec2(p_count * 6.0, p_rows + 1.2);
  vec2 pt = vec2(uv.x * 1.24, -uv.y) * span * 0.5 + vec2(span.x * 0.5, p_rows * 0.5);
  if (pt.x < 0.0 || pt.x >= span.x || pt.y < -0.4 || pt.y > p_rows + 0.4) return vec4(c0, 0.0);
  float i = floor(pt.x / 6.0);
  float word = i < 4.0 ? (i < 2.0 ? (i < 1.0 ? p_a : p_b) : (i < 3.0 ? p_c : p_d))
                       : (i < 6.0 ? (i < 5.0 ? p_e : p_f) : (i < 7.0 ? p_g : p_h));
  vec2 q = vec2(mod(pt.x, 6.0) - 0.5, pt.y);
  vec2 cell = floor(q);
  vec2 local = fract(q);
  vec2 dx = vec2(1.0, 0.0);
  vec2 dy = vec2(0.0, 1.0);
  // Extend joined edges so the counter shapes are clear without a grid of internal seams.
  float left = local.x + printed(word, cell - dx);
  float right = 1.0 - local.x + printed(word, cell + dx);
  float top = local.y + printed(word, cell - dy);
  float bottom = 1.0 - local.y + printed(word, cell + dy);
  float edge = min(min(left, right), min(top, bottom));
  float inside = printed(word, cell);
  float nearest = min(min(local.x + 1.0 - printed(word, cell - dx), 2.0 - local.x - printed(word, cell + dx)),
                      min(local.y + 1.0 - printed(word, cell - dy), 2.0 - local.y - printed(word, cell + dy)));
  float cut = max(-q.y, q.y - p_rows);
  float dist = max(cut, mix(nearest, -edge, inside) - 0.14) * 0.6;
  vec3 face = mix(c0, c1, 1.0 - smoothstep(0.0, p_bevel, bottom));
  float lip = 0.62 * inside * (1.0 - smoothstep(0.0, p_bevel, top));
  face = mix(face, c2, lip);
  return vec4(inked(face, dist), fillw(dist, 0.15));
}`,
});
