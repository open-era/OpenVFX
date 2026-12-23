// A terraced hillside and the coffee cherries on it, for the ripening wave. Both shapes share one hill: the
// same outline, the same terrace lines and the same rows, so the cherries sit exactly on the hedges.
import { defineShape } from '../core/define.ts';

/**
 * Helpers both shapes use. The hill is a rounded mound filling the quad; `terrace` is how many rows up it a
 * point is (a whole number is a terrace line), bowed so each line curves down toward the sides.
 */
const HILL = `
float terraceRows() { return floor(clamp(p_rows, 2.0, 10.0) + 0.5); }
float terraceAt(vec2 uv, float rows) {
  float h = uv.y * 0.5 + 0.5;
  return (h + 0.11 * uv.x * uv.x + 0.012 * sin(uv.x * ASPECT * 4.0)) * rows;
}
// Signed distance of the hill's outline, negative inside.
float hillEdge(vec2 uv) {
  float h = uv.y * 0.5 + 0.5;
  float top = 0.95 - 0.95 * pow(abs(uv.x), 2.3);
  float base = 0.035 + 0.05 * uv.x * uv.x;
  return max((h - top) * 1.1, (base - h) * 1.1);
}
// 1 for a row the cloud's shade lies on: a share (p_shade) of the rows, picked by a hash.
float shadedRow(float row) { return step(hash21(vec2(row, 5.3)), p_shade); }
// How far along the sun's direction a point is: 0 at the hill's foot, 1 at its crest; the wave front is a value of it.
float sunwards(vec2 uv, float row) {
  vec2 axis = vec2(sin(p_tilt), cos(p_tilt));
  return dot(uv, axis) * 0.5 + 0.5 + (hash21(vec2(row, 1.7)) - 0.5) * 0.08;
}
`;

const PARAMS = {
  rows: 5, front: 0, tilt: 0.35, spread: 0.2, shade: 0.4, cloud: 1, grow: 1, size: 1, density: 1,
};

/**
 * The hillside: curved terraces, each a retaining wall, a hedge of coffee shrubs and a strip of lit soil. Rows under
 * the cloud's shade are dark until it lifts; everything the wave has passed is lit. Colour: c0 the hedges, c1 the
 * walls, c2 the soil and the line of light on the wave front.
 */
export const terraces = defineShape({
  name: 'ambient-terraces',
  about: 'A rounded terraced hill: c0 hedges, c1 retaining walls, c2 soil and the wave front. rows is the terrace count, front where the sun wave has reached, tilt its direction, shade the share of rows under cloud, cloud 1 once the cloud has lifted.',
  params: PARAMS,
  glsl: `${HILL}
vec4 shape(vec2 uv) {
  float rows = terraceRows();
  float d = hillEdge(uv);
  float t = terraceAt(uv, rows);
  float row = floor(t);
  float f = fract(t);
  float s = sunwards(uv, row);
  float lit = smoothstep(0.0, 0.3, p_front - s);
  float band = exp(-pow(abs((p_front - s) / 0.07), 2.0)) * step(-0.2, p_front);
  float shaded = shadedRow(row) * (1.0 - p_cloud);
  float dim = 1.0 - 0.45 * shaded;
  float soft = clamp((EDGE - 0.2) * 5.0, 0.0, 1.0);
  float w = mix(0.003, 0.05, soft);
  float bush = 0.5 + 0.5 * sin(uv.x * ASPECT * (8.0 + rows * 1.6) + row * 2.1 + 1.3 * sin(uv.x * 9.0 + row));
  float hedgeTop = 0.74 + 0.09 * bush;
  float wall = 1.0 - smoothstep(0.2 - w, 0.2 + w, f);
  float hedge = (1.0 - wall) * (1.0 - smoothstep(hedgeTop - w, hedgeTop + w, f));
  float soil = 1.0 - wall - hedge;
  vec3 hedgeCol = c0 * (0.3 + 0.38 * lit) * dim;
  vec3 wallCol = c1 * (0.26 + 0.3 * lit) * dim;
  vec3 soilCol = c2 * (0.45 + 0.4 * lit) * dim;
  vec3 col = hedgeCol * hedge + wallCol * wall + soilCol * soil;
  col += c2 * band * 0.38 * (hedge + soil);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * The cherries: clusters of three on every hedge. A cherry's ripeness is how far the wave front has passed it, over
 * the spread, with a little of its own luck; cherries in shaded rows stop at a first blush until the cloud lifts,
 * then all turn together. Colour: c0 unripe, c1 half ripe, c2 ripe. grow scales them from nothing.
 */
export const cherries = defineShape({
  name: 'ambient-cherries',
  about: 'Coffee cherries on the same hill: c0 unripe, c1 turning, c2 ripe. front is how far the ripening wave has climbed, spread how gradual it is, grow their size from 0, density their number, size their radius.',
  params: PARAMS,
  glsl: `${HILL}
vec4 shape(vec2 uv) {
  float rows = terraceRows();
  float rowH = 2.0 / rows;
  float rad = rowH * 0.2 * p_size * p_grow;
  if (rad < 0.45 * PIXEL || rad < 0.0015) return vec4(0.0);
  float d = hillEdge(uv);
  float t = terraceAt(uv, rows);
  float row = floor(t);
  float inRow = step(0.0, row) * step(row, rows - 1.0);
  float rh = hash21(vec2(row, 11.3));
  float cw = rowH * 1.45 / max(p_density, 0.3);
  float qx = uv.x * ASPECT + rh * cw;
  float ci = floor(qx / cw);
  float lx = qx - (ci + 0.5) * cw;
  float amp = max(0.0, cw * 0.5 - rad * 1.2) * 0.92;
  float best = 1e3;
  vec2 bestAt = vec2(0.0);
  float bestLuck = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float a = hash21(vec2(ci * 3.0 + fi, row + 2.0));
    float b = hash21(vec2(ci * 3.0 + fi + 0.5, row + 9.0));
    float c = hash21(vec2(ci * 3.0 + fi + 0.25, row + 21.0));
    vec2 dv = vec2(lx - (a - 0.5) * 2.0 * amp, (t - (row + 0.4 + 0.32 * b)) * rowH);
    float dist = length(dv) - rad * (0.82 + 0.36 * c);
    float nearer = step(dist, best);
    best = mix(best, dist, nearer);
    bestAt = mix(bestAt, dv, nearer);
    bestLuck = mix(bestLuck, c, nearer);
  }
  vec2 centre = uv - vec2(bestAt.x / ASPECT, bestAt.y);
  float s = sunwards(centre, row) + (bestLuck - 0.5) * 0.5 * p_spread;
  float rip = clamp((p_front - s) / max(p_spread, 0.03), 0.0, 1.0);
  float shd = shadedRow(row);
  rip = min(rip, mix(1.0, mix(0.2, 1.0, p_cloud), shd));
  float dim = 1.0 - 0.3 * shd * (1.0 - p_cloud);
  vec3 col = (rip < 0.5 ? mix(c0, c1, rip * 2.0) : mix(c1, c2, (rip - 0.5) * 2.0)) * dim;
  float inHill = 1.0 - smoothstep(-0.07, -0.02, d);
  return vec4(col, fillw(best, 0.06) * inHill * inRow);
}`,
});
