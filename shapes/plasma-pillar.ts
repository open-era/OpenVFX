import { defineShape } from '../core/define.ts';

/** A squat barrier block with a lit rim and an outward ring for a plasma ribbon to bend around. */
export const pillar = defineShape({
  name: 'plasma-pillar',
  about: 'A squat obstacle block with a rim light and a passing ring, for a plasma curve to weave around.',
  params: { halfW: 0.36, halfH: 0.54, round: 0.15, rim: 0.12, glow: 0.6, flare: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(p_halfW - p_round, p_halfH - p_round);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - p_round;
  float pulse = sin(3.14159265 * clamp(p_flare, 0.0, 1.0));
  float f = clamp(p_flare, 0.0, 1.0);
  float edgeW = p_rim * 0.9;
  float bodyW = p_rim * 2.4;
  vec3 body = mix(c2, c0, 1.0 - smoothstep(-bodyW, -edgeW, d));
  float rimD = abs(d + p_rim * 1.25) - p_rim * 0.4;
  body = mix(body, c1, fillw(rimD, p_rim * 0.5));
  body = mix(body, c1, 0.5 * pulse * (1.0 - smoothstep(-p_rim * 5.0, 0.0, d)));
  float r = length(uv);
  float ringD = abs(r - mix(0.7, 0.92, f)) - 0.065;
  float ringA = clamp(fillw(ringD, 0.13) * pulse, 0.0, 1.0);
  vec3 ringCol = mix(c1, c2, smoothstep(0.7, 0.92, r));
  vec3 outer = mix(c2, ringCol, ringA);
  vec3 col = d < 0.0 ? inked(body, d) : outer;
  float a = max(max(fill(d), EDGE * p_glow * halo(max(d, 0.0), p_rim * 2.8)), ringA);
  return vec4(col, a);
}`,
});
