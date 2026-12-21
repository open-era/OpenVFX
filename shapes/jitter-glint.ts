import { defineShape } from '../core/define.ts';

export const jitterGlint = defineShape({
  name: 'jitter-glint',
  about: 'One trembling light with a soft pool, a hot centre and four tapered rays.',
  params: { reach: 0.7, bulb: 0.2, power: 1, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float bulb = p_bulb;
  float flatRadius = 1.32 * bulb;
  float haloAlpha = pow(max(0.0, 1.0 - r), 1.8) * (0.32 + 0.52 * p_power);
  float outer = r - flatRadius;
  vec3 pool = mix(c0, c2, 0.35 * max(0.0, 1.0 - r));
  if (p_flat > 0.5) {
    haloAlpha = fillw(outer, flatRadius);
    pool = inked(pool, outer * 1.8);
  }

  vec2 q = abs(uv) * vec2(1.0, 1.32);
  float along = max(q.x, q.y) / p_reach;
  float across = min(q.x, q.y);
  float w = mix(0.16, 0.32, p_flat) * p_reach * pow(max(0.0, 1.0 - along), 1.65);
  float tip = (along - 0.91) * p_reach;
  float d = max(across - max(w, PIXEL * 0.52), tip);
  float rayAlpha = max(fillw(d, 0.12 * p_reach), EDGE * 0.48 * halo(max(d, 0.0), 0.1 * p_reach));
  vec3 ray = mix(c1, c0, smoothstep(0.12, 0.82, along));
  float centre = r - 0.82 * bulb;
  vec3 light = mix(c1, c0, smoothstep(0.0, 0.86 * bulb, r));
  float centreAlpha = fillw(centre, bulb);
  vec3 col = mix(pool, ray, rayAlpha);
  col = mix(col, light, centreAlpha);
  float opacity = max(haloAlpha, max(rayAlpha, centreAlpha));
  return vec4(col, opacity * (1.0 - smoothstep(0.92, 0.99, r)));
}`,
});
