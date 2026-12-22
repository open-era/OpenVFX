import { defineShape } from '../core/define.ts';

/**
 * The orbital ring band as a flat host draws it: an elliptical track seen from a low angle, matching the ground
 * plane's 30-degree elevation. It is the Canvas 2D fallback for the ring mesh.
 */
export const orbitBand = defineShape({
  name: 'orbit-band',
  about: 'A low-perspective orbital ring band with a bright core line, lighter arcs and a soft halo.',
  params: { radius: 0.96, width: 0.16, glow: 0.85, spin: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Flat hosts draw the ground plane 30 degrees from above: undo the vertical squash to get the true radius.
  vec2 q = vec2(uv.x, uv.y * 2.0);
  float r = length(q);
  float a = atan(q.y, q.x + 0.00001);
  float arcs = 0.55 + 0.45 * cos(3.0 * a - p_spin);
  float d = abs(r - p_radius) - p_width * 0.5;
  float inkD = d * max(1.0, 0.12 / max(p_width, 1e-4));
  vec3 body = mix(c1, c0, clamp(0.35 + 0.45 * arcs, 0.0, 1.0));
  body = mix(body, c2, smoothstep(0.0, p_width * 0.5, -d) * 0.35);
  float light = EDGE * p_glow * (0.35 + 0.40 * arcs) * halo(max(d, 0.0), p_width * 1.4 + 0.06);
  return vec4(inked(body, inkD), max(fill(d), light));
}`,
});
