// Shapes for water.gravel-drops: a bed of loose gravel pebbles on the floor and the wet darkening patches
// that spread across it from each drop impact. Both shapes share the same stone grid so the soaked stones line up.
import { defineShape } from '../core/index.ts';

// Staggered grid of rounded pebbles, in quad uv (-1..1). Returns (pebble local x, local y, signed distance in uv
// units, cell hash). p_seed moves the whole bed so every play lays its stones out differently.
const bed = `
vec4 gravelStone(vec2 uv) {
  vec2 g = uv * 6.0 + vec2(p_seed * 13.7, p_seed * 7.3);
  float row = floor(g.y);
  float shift = 0.5 * mod(row, 2.0);
  float gx = g.x + shift;
  float col = floor(gx);
  vec2 q = vec2(gx - col, g.y - row) - 0.5;
  vec2 id = vec2(col - shift, row);
  float h1 = hash21(id * 1.31 + p_seed * 5.9 + 0.37);
  float h2 = hash21(id * 2.17 + p_seed * 3.1 + 1.71);
  vec2 off = (vec2(h1, h2) - 0.5) * 0.15;
  vec2 c = q - off;
  float rad = 0.46 + 0.08 * h2;
  float wob = 0.04 * (vnoise(c * 4.0 + id * 3.7) - 0.5);
  float d = (length(c * vec2(1.0, 0.86 + 0.28 * h1)) - rad + wob) / 6.0;
  return vec4(c, d, h1);
}
float gravelPatch(vec2 uv) {
  float r = length(uv * vec2(0.97, 1.0));
  float wob = 0.085 * (vnoise(uv * 3.2 + p_seed * 9.1) - 0.5) + 0.045 * (vnoise(uv * 7.3 - p_seed * 4.3) - 0.5);
  return 0.84 + wob - r;
}
vec3 gravelTone(float h) {
  vec3 m = h < 0.36 ? c0 : (h < 0.70 ? c1 : c2);
  float gray = dot(m, vec3(0.3333));
  return mix(vec3(gray), m, p_tint);
}
`;

/** The dry gravel bed lying on the ground: many rounded pebbles with specks and dark soil gaps. */
export const gravelBed = defineShape({
  name: 'gravel-bed',
  about: 'A patch of loose rounded gravel pebbles on the ground with shaded gaps and a ragged edge.',
  params: { seed: 1, tint: 0.22, recede: 0 },
  glsl: bed + `
vec4 shape(vec2 uv) {
  float edge = gravelPatch(uv) - p_recede;
  if (edge < -0.05) return vec4(0.0);
  vec4 s = gravelStone(uv);
  vec2 c = s.xy;
  float d = s.z;
  float h = s.w;
  vec3 tone = gravelTone(h);
  vec2 cn = c / 0.42;
  float lit = clamp(0.5 + 0.48 * dot(cn, vec2(-0.55, 0.83)), 0.0, 1.0);
  float grain = vnoise(uv * 27.0 + h * 17.0);
  float fleck = vnoise(uv * 61.0 - h * 9.0);
  vec3 stone = tone * (0.74 + 0.28 * lit + 0.08 * (grain - 0.5) + 0.05 * (fleck - 0.5));
  float hi = (1.0 - smoothstep(0.02, 0.30, length(cn - vec2(-0.38, 0.42))));
  stone = mix(stone, mix(tone, c2, 0.45) * 1.20, 0.24 * hi * (0.35 + 0.65 * h));
  float low = (1.0 - smoothstep(-0.75, -0.25, dot(cn, vec2(-0.55, 0.83))));
  stone *= 1.0 - 0.18 * low;
  vec3 soil = gravelTone(fract(h * 5.3 + 0.17)) * 0.5;
  vec3 rgb = mix(soil, inked(stone, d * 4.0), fillw(d, 0.14));
  rgb = inked(rgb, -edge * 1.8);
  return vec4(rgb, fillw(-edge, 0.40));
}`,
});

