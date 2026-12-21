import { defineShape } from '../core/define.ts';

/** A disc of light whose outer band darkens toward a dark rim. */
export const wideningLight = defineShape({
  name: 'widening-light-circle',
  about: 'A disc of light: a hot core in the middle, a broad body, and an outer band that darkens toward a slightly uneven dark rim.',
  params: { radius: 0.82, edge: 0.36, darken: 0.82, falloff: 1.9 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = max(p_radius, 0.05);
  // A slightly uneven rim so two plays do not draw the same perfect circle.
  float ang = atan(uv.y, uv.x);
  float wob = 1.0 + 0.018 * sin(ang * 3.0 + SEED * 6.2831853) + 0.01 * sin(ang * 7.0 - SEED * 9.7);
  float rr = rad * wob;
  float x = clamp(1.0 - r / rr, 0.0, 1.0);
  float ramp = pow(x, max(p_falloff, 0.2));
  vec3 body = mix(c1, c0, smoothstep(0.06, 0.58, ramp));
  body = mix(body, c2, smoothstep(0.52, 0.94, ramp));
  // The outer band falls dark toward the rim.
  float band = smoothstep(1.0 - clamp(p_edge, 0.02, 0.95), 0.995, r / rr);
  float shade = smoothstep(0.05, 0.92, band);
  vec3 col = body * (1.0 - clamp(p_darken, 0.0, 1.0) * shade);
  float d = r - rr;
  float a = max(fill(d), EDGE * 0.3 * halo(max(d, 0.0), rr * 0.22));
  return vec4(inked(col, d), a);
}`,
});

/** A dark ring band hugging the outside of a widening circle: the darkening edge on the floor. */
export const darkEdge = defineShape({
  name: 'widening-dark-edge',
  about: 'A ring band that is darkest against the light rim and eases to the role colour at its outer edge.',
  params: { radius: 0.74, width: 0.1, strength: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = max(p_radius, 0.05);
  float w = max(p_width, 0.01);
  float d = abs(r - rad) - w;
  float a = fillw(d, w * 2.2 + 0.04);
  float t = clamp((r - (rad - w)) / (2.0 * w), 0.0, 1.0);
  float s = clamp(p_strength, 0.0, 1.0);
  vec3 col = c0 * mix(1.0 - 0.88 * s, 1.0 - 0.5 * s, t);
  return vec4(col, a);
}`,
});
