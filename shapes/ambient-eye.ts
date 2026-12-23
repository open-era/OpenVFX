// Shapes for the squinting eye under a hat brim (ambient.spaghetti-western). Every one of them is drawn in the same
// square of -1..1 and shares one almond: the eye is 0.86 wide on each side of the middle, its upper lid rises with
// `open` and its lower lid a little less. The shadow's edge is a line across the eye that falls by `drop` (0 at the
// upper lid, 1 at the lower) and leans by `tilt`; every part finds it the same way, so they always agree.
import { defineShape } from '../core/define.ts';

/** The almond's signed distance, and where the brim's shadow ends on it. Skips nothing: all of it is plain arithmetic. */
const GEOMETRY = `float lidTop(float x) { float k = 1.0 - clamp(x / 0.86, -1.0, 1.0) * clamp(x / 0.86, -1.0, 1.0); return 0.34 * p_open * k; }
float lidBottom(float x) { float k = 1.0 - clamp(x / 0.86, -1.0, 1.0) * clamp(x / 0.86, -1.0, 1.0); return -0.19 * (0.35 + 0.65 * p_open) * k; }
float almond(vec2 q) {
  float x = clamp(q.x / 0.86, -1.0, 1.0);
  float st = -0.34 * p_open * 2.0 * x / 0.86;
  float sb = 0.19 * (0.35 + 0.65 * p_open) * 2.0 * x / 0.86;
  float dT = (q.y - lidTop(q.x)) / sqrt(1.0 + st * st);
  float dB = (lidBottom(q.x) - q.y) / sqrt(1.0 + sb * sb);
  return max(max(dT, dB), abs(q.x) - 0.86);
}
float shadowY(float x) {
  float t0 = 0.34 * p_open;
  float b0 = -0.19 * (0.35 + 0.65 * p_open);
  return mix(t0, b0, p_drop) + p_tilt * x;
}
`;

/**
 * The eyeball: white of the eye, an iris with a dark pupil, the brim's hard shadow across the upper part and the warm
 * side light on the iris. c0 is the white of the eye, c1 the iris, c2 the warm light. Flat themes shade in steps.
 */
export const eyeball = defineShape({
  name: 'eyeball',
  about: 'A narrow almond eye: white, iris, pupil, a hard brim shadow across its upper part and warm light on one side of the iris. open 0 shuts it.',
  params: { open: 0.65, drop: 0.45, tilt: 0.12, shade: 0.8, warm: 0.8, side: 0.7, gaze: 0.04 },
  glsl: `${GEOMETRY}
vec4 shape(vec2 q) {
  float dA = almond(q);
  float cel = 1.0 - smoothstep(0.1, 0.4, EDGE);
  // The white of the eye, a little darker toward the corners.
  vec3 col = c0 * mix(1.0, 0.7, smoothstep(0.45, 1.0, abs(q.x) / 0.86));
  // The iris, darker at its rim, warmed on the side the light comes from.
  vec2 ic = vec2(p_gaze, 0.0);
  float ri = 0.2;
  float dr = length(q - ic);
  float rim = smoothstep(0.55, 1.0, dr / ri);
  vec3 iris = mix(c1, c1 * 0.4, rim);
  float lit = clamp(0.5 + 0.5 * p_side * (q.x - ic.x) / ri, 0.0, 1.0);
  float warm = p_warm * lit * lit * (1.0 - 0.5 * rim);
  warm = mix(warm, step(0.35, warm) * p_warm, cel);
  iris = mix(iris, c2, 0.85 * warm);
  iris = mix(iris, c1 * 0.12, fillw(dr - 0.082, 0.1));
  col = mix(col, iris, fillw(dr - ri, 0.15));
  // The upper lid's own shade, then the brim's hard shadow.
  float under = lidTop(q.x) - q.y;
  col *= 1.0 - 0.4 * mix((1.0 - smoothstep(0.0, 0.1, under)), step(under, 0.05), cel);
  float sh = fillw(shadowY(q.x) - q.y, 0.06);
  col *= 1.0 - (0.72 * p_shade) * sh;
  // The light that slips under the edge also warms the white of the eye just below it.
  float wash = (1.0 - smoothstep(0.0, 0.26, shadowY(q.x) - q.y)) * (1.0 - sh) * (1.0 - fillw(dr - ri, 0.15));
  wash = mix(wash, step(0.3, wash), cel);
  col = mix(col, c2, 0.5 * wash * (0.35 + 0.65 * p_warm));
  return vec4(inked(col, dA), fill(dA));
}`,
});

