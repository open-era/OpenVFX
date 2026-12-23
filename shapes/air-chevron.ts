// Swept aerodynamic V-chevron shape for fast directional wakes and arrow slipstreams.
import { defineShape } from '../core/define.ts';

/**
 * A crisp swept-back V-chevron pointing along +x, thick at the nose and tapering to fine wingtips.
 * Uses c1 at the hot nose, c0 along the wings and c2 toward the trailing tips.
 */
export const airChevron = defineShape({
  name: 'air-chevron',
  about: 'A swept aerodynamic V-chevron pointing along +x, tapering cleanly from nose to wingtips.',
  params: {
    width: 0.22,
    nose: 0.56,
    sweep: 0.96,
    span: 0.72,
    bloom: 1,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, abs(uv.y));
  vec2 a = vec2(p_nose, 0.0);
  vec2 b = vec2(p_nose - p_sweep, p_span);
  vec2 pa = p - a;
  vec2 ba = b - a;
  float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  float segD = length(pa - ba * t);
  float halfW = p_width * mix(1.0, 0.2, t * t) * 0.5;
  float minW = PIXEL * 0.55;
  float d = segD - max(halfW, minW);
  float edgeFade = (1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y))));
  float body = fill(d);
  float glowA = EDGE * 0.52 * p_bloom * halo(max(d, 0.0), p_width * 1.35 + 0.04) * edgeFade;
  float aOut = max(body, glowA);
  float inkD = d * max(1.0, 0.14 / max(p_width, 1e-4));
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.52, t));
  col = mix(col, c2, smoothstep(0.52, 1.0, t));
  return vec4(inked(col, inkD), aOut);
}`,
});
