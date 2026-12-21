import { defineShape } from '../core/define.ts';

/**
 * A climbing spiral of light dots around a vertical cable axis, projected into the view plane.
 * Dots are fixed along the cable; a sliding window (head/tail) reveals the dotted trail, and each dot's
 * size and colour follow its height on the trail and its depth around the helix (front crosses of the
 * spiral are larger and hotter, back crosses smaller and shaded toward the cable colour).
 */
export const dottedTrail = defineShape({
  name: 'dotted-trail',
  about: 'Dots strung along a climbing helix around a cable, winding in front of and behind the axis.',
  params: { ky: 0.78, gap: 0.07, sx: 0.14, turns: 1.6, spin: 0, radius: 0.04, head: 0.4, tail: -0.2, soft: 0.03, grow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float t = 0.5 + q.y * p_ky;
  float stepT = max(p_gap, 0.001);
  float cell = floor(t / stepT);
  float tc = (cell + 0.5) * stepT;
  float live = step(0.0, tc) * step(tc, 1.0);
  float win = min(p_head - tc, tc - p_tail);
  float show = smoothstep(0.0, max(p_soft, 1e-4), win);
  float age = clamp((tc - p_tail) / max(p_head - p_tail, 1e-4), 0.0, 1.0);
  float theta = tc * p_turns * 6.2831853 + p_spin;
  float depth = cos(theta) * 0.5 + 0.5;
  vec2 c = vec2(p_sx * sin(theta), (tc - 0.5) / max(p_ky, 1e-4));
  float r = p_radius * mix(0.62, 1.16, age) * mix(0.7, 1.0, depth) * show * live * p_grow;
  float dist = length(q - c) - r;
  vec3 base = mix(c2, c0, smoothstep(0.0, 0.55, age));
  base = mix(base, c1, smoothstep(0.62, 1.0, age));
  float hot = 1.0 - smoothstep(0.0, max(r * 0.72, 1e-4), length(q - c));
  vec3 col = mix(base, c1, hot * (0.4 + 0.35 * depth));
  col = mix(col, c0, (1.0 - depth) * 0.45);
  float body = fillw(dist, clamp(r * 1.6, 0.02, 0.3));
  float glow = EDGE * 0.6 * halo(max(dist, 0.0), max(r * 2.1, 1e-4)) * (0.35 + 0.65 * depth);
  return vec4(col, max(body, glow));
}`,
});
