// Screen shapes for transition.oval-vignette: a soft-edged oval cover, a broad glow hugging its edge, and a bright
// rim along it. uv is -1..1 across the whole screen; (uv - ANCHOR) * vec2(ASPECT, 1.0) gives round, effect-centred
// coordinates, in which the screen is 2 high.
import { defineShape } from '../core/define.ts';

/**
 * The oval geometry shared by all three shapes. The opening oval is the ellipse of points whose metric distance
 * `ovalMetric(q)` is under the hole radius R = open * ovalReach(): `oval` stretches it sideways (or, under 1, upward),
 * `tilt` leans it and `shiftX`/`shiftY` slide its centre away from the effect point. Because the ellipse metric is a
 * norm of an affine map it is convex, so its largest value over the screen rectangle is always at one of the four
 * corners: `ovalReach()` takes the largest of the four, so at open 1 the whole screen is clear.
 */
const OVAL = `
vec2 ovalCoord(vec2 q) {
  vec2 d = q - vec2(p_shiftX, p_shiftY);
  float c = cos(p_tilt);
  float s = sin(p_tilt);
  vec2 r = vec2(c * d.x + s * d.y, -s * d.x + c * d.y);
  return vec2(r.x / p_oval, r.y);
}
float ovalMetric(vec2 q) {
  return length(ovalCoord(q));
}
float ovalReach() {
  float lx = ASPECT * (1.0 - ANCHOR.x);
  float rx = ASPECT * (1.0 + ANCHOR.x);
  float ty = 1.0 - ANCHOR.y;
  float by = 1.0 + ANCHOR.y;
  float m1 = ovalMetric(vec2(lx, ty));
  float m2 = ovalMetric(vec2(lx, -by));
  float m3 = ovalMetric(vec2(-rx, ty));
  float m4 = ovalMetric(vec2(-rx, -by));
  return max(max(m1, m2), max(m3, m4));
}
// The soft edge and everything on the oval's edge ease in as the oval leaves the corners and ease out as it shuts
// to a point, so neither end of the move jumps.
float ovalSoftFade(float open) {
  return smoothstep(0.0, 0.22, clamp(1.0 - open, 0.0, 1.0));
}
`;

/**
 * The cover: everything outside the opening oval. Paint it with color 'primary', color2 'secondary', color3 'accent'.
 *
 * In the theme's own colours (`whole` 0) it is the theme's dark ink tinted toward c1 (the effect's deep colour) by
 * `tint`, lit along the oval edge by c0. Recoloured (`whole` 1: the effect or this part given one colour, a list or
 * colour stops) it is drawn in the given colours: c0 (the first) is the cover, deepening to c1 (the second) toward
 * the screen's edges, and c2 (the third) lights the cover along the oval edge. Soft styles fade the edge over
 * `feather` of the opening radius; flat styles (`flat` 1) cut it hard and paint `feather` as a solid edge band.
 * Animate open from 1 (the whole scene) down to 0 (fully covered).
 */
export const ovalVignette = defineShape({
  name: 'oval-vignette',
  about: 'A soft-edged oval cover: everything outside a closing oval, feathered in soft styles and hard-cut with a solid edge band in flat ones. Animate open from 1 to 0 to cover the screen.',
  params: { open: 1, oval: 1.45, tilt: 0, feather: 0.32, shiftX: 0, shiftY: 0, tint: 0.25, whole: 0, flat: 0, glow: 0.6 },
  glsl: `${OVAL}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float m = ovalMetric(q);
  float reach = ovalReach();
  float opening = clamp(p_open, 0.0, 1.0);
  float R = opening * reach;
  float softFade = ovalSoftFade(opening);
  float w = max(1e-4, p_feather * R * softFade);
  float s = m - R;
  float fl = step(0.5, p_flat);
  float cov = mix(smoothstep(-w, 0.0, s), step(0.0, s), fl);
  if (opening >= 0.9999) cov = 0.0;
  float len = length(q);
  float far = mix(smoothstep(0.5, 1.45, len), step(1.0, len), fl);
  vec3 body = mix(mix(INK, c1, clamp(p_tint, 0.0, 1.0)), mix(c0, c1, 0.85 * far), step(0.5, p_whole));
  vec3 edge = mix(c0, c2, step(0.5, p_whole));
  float ringFade = smoothstep(0.0, 0.10, opening);
  // Soft styles: a luminous band hugging the boundary on both sides of the feather.
  float ew = max(w * 1.45, 0.05);
  float light = halo(abs(s), ew) * softFade * ringFade * clamp(p_glow * 1.45, 0.0, 1.0) * (1.0 - fl);
  vec3 col = mix(body, edge, clamp(light, 0.0, 1.0));
  // Flat styles: the feather becomes a solid band just inside the cover edge, at least one art pixel wide where
  // there are art pixels, fading in with the feather so no stray art pixels appear as the oval leaves the corners.
  float minBand = 0.9 * PIXEL;
  float bandW = max(w, minBand);
  float bandMix = step(0.0, s) * step(s, bandW) * clamp(w / max(minBand, 1e-4), 0.0, 1.0) * ringFade;
  col = mix(col, edge, fl * bandMix);
  return vec4(col, cov);
}`,
});

