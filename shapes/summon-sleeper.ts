// A lying figure's outline, for the afterlife effects: a head and a body in profile along x, drawn as a line with a
// warm fill that can drain away from the shoulders outward.
import { defineShape } from '../core/define.ts';

/**
 * A sleeper's shell. The figure lies along x with its head to the left and its shoulders near x = -0.42. `width` is
 * the line's thickness, `fill` how strongly the body is lit inside, and `lift` how far the warmth has left it: 0 is a
 * body lit all through, 1 is an empty shell, and in between the fill drains from the shoulders toward the feet. The
 * line is c0, the lit body c1.
 */
export const sleeperShell = defineShape({
  name: 'sleeper-shell',
  about: 'The outline of a person lying on their back, with warmth in the body that drains from the shoulders.',
  params: { width: 0.05, fill: 0.5, lift: 0, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv - vec2(0.14, 0.0)) - vec2(0.5, 0.2) + 0.13;
  float dBody = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.13;
  float dHead = length(uv - vec2(-0.74, 0.0)) - 0.2;
  float d = min(dBody, dHead);
  float rim = abs(d) - p_width * 0.5;

  // The warmth drains from the shoulders outward: a front that travels from x = -0.42 to the far feet.
  float away = distance(uv, vec2(-0.42, 0.0)) / 1.3;
  float lit = 1.0 - smoothstep(0.0, 0.35, p_lift * 1.5 - away);
  float pool = p_fill * lit * fill(d) * (0.55 + 0.45 * (1.0 - smoothstep(-0.1, 0.2, d)));
  float edgeA = fill(rim);
  float bloom = EDGE * p_bloom * 0.35 * halo(max(rim, 0.0), 0.12) * (1.0 - smoothstep(0.85, 1.0, length(uv)));
  float cover = max(edgeA, max(pool, bloom));
  vec3 line = inked(c0, rim * max(1.0, 0.05 / max(p_width * 0.5, 0.0001)));
  vec3 rgb = mix(c1, line, clamp(edgeA / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
