import { defineShape } from '../core/define.ts';

// The broad front plane and the two oblique sides meet the termination at different heights.
const prism = `
float quartzEdge(vec2 q) {
  float shoulder = max(0.63 * (q.x - 0.12), -0.54 * (q.x - 0.12));
  float foot = max(0.22 * (q.x + 0.07), -0.17 * (q.x + 0.07));
  float top = -0.99 + 2.1 * p_remain - 0.21 * abs(q.x);
  return max(q.y - top, max(abs(q.x) - 0.75 - 0.028 * q.y, max(q.y + shoulder - 0.93, foot - q.y - 0.91)));
}
float quartzRoof(float x) {
  return 0.31 + max(0.33 * (x - 0.29), -0.20 * (x - 0.29));
}`;

export const quartzPoint = defineShape({
  name: 'quartz-point',
  about: 'A hexagonal rock crystal with a pitched termination, growth bands and a fractured foot.',
  params: { remain: 1, cut: 0.3, fire: 0.5 },
  glsl: `${prism}
vec4 shape(vec2 uv) {
  float d = quartzEdge(uv);
  float x = uv.x, y = uv.y;
  float roof = y - quartzRoof(x);
  float left = x + p_cut + 0.015 * y;
  float right = x - 0.29 - 0.04 * y;
  float cutL = left - 0.85 * max(roof, 0.0);
  float cutR = right + 0.27 * max(roof, 0.0);
  float h = clamp(y * 0.52 + 0.49, 0.0, 1.0);
  vec3 face = mix(c1, c0, 0.23 + 0.64 * h);
  if (left < 0.0) face = mix(c0, c2, 0.14 + 0.45 * p_fire + 0.21 * h);
  if (right > 0.0) face = mix(c1 * 0.55, c0, 0.22 * h);
  float split = y + 0.54 - 0.56 * x;
  if (split < 0.0) face = mix(face, c1, 0.52);
  if (y < -0.56 - 0.42 * x) face = mix(face, c0, 0.44);
  float strata = fract(6.0 * (y - 0.13 * abs(x - 0.3)) + PLAY);
  face = mix(face, c2, 0.18 * (1.0 - smoothstep(0.0, 0.11, strata)) * h);
  if (roof > 0.0) {
    face = mix(c0, c2, 0.18 + 0.51 * h);
    if (cutL < 0.0) face = mix(c0, c2, 0.86);
    if (cutR > 0.0) face = mix(c1, c0, 0.38);
  }
  float seam = min(min(abs(cutL), abs(cutR)) * 0.52, abs(roof));
  float bevel = max(0.012, PIXEL * 0.46);
  float line = 1.0 - smoothstep(bevel * 0.45, bevel * 1.6, seam);
  face = mix(face, c2, line * (0.35 + 0.6 * h));
  return vec4(inked(face, d * 1.4), fillw(d, 0.12));
}`,
});

export const quartzReflection = defineShape({
  name: 'quartz-reflection',
  about: 'A broken tongue of fire reflected in the near bevel and folded over the crystal crown.',
  params: { remain: 1, cut: 0.3, fire: 0.5, lean: 0, shine: 0.4 },
  glsl: `${prism}
vec4 shape(vec2 uv) {
  float h = uv.y + 0.56;
  float roof = uv.y - quartzRoof(uv.x);
  float fold = max(0.0, roof);
  float l = uv.x + p_cut - 0.85 * fold + 0.015 * uv.y;
  float w = 0.14 + 0.07 * p_fire;
  float bend = p_lean * (0.03 + 0.11 * h) + 0.06 * sin(h * 8.0 + 3.0 * p_lean);
  float tongue = abs(l + 0.20 - bend - fold * 0.6) - w * (1.04 - 0.63 * h);
  tongue = max(tongue, max(-h, h - 0.74 - 0.52 * p_fire));
  float edge = max(abs(l) - 0.035 - 0.045 * p_shine, abs(h - 0.87) - 0.36 - 0.22 * p_fire);
  float cap = max(abs(roof) - 0.018 - 0.037 * p_shine, abs(uv.x + 0.21) - 0.47 * p_fire);
  float d = max(quartzEdge(uv) + 0.018, min(cap, min(edge, tongue)));
  float shine = max(0.0, 1.0 - abs(l) * 6.0);
  vec3 rgb = mix(c0, c1, clamp(shine * p_shine + 0.25 * p_fire, 0.0, 1.0));
  return vec4(rgb, max(fillw(d, 0.11), EDGE * 0.46 * halo(max(0.0, d), 0.13)));
}`,
});

export const quartzFlame = defineShape({
  name: 'quartz-flame',
  about: 'A forked taper curling with the same draft as the reflected tongue on the stone.',
  params: { lean: 0, heat: 0.6, curl: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float h = (uv.y + 0.79) / 1.52;
  float t = clamp(h, 0.0, 1.0);
  float bend = 0.32 * p_lean * t + 0.16 * t * sin(8.0 * t + p_curl);
  float x = uv.x - bend;
  float tip = 0.76 + 0.22 * p_heat;
  float base = clamp(1.0 - t * 5.0, 0.0, 1.0);
  float broad = sqrt(1.0 - base * base);
  float r = broad * (0.49 + 0.09 * p_heat) * max(0.0, 1.0 - t / tip);
  float mainFire = max(abs(x) - r, max(-h, h - tip));
  float forkX = uv.x + 0.26 + 0.09 * sin(9.0 * t + p_curl) + 0.17 * t;
  float fork = max(abs(forkX) - 0.27 * (0.68 - t), max(0.14 - h, h - 0.63 - 0.08 * p_lean));
  float d = min(mainFire, fork);
  float heart = max(abs(x - 0.035) - 0.21 * broad + 0.41 * t, max(0.045 - h, h - 0.48));
  float softness = 0.018 + 0.065 * EDGE;
  vec3 rgb = mix(c2, c1, smoothstep(-softness, softness, -d - 0.034 - 0.035 * t));
  rgb = mix(rgb, c0, 1.0 - smoothstep(-softness, softness, heart));
  return vec4(inked(rgb, d * 1.6), max(fillw(d, 0.19), EDGE * 0.27 * halo(max(0.0, d), 0.095)));
}`,
});

export const facetStar = defineShape({
  name: 'quartz-facet-star',
  about: 'A sharp four-point reflection with a hot pin of light at its crossing.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = abs(uv);
  float d = (sqrt(p.x) + sqrt(p.y) - 0.95) * 0.5;
  float r = length(p);
  return vec4(mix(c0, c1, smoothstep(0.1, 0.46, r)), max(fillw(d, 0.16), EDGE * 0.7 * halo(r, 0.38)));
}`,
});
