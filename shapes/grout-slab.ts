// Grout lines blur into slab: one square floor patch whose tiles and grout seams dissolve into a smooth beveled slab
// (`groutSlab`), the soft film of blur that sweeps across as the seams loosen (`groutFilm`), and the polished
// gleam that crosses the finished slab (`slabSheen`). All three share the same patch outline and front axis, so the
// film and the gleam stay registered with the tiles as the front travels.
import { defineShape } from '../core/define.ts';

const GS_ONLY = `
float gsPatch(vec2 uv) {
  float r = 0.055;
  vec2 q = abs(uv) - vec2(0.95 - r);
  return min(max(q.x, q.y), 0.0) + length(max(q, vec2(0.0))) - r;
}
float gsFront(vec2 uv, float dx, float dy) {
  return dot(uv, vec2(dx, dy)) / max(0.95 * (abs(dx) + abs(dy)), 1e-4);
}
`;

/** A tiled floor patch: crisp tiles and accent grout seams ahead of a front melt into one beveled slab behind it. */
export const groutSlab = defineShape({
  name: 'grout-slab',
  about: 'A square patch of tiled floor whose grout seams widen, blur and vanish into one smooth beveled slab behind a travelling front.',
  params: { cells: 4, seam: 0.12, feather: 0.42, front: -1.9, dx: 1, dy: 0, tone: 1, grain: 40, seed: 0 },
  thin: '',
  glsl: `${GS_ONLY}
vec4 shape(vec2 uv) {
  float dPatch = gsPatch(uv);
  float w = gsFront(uv, p_dx, p_dy);
  float b = smoothstep(0.0, 1.0, clamp((p_front - w) / max(p_feather, 1e-3), 0.0, 1.0));
  vec2 seed = vec2(p_seed * 23.1 + 4.2, p_seed * 17.3 + 1.9);
  // Tile grid across the patch.
  float n = max(1.0, floor(p_cells + 0.5));
  float tile = 1.90 / n;
  vec2 g = (uv + vec2(0.95)) / tile;
  vec2 ti = floor(g);
  vec2 f = fract(g);
  float dmin = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) * tile;
  float seamHalf = 0.5 * p_seam * tile;
  float hv = hash21(ti + seed);
  float grit = hash21(floor(uv * p_grain) + seed);
  float shade = clamp(0.14 + p_tone * (0.12 + 0.42 * hv) + 0.07 * (grit - 0.5), 0.0, 1.0);
  vec3 tileCol = mix(c0, c1, shade);
  // Smooth slab body, mineral mottling, sparse stone flecks and its chamfered outer rim.
  float cloud = fbm(uv * 2.3 + seed);
  float sgt = hash21(floor(uv * (p_grain * 0.85) + seed * 5.0));
  float slabShade = clamp(0.26 + 0.50 * (cloud - 0.5) * (0.45 + 0.55 * p_tone) + 0.14 * (sgt - 0.5), 0.0, 1.0);
  vec3 slabCol = mix(c0, c1, slabShade);
  float fleck = step(0.92, hash21(floor(uv * (p_grain * 0.5) + seed * 9.0)));
  slabCol = mix(slabCol, c1 * 0.85, 0.22 * fleck);
  float e = -dPatch;
  float rim = 1.0 - smoothstep(0.0, 0.10, e);
  float lit = clamp(0.5 + 0.5 * dot(normalize(uv + vec2(1e-4, 1e-4)), vec2(-0.52, 0.85)), 0.0, 1.0);
  vec3 bevel = mix(c1 * 0.74, c2, clamp(0.18 + 0.75 * lit, 0.0, 1.0));
  slabCol = mix(slabCol, bevel, rim * 0.9);
  // Grout seams: they widen and soften as the blur front passes over them, then fade into the tiles.
  float softBase = max(fwidth(dmin) * 0.75 + 0.0012, 0.0028);
  float seamW = seamHalf * (1.0 + 2.8 * b) + b * b * 0.022;
  float softB = softBase + b * tile * 0.20;
  float grout = 1.0 - smoothstep(seamW - softB, seamW + softB, dmin);
  float gn = vnoise(uv * 26.0 + seed);
  vec3 groutCol = mix(c2, c2 * 0.76, 0.22 + 0.48 * gn);
  float groutWeight = grout * (1.0 - smoothstep(0.35, 0.95, b));
  float nearSeam = (1.0 - smoothstep(seamHalf, seamHalf + 0.07 * tile, dmin)) * (1.0 - grout);
  tileCol = mix(tileCol, mix(c1, c0, 0.42), 0.32 * nearSeam * (1.0 - b));
  vec3 tilePaint = mix(tileCol, groutCol, groutWeight);
  // Behind the front the tile tones merge into the slab body.
  float melt = smoothstep(0.30, 1.0, b);
  vec3 paint = mix(tilePaint, slabCol, melt);
  paint = inked(paint, dPatch);
  return vec4(paint, fill(dPatch));
}`,
});

