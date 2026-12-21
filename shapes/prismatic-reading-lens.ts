import { defineShape } from '../core/define.ts';

// The green sample sets the reading scale. The two other focal lengths straddle
// it, so a stroke crossing the optical axis stays registered at the centre.
export const readingGlass = defineShape({
  name: 'prismatic-reading-glass',
  about: 'Local convex magnification with lateral dispersion and a rolled outer edge.',
  params: { radius: 1, power: 0.5, bevel: 0.16 },
  warp: true, channels: [1.14, 1, 0.86],
  glsl: `vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float r = length(q) / max(0.00001, UNIT * p_radius);
  float aperture = 1.0 - smoothstep(1.0 - p_bevel, 1.0, r);
  return -0.5 * q * p_power * aperture;
}`,
});

// A type specimen for transparent overlays only. Draw all three registrations
// together to leave the counters transparent, even in solid styles.
export const readingSample = defineShape({
  name: 'prismatic-reading-sample',
  about: 'An uppercase and lowercase specimen with offset colour edges.',
  params: { power: 0.5 },
  glsl: `float specimen(vec2 q) {
  vec2 a = q + vec2(0.29, 0.0);
  float leg = abs(abs(a.x) + a.y * 0.34 - 0.124) - 0.055;
  float bar = max(abs(a.x) - 0.16, abs(a.y + 0.082) - 0.044);
  float cap = min(max(leg, abs(a.y) - 0.32), bar);
  vec2 b = q - vec2(0.32, -0.093);
  float bowl = abs(length(b) - 0.175) - 0.052;
  float stem = max(abs(b.x - 0.177) - 0.051, abs(b.y) - 0.227);
  return min(cap, min(stem, bowl));
}
vec4 shape(vec2 uv) {
  vec2 q = uv * (1.0 - p_power) * 2.2;
  vec2 shift = vec2(0.075, 0.018) * p_power;
  float left = fillw(specimen(q + shift), 0.085);
  float right = fillw(specimen(q - shift), 0.085);
  float glyph = specimen(q);
  float face = fillw(glyph, 0.085);
  vec3 sides = mix(c1, c2, right);
  return vec4(mix(sides, inked(c0, glyph * 3.4), face), max(face, max(left, right)));
}`,
});

export const readingRim = defineShape({
  name: 'prismatic-reading-rim',
  about: 'Bevelled lens rim with differently coloured opposing edges.',
  params: { width: 0.056, angle: 0.0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float dr = r - 0.84;
  float d = abs(dr) - 0.5 * p_width;
  vec2 lightDir = vec2(cos(p_angle), sin(p_angle));
  float side = dot(uv, lightDir);
  vec3 shade = mix(c1, c0, smoothstep(-0.57, 0.55, side));
  float lip = smoothstep(0.04, 0.37, -dr / p_width);
  vec3 rgb = mix(shade, c2, lip * (0.6 - 0.38 * side));
  return vec4(inked(rgb, d * 4.0), stroke(dr, p_width));
}`,
});

export const readingReflex = defineShape({
  name: 'prismatic-reading-reflex',
  about: 'A pair of tapered window reflections just inside the polished rim.',
  params: { sweep: 0.8, angle: 0.0, width: 0.056 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 lightDir = vec2(cos(p_angle), sin(p_angle));
  float side = dot(uv, lightDir) / max(r, 0.001);
  float a = smoothstep(cos(p_sweep), 1.0, side);
  float b = smoothstep(cos(p_sweep * 0.82), 1.0, -side);
  float k = a + 0.68 * b;
  float stripe = abs(r - (0.74 - p_width * 0.5)) - 0.037 * k;
  float twin = abs(r - (0.665 - p_width * 0.5)) - 0.014 * a;
  float cover = max(fillw(stripe, 0.05) * smoothstep(0.0, 0.2, k), fillw(twin, 0.025) * a);
  return vec4(mix(c1, c0, a), cover);
}`,
});
