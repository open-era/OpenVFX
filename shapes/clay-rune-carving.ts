import { defineShape } from '../core/define.ts';

export const clayBlank = defineShape({
  name: 'rune-clay-blank',
  about: 'A hand-patted slab with a rolled edge, finger sweeps and pinholes in the wet face.',
  params: { grain: 1, lump: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.027 * sin(5.0 * uv.y + p_lump), -0.022 * sin(6.0 * uv.x));
  vec2 st = q + vec2(p_lump, PLAY);
  float rough = vnoise(st * 7.0) - 0.5;
  float grit = vnoise(st * 49.0) - 0.5;
  vec2 b = abs(q * vec2(1.09, 1.0)) - vec2(0.40, 0.49);
  float d = length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - 0.378;
  d += (rough * 0.055 + grit * 0.011) * p_grain;
  float bevel = smoothstep(-0.145, -0.01, d);
  float light = clamp(0.48 + q.y * 0.54 - q.x * 0.36, 0.0, 1.0);
  float ridges = sin(54.0 * length(q * vec2(0.83, 1.0) + vec2(0.44, -1.3)) + rough * 1.5);
  float pore = smoothstep(0.22, 0.42, grit);
  // Three slip colours: shaded base, sunlit face and a buffed upper shoulder.
  float clay = light + p_grain * (0.21 * rough + 0.032 * ridges - 0.18 * pore);
  vec3 face = mix(c1, c0, smoothstep(0.19, 0.48, clay));
  face = mix(face, c2, smoothstep(0.62, 0.88, clay + 0.12 * bevel));
  face *= (0.81 + 0.09 * light + p_grain * (0.11 * grit + 0.024 * ridges + 0.1 * rough - 0.13 * pore))
    * (1.0 - bevel * (0.83 - 0.91 * light));
  float lip = 1.0 - smoothstep(0.0, 0.021, abs(d + 0.083 + rough * 0.017));
  face += c2 * lip * light * 0.34;
  return vec4(inked(face, d * 1.6), fillw(d, 0.19));
}`,
});

// A cut exists only behind the point. Clamp the projection to the travelled part of each edge.
export const clayFurrow = defineShape({
  name: 'rune-clay-furrow',
  about: 'The folded clay lip and the radiant inlay share a diamond, spine and fork.',
  params: { travel: 8, fan: 0.48, cut: 0.065, inlay: 0, heat: 1 },
  glsl: `float scoreLine(vec2 p, vec2 a, vec2 b, float t) {
  vec2 v = b - a;
  float k = clamp(dot(p - a, v) / dot(v, v), 0.0, clamp(t, 0.0, 1.0));
  return t < 0.0 ? 3.0 : length(p - a - k * v);
}
float scoreDist(vec2 p) {
  vec2 top = vec2(0.0, 0.62);
  vec2 wing = vec2(0.31, 0.28);
  vec2 left = vec2(-wing.x, wing.y);
  vec2 eye = vec2(0.0, -0.025);
  vec2 fork = vec2(0.0, -0.385);
  float t = p_travel;
  float d = scoreLine(p, top, left, t);
  d = min(d, scoreLine(p, left, eye, t - 1.0));
  d = min(d, scoreLine(p, eye, wing, t - 2.0));
  d = min(d, scoreLine(p, wing, top, t - 3.0));
  d = min(d, scoreLine(p, top, vec2(0.0, -0.65), (t - 4.0) * 0.5));
  d = min(d, scoreLine(p, vec2(-p_fan, 0.015), fork, t - 6.0));
  return min(d, scoreLine(p, fork, vec2(p_fan, 0.015), t - 7.0));
}
vec4 shape(vec2 uv) {
  float d = scoreDist(uv);
  float w = max(p_cut, PIXEL * 1.18);
  if (p_inlay > 0.5) {
    float r = max(w * 0.43 * p_heat, PIXEL * 0.58);
    float body = fillw(d - r, r);
    float aura = halo(d, w * 2.25) * EDGE * 0.68 * p_heat;
    vec3 hot = mix(c0, c1, 1.0 - smoothstep(0.0, r * 1.2, d));
    // On a light backdrop the theme darkens its core, but the bed of clay is still dark.
    float boost = 1.0 - smoothstep(0.10, 0.58, max(hot.r, max(hot.g, hot.b)));
    hot += boost * (c0 + 0.45 * c2);
    hot *= min(6.0, 1.0 / max(0.01, max(hot.r, max(hot.g, hot.b))));
    return vec4(mix(c2, hot, body), max(body, aura));
  }
  float crumbs = (vnoise(uv * 42.0 + vec2(PLAY)) - 0.5) * 0.24;
  float outer = d - w * (1.28 + crumbs);
  float ridge = smoothstep(0.77, 0.99, d / w - crumbs);
  float side = scoreDist(uv + vec2(-0.24, 0.35) * w);
  float facing = smoothstep(-0.32, 0.32, (side - d) / w);
  vec3 groove = mix(c0, c1, 0.32 * (1.0 - facing)) * (0.13 + 0.28 * (1.0 - facing));
  vec3 clay = mix(c0, c2, facing) * (0.37 + 0.52 * facing);
  return vec4(mix(groove, clay, ridge), fillw(outer, w));
}`,
});
