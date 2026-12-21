import { defineShape } from '../core/define.ts';

/** Latex pinches in at the neck; the little flared lip sits below the tie. */
export const tiedBalloon = defineShape({
  name: 'tied-balloon',
  about: 'A pear-shaped balloon with a tied lip, a crescent of reflected light and two window glints.',
  params: { breadth: 1, lean: 0, gloss: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x -= p_lean * (q.y + 0.8);
  vec2 v = vec2(q.x / (p_breadth * (0.68 + 0.14 * q.y)), (q.y - 0.09) / 0.805);
  float skin = (length(v) - 1.0) * 0.71;
  float lip = max(abs(q.y + 0.817) - 0.088, abs(q.x) - 0.078 + 0.52 * (q.y + 0.817));
  float tie = length(vec2(q.x, 1.7 * (q.y + 0.728))) - 0.087;
  float edge = min(skin, min(lip, tie));
  float lightSide = length(v + vec2(0.27, -0.31));
  float shade = smoothstep(0.74 - EDGE * 0.37, 0.81 + EDGE * 0.42, lightSide);
  vec3 paint = mix(c0, c1, shade);
  float bounce = smoothstep(0.68, 0.84, length(v)) * smoothstep(0.25, 0.7, v.x - v.y);
  paint = mix(paint, c2, 0.86 * bounce);
  vec2 w = v - vec2(-0.42, 0.51);
  float window = length(vec2(0.75 * w.x - 0.66 * w.y, 0.37 * (0.66 * w.x + 0.75 * w.y))) - 0.105 * p_gloss;
  float pin = length(v - vec2(-0.68, 0.15)) - 0.069 * p_gloss;
  paint = mix(paint, c2, fillw(min(window, pin), 0.12));
  if (q.y < -0.69) paint = mix(c1, c2, fillw(tie, 0.1));
  return vec4(inked(paint, edge), fillw(edge, 0.35));
}`,
});
