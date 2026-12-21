import { defineShape } from '../core/define.ts';

// A spool flange seen from just above: an elliptical disc with turning radial slots, a bright rim and a hub.
export const spoolFlange = defineShape({
  name: 'spool-glow-flange',
  about: 'A spool flange seen from above: elliptical disc with radial slots, rim highlight and hub.',
  params: { turn: 0, flatten: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y / p_flatten);
  float r = length(q);
  float ang = atan(q.y, q.x + 0.00001) + p_turn;
  float slots = smoothstep(0.45, 0.85, cos(ang * 3.0));
  float band = smoothstep(0.32, 0.38, r) * (1.0 - smoothstep(0.76, 0.84, r));
  vec3 face = mix(c1, c2, 0.22 + 0.28 * cos(ang * 2.0 + 1.1));
  face = mix(face, c2, 0.85 * slots * band);
  face = mix(face, c0, 0.22 * smoothstep(0.0, 1.0, cos(ang * 2.0 + 2.6)) * band);
  float rim = r - 0.86;
  vec3 rgb = mix(face, c0, fillw(rim, 0.16));
  rgb = mix(rgb, c1, 0.7 * fillw(-rim - 0.07, 0.1));
  float hub = r - 0.26;
  rgb = mix(rgb, c2, fillw(hub, 0.26));
  float cap = r - 0.12;
  rgb = mix(rgb, c0, fillw(cap, 0.2));
  float gloss = smoothstep(0.5, 0.88, r) * (1.0 - smoothstep(0.86, 0.96, r)) * smoothstep(0.1, 0.9, -q.y - 0.3 * q.x);
  rgb = mix(rgb, c0, 0.5 * gloss);
  float d = (r - 0.95) * 0.62;
  return vec4(inked(rgb, d), fill(d));
}`,
});
