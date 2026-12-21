import { defineShape } from '../core/define.ts';

// The shoulders sit low on the wick. The tip, not the foot, follows the draught.
export const wickTongue = defineShape({
  name: 'wick-tongue',
  about: 'An upright candle flame with a curved tip and a hollow at its foot.',
  params: { phase: 0, curl: 1, hollow: 0.24, chroma: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float y = (uv.y + 0.74) / 1.48;
  float h = clamp(y, 0.0, 1.0);
  float bend = sin(p_phase - h * 5.1) + 0.42 * sin(1.7 * p_phase - h * 8.4);
  float x = uv.x - p_curl * h * h * 0.32 * bend;
  float width = 1.51 * sqrt(max(0.0, h * (1.0 - h))) * (1.0 - 0.96 * h);
  float d = max(abs(x) - width, 1.48 * max(-y, y - 1.0));
  float body = -d - 0.17 * h;
  float e = 0.014 + 0.105 * EDGE;
  vec3 base = mix(c2, c1, smoothstep(0.045 - e, 0.045 + e, body));
  float peak = max(base.r, max(base.g, base.b));
  vec3 rgb = max(vec3(0.0), mix(vec3(peak), base, p_chroma));
  float inner = body - 0.22 - 0.11 * x;
  rgb = mix(rgb, c0, smoothstep(-e, e, inner));
  float foot = length(vec2(x * 0.77, h - 0.02)) - p_hollow;
  rgb = mix(c2, rgb, smoothstep(-e, e, foot));
  float a = max(fillw(d, 0.43), EDGE * 0.42 * halo(max(0.0, d), 0.2));
  return vec4(inked(rgb, 1.45 * d), a);
}`,
});
