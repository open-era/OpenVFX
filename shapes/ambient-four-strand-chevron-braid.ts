// Shapes for ambient.four-strand-chevron-braid:
// braidShade: the soft cast shadow pool on the floor under the floating braid. Soft styles get a feathered
// penumbra with a denser umbra; flat styles get two opaque tones inside an ink edge, so the shadow never ghosts
// or dithers there. Painted from the theme roles (c0, c1) darkened in the shader, so a recolour reaches it.
import { defineShape } from '../core/define.ts';

/**
 * A cast ground shadow pool, oval, centred under the braid. p_soft widens the feather (and in flat styles the
 * lighter penumbra band); p_dense deepens the dark umbra as the braid dips in its gentle float.
 */
export const braidShade = defineShape({
  name: 'braid-shade',
  about: 'A soft cast shadow pool for a floating braid: feathered in soft styles, two opaque tones in flat ones.',
  params: { soft: 0.55, dense: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  float rimR = 0.82 + 0.14 * p_soft;
  float innerR = rimR - mix(0.10, 0.54, p_soft);

  // Soft styles: a feathered dark pool with a denser umbra that deepens as p_dense rises.
  float pen = 1.0 - smoothstep(innerR, rimR, r);
  float umb = 1.0 - smoothstep(innerR * 0.30, innerR, r);
  float aSoft = clamp(pen * mix(0.20, 0.62, p_dense) + umb * mix(0.04, 0.12, p_dense), 0.0, 0.9);
  vec3 softCol = mix(mix(c1, c0, 0.24) * 0.16, mix(c0, c1, 0.30) * 0.38,
    smoothstep(0.0, max(innerR, 0.05), r));

  // Flat styles: a deep opaque umbra inside a lighter opaque penumbra, muted toward neutral so it reads as a
  // shadow and not a platform, still tinted by the theme roles. Outlined in ink.
  float dIn = r - innerR;
  float dOut = r - rimR;
  vec3 colInner = mix(c1, c0, 0.20) * 0.34;
  vec3 colOuter = mix(c0, c1, 0.40) * 0.62;
  colInner = mix(colInner, vec3((colInner.r + colInner.g + colInner.b) * 0.3333), 0.58) * mix(0.78, 0.46, p_dense);
  colOuter = mix(colOuter, vec3((colOuter.r + colOuter.g + colOuter.b) * 0.3333), 0.58) * mix(1.0, 0.72, p_dense);
  vec3 colFlat = mix(colOuter, colInner, fillw(dIn, 0.5));
  float aFlat = max(fillw(dIn, 0.5), fillw(dOut, 0.42));
  colFlat = inked(colFlat, dOut);

  return vec4(mix(colFlat, softCol, softTheme), mix(aFlat, aSoft, softTheme));
}`,
});
