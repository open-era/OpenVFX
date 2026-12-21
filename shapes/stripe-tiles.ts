// A striped panel that breaks into a grid of square tiles. One quad holds `rows` horizontal stripe bands cut into
// `cols` columns; `front` sweeps the break outward from the middle, opening gaps, tilting each tile apart and
// lighting its bevel. `life` shrinks every remaining tile to nothing at the end.
import { defineShape } from '../core/define.ts';

export const stripeTiles = defineShape({
  name: 'stripe-tiles',
  about: 'Parallel horizontal stripes that cut into a grid of square tiles, gaps open, each tile tilts and shrinks away.',
  params: { cols: 7, rows: 5, front: 0, soft: 0.8, gap: 0.26, jitter: 0.4, life: 1, bevel: 0.75, seed: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float cols = max(1.0, floor(p_cols + 0.5));
  float rows = max(1.0, floor(p_rows + 0.5));
  // The panel sits a little inside the quad so its edge is never cut by the quad border.
  float gridSpan = 0.94;
  vec2 g = uv / gridSpan * 0.5 + 0.5;
  vec2 cf = g * vec2(cols, rows);
  vec2 id = floor(cf);
  vec2 f = (cf - id) * 2.0 - 1.0;
  // The break front sweeps outward from the middle column as p_front goes 0 to 1.
  float mid = (cols - 1.0) * 0.5;
  float reach = p_front * (mid + 1.2);
  float cut = clamp((reach - abs(id.x - mid)) / max(0.15, p_soft), 0.0, 1.0);
  cut = cut * cut * (3.0 - 2.0 * cut);
  // Per-tile random numbers, fixed for this play.
  float sv = floor((SEED + p_seed) * 97.0);
  vec2 key = vec2(id.x + 1.0, id.y + 1.0);
  float h1 = hash21(key * 1.31 + vec2(0.7, 3.1) + sv * 0.173);
  float h2 = hash21(key * 2.17 + vec2(4.3, 1.9) + sv * 0.291);
  float h3 = hash21(key * 3.43 + vec2(2.1, 6.7) + sv * 0.419);
  // Each tile tilts, shifts and shrinks a little as the break reaches it.
  float ang = (h1 - 0.5) * 0.36 * p_jitter * cut;
  float ca = cos(ang), sa = sin(ang);
  vec2 q = vec2(ca * f.x - sa * f.y, sa * f.x + ca * f.y) + (vec2(h2, h3) - 0.5) * 0.09 * p_jitter * cut;
  float b = (1.0 - p_gap * cut - 0.15 * p_jitter * cut * h3) * p_life + 0.004;
  float dTile = max((abs(q.x) - b) * gridSpan / cols, (abs(q.y) - b) * gridSpan / rows);
  float d = max(dTile, max(abs(uv.x), abs(uv.y)) - gridSpan);
  // Row colour cycles through the three roles: primary, accent, secondary.
  float rr = mod(id.y, 3.0);
  vec3 base = rr < 0.5 ? c0 : rr < 1.5 ? c2 : c1;
  vec3 hi = rr < 0.5 ? c2 : rr < 1.5 ? c0 : c2;
  // Intact stripes stay flat and solid; once cut, each tile gets a lit top rim, a shaded foot and an inset line.
  float edge = max(abs(q.x), abs(q.y)) / max(b, 0.001);
  float lit = smoothstep(0.52, 0.98, edge) * clamp((q.y + b) / max(2.0 * b, 0.001), 0.0, 1.0);
  vec3 col = mix(base, hi, clamp(p_bevel * cut * 0.45 * lit, 0.0, 0.7));
  float shade = 0.5 + 0.5 * q.y / max(b, 0.001);
  col *= mix(1.0, mix(0.86, 1.0, clamp(shade, 0.0, 1.0)), cut);
  float inlay = abs(max(abs(q.x), abs(q.y)) - b * 0.72);
  col = mix(col, hi, p_bevel * cut * (1.0 - smoothstep(0.0, 0.07, inlay)) * 0.4);
  return vec4(inked(col, d), fillw(d, 0.12));
}`,
});
