import { defineShape } from '../core/define.ts';

/**
 * Light spilled on the floor in a ring around the foot of the walls. The band is brightest along the arc under the
 * passing head of the trail and fades out behind it, with a thin hot thread in the lit part. In flat themes the band
 * is a hard ring; in soft themes an extra wash of light spreads out from it.
 */
export const wallSpill = defineShape({
  name: 'wall-spill',
  about: 'A ring of floor light around a wall base, lit along an arc behind a passing head angle.',
  params: { radius: 0.84, width: 0.05, head: 0, arc: 2.2, glow: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float da = mod(p_head - ang, TURN);
  float w = clamp(1.0 - da / max(p_arc, 0.06), 0.0, 1.0);
  float lit = w * w;
  float mask = smoothstep(0.0, 0.04, w);
  float d = abs(r - p_radius) - p_width * 0.5;
  float body = fillw(d, p_width * 2.2) * mask;
  float softK = smoothstep(0.2, 0.5, EDGE);
  float washR = max(p_width * 2.8, 0.11);
  float wash = softK * p_glow * halo(max(d, 0.0), washR) * lit;
  float core = fillw(abs(r - p_radius) - p_width * 0.16, p_width * 0.55) * lit;
  vec3 col = mix(c1 * 0.55, c0, 0.2 + 0.8 * lit);
  col = mix(col, c2, core * 0.85);
  return vec4(col, max(body, wash));
}`,
});
