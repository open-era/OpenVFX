// Shapes for water.falling-pool-boards: the mosaic pool floor the boards fall onto, and the wet splash film that
// spreads over its tiles from each board impact. Both shapes share one tile grid so wet tiles line up with the dry
// floor underneath.
import { defineShape } from '../core/index.ts';

// Shared tile helpers. `tiles` is the number of tiles across the quad; `seed` lays out the mosaic per play.
const mosaic = `
float tilePitch(float tiles) { return 2.0 / max(2.0, floor(tiles + 0.5)); }
float tileEdge(vec2 q, float cell) {
  vec2 a = abs(q) - 0.315;
  return (length(max(a, 0.0)) + min(max(a.x, a.y), 0.0) - 0.10) * cell;
}
vec4 tileCell(vec2 uv, float tiles, float seed) {
  float n = max(2.0, floor(tiles + 0.5));
  vec2 id = floor((uv * 0.5 + 0.5) * n);
  float h1 = hash21(id * 1.37 + seed * 13.7 + 0.31);
  float h2 = hash21(id * 2.71 + seed * 5.3 + 1.73);
  return vec4(id, h1, h2);
}
float tileBorder(vec2 uv) { return 0.986 - max(abs(uv.x), abs(uv.y)); }
`;

/** The tiled pool floor: a square mosaic of glazed ceramic squares with dark grout and one soft glint per tile. */
export const poolFloorTiles = defineShape({
  name: 'pool-floor-tiles',
  about: 'A square mosaic of glazed pool floor tiles with dark grout, bevel shading and a thin inked border.',
  params: { tiles: 8, seed: 1 },
  glsl: mosaic + `
vec4 shape(vec2 uv) {
  float border = tileBorder(uv);
  if (border < -0.02) return vec4(0.0);
  float n = max(2.0, floor(p_tiles + 0.5));
  float cell = tilePitch(p_tiles);
  vec2 q = fract((uv * 0.5 + 0.5) * n) - 0.5;
  vec4 tc = tileCell(uv, p_tiles, p_seed);
  vec2 id = tc.xy;
  float d = tileEdge(q, cell);
  vec3 tone = tc.z < 0.34 ? c0 : (tc.z < 0.72 ? c1 : c2);
  vec2 qn = q / 0.415;
  float lit = clamp(0.5 + 0.44 * dot(qn, vec2(-0.52, 0.85)), 0.0, 1.0);
  float grain = vnoise((id + q + 0.5) * 5.0 + tc.w * 13.0);
  float glint = 1.0 - smoothstep(0.0, 0.42, length(qn - vec2(-0.34, 0.36)));
  vec3 face = tone * (0.70 + 0.36 * lit + 0.10 * (grain - 0.5) + 0.34 * glint);
  vec3 grout = mix(c1, c2, 0.28) * 0.36;
  vec3 rgb = mix(grout, inked(face, d * 0.85), fillw(d, cell));
  rgb = inked(rgb, -border * 1.4);
  return vec4(rgb, fillw(-border * 1.3, 0.55));
}`,
});

