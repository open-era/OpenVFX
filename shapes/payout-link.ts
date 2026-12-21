import { defineShape } from '../core/define.ts';

/** Four interlocking eyes share five joints, in units of the chain pitch. */
export const payoutLink = defineShape({
  name: 'payout-link',
  about: 'A length of forged chain with alternating open eyes and edge-on links.',
  params: {
    x0: 0, y0: 0, x1: 0, y1: 0, x2: 0, y2: 0, x3: 0, y3: 0,
    x4: 0, y4: 0, gauge: 0.2, sx: 1, sy: 1,
  },
  glsl: `vec4 eye(vec2 p, vec2 a, vec2 b, float edgeOn, vec4 under) {
  vec2 dir = b - a;
  float pitch = length(dir);
  if (pitch < 0.025) return under;
  dir /= pitch;
  vec2 rel = p - 0.5 * (a + b);
  vec2 across = vec2(-dir.y, dir.x);
  float scale = 0.82 * pitch;
  vec2 local = vec2(dot(rel, dir), dot(rel, across)) / scale;
  float radius = mix(0.41, 0.1, edgeOn);
  float bar = 0.74 - radius;
  vec2 q = vec2(local.x - clamp(local.x, -bar, bar), local.y);
  float r = length(q);
  float delta = r - radius;
  float d = abs(delta) - p_gauge;
  vec2 normal = (q.x * dir + q.y * across) / max(r, 0.001);
  float slope = clamp(delta / p_gauge, -1.0, 1.0);
  float crown = sqrt(max(0.0, 1.0 - slope * slope));
  float shade = 0.69 * crown + 0.7 * slope * dot(normal, vec2(-0.59, 0.81));
  vec3 steel = mix(mix(c1, c0, edgeOn) * 0.5, mix(c0, c1, edgeOn), smoothstep(0.12, 0.72, shade));
  steel = mix(steel, c2, smoothstep(0.71, 0.94, shade));
  steel *= 1.0 - 0.33 * smoothstep(0.48, 0.88, abs(local.x));
  float unit = scale / max(0.001, max(p_sx, p_sy));
  float alpha = fillw(d * unit, 0.28 * unit);
  return mix(under, vec4(inked(steel, d), 1.0), alpha);
}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(p_sx, p_sy);
  vec4 color = vec4(c1, 0.0);
  color = eye(p, vec2(p_x3,p_y3), vec2(p_x4,p_y4), 1.0, color);
  color = eye(p, vec2(p_x2,p_y2), vec2(p_x3,p_y3), 0.0, color);
  color = eye(p, vec2(p_x1,p_y1), vec2(p_x2,p_y2), 1.0, color);
  return eye(p, vec2(p_x0,p_y0), vec2(p_x1,p_y1), 0.0, color);
}`,
});
