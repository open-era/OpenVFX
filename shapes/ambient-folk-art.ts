// Folk-art shapes: a carved figure waiting to be painted, and the dots a brush sets on it, each swelling into a ring.
//
// Both read the same body outline and the same grid, so the dots land exactly inside the figure. The quad must be
// square. Distances are measured in effect units from SIZE, then turned into uv for the theme's edge.
import { defineShape } from '../core/define.ts';

/** GLSL shared by both shapes: the lumpy outline of the carved figure. Negative inside. */
const BODY = `float folkBody(vec2 q, float squash, float scale) {
  float S = SIZE.x;
  vec2 e = vec2(q.x / max(squash, 0.2), q.y);
  float ang = atan(e.y, e.x);
  float lump = 1.0 + 0.09 * sin(5.0 * ang + 1.0) + 0.05 * sin(3.0 * ang + 2.3) + 0.03 * sin(9.0 * ang);
  float R = 0.86 * S / max(1.0, squash) * scale;
  return (length(e) - lump * R) * min(1.0, max(squash, 0.4));
}`;

/**
 * The bare carved figure: a lumpy oval of wood. c0 the carved face, c1 the bright edge, c2 the shaded wood. `grow`
 * scales it from 0 to 1.
 */
export const folkBody = defineShape({
  name: 'folk-body',
  about: 'A lumpy oval carved figure: face (c0), bright edge and carved grooves (c1), deeper wood toward its rim (c2).',
  params: { squash: 1, grow: 1, tone: 0.5 },
  glsl: `${BODY}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float S = SIZE.x;
  float d = folkBody(q, p_squash, p_grow);
  float dd = d / S;
  float r = clamp(-d / (0.86 * S), 0.0, 1.0);
  // Carved grooves: two lines following the outline, deeper in.
  float g1 = stroke(folkBody(q, p_squash, p_grow * 0.72) / S, 0.012);
  float g2 = stroke(folkBody(q, p_squash, p_grow * 0.45) / S, 0.009);
  vec3 wood = mix(c2, INK, 0.3 * (1.0 - EDGE));
  vec3 rgb = mix(wood, mix(c0, c2, 0.55), smoothstep(0.0, 0.5, r) * p_tone);
  // A band round the carved face takes the bright colour, so the figure is not one flat tone.
  rgb = mix(rgb, c1, 0.7 * (EDGE < 0.2 ? step(0.1, r) * (1.0 - step(0.36, r)) : smoothstep(0.05, 0.2, r) * (1.0 - smoothstep(0.28, 0.45, r))));
  rgb = mix(rgb, c1, max(g1, g2) * 0.7);
  float rim = 1.0 - smoothstep(0.0, 0.06, -dd);
  rgb = mix(rgb, c1, rim * 0.45);
  float a = fill(dd) * mix(1.0, 0.55, EDGE) * step(0.01, p_grow);
  return vec4(inked(rgb, dd), a);
}`,
});

/**
 * Dots set in rows inside the figure, each swelling from a small bead into a bright ring around a smaller dot.
 * `progress` runs 0..1 over the fill; the order each dot is reached in is rows (order 0), outward from the middle (1)
 * or scattered (2), blended in between. `leave` shrinks every dot away, the first placed leaving first. `pick`
 * of `of` keeps one share of the dots (cells where (column + 2 x row) mod of is pick), so three layers can colour
 * them in turn. c0 the ring, c1 the hot first flash and the centre dot (c2 is unused).
 */
export const folkDots = defineShape({
  name: 'folk-dots',
  about: 'Rows of dots on a carved figure, each swelling into a ring round a smaller dot: ring (c0), hot flash and centre (c1).',
  params: {
    cell: 0.36, squash: 1, progress: 1, grow: 0.22, order: 0, stagger: 0.5, swell: 0.85, leave: 0, pick: 0, of: 1, settle: 1,
  },
  glsl: `${BODY}
float folkBack(float x) {
  float k1 = 1.70158, k3 = k1 + 1.0;
  return 1.0 + k3 * pow(x - 1.0, 3.0) + k1 * pow(abs(x - 1.0), 2.0);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float S = SIZE.x;
  float cell = max(p_cell, 0.05);
  vec2 g = (q + vec2(S)) / cell;
  float row = floor(g.y);
  float shift = 0.5 * p_stagger * mod(row, 2.0);
  float gx = g.x + shift;
  float col = floor(gx);
  vec2 centre = vec2((col + 0.5 - shift) * cell - S, (row + 0.5) * cell - S);
  vec2 off = q - centre;
  // Only dots whose middle sits well inside the figure, and only this layer's share of them.
  if (folkBody(centre, p_squash, 1.0) > -0.35 * cell) return vec4(0.0);
  float n = max(p_of, 1.0);
  if (abs(mod(col + 2.0 * row, n) - p_pick) > 0.5) return vec4(0.0);
  float ncols = max(floor(2.0 * S / cell), 1.0);
  float nrows = ncols;
  // When each dot is reached: row by row (boustrophedon), outward from the middle, or scattered.
  float colF = clamp(col / ncols, 0.0, 1.0);
  float rowOrd = (row + (mod(row, 2.0) < 0.5 ? colF : 1.0 - colF)) / (nrows + 1.0);
  float radial = clamp(length(centre) / (0.9 * S), 0.0, 1.0);
  float scatter = hash21(vec2(row, col) + 3.7);
  float t0 = p_order < 1.0 ? mix(rowOrd, radial, p_order) : mix(radial, scatter, min(p_order - 1.0, 1.0));
  float s = clamp(t0, 0.0, 1.0) * (1.0 - p_grow);
  float a = clamp((p_progress - s) / max(p_grow, 0.01), 0.0, 1.0);
  if (a <= 0.0) return vec4(0.0);
  float away = 1.0 - clamp(p_leave * 1.4 - t0 * 0.4, 0.0, 1.0);
  float Rd = 0.46 * cell * away;
  if (Rd <= 0.0) return vec4(0.0);
  float pxu = PIXEL * S;
  float len = length(off);
  float outer = Rd * p_swell * folkBack(a) + Rd * 0.12;
  // The first beat is a filled bead; then its middle opens into a ring.
  float inner = outer * 0.6 * smoothstep(0.3, 0.9, a);
  inner = min(inner, outer - max(0.5 * outer, 1.5 * pxu));
  float dRing = max(len - outer, inner - len);
  float dotR = Rd * 0.27 * smoothstep(0.5, 1.0, a) * p_settle;
  float dDot = len - max(dotR, dotR > 0.0 ? 1.0 * pxu : 0.0);
  float d = min(dRing, dotR > 0.0 ? dDot : 1e3);
  float dd = d / S;
  vec3 ringCol = mix(c1, c0, smoothstep(0.05, 0.55, a));
  vec3 rgb = dDot < dRing ? c1 : ringCol;
  float cov = fillw(dd, max(Rd, 0.001) / S * 1.2);
  // The ink outline is a fixed share of the quad: scaled by the ring's width it stays a sliver of the band.
  float inkD = dd * max(1.0, 0.1 / max((outer - inner) / S, 1e-4));
  return vec4(inked(rgb, inkD), cov);
}`,
});