/** The lids: a heavy upper line with a crease above it, a light lower line and a row of lashes along the upper lid. */
export const eyelids = defineShape({
  name: 'eyelids',
  about: 'The lids of the narrow eye: upper and lower line, a crease, and a row of lashes. c0 the lines, c1 the crease.',
  params: { open: 0.65, drop: 0.45, tilt: 0.12, lashes: 9, lash: 0.11 },
  glsl: `${GEOMETRY}
vec4 shape(vec2 q) {
  float dA = almond(q);
  float upper = step(0.0, q.y - 0.5 * (lidTop(q.x) + lidBottom(q.x)));
  // Heavier on the upper lid, light on the lower; both taper into the corners.
  float edge = 1.0 - smoothstep(0.55, 1.0, abs(q.x) / 0.86);
  float w = mix(0.012, 0.03, upper) * (0.35 + 0.65 * edge);
  float lid = stroke(dA - w, w);
  // The crease, a thin arc above the upper lid.
  float dC = abs(dA - 0.085) - 0.009;
  float crease = fillw(dC, 0.04) * upper * (1.0 - smoothstep(0.6, 0.88, abs(q.x) / 0.86)) * smoothstep(0.1, 0.4, p_open);
  // Lashes: one tick in each cell along the upper lid, leaning outward from the middle.
  float n = floor(clamp(p_lashes, 1.0, 24.0) + 0.5);
  float t = clamp(q.x / 0.86 * 0.5 + 0.5, 0.0, 0.9999);
  float cell = floor(t * n);
  float xc = ((cell + 0.5) / n * 2.0 - 1.0) * 0.8 * 0.86;
  vec2 root = vec2(xc, lidTop(xc));
  vec2 dir = normalize(vec2(xc * 0.55, 0.9));
  float len = p_lash * (0.55 + 0.45 * (1.0 - abs(xc) / 0.86)) * smoothstep(0.08, 0.3, p_open);
  vec2 pa = q - root;
  float h = clamp(dot(pa, dir) / max(len, 0.001), 0.0, 1.0);
  float dL = length(pa - dir * h * len) - mix(0.017, 0.006, h);
  float lash = fillw(dL, 0.05) * step(abs(q.x), 0.8 * 0.86 + 0.5 / n * 1.6 * 0.86);
  vec3 col = mix(c1, c0, max(lid, lash));
  float a = max(max(lid, lash), crease);
  return vec4(inked(col, dL * 0.5), a);
}`,
});

/** The thin band of light that slips under the brim's shadow, across the eye, clipped to the almond. */
export const eyeLight = defineShape({
  name: 'eye-light',
  about: 'A bright band under the brim shadow edge, cut to the almond of the eye: c0 the light, c1 its hot centre.',
  params: { open: 0.65, drop: 0.45, tilt: 0.12, slit: 0.07 },
  glsl: `${GEOMETRY}
vec4 shape(vec2 q) {
  float dA = almond(q);
  float cel = 1.0 - smoothstep(0.1, 0.4, EDGE);
  // Thinner toward the corners, where the lid closes in.
  float w = p_slit * (0.4 + 0.6 * (1.0 - smoothstep(0.3, 1.0, abs(q.x) / 0.86)));
  float mid = shadowY(q.x) - 0.5 * w;
  float dBand = abs(q.y - mid) - 0.5 * w;
  float cover = fillw(max(dBand, dA + 0.012), 0.05);
  float hot = 1.0 - smoothstep(0.0, 0.5 * w, abs(q.y - mid));
  hot = mix(hot, step(0.45, hot), cel);
  return vec4(mix(c0, c1, hot), cover);
}`,
});

/**
 * The hat brim: the underside of a wide brim seen from below, an ellipse whose lower edge is the hard line the shadow
 * hangs from. c0 the felt, c1 the light along its edge and its stitching.
 */
export const hatBrim = defineShape({
  name: 'hat-brim',
  about: 'A wide hat brim, a dark ellipse with a lit lower edge and a line of stitching. c0 the felt, c1 the light along its edge.',
  params: { lift: 0.35, rim: 0.5 },
  glsl: `vec4 shape(vec2 q) {
  vec2 e = vec2(q.x / 0.98, (q.y - p_lift) / 0.62);
  float r = length(e);
  float dOuter = (r - 1.0) * 0.62;
  // The crown's shadow is cut out above: an ellipse moved up leaves a crescent whose lower edge is the brim's.
  vec2 e2 = vec2(q.x / 0.9, (q.y - p_lift - 0.36) / 0.62);
  float dCut = (1.0 - length(e2)) * 0.62;
  float d = max(dOuter, dCut);
  float cel = 1.0 - smoothstep(0.1, 0.4, EDGE);
  vec3 col = c0 * mix(0.62, 0.9, EDGE);
  // The edge catches the light: a band along the lower rim, brighter toward the middle.
  float low = (1.0 - smoothstep(-0.9, 0.2, e.y));
  float band = 1.0 - smoothstep(0.0, 0.1, -dOuter);
  band = mix(band, step(-dOuter, 0.035), cel);
  col = mix(col, c1, band * low * p_rim);
  // Stitching a little inside the edge.
  float st = fillw(abs((r - 0.9) * 0.62) - 0.008, 0.03) * step(0.0, dCut + 0.05);
  col = mix(col, c1 * 0.8, st * 0.55);
  return vec4(inked(col, d), fill(d));
}`,
});
