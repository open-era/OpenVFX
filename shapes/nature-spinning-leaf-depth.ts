import { defineShape } from '../core/define.ts';

// The floor shadow that keeps the falling leaf in space: the leaf's own silhouette (its toothed blade, bowed midrib
// and bent stem), laid flat on the ground beneath it. Soft styles feather it into a penumbra with a denser umbra;
// flat styles keep two opaque tones so it never reads as a see-through smudge.
export const spinningLeafShadow = defineShape({
  name: 'spinning-leaf-shadow',
  about: 'A cast ground shadow of the spinning leaf with its toothed blade and bent stem, feathered in soft styles and two opaque tones in flat ones.',
  params: { breadth: 0.45, bow: 0.1, soft: 0.5, dense: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  // The same silhouette as the leaf's first pass, so the cast shadow keeps the leaf's exact shape.
  float t = (uv.x + 0.54) / 1.43;
  float s = clamp(t, 0.0, 1.0);
  float y = uv.y - p_bow * (1.0 - 4.0 * (t - 0.5) * (t - 0.5));
  float flank = abs(y);
  float arch = max(0.0, 4.0 * s * (1.0 - s));
  float teeth = abs(fract(s * 9.0 + 0.12 * sign(y)) - 0.5);
  float span = p_breadth * pow(arch, 0.76) * (1.26 - 0.64 * s) * (0.94 + 0.13 * teeth);
  float blade = max(flank - span, max(-t, t - 1.0));
  float rib = max(flank - mix(0.047, 0.009, s), max(-0.905 - uv.x, uv.x - 0.82));
  float edge = min(blade, rib);

  // A penumbra spilling past the outline and a denser umbra beneath it, widening and softening while the leaf is
  // high (p_soft) and tightening and deepening as it comes down to the floor (p_dense).
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  float inner = mix(0.03, 0.22, p_soft);
  float pen = mix(0.05, 0.19, p_soft);
  // A leaf shrinking below a pixel wide fades out by its footprint instead of popping as one dark pixel.
  float foot = fwidth(edge) + 1e-4;
  float sub = clamp(2.0 / (foot * foot), 0.0, 1.0);

  // Soft styles: a feathered penumbra and a darker umbra hugging the outline.
  float outer = 1.0 - smoothstep(-pen * 0.35, pen, edge);
  float umbra = 1.0 - smoothstep(-inner, -inner * 0.15, edge);
  float aSoft = clamp(outer * mix(0.18, 0.58, p_dense) + umbra * mix(0.08, 0.36, p_dense), 0.0, 0.92);
  vec3 softCol = mix(c0 * 0.74, c0, umbra);

  // Flat styles: two opaque tones, a deeper umbra inside a lighter penumbra, deepening with p_dense and staying
  // within the leaf's own dark role so the shadow never turns into a black second leaf.
  float umbFlat = fillw(edge + inner * 0.45, 0.55);
  float aFlat = max(fillw(edge - pen * 0.16, 0.4), umbFlat);
  vec3 colFlat = mix(c0 * mix(0.84, 0.98, p_dense), c0 * mix(0.5, 0.72, p_dense), umbFlat);

  return vec4(mix(colFlat, softCol, softTheme), mix(aFlat, aSoft, softTheme) * sub);
}`,
});
