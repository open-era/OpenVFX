// Shapes for arcane.binding-ribbon: the two standing figures the ribbon ties and the bow knot that finishes the tie.
import { defineShape } from '../core/define.ts';

/**
 * A simple standing human silhouette drawn in its quad: head, coat torso, arms, legs and feet, shaded from c0 on the
 * far side to c1 on the lit side, with a small c2 gem on the chest.
 */
export const bindingFigure = defineShape({
  name: 'binding-figure',
  about: 'A standing figure silhouette in c0 with a c1 lit side and a small c2 chest gem. The quad is the figure box, feet at the bottom.',
  params: {},
  glsl: `float sdTaper(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float sminSoft(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  vec2 ax = vec2(abs(uv.x), uv.y);
  float head = length(uv - vec2(0.0, 0.64)) - 0.175;
  float torso = sdTaper(uv, vec2(0.0, 0.38), vec2(0.0, -0.10), 0.16, 0.215);
  float hips = sdTaper(uv, vec2(0.0, -0.10), vec2(0.0, -0.32), 0.215, 0.195);
  float leg = sdTaper(ax, vec2(0.105, -0.32), vec2(0.135, -0.90), 0.10, 0.082);
  float arm = sdTaper(ax, vec2(0.175, 0.34), vec2(0.33, -0.06), 0.082, 0.068);
  float foot = sdTaper(ax, vec2(0.13, -0.91), vec2(0.22, -0.91), 0.075, 0.058);
  float d = sminSoft(head, torso, 0.05);
  d = sminSoft(d, hips, 0.06);
  d = sminSoft(d, leg, 0.05);
  d = sminSoft(d, arm, 0.05);
  d = sminSoft(d, foot, 0.03);
  vec2 gp = abs(uv - vec2(0.0, 0.20));
  float gem = (gp.x + gp.y) * 0.7071 - 0.075;
  float lit = clamp(0.48 - 0.42 * uv.x + 0.45 * uv.y, 0.0, 1.0);
  vec3 body = mix(c0, c1, smoothstep(0.40, 0.92, lit));
  body = mix(body, c2, fillw(gem, 0.14));
  return vec4(inked(body, d), fill(d));
}`,
});

/**
 * A tied bow knot: two plump loops in c0 with c1 highlight and inner fold, a centre knot, and two ribbon tails in
 * c2 shading toward c0. Fills its quad along x, hanging tails below.
 */
export const bindingBow = defineShape({
  name: 'binding-bow',
  about: 'A tied bow: two loops in c0/c1, a centre knot and two hanging tails in c2. Fits its quad and hangs below the knot.',
  params: {},
  glsl: `float sdTaper(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float sminSoft(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  vec2 lp = rot2(-0.24) * (q - vec2(0.44, 0.13));
  float dLoop = (length(lp / vec2(0.34, 0.215)) - 1.0) * 0.215;
  float fold = (length(lp / vec2(0.165, 0.085)) - 1.0) * 0.085;
  float t1 = sdTaper(q, vec2(0.055, -0.02), vec2(0.23, -0.42), 0.10, 0.088);
  float t2 = sdTaper(q, vec2(0.23, -0.42), vec2(0.34, -0.78), 0.088, 0.074);
  float dTail = sminSoft(t1, t2, 0.05);
  vec2 kp = (uv - vec2(0.0, 0.07)) / vec2(0.17, 0.19);
  float dKnot = (length(kp) - 1.0) * 0.17;
  float d = min(dKnot, min(dLoop, dTail));
  float near = min(dLoop, dTail);
  vec3 loopCol = mix(c0, c1, (1.0 - smoothstep(-0.16, 0.26, lp.y)));
  loopCol = mix(loopCol, c0, 0.55 * fillw(fold, 0.12));
  vec3 tailCol = mix(c2, c0, smoothstep(-0.72, -0.05, q.y) * 0.55);
  vec3 knotCol = mix(c0, c1, (1.0 - smoothstep(-0.16, 0.08, uv.y)));
  vec3 col = mix(tailCol, loopCol, step(dLoop, dTail));
  col = mix(col, knotCol, step(dKnot, near));
  return vec4(inked(col, d), fill(d));
}`,
});