/** The wet darkening of the gravel: each drop soaks a widening dark patch with glossy pebbles and a splash ring. */
export const gravelWet = defineShape({
  name: 'gravel-wet',
  about: 'Dark wet patches spreading across gravel from each drop impact, with glossy stones and a splash ring.',
  params: {
    seed: 1, tint: 0.2, spread: 0.28, first: 0.5, gap: 0.22, soak: 0.45,
    x1: 9, y1: 9, x2: 9, y2: 9, x3: 9, y3: 9, x4: 9, y4: 9, x5: 9, y5: 9,
  },
  glsl: bed + `
// One impact: returns (wet coverage, splash ring, wet front highlight, signed wet edge distance).
vec4 wetSpot(vec2 uv, vec2 ctr, float tHit, float wgt) {
  float age = T - tHit;
  float grow = 1.0 - exp(-3.2 * max(age, 0.0) / max(p_soak, 0.04));
  float dry = smoothstep(0.82, 0.965, U);
  float pool = p_spread * wgt * (0.16 + 0.84 * grow) * (1.0 - dry) - 0.04 * dry;
  vec2 point = uv - ctr;
  float r = length(point * vec2(1.0, 0.94));
  float pores = vnoise(point * 8.0 + ctr * 5.3 + p_seed * 3.1);
  float rad = max(pool, 0.0) * (0.82 + 0.30 * pores + 0.06 * sin(point.y * 19.0 + point.x * 7.0 + ctr.x * 11.0));
  float dWet = r - rad;
  float cover = fillw(dWet * 0.6, 0.24) * step(0.01, pool) * step(0.0, age);
  float rim = fillw(abs(dWet + 0.008) - 0.010, 0.05) * step(0.03, pool) * step(dWet, 0.06);
  float k = clamp(age / 0.52, 0.0, 1.0);
  float rr = p_spread * wgt * (0.30 + 0.80 * (1.0 - pow(1.0 - k, 3.0)));
  float rw = 0.017 * (1.0 - k) + 0.0015;
  float ring = fillw(abs(r - rr) - rw, 0.06) * step(0.0, age) * step(age, 0.52 * 0.94);
  return vec4(cover, ring, rim, dWet);
}
vec4 shape(vec2 uv) {
  float edge = gravelPatch(uv);
  if (edge < -0.05) return vec4(0.0);
  float w1 = 0.84 + 0.32 * hash21(vec2(1.3, p_seed * 8.9));
  float w2 = 0.84 + 0.32 * hash21(vec2(4.1, p_seed * 8.9));
  float w3 = 0.84 + 0.32 * hash21(vec2(7.7, p_seed * 8.9));
  float w4 = 0.84 + 0.32 * hash21(vec2(11.2, p_seed * 8.9));
  float w5 = 0.84 + 0.32 * hash21(vec2(14.9, p_seed * 8.9));
  vec4 s1 = wetSpot(uv, vec2(p_x1, p_y1), p_first, w1);
  vec4 s2 = wetSpot(uv, vec2(p_x2, p_y2), p_first + p_gap, w2);
  vec4 s3 = wetSpot(uv, vec2(p_x3, p_y3), p_first + 2.0 * p_gap, w3);
  vec4 s4 = wetSpot(uv, vec2(p_x4, p_y4), p_first + 3.0 * p_gap, w4);
  vec4 s5 = wetSpot(uv, vec2(p_x5, p_y5), p_first + 4.0 * p_gap, w5);
  float cover = max(max(s1.x, s2.x), max(max(s3.x, s4.x), s5.x));
  float ring = max(max(s1.y, s2.y), max(max(s3.y, s4.y), s5.y));
  float rim = max(max(s1.z, s2.z), max(max(s3.z, s4.z), s5.z));
  vec4 s = gravelStone(uv);
  vec2 c = s.xy;
  float d = s.z;
  float h = s.w;
  vec3 tone = gravelTone(h);
  vec2 cn = c / 0.42;
  float lit = clamp(0.5 + 0.48 * dot(cn, vec2(-0.55, 0.83)), 0.0, 1.0);
  float grain = vnoise(uv * 27.0 + h * 17.0);
  vec3 water = mix(c2, c0, 0.35);
  vec3 stone = tone * (0.30 + 0.20 * lit + 0.06 * (grain - 0.5));
  float low = (1.0 - smoothstep(-0.75, -0.25, dot(cn, vec2(-0.55, 0.83))));
  stone *= 1.0 - 0.18 * low;
  float shine = (1.0 - smoothstep(0.03, 0.34, length(cn - vec2(-0.34, 0.42))));
  float glossy = smoothstep(0.42, 0.78, hash21(vec2(h * 31.0, 2.3)));
  stone = mix(stone, mix(tone, water, 0.85) * 1.45, shine * glossy * 0.9);
  stone = mix(stone, c2 * (0.14 + 0.18 * lit), 0.12);
  vec3 soil = gravelTone(fract(h * 5.3 + 0.17)) * 0.22;
  vec3 wetRgb = mix(soil, stone, fillw(d, 0.14));
  wetRgb = mix(wetRgb, water * 1.15, 0.55 * rim);
  vec3 rgb = mix(water * 1.1, wetRgb, cover);
  float a = max(cover, ring) * fillw(-edge, 0.40);
  return vec4(rgb, a);
}`,
});
