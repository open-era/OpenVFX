import { defineShape } from '../core/index.ts';

/**
 * The rolling ball and its contact shadow for a billiard ball seen on the table.
 * The ball's stripe and number cap are turned by `roll` about the axis across `dir`, so the
 * pattern sweeps across the sphere as it travels around the loop.
 */
export const poolBall = defineShape({
  name: 'looping-pool-ball',
  about: 'A shaded billiard ball with a rolling equatorial stripe and a numbered cap.',
  params: { roll: 0, dirX: 1, dirY: 0, band: 0.33, cap: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.92;
  float rr = dot(q, q);
  float d = (sqrt(rr) - 1.0) * 0.92;
  float w = sqrt(max(0.0, 1.0 - rr));
  // Visible surface point on the unit sphere, then turned back into the ball's own frame.
  vec3 P = vec3(q, w);
  float dl = max(length(vec2(p_dirX, p_dirY)), 1e-4);
  vec2 dir = vec2(p_dirX, p_dirY) / dl;
  vec3 a = vec3(-dir.y, dir.x, 0.0);
  float cs = cos(p_roll);
  float sn = sin(p_roll);
  vec3 axP = vec3(a.y * P.z, -a.x * P.z, a.x * P.y - a.y * P.x);
  vec3 B = P * cs - axP * sn + a * dot(a, P) * (1.0 - cs);
  // Broad stripe around the ball's equator.
  float stripe = fillw(abs(B.z) - p_band, 0.35);
  // Number cap at the ball's top pole: lighter disc with a darker ring and pip.
  float cap = B.z > 0.0 ? fillw(length(B.xy) - p_cap, 0.2) : 0.0;
  float ring = cap * fillw(abs(length(B.xy) - p_cap * 0.52) - p_cap * 0.11, 0.12);
  float pip = cap * fillw(length(B.xy) - p_cap * 0.17, 0.12);
  vec3 paint = c0;
  paint = mix(paint, c2, stripe * 0.94);
  paint = mix(paint, c2, cap);
  paint = mix(paint, c1, max(ring, pip));
  // Soft top-left light for volume; two flat tones in hard-edged themes.
  float lam = clamp(dot(P, normalize(vec3(-0.42, 0.5, 0.76))), 0.0, 1.0);
  if (EDGE < 0.2) lam = 0.14 + 0.86 * step(0.42, lam);
  paint = mix(c1, paint, 0.34 + 0.66 * lam);
  float spec = pow(clamp(dot(P, normalize(vec3(-0.34, 0.44, 0.83))), 0.0, 1.0), 20.0);
  if (EDGE < 0.2) spec = step(0.42, spec);
  paint = mix(paint, c2, clamp(spec * 1.15, 0.0, 1.0));
  return vec4(inked(paint, d), fill(d));
}`,
});

export const poolBallShadow = defineShape({
  name: 'looping-pool-ball-shadow',
  about: 'A soft contact shadow cast on the table under a rolling ball.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(0.94, 1.0);
  float d = length(q) - 0.78;
  float body = fillw(d, 0.7);
  float loose = EDGE * 0.45 * halo(max(d, 0.0), 0.22);
  return vec4(c0, max(body, loose));
}`,
});