/**
 * The halo: a broad soft glow centred on the oval's edge. Paint it with color 'accent', color2 'core': soft styles
 * fade c0 into a hot c1 centre over a width that follows `feather`, the opening size, the play's scale and this
 * part's size (`units` converts them from the effect framing); flat styles draw a solid c0 band on the cover side of
 * the edge. Animate open with the cover.
 */
export const ovalHalo = defineShape({
  name: 'oval-halo',
  about: 'A broad glow hugging a closing oval: soft falloff in soft styles, a solid band in flat ones. Animate open with the oval vignette.',
  params: { open: 1, oval: 1.45, tilt: 0, feather: 0.32, shiftX: 0, shiftY: 0, flat: 0, glow: 0.6, units: 4.32 },
  glsl: `${OVAL}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float m = ovalMetric(q);
  float reach = ovalReach();
  float opening = clamp(p_open, 0.0, 1.0);
  float R = opening * reach;
  float unit = UNIT > 0.0 ? UNIT * p_units : 1.0;
  float sf = ovalSoftFade(opening);
  float w = max(1e-4, p_feather * R * sf);
  float vis = smoothstep(0.0, 0.08, 1.0 - opening) * smoothstep(0.02, 0.24, opening);
  if (vis <= 0.0 || p_glow <= 0.0) return vec4(0.0);
  float strength = clamp(p_glow * 1.15, 0.0, 1.2);
  float s = m - R;
  float fl = step(0.5, p_flat);
  // Soft: a wide smooth halo around the boundary, hot core colour at its centre.
  float hw = max(w * 1.45, 0.07 * R) * unit;
  float g = clamp(1.0 - abs(s) / max(hw, 1e-4), 0.0, 1.0);
  float band = g * g * (3.0 - 2.0 * g) * g;
  float aSoft = min(1.0, band * strength);
  vec3 colSoft = mix(c0, c1, band * band * 0.55);
  // Flat: a solid band of c0 on the cover side, never thinner than one art pixel.
  float bw = max(max(0.55 * w, 0.075 * R) * unit, 0.9 * PIXEL);
  float aFlat = step(0.0, s) * step(s, bw) * clamp(strength, 0.0, 1.0);
  vec3 colFlat = c0;
  float a = mix(aSoft, aFlat, fl) * vis;
  return vec4(mix(colSoft, colFlat, fl), clamp(a, 0.0, 1.0));
}`,
});

/**
 * The rim: a bright line along the oval's edge. Paint it with color 'primary', color2 'core': soft styles blend c0
 * toward c1 at the centre of the line and add a faint skirt; flat styles draw a solid c0 line. Its width follows
 * `rimw`, the play's scale and this part's size (`units`), never breaking into dots on art pixels. Animate open with
 * the cover.
 */
export const ovalRim = defineShape({
  name: 'oval-rim',
  about: 'A thin bright rim along a closing oval, with a soft skirt in soft styles and a solid line in flat ones. Animate open with the oval vignette.',
  params: { open: 1, oval: 1.45, tilt: 0, shiftX: 0, shiftY: 0, flat: 0, glow: 0.6, rimw: 0.022, units: 4.32 },
  glsl: `${OVAL}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float m = ovalMetric(q);
  float reach = ovalReach();
  float opening = clamp(p_open, 0.0, 1.0);
  float R = opening * reach;
  float unit = UNIT > 0.0 ? UNIT * p_units : 1.0;
  float vis = smoothstep(0.0, 0.12, 1.0 - opening) * smoothstep(0.03, 0.18, opening);
  if (vis <= 0.0 || p_glow <= 0.0) return vec4(0.0);
  float strength = clamp(p_glow * 1.25, 0.0, 1.15);
  float fl = step(0.5, p_flat);
  float e = abs(m - R);
  float rw = p_rimw * unit;
  // Soft: a crisp core with a faint glow skirt around it.
  float core = 1.0 - smoothstep(0.0, rw, e);
  float skirt = halo(e, rw * 4.0) * 0.3;
  float aSoft = min(1.0, (core + skirt) * strength);
  vec3 colSoft = mix(c0, c1, core * 0.35);
  // Flat: a solid line, at least a whole art pixel wide where there are art pixels.
  float rwF = max(rw, 0.75 * PIXEL);
  float aFlat = step(e, rwF) * clamp(strength, 0.0, 1.0);
  vec3 colFlat = c0;
  float a = mix(aSoft, aFlat, fl) * vis;
  return vec4(mix(colSoft, colFlat, fl), clamp(a, 0.0, 1.0));
}`,
});
