// Shapes for shadow.truck-shadow-leaving-crosswalk: the painted zebra crossing on the road and the box truck's
// cast shadow silhouette that slides across it and off.
import { defineShape } from '../core/define.ts';

/**
 * A row of worn zebra crossing bars lying in ground space. Bars repeat along x, run long across the road along y,
 * and carry ordered wear: ragged nibbled edges, scuffed lower rims and a lit bevel along the top of the paint.
 */
export const crosswalkPaint = defineShape({
  name: 'truck-crosswalk-paint',
  about: 'A row of worn zebra crossing bars painted on the road, with scuffed edges and a bevel glint.',
  params: { stripes: 6, wear: 0.4, seed: 0.5, span: 0.9, length: 0.8, bevel: 0.6 },
  glsl: `float sdPaintBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float count = floor(clamp(p_stripes, 3.0, 9.0) + 0.5);
  float span = clamp(p_span, 0.3, 0.98);
  float pitch = 2.0 * span / count;
  float g = (uv.x + span) / pitch;
  float lx = (fract(g) - 0.5) * pitch;
  float halfW = pitch * 0.30;
  float halfL = clamp(p_length, 0.2, 0.98);
  vec2 sz = vec2(max(halfW - 0.022, 0.008), max(halfL - 0.022, 0.02));
  float rnd = min(0.022, min(sz.x, sz.y) * 0.6);
  float d = sdPaintBox(vec2(lx, uv.y), sz, rnd);
  // Keep every bar inside the painted span along x.
  d = max(d, max(-uv.x - span, uv.x - span));
  float wear = clamp(p_wear, 0.0, 1.0);
  // Worn paint: the outline nibbles in and out with the noise, with deeper bites at the corners.
  vec2 q = uv * vec2(7.0, 5.0) + vec2(p_seed * 13.7, p_seed * 7.3);
  float nib = fbm(q) - 0.5;
  d += nib * 0.09 * wear;
  float bite = smoothstep(0.55, 0.78, fbm(q * 2.1 + 3.3)) * wear;
  d += bite * 0.06;
  float cov = fillw(d, 0.45);
  // Thick paint: the upper face stays clean white, the lower rim sits in shade and scuffs dull it toward primary.
  float face = smoothstep(-sz.y, -sz.y + 0.2, uv.y);
  vec3 paint = mix(c1, c0, 0.32 + 0.68 * face);
  float scuff = fbm(q * 1.7 + 9.1);
  paint = mix(paint, mix(c1, c2, 0.45), (0.1 + 0.3 * wear) * smoothstep(0.34, 0.84, scuff));
  float bevel = fillw(abs(d + 0.018) - 0.011, 0.28) * clamp(p_bevel, 0.0, 1.0);
  paint = mix(paint, mix(c0, c2, 0.3), clamp(bevel * 0.6, 0.0, 0.7));
  return vec4(inked(paint, d), cov);
}`,
});

/**
 * A box truck cast shadow in profile on the ground: tall cargo box, sloped-windscreen cab, front and rear bumpers
 * and two round wheels. Soft themes add a primary penumbra outside; flat themes switch to a crisp inked edge with a
 * primary rim band inside the silhouette.
 */
export const truckCastShadow = defineShape({
  name: 'truck-cast-shadow',
  about: 'A box truck shadow silhouette in profile with a soft penumbra, a sloped cab and two round wheels.',
  params: { soft: 0.55, solid: 0, wheel: 1, rim: 0.9 },
  glsl: `float sdTruckBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float truckSdf(vec2 uv) {
  // Tall cargo box; its roof stands well above the cab roof.
  float trailer = sdTruckBox(uv - vec2(-0.28, 0.14), vec2(0.52, 0.40), 0.04);
  // Cab with a sloped windscreen: a rounded box clipped by a half-plane.
  float cabBox = sdTruckBox(uv - vec2(0.50, -0.05), vec2(0.27, 0.21), 0.035);
  float slope = ((uv.y - 0.16) + (uv.x - 0.43) * 0.765) * 0.794;
  float cab = max(cabBox, slope);
  // Bumpers.
  float frontB = sdTruckBox(uv - vec2(0.78, -0.235), vec2(0.10, 0.045), 0.02);
  float rearB = sdTruckBox(uv - vec2(-0.87, -0.23), vec2(0.05, 0.05), 0.018);
  // Two big round wheels under the body, with an open gap between them.
  float wr = 0.195 * clamp(p_wheel, 0.6, 1.4);
  float wheelR = length(uv - vec2(-0.52, -0.40)) - wr;
  float wheelF = length(uv - vec2(0.48, -0.40)) - wr;
  return min(min(trailer, cab), min(min(frontB, rearB), min(wheelR, wheelF)));
}
vec4 shape(vec2 uv) {
  float d = truckSdf(uv);
  float flatMode = clamp(p_solid, 0.0, 1.0);
  float soft = clamp(p_soft, 0.0, 1.0);
  float body = fillw(d, 0.55);
  // Body shades from deep secondary low down toward accent along the roofline.
  float tone = smoothstep(-0.58, 0.52, uv.y);
  vec3 paint = mix(c0, c1, 0.1 + 0.6 * tone);
  // Inner rim band and penumbra in primary.
  float rimD = max(d + 0.02, -0.13 - d);
  float rim = fillw(rimD, 0.4) * p_rim;
  paint = mix(paint, c2, clamp(rim * 0.9, 0.0, 1.0));
  vec3 col = inked(paint, d);
  // Soft themes: a primary penumbra fades out past the silhouette; flat themes draw none.
  float penR = mix(0.03, 0.11, soft);
  float pen = halo(max(d, 0.0), penR) * (1.0 - flatMode);
  float penA = pen * (0.36 + 0.42 * soft);
  float a = max(body, penA);
  vec3 outer = mix(c2, col, body);
  return vec4(outer, a);
}`,
});
