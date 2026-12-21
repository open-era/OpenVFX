import { defineShape } from '../core/define.ts';

// A soft union, a soft subtraction and a bare footprint outline (heel, concave arch, ball, five toes).
const FOOT = `
float footSm(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float footMax(float a, float b, float k) {
  return -footSm(-a, -b, k);
}
float footEll(vec2 q, vec2 c, vec2 r) {
  return (length((q - c) / r) - 1.0) * min(r.x, r.y);
}
float stampFoot(vec2 q) {
  float heel = footEll(q, vec2(-0.02, -0.55), vec2(0.205, 0.195));
  float mid = footEll(q, vec2(0.05, -0.18), vec2(0.165, 0.34));
  float ball = footEll(q, vec2(0.025, 0.16), vec2(0.315, 0.31));
  float d = footSm(footSm(heel, mid, 0.05), ball, 0.06);
  float arch = footEll(q, vec2(-0.215, -0.14), vec2(0.145, 0.27));
  d = footMax(d, -arch, 0.055);
  float toes = footEll(q, vec2(-0.23, 0.60), vec2(0.098, 0.118));
  toes = min(toes, footEll(q, vec2(-0.02, 0.655), vec2(0.082, 0.10)));
  toes = min(toes, footEll(q, vec2(0.13, 0.615), vec2(0.071, 0.088)));
  toes = min(toes, footEll(q, vec2(0.25, 0.525), vec2(0.062, 0.077)));
  toes = min(toes, footEll(q, vec2(0.34, 0.405), vec2(0.054, 0.068)));
  return min(d, toes);
}`;

export const dryingPlaster = defineShape({
  name: 'drying-plaster',
  about: 'A wet patch of fresh plaster with a ragged crust that dries from its edge inward.',
  params: { dry: 0, grain: 1 },
  glsl: `
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(0.97, 1.0);
  float r = length(p);
  float n1 = vnoise(p * 2.9 + PLAY * 9.0);
  float n2 = vnoise(p * 6.7 + PLAY * 4.0);
  float radius = 0.80 + 0.075 * n1 + 0.05 * n2;
  float wob = (vnoise(p * 4.8 + PLAY * 7.0) - 0.5) * 0.06;
  float q = r / (radius + wob);
  float dry = clamp(p_dry, 0.0, 1.0);
  // Drying starts at the ragged edge and opens dry pockets inside the wet film.
  float mottle = vnoise(p * 6.0 + PLAY * 17.0) * 0.65 + vnoise(p * 13.0 + PLAY * 2.0) * 0.35;
  float dryF = dry * 2.0 - 0.9 * (1.0 - q) + (mottle - 0.5) * 0.8;
  float edge = max((q - 1.0) * 0.34, (dryF - 0.5) * 0.30);
  float blotch = vnoise(p * 5.5 + PLAY * 3.0) * 0.58 + vnoise(p * 14.0 + PLAY * 8.0) * 0.42;
  float pores = vnoise(uv * 46.0 + PLAY * 11.0);
  float inside = -edge;
  float rimT = 1.0 - smoothstep(0.0, 0.10, inside);
  float sheen = (1.0 - dry) * smoothstep(0.56, 0.86, vnoise(p * 3.6 + PLAY * 6.0));
  vec3 wet = mix(c1 * 0.82, c0 * 0.72, 0.12 + 0.32 * blotch);
  vec3 crust = mix(c0, c1, 0.18 + 0.22 * blotch);
  vec3 col = mix(wet, crust, rimT * (0.5 + 0.32 * (1.0 - dry)));
  col = mix(col, c0, 0.30 * sheen);
  col *= 1.0 + (pores - 0.5) * 0.18 * p_grain;
  return vec4(col, fillw(edge, 0.18));
}`,
});

export const plasterPrint = defineShape({
  name: 'plaster-print',
  about: 'A bare footprint pressed into wet plaster with a squeezed rim, lightening to chalk as it dries.',
  params: { dry: 0, fade: 0, grain: 1, side: 1 },
  glsl: FOOT + `
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_side, uv.y);
  float wob = vnoise(uv * 12.0 + PLAY * 7.0) - 0.5;
  float grit = vnoise(uv * 44.0 + PLAY * 19.0);
  float d = stampFoot(q) + wob * 0.022 * p_grain;
  float ring = d - 0.042 - 0.018 * (vnoise(uv * 9.0 + PLAY * 3.0) - 0.5);
  float mask = min(d, ring);
  float er = p_fade * (0.5 + 0.78 * vnoise(uv * 6.5 + PLAY * 5.0));
  mask += er + (grit - 0.5) * 0.06 * p_grain * p_fade;
  float deep = smoothstep(0.0, 0.18, -d);
  float blotch = vnoise(q * 5.2 + PLAY * 2.0);
  float pores = vnoise(uv * 34.0 + PLAY * 11.0);
  vec3 wet = mix(c1 * 0.80, c0 * 0.74, 0.25 + 0.30 * blotch);
  vec3 dryTone = mix(c0, c1, 0.14 + 0.22 * pores);
  vec3 inside = mix(wet, dryTone, clamp(p_dry, 0.0, 1.0));
  inside = mix(inside, mix(c1 * 0.6, c0 * 0.6, 0.3), 0.42 * deep);
  float glint = (1.0 - p_dry) * smoothstep(0.58, 0.86, vnoise(q * 3.2 + PLAY * 6.0));
  inside = mix(inside, c0, 0.34 * glint);
  inside *= 1.0 + (pores - 0.5) * 0.14 * p_grain;
  vec3 ridge = mix(c0, c1, 0.12 + 0.22 * blotch);
  vec3 paint = mix(ridge, inside, fillw(d, 0.10));
  return vec4(paint, fillw(mask, 0.14));
}`,
});

export const dustOutline = defineShape({
  name: 'dust-outline',
  about: 'Fine pale powder creeping in rough clumps along the rim of a footprint as plaster dries.',
  params: { dust: 0, powder: 1, grain: 1, side: 1 },
  glsl: FOOT + `
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_side, uv.y);
  float wob = vnoise(uv * 12.0 + PLAY * 7.0) - 0.5;
  float d = stampFoot(q) + wob * 0.022 * p_grain;
  float speck = vnoise(uv * 74.0 + PLAY * 23.0);
  float clump = vnoise(uv * 15.0 + PLAY * 5.0);
  float drift = vnoise(uv * 5.2 + PLAY * 13.0);
  float halfW = 0.026 + 0.024 * clump + 0.010 * p_grain * (speck - 0.5);
  float band = abs(d - 0.012) - halfW;
  float loose = abs(d - 0.06 - 0.05 * drift) - 0.010 * p_grain * step(0.66, speck);
  band = min(band, loose);
  float need = 0.14 + 0.62 * clump + 0.14 * drift;
  float cov = (need - p_dust * p_powder * 1.12) * 0.16;
  float edge = max(band, cov);
  edge += (speck - 0.52) * 0.028 * p_grain;
  vec3 col = mix(c2, c0, smoothstep(0.22, 0.58, speck + 0.22 * (clump - 0.5)));
  col = mix(col, c1, smoothstep(0.73, 0.95, speck));
  return vec4(col, fillw(edge, 0.10));
}`,
});
