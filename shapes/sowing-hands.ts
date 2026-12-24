// Shapes for nature.hand-sowing-rows: a pair of cupped sowing hands drawn in parts (palm, fingers, sleeve cuff),
// so the 3D view can stand the parts at different depths, and the flat projection of the terraced soil bed.
// c0 is the lit skin or cloth, c1 its shade and crease, c2 the accent (heap of seeds, nails, cuff band and lips).
import { defineShape } from '../core/define.ts';

const RBOX = `float rbox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}`;

const SEG = `float seg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}`;

/** Back of a cupped hand (palm and wrist) with a small heap of seeds cupped on its inner side. */
export const handPalm = defineShape({
  name: 'sowing-hand-palm',
  about: 'Back of a cupped sowing hand with a small heap of seeds: c0 skin, c1 shade, c2 seed heap and highlight.',
  params: { flip: 0 },
  glsl: `${RBOX}
vec4 shape(vec2 uv) {
  vec2 q = vec2(mix(uv.x, -uv.x, clamp(p_flip, 0.0, 1.0)), uv.y);
  float dp = rbox(q - vec2(0.04, 0.10), vec2(0.50, 0.42), 0.28);
  float dw = rbox(q - vec2(0.05, 0.46), vec2(0.32, 0.16), 0.12);
  float d = min(dp, dw);
  if (d > 0.22) return vec4(0.0);
  float low = 1.0 - smoothstep(-0.32, 0.26, q.y);
  float outer = smoothstep(-0.42, 0.46, q.x);
  vec3 col = mix(c0, c1, 0.30 + 0.42 * low * (0.5 + 0.5 * outer));
  col = mix(col, c2, 0.22 * smoothstep(0.10, 0.50, q.y) * (1.0 - smoothstep(-0.20, 0.50, q.x)));
  // Small knuckle creases across the lower palm.
  float knuckles = 0.5 + 0.5 * sin(q.x * 22.0 + 0.6);
  col = mix(col, c1, 0.20 * knuckles * (1.0 - smoothstep(-0.34, -0.06, q.y)) * smoothstep(-0.44, -0.18, q.y));
  // Heap of seeds carried on the inner side of the palm.
  float heap = 1e9;
  heap = min(heap, length(q - vec2(-0.31, 0.25)) - 0.076);
  heap = min(heap, length(q - vec2(-0.19, 0.26)) - 0.072);
  heap = min(heap, length(q - vec2(-0.27, 0.36)) - 0.068);
  heap = min(heap, length(q - vec2(-0.14, 0.36)) - 0.062);
  heap = min(heap, length(q - vec2(-0.34, 0.36)) - 0.058);
  heap = min(heap, length(q - vec2(-0.24, 0.19)) - 0.060);
  float inPalm = 1.0 - smoothstep(-0.05, 0.02, dp);
  float seedMask = inPalm * (1.0 - smoothstep(0.0, 0.045, heap));
  vec3 seedCol = mix(c2, c0, 0.32 * (1.0 - smoothstep(0.0, 0.05, length(q - vec2(-0.27, 0.30)))));
  col = mix(col, seedCol, seedMask * 0.96);
  return vec4(inked(col, d), fill(d));
}`,
});

/** Four fingers and a thumb curling down from the back of the hand toward the furrow. */
export const handFingers = defineShape({
  name: 'sowing-hand-fingers',
  about: 'Four fingers and a thumb curling down from a sowing hand: c0 skin, c1 crease and shade, c2 nails.',
  params: { flip: 0 },
  glsl: `${SEG}
vec4 shape(vec2 uv) {
  vec2 q = vec2(mix(uv.x, -uv.x, clamp(p_flip, 0.0, 1.0)), uv.y);
  vec2 a0 = vec2(-0.26, 0.10), b0 = vec2(-0.47, -0.59);
  vec2 a1 = vec2(-0.07, 0.08), b1 = vec2(-0.19, -0.77);
  vec2 a2 = vec2( 0.13, 0.08), b2 = vec2( 0.16, -0.73);
  vec2 a3 = vec2( 0.31, 0.10), b3 = vec2( 0.49, -0.49);
  vec2 a4 = vec2(-0.38, 0.40), b4 = vec2(-0.78, 0.04);
  float d0 = seg(q, a0, b0, 0.096);
  float d1 = seg(q, a1, b1, 0.106);
  float d2 = seg(q, a2, b2, 0.100);
  float d3 = seg(q, a3, b3, 0.088);
  float d4 = seg(q, a4, b4, 0.118);
  float d = min(min(min(d0, d1), min(d2, d3)), d4);
  if (d > 0.20) return vec4(0.0);
  vec3 col = mix(c0, c1, 0.10 + 0.30 * (1.0 - smoothstep(-0.05, 0.14, d)));
  col = mix(col, c1, 0.18 * (1.0 - smoothstep(-0.55, 0.10, q.y)));
  // Nails near the fingertips.
  float nail = 1e9;
  nail = min(nail, length((q - mix(b0, a0, 0.17)) * vec2(1.5, 1.0)) - 0.044);
  nail = min(nail, length((q - mix(b1, a1, 0.14)) * vec2(1.5, 1.0)) - 0.048);
  nail = min(nail, length((q - mix(b2, a2, 0.15)) * vec2(1.5, 1.0)) - 0.046);
  nail = min(nail, length((q - mix(b3, a3, 0.19)) * vec2(1.5, 1.0)) - 0.040);
  col = mix(col, c2, 0.56 * (1.0 - smoothstep(0.0, 0.035, nail)) * (1.0 - smoothstep(-0.30, -0.10, q.y)));
  return vec4(inked(col, d), fill(d));
}`,
});

