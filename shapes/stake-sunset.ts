import { defineShape } from '../core/define.ts';

// The patch of packed earth the stake is driven into, with pebbles and dry tufts lit from the sunset side.
export const stakeGround = defineShape({
  name: 'stake-ground',
  about: 'A patch of packed earth with pebbles and dry grass tufts, washed warm by low sunset light.',
  params: { dusk: 0, pebbles: 16, seed: 0, wx: 2.25, wy: 1.3, cx: 0.9, cy: -0.22 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 g = vec2(uv.x * p_wx + p_cx, uv.y * p_wy + p_cy);
  float n1 = vnoise(uv * 3.2 + p_seed * 13.0);
  float n2 = vnoise(uv * 10.5 - p_seed * 7.0);
  float n3 = vnoise(uv * 27.0 + p_seed * 5.0);
  float edge = length(uv * vec2(0.96, 1.02)) - 0.88 + 0.05 * (n1 - 0.5) + 0.02 * (n2 - 0.5);
  // Low warm light from the sunset side, left and slightly behind the stake.
  float lit = clamp(0.52 - 0.36 * uv.x - 0.15 * uv.y + 0.30 * (n1 - 0.5) + 0.14 * (n2 - 0.5), 0.0, 1.0);
  float warm = clamp(p_dusk, 0.0, 1.0);
  vec3 soil = mix(c1 * 0.6, c0 * 0.95, smoothstep(0.22, 0.96, lit));
  soil = mix(soil, c2, (0.19 + 0.25 * warm) * smoothstep(0.28, 0.94, lit) * (0.78 + 0.22 * n1));
  soil *= 0.76 + 0.26 * n2 + 0.08 * n3;
  // Pressed earth round the buried foot of the stake.
  float fr = length(g * vec2(1.0, 1.18));
  float tump = 1.0 - smoothstep(0.22, 0.42, fr);
  soil = mix(soil, c1 * 0.44, 0.72 * tump);
  float ridge = (fr - 0.42) / 0.07;
  soil = mix(soil, c2, 0.42 * exp(-ridge * ridge) * (0.35 + 0.65 * lit));
  // Scattered pebbles and dry tufts, their number set by p_pebbles.
  vec2 cell = vec2(uv.x * 6.0 + 0.5 * floor(uv.y * 4.0 + 0.5), uv.y * 4.0);
  vec2 cid = floor(cell);
  vec2 cf = fract(cell) - 0.5;
  float pick = hash21(cid + p_seed * 19.0);
  float on = step(1.0 - clamp(p_pebbles, 0.0, 40.0) / 52.0, pick);
  float kind = hash21(cid + vec2(4.1, 2.3) + p_seed * 3.0);
  vec2 off = (vec2(hash21(cid + vec2(1.3, 6.1)), hash21(cid + vec2(7.7, 2.9))) - 0.5) * 0.30;
  vec2 q = cf - off;
  float pr = 0.075 + 0.045 * hash21(cid + vec2(9.4, 3.3));
  float peb = length(q * vec2(1.0, 1.35)) - pr;
  float tuft = 1.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i) - 1.0;
    vec2 b = q - vec2(fi * 0.055, 0.02);
    float ax = b.x - fi * 0.135 * b.y;
    float blade = max(abs(ax) - (0.026 - 0.006 * abs(fi)), abs(b.y) - (0.17 + 0.04 * (1.0 - abs(fi))));
    tuft = min(tuft, blade);
  }
  float isTuft = step(0.64, kind);
  float shapeD = mix(peb, tuft, isTuft);
  float detail = on * fillw(shapeD, 0.075);
  soil = mix(soil, mix(mix(c1 * 0.62, c2, 0.60), mix(c1 * 0.6, c2, 0.48), isTuft), 0.8 * detail);
  float top = 1.0 - smoothstep(-pr * 0.5, pr * 0.8, q.y);
  soil = mix(soil, c2, 0.5 * on * (1.0 - isTuft) * top * fillw(shapeD + pr * 0.35, 0.05));
  // Thin cracks and scuffs in the dirt.
  float crack = abs(n2 - 0.52 + 0.15 * (n1 - 0.5));
  soil = mix(soil, c1 * 0.42, 0.32 * (1.0 - smoothstep(0.008, 0.024, crack)));
  return vec4(inked(soil, edge * 2.0), fillw(edge, 1.5));
}`,
});

// The cast shadow of the sharpened stake on the ground: a long tapered wedge ending in the point of the crown,
// with a soft contact oval round the foot and a small bulge where the binding band sits.
export const stakeCast = defineShape({
  name: 'stake-cast',
  about: 'The cast shadow of a sharpened stake, widening at its foot and stretching to a point along the ground.',
  params: { width: 0.116, foot: 0.197, reach: 1.0, shade: 0.92, soft: 0.55, x0: 0.46, ax: 1.78, ay: 0.34 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = vec2((uv.x + 1.0) * p_ax, uv.y * p_ay);
  float x = w.x - p_x0;
  float y = w.y;
  float L = max(p_reach, 0.02);
  float h = clamp(x / L, 0.0, 1.0);
  // The post tapers gently; its sharpened crown narrows the far end of the shadow to a point.
  float wt = p_width * (1.0 - 0.30 * h);
  float crown = smoothstep(0.84, 1.0, h);
  wt *= 1.0 - 0.94 * crown * crown;
  float band = (h - 0.60) / 0.035;
  wt *= 1.0 + 0.16 * exp(-band * band);
  float body = max(abs(y) - wt, max(-x, x - L));
  float footD = length(vec2(x + 0.015, y * 1.12)) - p_foot;
  float d = min(body, footD);
  float softK = smoothstep(0.2, 0.6, EDGE);
  float nz = vnoise(vec2(x * 8.5, y * 6.5 + SEED * 11.0)) - 0.5;
  d += nz * 0.018 * softK * (0.35 + 0.65 * h);
  float pen = p_soft * (0.010 + 0.058 * h);
  float hard = fillw(d, 0.25);
  float softA = (1.0 - smoothstep(-pen, pen, d)) * (0.94 + 0.04 * (1.0 - h));
  float a = mix(hard, softA, softK);
  float sh = clamp(p_shade, 0.0, 1.0);
  vec3 tone = mix(c1, c0, sh);
  tone = mix(tone, c1, 0.22 * (1.0 - smoothstep(0.45, 1.0, h)));
  tone *= 0.72 + 0.28 * sh;
  tone *= mix(0.55, 0.86, softK);
  return vec4(tone, a);
}`,
});

