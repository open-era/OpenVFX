import { defineShape } from '../core/define.ts';

// Light the pulsing mural casts onto the floor at its foot. The same beat as the dry-brush coat runs across the
// wall, and the painted sun leaves a warmer pool of colour under its rays.
export const wallSpill = defineShape({
  name: 'ambient-painted-wall-pulse-depth',
  about: 'A soft pool of pulsing colour cast on the floor at the foot of a painted wall.',
  params: { phase: 0, heat: 0.85, sun: -0.08, foot: 0.82 },
  glsl: `vec4 shape(vec2 uv) {
  float tau = 6.2831853;
  // uv.y = p_foot is the wall foot line; the pool runs from just behind it toward the viewer (lower uv.y).
  float v = (p_foot - uv.y) * 0.5;
  float w = max(v, 0.0);
  float span = 1.16 - 0.16 * min(w, 1.0);
  vec2 q = vec2(uv.x / span, v / 0.82);
  float r = pow(pow(abs(q.x) / 0.90, 2.6) + pow(abs(q.y) / 0.94, 2.6), 1.0 / 2.6);
  float d = max((r - 0.92) * 0.55, -(v + 0.04) * 2.0);
  float beat = 0.5 + 0.5 * cos(tau * (p_phase - abs(uv.x) * 0.62));
  float heat = beat * beat * p_heat;
  float sx = (uv.x - p_sun) / 0.34;
  float spot = exp(-sx * sx) * exp(-2.4 * w);
  float spill = 0.28 + 0.72 * exp(-2.1 * w) + 0.4 * spot;
  vec3 col = mix(c2, c0, clamp(0.25 + 0.85 * exp(-2.6 * w), 0.0, 1.0));
  col = mix(col, c1, clamp(0.42 * heat + 0.55 * spot, 0.0, 1.0));
  col *= spill * (0.72 + 0.5 * heat);
  return vec4(inked(col, d * 4.0), fillw(d, 0.85));
}`,
});
