import { defineShape } from '../core/define.ts';

export const sheafBody = defineShape({
  name: 'sheaf-body',
  about: 'A tied sheaf silhouette pinched at the waist, lit from the left and flecked with straw strands.',
  params: { base: 0.88, top: 0.76, waist: 0.41, middle: -0.08, rough: 0.055 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float r;
  if (y < p_middle) {
    float t = clamp((p_middle - y) / (p_middle + 0.96), 0.0, 1.0);
    r = mix(p_waist, p_base, pow(t, 0.68));
  } else {
    float t = clamp((y - p_middle) / (0.96 - p_middle), 0.0, 1.0);
    r = mix(p_waist, p_top, pow(t, 0.68));
  }
  float tip = smoothstep(0.55, 0.96, abs(y));
  float fuzz = (vnoise(vec2(y * 11.0 + 3.1, 0.7)) - 0.5) * p_rough * tip;
  float d = max(abs(uv.x) - r - fuzz, max(-0.96 - y, y - 0.96));
  float xr = clamp(uv.x / max(r, 0.06), -1.0, 1.0);
  float lit = clamp(0.56 - 0.52 * xr, 0.0, 1.0);
  float strands = vnoise(vec2(xr * 5.5 + 1.3, y * 2.4 + 0.6));
  vec3 paint = mix(c1, c0, lit);
  paint = mix(paint, c1, 0.26 * strands * (0.4 + 0.6 * abs(xr)));
  paint = mix(paint, c2, 0.22 * smoothstep(0.74, 0.94, y) * lit);
  return vec4(inked(paint, d), fill(d));
}`,
});

export const sheafTie = defineShape({
  name: 'sheaf-tie',
  about: 'A rounded rope band that wraps the waist of a sheaf, with twisted strands and a bright upper edge.',
  params: { strands: 2.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.82, 0.70);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.14;
  float strand = 0.5 + 0.5 * sin((uv.x * p_strands + uv.y * 1.6) * 3.14159);
  float lit = clamp(0.58 - 0.5 * uv.x, 0.0, 1.0);
  vec3 paint = mix(c1, c0, 0.35 + 0.45 * strand + 0.2 * lit);
  paint = mix(paint, c2, 0.28 * smoothstep(0.05, 0.75, uv.y) * lit);
  return vec4(inked(paint, d), fill(d));
}`,
});

export const pileShadow = defineShape({
  name: 'pile-shadow',
  about: 'A soft irregular contact shadow pooling on the floor beneath a pile of bundles.',
  params: { lump: 0.14 },
  glsl: `vec4 shape(vec2 uv) {
  float n = vnoise(vec2(uv.x * 2.7 + 1.3, uv.y * 2.3 + 0.4)) - 0.5;
  float r = length(uv * vec2(1.0, 1.06)) + p_lump * n;
  float d = (r - 0.78) * 2.4;
  float a = max(fill(d), EDGE * 0.34 * halo(max(d, 0.0), 0.2));
  a *= mix(0.42, 1.0, 1.0 - smoothstep(0.06, 0.24, EDGE));
  return vec4(c0, a);
}`,
});