/** The soft film of light on the floor that sweeps along with the blurring front. */
export const groutFilm = defineShape({
  name: 'grout-film',
  about: 'A soft band of floor light travelling along the dissolving front where grout seams blur away.',
  params: { front: -1.9, dx: 1, dy: 0, width: 0.17, seed: 0 },
  thin: '',
  glsl: `${GS_ONLY}
vec4 shape(vec2 uv) {
  float dPatch = gsPatch(uv);
  float w = gsFront(uv, p_dx, p_dy);
  float n = vnoise(uv * 3.6 + vec2(p_seed * 21.3, p_seed * 9.7)) - 0.5;
  float d = w - p_front + n * 0.11;
  float bw = max(p_width, 0.012);
  float a;
  vec3 paint;
  if (EDGE < 0.2) {
    float halfW = max(bw * 0.62, 0.5 * PIXEL);
    float coreW = max(bw * 0.24, 0.5 * PIXEL);
    a = fillw(max(dPatch, abs(d) - halfW), 0.09);
    paint = mix(c1, c0, 1.0 - step(coreW, abs(d)));
  } else {
    float g = exp(-d * d / (bw * bw));
    float g2 = exp(-d * d / (bw * bw * 0.24));
    a = fill(dPatch) * clamp(g * 0.58 + g2 * 0.36, 0.0, 0.95);
    paint = mix(c1, c0, clamp(g2 * 0.85, 0.0, 1.0));
  }
  return vec4(inked(paint, dPatch), a);
}`,
});

/** A polished gleam sweeping along the finished slab. */
export const slabSheen = defineShape({
  name: 'slab-sheen',
  about: 'A bright polished gleam sweeping along the slab once its grout seams have blurred away.',
  params: { sweep: -1.7, dx: 1, dy: 0, width: 0.16, amount: 1, seed: 0 },
  thin: '',
  glsl: `${GS_ONLY}
vec4 shape(vec2 uv) {
  float dPatch = gsPatch(uv);
  float w = gsFront(uv, p_dx, p_dy);
  float streak = vnoise(uv * vec2(5.0, 9.0) + vec2(p_seed * 13.1, p_seed * 5.3)) - 0.5;
  float d = w - p_sweep + streak * 0.05;
  float bw = max(p_width, 0.012);
  float a;
  vec3 paint;
  if (EDGE < 0.2) {
    float halfW = max(bw * 0.66, 0.5 * PIXEL);
    float coreW = max(bw * 0.28, 0.5 * PIXEL);
    a = fillw(max(dPatch, abs(d) - halfW), 0.09) * step(0.01, p_amount);
    paint = mix(c1, c0, 1.0 - step(coreW, abs(d)));
  } else {
    float g = exp(-d * d / (bw * bw));
    float g2 = exp(-d * d / (bw * bw * 0.22));
    float wide = exp(-d * d / (bw * bw * 3.4));
    a = fill(dPatch) * clamp(g * 0.30 + g2 * 0.55 + wide * 0.34, 0.0, 1.05) * min(p_amount, 1.0);
    paint = mix(c1, c0, clamp(g2 * 0.95 + 0.1 * g, 0.0, 1.0));
  }
  return vec4(inked(paint, dPatch), a);
}`,
});
