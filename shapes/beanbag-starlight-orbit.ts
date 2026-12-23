import { defineShape } from '../core/define.ts';

/** A plump soft beanbag seen from the front, matching the turned solid's profile, with a tied knot on top. */
export const beanbagFace = defineShape({
  name: 'beanbag-face',
  about: 'A plump beanbag silhouette lit from upper left, with a curved seam and a tied knot on top.',
  params: {},
  glsl: `float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float db = (length(vec2(q.x, (q.y + 0.1) / 0.56)) - 1.0) * 0.56;
  float dn = length(vec2(q.x, (q.y - 0.58) / 1.1)) - 0.16;
  float dk = length(q - vec2(0.0, 0.72)) - 0.13;
  float d = smin(db, smin(dn, dk, 0.04), 0.14);
  vec2 n = normalize(vec2(q.x, (q.y + 0.1) * 1.8) + vec2(0.0001));
  vec2 L = normalize(vec2(-0.55, 0.8));
  float lit = 0.5 + 0.5 * dot(n, L);
  vec3 col = mix(c1, c0, lit);
  col = mix(col, c2, 0.42 * pow(max(dot(n, L), 0.0), 3.0));
  float seamY = -0.26 + 0.24 * q.x * q.x;
  float seam = (1.0 - smoothstep(0.018, 0.055, abs(q.y - seamY))) * (1.0 - smoothstep(0.62, 0.98, abs(q.x)));
  col = mix(col, c2, 0.36 * seam);
  float a = max(fillw(d, 0.55), EDGE * 0.3 * halo(max(d, 0.0), 0.16));
  return vec4(inked(col, d), a);
}`,
});

/** One soft crater on the moon's face: a shaded bowl ringed by a lit rim. */
export const moonCrater = defineShape({
  name: 'beanbag-moon-crater',
  about: 'A soft crater with a darker bowl and a lit rim, to mark the moon face.',
  params: { radius: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float bowl = smoothstep(p_radius * 0.95, p_radius * 0.3, r);
  float rim = smoothstep(p_radius * 0.58, p_radius * 0.88, r) * (1.0 - smoothstep(p_radius * 0.88, p_radius, r));
  vec3 col = mix(c0, c1, 0.82 * bowl);
  col = mix(col, c2, 0.72 * rim);
  return vec4(inked(col, d * 1.15), fillw(d, 0.5));
}`,
});

/** A four-pointed starlight sparkle with a hot centre and long thin rays. */
export const starGlint = defineShape({
  name: 'beanbag-star-glint',
  about: 'A four-pointed starlight sparkle with a hot centre and thin points.',
  params: { radius: 0.72, sharp: 0.62 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float reach = pow(p_radius, p_sharp);
  float d = (pow(q.x, p_sharp) + pow(q.y, p_sharp) - reach) * 0.6;
  float r = length(uv);
  vec3 col = mix(c1, c0, smoothstep(0.0, p_radius * 0.85, r));
  float a = max(fillw(d, 0.45), EDGE * 0.5 * halo(max(d, 0.0), 0.13));
  a *= 1.0 - smoothstep(0.86, 0.99, r);
  return vec4(inked(col, d), a);
}`,
});
