import { defineShape } from '../core/define.ts';

export const silhouetteWipe = defineShape({
  name: 'silhouette-wipe',
  about: 'A winged heart stencil cut by a moving half-plane, with a separate strip along the cut.',
  params: { span: 0.91, lift: 0.44, height: 1, angle: 0, front: 0, breadth: 0.1, pass: 0 },
  glsl: `float plumeCut(vec2 q, vec2 base, vec2 tip, float thickness) {
  vec2 axis = tip - base;
  float t = clamp(dot(q - base, axis) / dot(axis, axis), 0.0, 1.0);
  vec2 delta = q - base - axis * t;
  delta.y += 0.26 * t * (1.0 - t);
  return length(delta) - thickness * (1.0 - t * t) - 0.012;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y / p_height);
  vec2 lobe = q - vec2(0.216, 0.24);
  // Measure from a ray capped at the lobe, so the tangent has no internal seam.
  vec2 axis = vec2(0.558, 0.83);
  float heart = length(lobe - min(dot(lobe, axis), 0.0) * axis) - 0.248;
  float top = plumeCut(q, vec2(0.25, 0.04), vec2(p_span, p_lift), 0.162);
  float mid = plumeCut(q, vec2(0.22, -0.11), vec2(0.92 * p_span, p_lift - 0.31), 0.141);
  float low = plumeCut(q, vec2(0.18, -0.22), vec2(0.78 * p_span, p_lift - 0.58), 0.113);
  // Let the wings meet the heart at its waist, with a cut above and below the joint.
  float gap = min(0.048, (abs(q.y + 0.045) - 0.064) * 0.58);
  vec2 root = vec2(0.36, -0.062);
  float joint = length(q - root) - 0.119;
  float feathers = max(min(joint, min(top, min(mid, low))), gap - heart);
  float d = min(heart, feathers);
  float cut = dot(uv, vec2(cos(p_angle), sin(p_angle))) - p_front;
  float cover = fillw(d, 0.28);
  vec3 rgb = inked(c0, d * 1.8);
  if (p_pass > 1.5) {
    float stripe = abs(cut) - p_breadth * 0.5;
    float glint = fillw(abs(cut - p_breadth * 0.3) - p_breadth * 0.09, 0.08);
    rgb = inked(mix(c0, c1, glint), d * 1.8);
    cover *= fillw(stripe, 0.1);
  } else if (p_pass > 0.5) {
    cover *= fillw(cut, 0.12);
  } else {
    // An inset keyline on the old enamel disappears under the new solid coat.
    float inset = max(PIXEL, 0.035 + 0.2 * p_breadth);
    rgb = inked(mix(c1, c0, fillw(d + inset, 0.12)), d * 1.8);
  }
  return vec4(rgb, cover);
}`,
});
