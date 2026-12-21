import { defineShape } from '../core/define.ts';

/** A water strider seen from above. The long middle oars sweep back on the push. */
export const pondStrider = defineShape({
  name: 'pond-strider',
  about: 'Six jointed legs with bright foot dimples, paired eyes and a tapered, split wing case.',
  params: { strokePhase: 0 },
  glsl: `float limb(vec2 q, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(q - a - v * clamp(dot(q - a, v) / dot(v, v), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, abs(uv.y));
  float push = p_strokePhase;
  vec2 front = vec2(0.54 + 0.06 * push, 0.39);
  vec2 oar = vec2(-0.12 - 0.28 * push, 0.84 - 0.06 * push * push);
  vec2 back = vec2(-0.78, 0.45 - 0.09 * push);
  vec2 elbow = vec2(0.12 - 0.14 * push, 0.49);
  float leg = min(limb(q, vec2(0.14, 0.05), vec2(0.35, 0.18)), limb(q, vec2(0.35, 0.18), front));
  leg = min(leg, min(limb(q, vec2(0.04, 0.08), elbow), limb(q, elbow, oar)) - 0.009);
  leg = min(leg, min(limb(q, vec2(-0.08, 0.06), vec2(-0.45, 0.36)), limb(q, vec2(-0.45, 0.36), back)));
  leg = min(leg, limb(q, vec2(0.31, 0.055), vec2(0.65, 0.19)) + 0.009);
  leg -= max(0.054, PIXEL * 0.56);
  float pad = min(length(q-front), min(length(q-oar)-0.032, length(q-back))) - 0.074;
  float shell = (length((q + vec2(0.17, 0.0)) * vec2(1.0, 2.68 - 1.25 * q.x)) - 0.45) * 0.46;
  float head = length(q - vec2(0.32, 0.0)) - 0.155;
  float eye = length(q - vec2(0.36, 0.103)) - 0.065;
  float body = min(min(shell, head), eye);
  float shine = limb(q, vec2(-0.43, 0.043), vec2(0.025, 0.086)) - 0.033;
  vec3 shellPaint = mix(c1, c0, fillw(shine, 0.11));
  shellPaint = mix(shellPaint, c2, fillw(min(eye + 0.016, abs(q.x - 0.15) - 0.031), 0.09));
  vec3 paint = mix(c0, c2, fillw(pad + 0.012, 0.14));
  paint = mix(paint, inked(shellPaint, body), fillw(body, 0.26));
  float d = min(body, min(pad, leg));
  return vec4(paint, fillw(d, 0.14));
}`,
});
