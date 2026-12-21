// Ground shadow for ambient.metal-loops-chute: the chute is a prop standing on the floor, so a cast pool
// sits under its footprint on the ground plane (space: 'ground'). Soft styles get a feathered dark pool
// whose umbra deepens toward the low foot; flat styles get two opaque tones so it never reads as a
// see-through smudge there.
import { defineShape } from '../core/define.ts';

/**
 * A cast ground shadow pooled under the slanted chute: feathered dark pool in soft styles, two opaque tones in flat
 * ones. p_soft feathers the penumbra; p_foot weights the inner shadow toward the chute's low +x foot.
 */
export const chuteShadow = defineShape({
  name: 'metal-chute-shadow',
  about: 'A cast ground shadow pooled under the chute: feathered pool in soft styles, opaque two-tone shadow in flat ones.',
  params: { soft: 0.6, foot: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rimR = 0.66 + 0.12 * p_soft + 0.05 * p_foot;
  float innerR = rimR - mix(0.10, 0.46, p_soft);
  // The chute touches the floor at its +x foot, so the shadow thickens there and lightens toward the raised end.
  float foot = smoothstep(-0.85, 0.85, uv.x);
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  // A shadow takes the chute's own colour darkened and mostly greyed, so it reads as a shadow in any theme.
  vec3 tint = mix(c0, c1, 0.35);
  float grey = tint.r * 0.30 + tint.g * 0.55 + tint.b * 0.15;
  vec3 shade = mix(tint, vec3(grey), 0.72);

  // Soft styles: feathered penumbra with a denser umbra that deepens under the touching foot.
  float pen = 1.0 - smoothstep(innerR, rimR, r);
  float umb = 1.0 - smoothstep(innerR * 0.28, innerR, r);
  float aSoft = clamp(pen * 0.34 + umb * mix(0.20, 0.52, foot) * mix(0.75, 1.15, p_foot), 0.0, 0.86);
  vec3 softCol = shade * mix(0.20, 0.55, smoothstep(0.0, max(innerR, 0.05), r));

  // Flat styles: two opaque tones, a deeper umbra inside a lighter penumbra band, both weighted by p_foot.
  float innerFlat = innerR * mix(0.96, 1.08, foot * p_foot);
  float dIn = r - innerFlat;
  float dOut = r - rimR;
  vec3 colInner = shade * 0.22;
  vec3 colOuter = shade * mix(0.52, 0.40, p_foot);
  vec3 colFlat = mix(colOuter, colInner, fillw(dIn, 0.5));
  float aFlat = max(fillw(dIn, 0.5), fillw(dOut, 0.42));
  colFlat = inked(colFlat, dOut);

  vec3 col = mix(colFlat, softCol, softTheme);
  float a = mix(aFlat, aSoft, softTheme);
  return vec4(col, a);
}`,
});
