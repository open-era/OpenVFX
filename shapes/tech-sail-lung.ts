// Shapes of the sail lung: a long living airship hull seen from the side, the ribs inside it and its ballast tanks.
// All three work in units of the quad's half-height (the quad is wider than high, and every length is given as a share of its half-height, so the hull scales with the layer's size) and
// share one hull outline: a spindle a little thicker at the bow (+x) than the stern, swelling as `inflate` grows.
import { defineShape } from '../core/define.ts';

/**
 * The hull outline, written once and pasted into each shape. `lungE` gives (distance to the outline in units, x along
 * the hull as a share of its half-length, y across it as a share of its half-thickness there); `lungBe` the half-thickness
 * at a station x in units. The thickness runs from 55% of `thick` (empty) to all of it (inflate 1).
 */
const HULL = `
float lungBe(float x) {
  float a = max(p_len, 0.01);
  float b = p_thick * (0.55 + 0.45 * p_inflate);
  return b * max(1.0 + p_taper * clamp(x / a, -1.0, 1.0), 0.25);
}
vec3 lungE(vec2 q) {
  float a = max(p_len, 0.01);
  float be = max(lungBe(q.x), 0.01);
  vec2 e = vec2(q.x / a, q.y / be);
  return vec3((length(e) - 1.0) * min(a, be), e);
}`;

/** The hull's skin: a lit membrane, deeper toward its rim, with a hot patch of light on its upper side. */
export const sailHull = defineShape({
  name: 'sail-hull',
  about: 'The skin of a long airship-shaped living hull: c0 the membrane, c1 the hot light inside it, c2 the deeper edge.',
  params: { len: 2.2, thick: 0.7, taper: 0.22, inflate: 0.5, light: 1, bloom: 1 },
  glsl: `${HULL}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec3 h = lungE(q);
  float unit = 1.0;
  float d = h.x / unit;
  // The membrane deepens toward the rim, and a hot patch sits on the upper side where the lung is full.
  float rimBand = smoothstep(-0.2 * p_thick / unit, -0.01, h.x);
  float spot = 1.0 - smoothstep(0.0, 1.0, length((h.yz - vec2(0.12, 0.38)) / vec2(0.62, 0.42)));
  float flatten = 1.0 - smoothstep(0.1, 0.3, EDGE);
  // Flat styles shade in bands, soft ones in a smooth gradient.
  rimBand = mix(rimBand, step(0.55, rimBand), flatten);
  spot = mix(spot, step(0.42, spot), flatten);
  vec3 col = mix(c0, c2, rimBand * 0.85);
  col = mix(col, c1, clamp(spot * p_light * (0.35 + 0.65 * p_inflate), 0.0, 1.0) * 0.9);
  float a = max(fill(d), EDGE * 0.4 * p_bloom * halo(max(d, 0.0), 0.14));
  return vec4(inked(col, d), a);
}`,
});

/**
 * The ribs: a row of arches across the inside of the hull and a spine along its back. They fan outward at the belly as
 * `spread` grows and move apart as the hull fills.
 */
export const sailRibs = defineShape({
  name: 'sail-ribs',
  about: 'Ribs and spine drawn inside the sail lung hull: c0 near the spine, c1 toward the belly. spread fans them open.',
  params: { len: 2.2, thick: 0.7, taper: 0.22, inflate: 0.5, count: 6, spread: 1, width: 0.09, reach: 0.82 },
  glsl: `${HULL}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec3 h = lungE(q);
  float unit = 1.0;
  float inside = fill((h.x + 0.05) / unit);
  float a = max(p_len, 0.01);
  float w = p_width * 0.5;
  float cover = 0.0;
  float n = max(p_count, 1.0);
  for (int k = 0; k < 8; k++) {
    float on = step(float(k) + 0.5, p_count);
    float f = (float(k) + 0.5) / n * 2.0 - 1.0;
    // Stations spread apart as the hull fills; the belly end of every rib swings out by spread.
    float xr = f * p_reach * (0.8 + 0.2 * p_inflate);
    xr *= 1.0 + p_spread * 0.22 * (0.5 - 0.5 * h.z);
    float dist = abs(h.y - xr) * a / unit;
    cover = max(cover, on * stroke(dist, w / unit));
  }
  // The spine along the back, which the ribs hang from.
  float spine = stroke(abs(h.z - 0.8) * lungBe(q.x) / unit, 0.8 * w / unit) * step(abs(h.y), p_reach + 0.06);
  cover = max(cover, spine);
  vec3 col = mix(c0, c1, (1.0 - smoothstep(-0.8, 0.7, h.z)));
  col = mix(col, c0, spine);
  return vec4(col, cover * inside);
}`,
});

/** A row of ballast tanks along the belly, each part full of water to the level `fill`. */
export const sailTanks = defineShape({
  name: 'sail-tanks',
  about: 'Round ballast tanks along the belly of the sail lung: c0 the water, c1 the glass ring, c2 the empty part.',
  params: { len: 2.2, thick: 0.7, taper: 0.22, inflate: 0.5, count: 4, fill: 0.8, size: 0.17, reach: 0.6, depth: 0.5 },
  glsl: `${HULL}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float unit = 1.0;
  float a = max(p_len, 0.01);
  float n = max(p_count, 1.0);
  float rr = p_size;
  vec3 rgb = c1;
  float cover = 0.0;
  for (int k = 0; k < 8; k++) {
    float on = step(float(k) + 0.5, p_count);
    float f = (float(k) + 0.5) / n * 2.0 - 1.0;
    float cx = f * p_reach * a;
    vec2 c = vec2(cx, -p_depth * lungBe(cx));
    vec2 r = q - c;
    float dt = (length(r) - rr) / unit;
    float level = -rr + 2.0 * rr * clamp(p_fill, 0.0, 1.0) + 0.03 * sin(T * 3.0 + float(k) * 1.7);
    float water = fill(dt) * (1.0 - smoothstep(0.0, 0.03, r.y - level));
    float glass = stroke(dt + 0.5 * p_size * 0.2 / unit, p_size * 0.2 / unit);
    float empty = fill(dt) * (EDGE > 0.2 ? 0.3 : 0.0);
    float cv = on * max(max(water, glass), empty);
    vec3 here = mix(mix(c2, c0, water), c1, glass);
    rgb = mix(rgb, here, step(cover, cv));
    cover = max(cover, cv);
  }
  return vec4(rgb, cover);
}`,
});
