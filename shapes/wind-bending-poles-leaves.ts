import { defineShape } from '../core/define.ts';

export const poleStick = defineShape({
  name: 'pole-stick',
  about: 'A tapered pole segment with joint collars, shaded from its dark side to its lit side, for the flat view.',
  params: { r0: 0.56, r1: 0.46, node: 0.35 },
  glsl: `vec4 shape(vec2 uv) {
  float yy = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  float r = mix(p_r0, p_r1, yy);
  float collar = exp(-yy * yy * 20.0) + 0.55 * exp(-(1.0 - yy) * (1.0 - yy) * 26.0);
  r += p_node * p_r0 * collar;
  float d = abs(uv.x) - r;
  float lit = clamp(0.5 - 0.45 * uv.x / max(r, 0.05), 0.0, 1.0);
  vec3 paint = mix(c0, c1, lit);
  paint = mix(paint, c2, 0.36 * p_node * exp(-yy * yy * 70.0));
  return vec4(inked(paint, d), fill(d));
}`,
});

export const poleContacts = defineShape({
  name: 'pole-contacts',
  about: 'Soft contact shadows under up to four pole feet, side by side on the ground.',
  params: { x0: 0, y0: 0, x1: 0, y1: 0, x2: 0, y2: 0, x3: 0, y3: 0, rx: 0.16, ry: 0.2, count: 3, sway: 0 },
  glsl: `float contactBlob(vec2 uv, vec2 c, vec2 r) {
  vec2 q = (uv - c) / vec2(max(r.x, 0.001), max(r.y, 0.001));
  return (length(q) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  float d = 10.0;
  vec2 shift = vec2(p_sway, 0.0);
  vec2 rad = vec2(p_rx, p_ry);
  if (p_count > 0.5) d = min(d, contactBlob(uv, vec2(p_x0, p_y0) + shift, rad));
  if (p_count > 1.5) d = min(d, contactBlob(uv, vec2(p_x1, p_y1) + shift, rad));
  if (p_count > 2.5) d = min(d, contactBlob(uv, vec2(p_x2, p_y2) + shift, rad));
  if (p_count > 3.5) d = min(d, contactBlob(uv, vec2(p_x3, p_y3) + shift, rad));
  float a = max(fill(d), EDGE * 0.28 * halo(max(d, 0.0), 0.18));
  return vec4(c0, a);
}`,
});
