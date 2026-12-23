// Shapes for freezing rain on a roof: the shingled pitch itself, and the slick ice glaze that spreads over it.
// Both lie on the floor (use space: 'ground') and share one roof outline and tile grid, so the glaze sits exactly
// in the rows of the slate and the grooves of the film line up with the tiles under it.
import { defineShape } from '../core/define.ts';

/** A pitched slate roof seen three-quarters on: ridge cap along the top, staggered rows of tiles, fascia at the eave. */
export const shingledRoof = defineShape({
  name: 'shingled-roof',
  about: 'A pitched slate roof: a ridge cap, staggered tile rows darkening under each course, and a fascia with a lip.',
  params: { rows: 6, reveal: 1, s: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float rows = max(3.0, floor(p_rows + 0.5));
  float seed = floor(p_s * 97.0);
  float t = clamp((0.60 - y) / 1.08, 0.0, 1.0);
  float w = mix(0.66, 0.92, t);
  float side = abs(x) - w;
  float ridge = max(abs(x) - 0.71, abs(y - 0.58) - 0.08);
  float eave = max(abs(x) - 0.96, abs(y + 0.57) - 0.09);
  float slope = max(side, max(y - 0.50, -y - 0.48));
  float d = min(min(slope, ridge), eave);
  float clipD = max(abs(x) - 0.97 * p_reveal, abs(y - 0.02) - 0.74 * p_reveal);

  // Tile courses: v runs from the ridge (0) down to the eave (1), staggered every other row.
  float v = clamp((0.50 - y) / 0.98, 0.0, 1.0);
  float xn = clamp(x / max(w, 0.02), -1.0, 1.0);
  float row = v * rows;
  float cols = rows * 2.0;
  float tile = (xn * 0.5 + 0.5) * cols + 0.5 * mod(floor(row), 2.0) + hash21(vec2(seed, 2.0)) * 0.3;
  float a = abs(fract(tile) * 2.0 - 1.0);
  float b = fract(row);
  float gap = smoothstep(0.88, 1.0, a);
  float shade = 1.0 - smoothstep(0.0, 0.15, b);
  float tint = hash21(vec2(floor(tile) + 3.0, floor(row) + 5.0) + seed);
  float light = 0.16 + 0.13 * tint + 0.26 * b + 0.10 * (1.0 - v);
  vec3 slate = mix(c1, c0, clamp(light, 0.0, 1.0));
  slate *= 1.0 - 0.50 * max(gap, shade * 0.82);
  float lip = smoothstep(0.76, 0.99, b) * (1.0 - gap);
  slate = mix(slate, c2, 0.78 * lip);

  // Ridge cap: rounded top course with a lit crest and short seams.
  vec3 cap = mix(c1, c2, 0.55 + 0.28 * smoothstep(-0.06, 0.06, y - 0.58));
  cap = mix(cap, c2, 0.55 * smoothstep(0.605, 0.655, y));
  float seam = 1.0 - smoothstep(0.42, 0.5, abs(fract((x + 1.0) * 4.5) - 0.5));
  cap *= 1.0 - 0.32 * seam;

  // Fascia and drip lip at the eave.
  vec3 fascia = mix(c0, c2, 0.80);
  fascia = mix(fascia, c2, 0.65 * smoothstep(-0.515, -0.485, y) * (1.0 - smoothstep(-0.475, -0.45, y)));
  fascia *= 1.0 - 0.30 * (1.0 - smoothstep(-0.66, -0.61, y));

  vec3 col = slate;
  if (ridge <= slope && ridge <= eave) col = cap;
  if (eave <= slope && eave <= ridge) col = fascia;

  float cov = fillw(max(d, clipD), 0.10);
  return vec4(inked(col, d * 2.3), cov);
}`,
});

/**
 * The freezing film that spreads down the same roof as pellets land: a glossy sheet of ice with the tile courses
 * showing through, long specular streaks, frozen beads caught in it, a bright advancing front, drips under the eave
 * once the front has passed it, and a retreat back up the slope when it melts.
 */
export const roofGlaze = defineShape({
  name: 'roof-glaze',
  about: 'A slick ice sheet creeping down a shingled roof: glossy streaks, frozen beads, a bright freeze front and eave drips.',
  params: { rows: 6, front: 0, melt: 0, gloss: 1, beads: 1, s: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float rows = max(3.0, floor(p_rows + 0.5));
  float seed = floor(p_s * 97.0) * 0.137 + p_s * 5.0;
  float t = clamp((0.60 - y) / 1.08, 0.0, 1.0);
  float w = mix(0.66, 0.92, t);
  float side = abs(x) - w;
  float ridge = max(abs(x) - 0.71, abs(y - 0.58) - 0.08);
  float eave = max(abs(x) - 0.96, abs(y + 0.57) - 0.09);
  float slope = max(side, max(y - 0.50, -y - 0.48));
  float shapeD = min(min(slope, ridge), eave);

  // The freezing front runs from the ridge down the slope, with fingers in the noise along its edge.
  float v = max(0.0, (0.50 - y) / 0.98);
  float finger = 0.075 * vnoise(vec2(x * 3.6 + seed, 1.3 + seed * 0.6)) + 0.035 * sin(x * 11.0 + y * 3.0 + seed * 2.0) + 0.10;
  float thr = p_front * (1.0 - p_melt) - 0.05 - 0.34 * p_melt;
  float coverD = (v + finger) - thr;
  float d = max(shapeD, coverD);

  // Same tile grid as the roof, so the courses show through the ice.
  float xn = clamp(x / max(w, 0.02), -1.0, 1.0);
  float row = v * rows;
  float cols = rows * 2.0;
  float tile = (xn * 0.5 + 0.5) * cols + 0.5 * mod(floor(row), 2.0) + hash21(vec2(floor(p_s * 97.0), 2.0)) * 0.3;
  float a = abs(fract(tile) * 2.0 - 1.0);
  float b = fract(row);
  float gap = smoothstep(0.88, 1.0, a);
  float shade = 1.0 - smoothstep(0.0, 0.16, b);
  float tint = hash21(vec2(floor(tile) + 5.0, floor(row) + 3.0) + seed);
  float groove = max(gap, shade * 0.80);
  vec3 ice = mix(c1, c0, clamp(0.34 + 0.26 * b + 0.12 * tint, 0.0, 1.0));
  ice *= 1.0 - 0.52 * groove;

  // Long glossy streaks running down the slope, with a broad sheen near the ridge.
  float streak = 0.5 + 0.5 * sin(xn * 11.0 + 1.5 * sin(v * 4.5 + seed) + 2.0 * vnoise(vec2(xn * 1.7, v * 1.3 + seed)));
  float sheen = smoothstep(0.74, 0.97, streak) * (1.0 - 0.30 * v)
    + 0.35 * smoothstep(0.86, 0.99, 0.5 + 0.5 * sin(xn * 17.0 - 2.2 * v + seed * 3.0));
  float topLit = (1.0 - smoothstep(0.02, 0.62, v)) * 0.20;
  float k = clamp(p_gloss, 0.0, 1.8);

  // Twinkling glints caught in the film.
  vec2 gp = vec2(xn * 7.0 + seed * 2.0, v * rows * 0.75);
  vec2 gc = floor(gp);
  vec2 gf = fract(gp) - 0.5;
  float gr = hash21(gc + vec2(seed, 3.1));
  vec2 goff = (vec2(hash21(gc + 4.7), hash21(gc + 9.2)) - 0.5) * 0.55;
  float gd = length((gf - goff) * vec2(1.0, 0.8)) - (0.05 + 0.055 * gr);
  float glint = fillw(gd, 0.08) * step(0.64, gr) * (0.55 + 0.45 * sin(T * 5.5 + gr * 31.0));

  // Frozen pellets caught in the glaze.
  vec2 bp = vec2(xn * 5.0 + seed, v * rows * 0.62);
  vec2 bc = floor(bp);
  vec2 bf = fract(bp) - 0.5;
  float br = hash21(bc + vec2(seed * 1.7, 5.3));
  vec2 boff = (vec2(hash21(bc + 2.3), hash21(bc + 8.1)) - 0.5) * 0.42;
  float brad = 0.10 + 0.07 * hash21(bc + 12.7);
  float bd = length(bf - boff) - brad;
  float beadGate = step(br, clamp(p_beads, 0.0, 1.6) * 0.15);
  float bead = fillw(bd, 0.09) * beadGate;
  float beadRim = fillw(abs(bd - 0.05) - 0.022, 0.05) * beadGate;

  // The bright rim of the freezing front, and a slight edge as it retreats.
  float edge = fillw(abs(coverD - 0.02) - 0.028, 0.06) * (1.0 - p_melt);

  ice = mix(ice, c2, clamp((sheen * 0.55 + topLit * 0.55) * k, 0.0, 0.82));
  ice = mix(ice, c2, clamp(glint * 0.9 * k, 0.0, 1.0));
  ice = mix(ice, c1 * 0.62, clamp(beadRim * 0.8, 0.0, 1.0));
  ice = mix(ice, mix(c0, c2, 0.5), clamp(bead * 0.95, 0.0, 1.0));
  ice = mix(ice, c2, clamp(edge * 0.82, 0.0, 1.0));

  // Frozen drips hanging from the eave once the front has reached it.
  float lipOn = smoothstep(1.18, 1.28, thr);
  float turn = (x + 1.0) * 5.5 + seed * 0.35;
  float cx = fract(turn) - 0.5;
  float rr = 0.036 + 0.024 * hash21(vec2(floor(turn), 3.0 + seed));
  float ly = y + 0.665;
  float dripD = length(vec2(cx * 0.1818, ly * 0.72)) - rr;
  dripD = max(dripD, abs(x) - 0.93);
  float dripMask = fillw(dripD, 0.08) * lipOn * (1.0 - p_melt);

  vec3 dripCol = mix(c0, c2, 0.42);
  vec3 col = mix(ice, dripCol, dripMask);
  float cov = max(fillw(d, 0.10), dripMask);
  return vec4(inked(col, d * 2.2), cov);
}`,
});