/** Forearm sleeve and ribbed cuff that reach in from behind each hand. */
export const sowingCuff = defineShape({
  name: 'sowing-hand-cuff',
  about: 'Forearm sleeve and ribbed cuff behind a sowing hand: c0 lit cloth, c1 folds and ribs, c2 cuff band.',
  params: { flip: 0 },
  glsl: `${RBOX}
vec4 shape(vec2 uv) {
  vec2 q = vec2(mix(uv.x, -uv.x, clamp(p_flip, 0.0, 1.0)), uv.y);
  float sleeve = rbox(q - vec2(0.04, 0.68), vec2(0.40, 0.27), 0.12);
  float band = rbox(q - vec2(0.04, 0.60), vec2(0.35, 0.070), 0.055);
  float d = min(sleeve, band);
  if (d > 0.18) return vec4(0.0);
  float fold = 0.5 + 0.5 * sin(q.x * 21.0 + q.y * 5.0 + 0.6);
  float shade = 1.0 - smoothstep(-0.35, 0.35, q.x);
  vec3 cloth = mix(c0, c1, 0.24 + 0.26 * (1.0 - fold) + 0.30 * shade);
  float ribs = 0.5 + 0.5 * sin(q.x * 52.0);
  vec3 trim = mix(c2, c1, 0.38 * ribs);
  vec3 col = mix(cloth, trim, 1.0 - smoothstep(-0.02, 0.02, band));
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * The terraced soil bed in its flat 2D projection: stacked soil shelves with furrow grooves and shaded risers.
 * Matches the stepped solid the 3D view draws, whose shelves sit at the same heights.
 */
export const sowingBed = defineShape({
  name: 'sowing-bed',
  about: 'A terraced seedbed of soil shelves and furrows seen from the front: c0 lit soil, c1 shaded risers and furrows, c2 ridge lips.',
  params: { qx: 1.6, qy: 1.3, cy: 1.2, rows: 3, first: 0.18, step: 0.42, halfW: 1.3, salt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 g = vec2(uv.x * p_qx, p_cy + uv.y * p_qy);
  float st = max(p_step, 0.02);
  float topY = p_first + (p_rows - 1.0) * st + 0.045;
  float wob = 0.030 * sin(g.y * 8.5 + p_salt) + 0.026 * (vnoise(vec2(g.y * 5.0 + p_salt, 2.3)) - 0.5);
  float hw = p_halfW + wob - 0.03 * clamp((g.y - p_first) / max(st * p_rows, 0.02), 0.0, 1.0);
  float dSide = abs(g.x) - hw;
  float dBot = 0.002 - g.y;
  float dTop = g.y - topY;
  float d = max(max(dSide, dBot), dTop);
  if (d > 0.14) return vec4(0.0);
  float rf = (g.y - p_first) / st;
  float r = clamp(floor(rf + 0.5), 0.0, p_rows - 1.0);
  float off = g.y - (p_first + r * st);
  float shelf = (1.0 - smoothstep(0.02, 0.060, off)) * smoothstep(-0.18, -0.145, off);
  float grain = vnoise(g * vec2(10.0, 14.0) + p_salt * 3.0) * 0.55 + vnoise(g * vec2(23.0, 28.0) + 7.0) * 0.45;
  float furrow = 1.0 - smoothstep(0.0, 0.062, abs(off + 0.050));
  float lip = 1.0 - smoothstep(0.0, 0.045, abs(off - 0.014));
  vec3 shelfCol = mix(c0, c1, 0.05 + 0.22 * grain);
  shelfCol = mix(shelfCol, c2, 0.55 * lip);
  shelfCol = mix(shelfCol, c1, 0.88 * furrow);
  vec3 wallCol = mix(c1, c0, 0.04 + 0.14 * grain);
  wallCol = mix(wallCol, c1, 0.45 * smoothstep(0.30, 0.72, vnoise(vec2(g.x * 8.0, g.y * 2.6 + p_salt))));
  wallCol = mix(wallCol, c0, 0.08 * smoothstep(0.72, 1.0, grain));
  vec3 soil = mix(wallCol, shelfCol, shelf);
  soil = mix(soil, c1, 0.45 * (1.0 - smoothstep(0.0, 0.05, g.y)));
  return vec4(inked(soil, d), fillw(d, 0.18));
}`,
});
