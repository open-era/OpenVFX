import { defineShape } from '../core/define.ts';

// The floor shadow that keeps the falling note in space: the note's own page outline (its clipped top corner and
// turned-back flap), laid on the ground beneath it. Soft styles feather it into a pool; flat styles keep two
// opaque tones so it never reads as a see-through smudge.
export const zigzagNoteShadow = defineShape({
  name: 'zigzag-note-shadow',
  about: 'A cast ground shadow of the note with its clipped corner and turned-back flap, feathered in soft styles and two opaque tones in flat ones.',
  params: { soft: 0.55, dense: 0.5, fold: 0.49, skew: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Work in the note's own outline coordinates, leaving room in the quad for the penumbra and the lean.
  vec2 q = uv * 1.17;
  q.x -= p_skew * q.y;
  vec2 edge = vec2(0.82, 0.80) - q;
  float diagonal = (p_fold - edge.x - edge.y) * 0.7071;
  float page = max(max(abs(q.x) - 0.82, abs(q.y) - 0.80), diagonal);
  float flap = max(diagonal, max(edge.x, edge.y) - p_fold);
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  float inner = mix(0.04, 0.24, p_soft);
  float pen = mix(0.05, 0.18, p_soft);
  // A sheet shrinking below a pixel wide fades out by its footprint instead of popping as one dark pixel.
  float foot = fwidth(page) + 1e-4;
  float sub = clamp(2.0 / (foot * foot), 0.0, 1.0);

  // Soft styles: a feathered penumbra spilling past the page and a denser umbra beneath it. p_dense deepens
  // both as the note comes down to the floor.
  float outer = 1.0 - smoothstep(-pen * 0.5, pen, page);
  float umbra = 1.0 - smoothstep(-inner, -inner * 0.2, page);
  float aSoft = clamp(outer * mix(0.26, 0.74, p_dense) + umbra * mix(0.04, 0.16, p_dense), 0.0, 0.94);
  vec3 softCol = mix(mix(c1, c0, 0.2) * 0.20, mix(c0, c1, 0.3) * 0.52, umbra);
  softCol *= mix(1.0, 0.72, fillw(flap, 0.1));

  // Flat styles: two opaque tones, a deeper umbra inside the lighter penumbra, darkening with p_dense.
  float umbFlat = fillw(page + inner * 0.6, 0.5);
  float aFlat = max(fillw(page - pen * 0.25, 0.45), umbFlat);
  vec3 colFlat = mix(mix(c1, c0, 0.3) * mix(0.56, 0.32, p_dense), mix(c0, c1, 0.2) * mix(0.34, 0.15, p_dense), umbFlat);
  colFlat *= mix(1.0, 0.72, fillw(flap, 0.12));

  return vec4(mix(colFlat, softCol, softTheme), mix(aFlat, aSoft, softTheme) * sub);
}`,
});