// The low sun that draws the shadow out: a warm disc, redder at its lower limb and crossed by two thin haze bands.
export const stakeSun = defineShape({
  name: 'stake-sun',
  about: 'A low setting sun: a warm disc with a hot core, redder at the lower limb and crossed by thin haze bands.',
  params: { sink: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * 1.08);
  float r = length(q);
  float d = r - 0.78;
  vec3 body = mix(c1, c0, smoothstep(-0.55, 0.25, uv.y));
  body = mix(body, c2, 0.66 * smoothstep(0.30, 0.95, uv.y + 0.22 * uv.x));
  float b1 = abs(uv.y + 0.30 - 0.05 * uv.x);
  float b2 = abs(uv.y + 0.46 + 0.04 * uv.x);
  float haze = (1.0 - smoothstep(0.02, 0.055, b1)) + 0.72 * (1.0 - smoothstep(0.018, 0.045, b2));
  body = mix(body, mix(c1, c2, 0.32), 0.42 * clamp(haze, 0.0, 1.0));
  float hot = 1.0 - smoothstep(0.0, 0.46, r);
  body = mix(body, c2, 0.35 * hot);
  float a = fillw(d, 0.55);
  if (EDGE > 0.2) a = max(a, (0.52 - 0.14 * clamp(p_sink, 0.0, 1.0)) * EDGE * halo(max(d, 0.0), 0.11));
  return vec4(inked(body, d * 1.6), a);
}`,
});
