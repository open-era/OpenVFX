// Shapes for tile puzzles: a row of cut gems and a row of empty board cells. One quad draws the whole row, so a long
// match costs one draw item, not one per tile. Every size here is in effect units, read through SIZE.
import { defineShape } from '../core/define.ts';

const BACK = `float outBack(float x) { return 1.0 + 2.70158 * pow(x - 1.0, 3.0) + 1.70158 * pow(abs(x - 1.0), 2.0); }`;

/**
 * A row of cut gems, each an octagon with a flat table and eight crown facets. c0 is the body, c1 the lit facets and
 * the glint, c2 the shaded facets. Each gem pops in 0.03 s after the one before it. `shine` 0 is a resting gem, 1 one
 * lit white-hot; `swell` multiplies every gem's size (0 draws none).
 */
export const gemRow = defineShape({
  name: 'gem-row',
  about: 'A row of n faceted gems, pitch apart, each radius big: c0 body, c1 lit facets and glint, c2 shaded facets. Units are effect units.',
  params: { n: 3, pitch: 1.2, radius: 0.5, shine: 0, swell: 1 },
  thin: '',
  glsl: `${BACK}
vec4 shape(vec2 uv) {
  vec2 pos = uv * SIZE;
  float fi = clamp(floor(pos.x / p_pitch + p_n * 0.5), 0.0, p_n - 1.0);
  float cx = (fi - (p_n - 1.0) * 0.5) * p_pitch;
  float sc = outBack(clamp((T - 0.03 * fi) / 0.14, 0.0, 1.0)) * p_swell;
  if (sc < 0.02) return vec4(0.0);
  float k = 0.8 / (p_radius * sc);
  vec2 g = (pos - vec2(cx, 0.0)) * k;
  float px = PIXEL * SIZE.y * k;
  vec2 q = abs(g);
  float m = max(max(q.x, q.y), (q.x + q.y) * 0.7071);
  float d = m - 0.8;
  float t = m / 0.8;
  float sector = floor(atan(g.y, g.x) / 0.7853982 + 0.5);
  float odd = mod(sector + 8.0, 2.0);
  vec3 crown = mix(c0, c2, 0.85 * odd);
  crown = mix(crown, c1, p_shine * (0.3 + 0.5 * (1.0 - odd)));
  vec3 table = mix(c0, c1, 0.3 + 0.7 * p_shine);
  float edgeLine = abs(t - 0.52) - 0.025 - 0.5 * px;
  vec3 col = t < 0.52 ? table : crown;
  col = mix(col, c1, stroke(edgeLine, 0.03) * (0.5 + 0.5 * p_shine));
  vec2 gl = g - vec2(-0.32, 0.34) * 0.8 * 1.4;
  float gd = max(abs(gl.x), abs(gl.y)) - (0.07 + 0.08 * p_shine) * 0.8;
  col = mix(col, c1, fillw(gd, 0.1) * step(t, 0.9));
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A row of empty board cells, rounded square frames, that start `drop` above the row and slide down into it, column
 * by column. `cy` is the middle of the quad above the row, in the same units. They grow in at the start and shrink
 * away after landing.
 */
export const cellRow = defineShape({
  name: 'cell-row',
  about: 'A row of n rounded square frames: c0 the frame, c1 its inner edge. They slide down by drop from t0 over slide seconds, lag apart, then shrink away.',
  params: {
    n: 3, pitch: 1.2, cy: 1, drop: 1.2, t0: 0.4, slide: 0.5, lag: 0.035, stay: 0.12,
    half: 0.8, corner: 0.26, width: 0.17, tint: 0,
  },
  thin: '',
  glsl: `${BACK}
vec4 shape(vec2 uv) {
  vec2 pos = uv * SIZE + vec2(0.0, p_cy);
  float fi = clamp(floor(pos.x / p_pitch + p_n * 0.5), 0.0, p_n - 1.0);
  float cx = (fi - (p_n - 1.0) * 0.5) * p_pitch;
  float start = p_t0 + p_lag * fi;
  float fall = outBack(clamp((T - start) / p_slide, 0.0, 1.0));
  float land = start + p_slide;
  float grow = outBack(clamp(T / 0.16 + 0.05, 0.0, 1.0));
  float leave = 1.0 - clamp((T - land - p_stay) / 0.2, 0.0, 1.0);
  if (leave < 0.12) return vec4(0.0);
  float cs = 0.525 * p_pitch * grow * leave;
  float bob = T < p_t0 ? 0.025 * sin(T * 14.0 + fi) : 0.0;
  vec2 g = (pos - vec2(cx, p_drop * (1.0 - fall) + bob)) / cs;
  float px = PIXEL * SIZE.y / cs;
  vec2 b = vec2(p_half - p_corner);
  vec2 e = abs(g) - b;
  float s = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - p_corner;
  float w = max(p_width, 1.5 * px) * 0.5;
  float d = abs(s + w) - w;
  float inkD = d * max(1.0, 0.12 / max(w, 1e-4));
  float band = fillw(d, 0.2);
  float inner = p_tint * fill(s) * (1.0 - band);
  vec3 col = mix(c1, c0, clamp((s + 2.0 * w) / max(2.0 * w, 0.001), 0.0, 1.0));
  return vec4(inked(col, band > 0.5 ? inkD : -1.0), max(band, inner));
}`,
});