/** Wet tiles and ripple rings where each board hits the pool: a splash film racing over the mosaic, then drying. */
export const poolSplashWet = defineShape({
  name: 'pool-splash-wet',
  about: 'Wet pool tiles under an expanding splash film, with ripple rings, a bright wet front and moving glints that dry away.',
  params: { tiles: 8, seed: 1, first: 0.6, gap: 0.2, spread: 0.38, soak: 0.35, x1: 9, x2: 9, x3: 9, x4: 9 },
  glsl: mosaic + `
vec4 wetSpot(vec2 uv, float cx, float tHit, float weight) {
  float age = T - tHit;
  float dry = smoothstep(0.80, 0.94, U);
  float grow = 1.0 - exp(-3.0 * max(age, 0.0) / max(p_soak, 0.05));
  float pool = p_spread * weight * (0.20 + 0.80 * grow) * (1.0 - dry);
  vec2 d = uv - vec2(cx, 0.0);
  float r = length(d);
  float ang = atan(d.y, d.x + 0.00001);
  float lobes = vnoise(vec2(ang * 2.3 + cx * 9.0, r * 5.0 + cx * 3.0 + p_seed * 4.0));
  float rad = pool * (0.80 + 0.32 * lobes + 0.05 * sin(ang * 7.0 + cx * 17.0));
  float dWet = r - rad;
  float live = step(0.0, age) * step(0.004, pool);
  float cover = fillw(dWet * 1.4, max(p_spread, 0.06)) * live;
  float k1 = clamp(age / 0.95, 0.0, 1.0);
  float rr1 = p_spread * weight * (0.16 + 0.86 * (1.0 - pow(1.0 - k1, 2.4)));
  float w1 = 0.013 * (1.0 - k1) + 0.0012;
  float ring1 = stroke(r - rr1, w1) * step(age, 0.95) * step(0.0, age);
  float k2 = clamp((age - 0.17) / 0.85, 0.0, 1.0);
  float rr2 = p_spread * weight * (0.12 + 0.72 * (1.0 - pow(1.0 - k2, 2.2)));
  float w2 = 0.009 * (1.0 - k2) + 0.001;
  float ring2 = stroke(r - rr2, w2) * step(0.17, age) * step(age, 1.02);
  float ring = max(ring1, ring2) * (1.0 - dry);
  float front = stroke(dWet + 0.030, 0.014) * live * (1.0 - dry);
  float glint = smoothstep(0.76, 0.98, sin(r * 34.0 - age * 14.0 + lobes * 6.0) * 0.5 + 0.5) * cover * (1.0 - dry);
  return vec4(cover, ring, front, glint);
}
vec4 shape(vec2 uv) {
  float border = tileBorder(uv);
  if (border < -0.02) return vec4(0.0);
  vec4 s1 = wetSpot(uv, p_x1, p_first, 0.86 + 0.28 * hash21(vec2(1.3, p_seed * 8.9)));
  vec4 s2 = wetSpot(uv, p_x2, p_first + p_gap, 0.86 + 0.28 * hash21(vec2(4.1, p_seed * 8.9)));
  vec4 s3 = wetSpot(uv, p_x3, p_first + 2.0 * p_gap, 0.86 + 0.28 * hash21(vec2(7.7, p_seed * 8.9)));
  vec4 s4 = wetSpot(uv, p_x4, p_first + 3.0 * p_gap, 0.86 + 0.28 * hash21(vec2(11.9, p_seed * 8.9)));
  float cover = max(max(s1.x, s2.x), max(s3.x, s4.x));
  float ring = max(max(s1.y, s2.y), max(s3.y, s4.y));
  float front = max(max(s1.z, s2.z), max(s3.z, s4.z));
  float glint = max(max(s1.w, s2.w), max(s3.w, s4.w));
  float band = clamp(max(ring, front), 0.0, 1.0);
  if (cover + band < 0.01) return vec4(0.0);
  float n = max(2.0, floor(p_tiles + 0.5));
  float cell = tilePitch(p_tiles);
  vec2 q = fract((uv * 0.5 + 0.5) * n) - 0.5;
  vec4 tc = tileCell(uv, p_tiles, p_seed);
  vec2 id = tc.xy;
  float d = tileEdge(q, cell);
  vec2 qn = q / 0.415;
  float lit = clamp(0.5 + 0.44 * dot(qn, vec2(-0.52, 0.85)), 0.0, 1.0);
  float grain = vnoise((id + q + 0.5) * 5.0 + tc.w * 13.0);
  vec3 tone = tc.z < 0.5 ? c1 : c2;
  vec3 wetFace = tone * (0.54 + 0.38 * lit + 0.10 * (grain - 0.5));
  wetFace = mix(wetFace, c0, 0.08 + 0.36 * glint);
  vec3 grout = mix(c2, c1, 0.30) * 0.34;
  vec3 tileCol = mix(grout, inked(wetFace, d * 0.85), fillw(d, cell));
  vec3 col = mix(c0, tileCol, cover);
  vec3 water = mix(c0, c1, 0.22);
  col = mix(col, water, band);
  float a = max(cover, band) * fillw(-border * 1.3, 0.55);
  return vec4(col, a);
}`,
});
