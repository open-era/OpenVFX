import { defineShape } from '../core/define.ts';

export const crumbBeetle = defineShape({
  name: 'crumb-beetle',
  about: 'A walking beetle with alternating tripods of legs and a split wing case.',
  params: { step: 0, feeler: 0 },
  glsl: `float limb(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(p - a - v * clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, abs(uv.y));
  float stride = sign(uv.y) * p_step;
  float legs = 1.0;
  for (int i = 0; i < 3; ++i) {
    float row = float(i) - 1.0;
    float reach = (2.0 * abs(row) - 1.0) * stride;
    vec2 hip = vec2(-0.12 + row * 0.19, 0.10);
    vec2 knee = vec2(-0.12 + row * 0.34 + reach * 0.06, 0.37 - 0.05 * abs(row));
    vec2 foot = vec2(-0.18 + row * 0.50 + reach * 0.13, 0.58 - 0.08 * abs(row) - 0.05 * reach);
    legs = min(legs, min(limb(q, hip, knee), limb(q, knee, foot)));
  }
  vec2 tip = vec2(0.61 + p_feeler * 0.04, 0.37 + p_feeler * 0.07);
  float antenna = min(limb(q, vec2(0.25, 0.10), tip) - max(0.04, PIXEL * 0.42), length(q - tip) - 0.065);
  float arms = min(legs - max(0.062, PIXEL * 0.47), antenna);
  float head = length(q - vec2(0.21, 0.0)) - 0.213;
  float shell = length((q + vec2(0.35, 0.0)) * vec2(0.78, 1.0)) - 0.319;
  float d = min(arms, min(head, shell));
  float elytra = max(shell + 0.043, 0.026 - q.y);
  vec3 plate = mix(c0, c1, smoothstep(0.08, 0.32, q.y));
  vec3 col = mix(c1, plate, fillw(elytra, 0.19));
  float eye = length(q - vec2(0.26, 0.108)) - 0.056;
  float spot = length((q - vec2(-0.42, 0.144)) * vec2(0.66, 1.0)) - 0.068;
  col = mix(col, c2, fillw(min(spot, eye), 0.07));
  return vec4(inked(col, d * 1.8), fillw(d, 0.14));
}`,
});

export const lightCrumb = defineShape({
  name: 'light-crumb',
  about: 'An irregular cut grain with a bright facet, a halo and a glint on the edge.',
  params: { radius: 0.22, twist: 0, shine: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(p_twist) * (uv - vec2(0.35 + p_radius, 0.0));
  float r = p_radius;
  float d = max(max(abs(q.x + 0.21 * q.y) - 0.86 * r, abs(q.y - 0.10 * q.x) - 0.85 * r),
    max(abs(q.x - q.y * 0.78) - 1.08 * r, abs(q.y + 0.69 * q.x) - 0.93 * r));
  float facet = max(q.x * 0.62 - q.y + 0.26 * r, -q.x - r * 0.35);
  vec3 col = mix(c0, c1, fillw(facet, 0.08));
  col = mix(col, c2, fillw(d + r * 0.52 + 0.24 * q.y, 0.10));
  vec2 sparkle = abs(q - vec2(0.39, 0.60) * r);
  float ray = min(sparkle.x + sparkle.y * 0.17, sparkle.y + sparkle.x * 0.17) - r * (0.06 + 0.12 * p_shine);
  float gleam = fillw(ray, 0.055);
  float a = fillw(d, 0.17);
  float light = halo(max(0.0, d), 0.16) * EDGE * (0.45 + p_shine * 0.5);
  return vec4(mix(mix(c0, inked(col, d), a), c2, gleam), max(gleam, max(a, light)));
}`,
});
