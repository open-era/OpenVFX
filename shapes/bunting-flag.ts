import { defineShape } from '../core/define.ts';

/** A pennant pinned across its entire hem, with a free, curling point. */
export const buntingFlag = defineShape({
  name: 'bunting-flag',
  about: 'Tapered cloth with a turned hem, a diagonal fold and a contrast stripe.',
  params: { top: 0.6, slope: 0, swing: 0, curl: 0, stripe: 0.08 },
  glsl: `vec4 shape(vec2 uv) {
  // Depth is zero on the sloping cord and one at the free corner.
  float depth = (p_top + p_slope * uv.x - uv.y) / max(0.12, 2.0 * p_top + p_slope * p_swing);
  float x = uv.x - p_swing * depth - p_curl * sin(3.14159 * clamp(depth, 0.0, 1.0));
  float halfHem = 0.81 * (1.0 - depth);
  float d = max(-depth * 1.4, (abs(x) - halfHem) * 0.78);
  float fold = smoothstep(-0.04, 0.04, x + halfHem * 0.28);
  vec3 cloth = mix(c0, c1, 0.08 + 0.28 * fold);
  float band = abs(depth - 0.36) - 0.5 * p_stripe;
  cloth = mix(cloth, c2, 0.85 * fillw(band, 0.12));
  cloth = mix(cloth, c1, 0.64 * fillw(depth - 0.084, 0.1));
  return vec4(inked(cloth, d), fillw(d, 0.5));
}`,
});
