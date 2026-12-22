// Shapes for shadow.puppet-shadows: the pool of lamplight on the floor and the hand-puppet silhouette cast in it.
import { defineShape } from '../core/define.ts';

/**
 * A warm pool of lamplight on the floor, bright through its middle, deeper round its outer ring and crossed by soft
 * rays. `open` (0..1) grows the pool from a point as the lamp catches and shuts it as the lamp gutters. c0 is the
 * body of the light, c1 the outer ring and edge, c2 the rays and spill around the rim.
 */
export const lampPool = defineShape({
  name: 'puppet-lamp-pool',
  about: 'A round pool of lamplight on the floor: bright middle, coloured outer ring, soft rays and rim spill.',
  params: { open: 1, radius: 0.9, rays: 0.34, turn: 0, halo: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float op = p_open;
  if (op <= 0.02) return vec4(0.0);
  float rad = p_radius * op;
  float r = length(uv);
  float d = r - rad;
  float rn = clamp(r / max(rad, 0.001), 0.0, 1.0);
  float a = atan(uv.y, uv.x);
  float ray = 0.5 + 0.5 * cos(a * 9.0 + p_turn + 0.7 * sin(a * 3.0 + p_turn * 0.5));
  ray = smoothstep(0.42, 1.0, ray) * smoothstep(0.2, 0.76, rn);
  vec3 col = mix(c0, c1, smoothstep(0.32, 0.98, rn));
  col = mix(col, c2, clamp(ray * p_rays, 0.0, 0.7));
  col = mix(col, c2, smoothstep(0.88, 1.0, rn) * 0.5);
  float spill = EDGE * 0.4 * p_halo * halo(max(d, 0.0), 0.08);
  float alpha = max(fill(d), spill);
  return vec4(inked(col, d), alpha);
}`,
});

/**
 * A hand puppet cast as a shadow: a short thick wrist and forearm entering from -x, a big round palm head with two
 * long finger ears splayed apart in a V toward +x and one small eye hole cut out of the palm. `open` (0..1) is how
 * large the projection is inside the quad (0 draws nothing); `flex` (-1..1) bends the finger ears as the hand moves.
 * c0 is the body of the shadow, c1 its inner shade, c2 the rim light and penumbra spill.
 */
export const handPuppet = defineShape({
  name: 'hand-puppet-shadow',
  about: 'A hand-puppet shadow: short wrist, round palm head, two long splayed finger ears and an eye hole; open scales it, flex bends the ears.',
  params: { open: 0.8, flex: 0, rim: 0.022, halo: 1, shade: 0.55 },
  glsl: `float ppSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float ppMin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float op = p_open;
  if (op <= 0.02) return vec4(0.0);
  float s = 0.82 * op;
  vec2 q = uv / max(s, 0.01);
  float fl = clamp(p_flex, -1.5, 1.5);
  // Short thick forearm and wrist entering from the lamp side (-x), spreading into a big round palm head.
  float d = ppSeg(q, vec2(-0.88, -0.22), vec2(-0.46, -0.08), 0.15, 0.17);
  d = ppMin(d, ppSeg(q, vec2(-0.46, -0.08), vec2(-0.08, 0.0), 0.17, 0.26), 0.06);
  d = ppMin(d, length((q - vec2(0.0, 0.0)) * vec2(1.0, 0.94)) - 0.31, 0.06);
  // Two long finger ears splayed apart in a V toward +x, bending a little with flex.
  d = ppMin(d, ppSeg(q, vec2(0.04, 0.16), vec2(0.48, 0.37 + 0.06 * fl), 0.085, 0.062), 0.05);
  d = ppMin(d, ppSeg(q, vec2(0.48, 0.37 + 0.06 * fl), vec2(0.9, 0.6 + 0.13 * fl), 0.062, 0.038), 0.03);
  d = ppMin(d, ppSeg(q, vec2(0.06, -0.12), vec2(0.5, -0.28 - 0.05 * fl), 0.082, 0.06), 0.05);
  d = ppMin(d, ppSeg(q, vec2(0.5, -0.28 - 0.05 * fl), vec2(0.92, -0.48 - 0.12 * fl), 0.06, 0.036), 0.03);
  // A small eye hole cut out of the palm.
  vec2 eye = q - vec2(0.0, 0.08);
  d = max(d, -(length(eye * vec2(1.0, 0.72)) - 0.04));
  float du = d * s;
  float body = fill(du);
  float inner = smoothstep(-0.13, 0.0, du);
  float edge = smoothstep(-p_rim - 0.004, -p_rim + 0.004, du);
  vec3 col = mix(c0, c1, inner * p_shade);
  col = mix(col, c2, edge * 0.85);
  float spill = EDGE * 0.2 * p_halo * halo(max(du, 0.0), 0.06);
  vec3 rgb = mix(col, c2, clamp(spill * 1.4, 0.0, 1.0) * (1.0 - body));
  float alpha = max(body, spill);
  return vec4(inked(rgb, du), alpha);
}`,
});
