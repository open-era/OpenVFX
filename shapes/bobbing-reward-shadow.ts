// Shapes for pickup.bobbing-reward-shadow:
// 1. rewardCrystal: the hovering faceted reward crystal with a sweeping shine.
// 2. pulseShadow: the cast ground shadow, with a soft feathered penumbra in soft styles and two crisp
//    opaque tones in flat styles so it never shows a see-through smudge there.
import { defineShape } from '../core/define.ts';

/**
 * A hovering cut crystal: flat table at the top, wide girdle and tapering pavilion. c0 is the lit body colour, c1 the
 * deeper shade of the left facets and c2 the bright highlight. p_gleam slides a shine band across the facets.
 */
export const rewardCrystal = defineShape({
  name: 'reward-crystal',
  about: 'A faceted cut crystal with shaded and lit facets and a shine band that slides across it.',
  params: { gleam: -0.12 },
  glsl: `vec4 shape(vec2 uv) {
  float dTop = uv.y - 0.80;
  float dCrR = (0.60 * uv.x + 0.54 * uv.y - 0.60) / 0.8072;
  float dCrL = (-0.60 * uv.x + 0.54 * uv.y - 0.60) / 0.8072;
  float dPvR = (1.12 * uv.x - 0.82 * uv.y - 0.7544) / 1.3881;
  float dPvL = (-1.12 * uv.x - 0.82 * uv.y - 0.7544) / 1.3881;
  float dBot = -0.92 - uv.y;
  float d = max(max(dTop, max(dCrR, dCrL)), max(max(dPvR, dPvL), dBot));

  // Facet regions: left side in shade, right side lit, table across the top brighter.
  float side = fillw(-uv.x, 0.5);
  float crown = fillw(0.20 - uv.y, 0.45);
  float table = fillw(0.67 - uv.y, 0.28);

  vec3 pavL = mix(c1, c0, 0.20);
  vec3 pavR = mix(c0, c1, 0.34);
  vec3 crL = mix(c1, c0, 0.46);
  vec3 crR = mix(c0, c2, 0.30);
  vec3 col = mix(mix(pavL, pavR, side), mix(crL, crR, side), crown);
  col = mix(col, mix(c0, c2, 0.72), table * 0.85);

  // Facet seams: the centre ridge and the girdle line.
  float ridge = fillw(abs(uv.x) - 0.024, 0.14) * (1.0 - table);
  float girdle = fillw(abs(uv.y - 0.20) - 0.020, 0.14);
  col = mix(col, mix(c1, c0, 0.08) * 0.68, max(ridge, girdle) * 0.72);

  // Lit bevel just inside the rim, stronger on the right-hand facet.
  float bevel = stroke(d + 0.058, 0.036) * (0.30 + 0.70 * side);
  col = mix(col, mix(c2, c0, 0.42), bevel * 0.5);

  // A bright shine band glides across the crystal with p_gleam; a small catch-light sits on the table corner.
  float band = uv.x * 0.70 + uv.y * 0.71;
  float shine = fillw(abs(band - p_gleam) - 0.090, 0.16);
  float core = fillw(abs(band - p_gleam - 0.015) - 0.026, 0.10);
  col = mix(col, mix(c2, c0, 0.24), shine * 0.60);
  col = mix(col, mix(c2, c0, 0.05), core * 0.88);
  float dotD = length((uv - vec2(-0.30, 0.56)) * vec2(1.0, 1.25)) - 0.145;
  col = mix(col, mix(c2, c0, 0.08), fillw(dotD, 0.22) * 0.90);

  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A cast ground shadow. Soft styles get a feathered dark pool with a denser umbra that fades with p_dense; flat styles
 * get a deep umbra inside a lighter penumbra band, both opaque, their edge set by p_soft. p_soft widens the feather
 * (and in flat styles the band) from a crisp blob to a broad soft shadow.
 */
export const pulseShadow = defineShape({
  name: 'pulse-shadow',
  about: 'A cast ground shadow: feathered dark pool in soft styles, two-tone opaque shadow in flat ones.',
  params: { soft: 0.55, dense: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rimR = 0.80 + 0.14 * p_soft;
  float innerR = rimR - mix(0.08, 0.50, p_soft);
  float softTheme = smoothstep(0.2, 0.21, EDGE);

  // Soft styles: a feathered dark pool with a denser umbra; p_dense lifts its darkness as the crystal dips.
  float pen = 1.0 - smoothstep(innerR, rimR, r);
  float umb = 1.0 - smoothstep(innerR * 0.30, innerR, r);
  float aSoft = clamp(pen * mix(0.30, 0.86, p_dense) + umb * mix(0.06, 0.16, p_dense), 0.0, 0.95);
  vec3 softCol = mix(mix(c1, c0, 0.22) * 0.18, mix(c0, c1, 0.28) * 0.44, smoothstep(0.0, max(innerR, 0.05), r));

  // Flat styles: two opaque tones, a deep umbra inside a lighter penumbra ring, darkening with p_dense.
  float dIn = r - innerR;
  float dOut = r - rimR;
  vec3 colInner = mix(c1, c0, 0.16) * mix(0.50, 0.16, p_dense);
  vec3 colOuter = mix(c0, c1, 0.42) * mix(0.98, 0.52, p_dense);
  vec3 colFlat = mix(colOuter, colInner, fillw(dIn, 0.5));
  float aFlat = max(fillw(dIn, 0.5), fillw(dOut, 0.42));
  colFlat = inked(colFlat, dOut);

  vec3 col = mix(colFlat, softCol, softTheme);
  float a = mix(aFlat, aSoft, softTheme);
  return vec4(col, a);
}`,
});
