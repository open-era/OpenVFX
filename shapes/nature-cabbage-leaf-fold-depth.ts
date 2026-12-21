import { defineShape } from '../core/define.ts';

/**
 * The cast ground shadow of the tumbling cabbage leaf: an ovate, scallop-edged blade footprint with a cut stalk at
 * the base. Soft styles get a feathered dark penumbra around a denser umbra (c0/c1 are the effect's paint colours,
 * darkened); flat styles get two opaque tones, a deep umbra inside a lighter penumbra band, so it never smears as a
 * see-through grey patch. p_soft widens the feather (and the flat band), p_dense deepens the umbra as the leaf comes
 * down to the floor, and p_fringe matches the blade's crinkle along its margin.
 */
export const leafShadow = defineShape({
  name: 'leaf-shadow',
  about: 'A cast leaf shadow on the floor: scalloped blade footprint, feathered in soft styles and two-tone opaque in flat ones.',
  params: { soft: 0.45, dense: 0.5, fringe: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float x = uv.x;
  // Ovate fan with a cut stalk at the base and a crinkled margin matching the blade.
  float v = clamp((y + 0.10) / 0.84, -1.0, 1.0);
  float fan = 0.80 * pow(max(0.0, 1.0 - v * v), 0.40) * (0.86 + 0.15 * v);
  float scallop = 1.0 + p_fringe * (sin(9.5 * v + 1.3) + 0.55 * sin(19.0 * v + 0.4));
  float edge = abs(x) - fan * scallop;
  float d = max(edge, max(y - 0.74, -0.90 - y));

  float softTheme = smoothstep(0.2, 0.21, EDGE);
  // Soft styles: feathered penumbra outside a denser umbra.
  float feather = mix(0.06, 0.36, p_soft);
  float pen = 1.0 - smoothstep(-feather, 0.02, d);
  float umb = 1.0 - smoothstep(-0.40 - 0.18 * p_soft, 0.02, d);
  float aSoft = clamp(pen * mix(0.32, 0.80, p_dense) + umb * mix(0.06, 0.16, p_dense), 0.0, 0.92);
  vec3 softCol = mix(mix(c1, c0, 0.20) * 0.20, mix(c0, c1, 0.28) * 0.46, smoothstep(-0.50, 0.05, d));

  // Flat styles: two opaque tones, a deeper umbra inside a lighter penumbra band.
  float band = mix(0.08, 0.30, p_soft);
  float inner = d + band;
  vec3 colInner = mix(c1, c0, 0.14) * mix(0.44, 0.10, p_dense);
  vec3 colOuter = mix(c0, c1, 0.40) * mix(0.98, 0.50, p_dense);
  vec3 colFlat = mix(colOuter, colInner, fillw(inner, 0.5));
  float aFlat = max(fillw(inner, 0.5), fillw(d, 0.42));

  vec3 col = mix(colFlat, softCol, softTheme);
  float a = mix(aFlat, aSoft, softTheme);
  return vec4(col, a);
}`,
});
