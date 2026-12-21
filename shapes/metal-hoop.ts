import { defineShape } from '../core/define.ts';

/**
 * A thick metal hoop drawn as a ring seen face-on: shaded edges in c1, polished body in c0 and two bright gloss
 * arcs in c2 that turn with the `turn` input as the hoop spins. Used as the flat fallback of the 3D ring meshes.
 */
export const metalHoop = defineShape({
  name: 'metal-hoop',
  about: 'A thick metal hoop with shaded edges and turning gloss arcs. Animate turn as it spins.',
  params: { radius: 0.76, tube: 0.19, turn: 0, gloss: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float halfT = p_tube * 0.5;
  float across = clamp(abs(r - p_radius) / max(halfT, 1e-4), 0.0, 1.0);
  float d = abs(r - p_radius) - halfT;
  float ang = atan(uv.y, uv.x);
  float shine = pow(max(0.0, cos(ang * 2.0 + p_turn)), 6.0) * p_gloss;
  float band = 1.0 - across;
  vec3 col = mix(c1, c0, smoothstep(0.05, 0.82, band));
  col = mix(col, c2, clamp(shine * (0.35 + 0.65 * band), 0.0, 1.0));
  float inkD = d * max(1.0, 0.12 / max(p_tube, 1e-4));
  return vec4(inked(col, inkD), fill(d));
}`,
});
