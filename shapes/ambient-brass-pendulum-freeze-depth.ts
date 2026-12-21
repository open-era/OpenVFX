import { defineShape } from '../core/define.ts';

// The cast floor shadow of the turned brass weight: a soft oval pool with a denser umbra, widening and fading as the
// bob rides high on its arc and tightening near the bottom. Soft styles feather it; flat styles keep two opaque tones
// so it never reads as a see-through smudge.
export const pendulumShadow = defineShape({
  name: 'pendulum-shadow',
  about: 'A cast ground shadow under the pendulum weight, feathered in soft styles and two opaque tones in flat ones.',
  params: { soft: 0.55, dense: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  float inner = mix(0.24, 0.50, p_soft);
  float outer = mix(0.66, 0.86, p_soft);
  // A shadow shrinking below a pixel wide fades out by its footprint instead of popping as one dark pixel.
  float foot = fwidth(r) + 1e-4;
  float sub = clamp(2.0 / (foot * foot), 0.0, 1.0);

  // Soft styles: a feathered penumbra spilling outward and a denser umbra beneath the bob.
  float pen = 1.0 - smoothstep(inner, outer, r);
  float umbra = 1.0 - smoothstep(inner * 0.35, inner, r);
  float aSoft = clamp(pen * mix(0.16, 0.40, p_dense) + umbra * mix(0.08, 0.24, p_dense), 0.0, 0.9);
  vec3 softCol = mix(mix(c0, c1, 0.25) * 0.30, mix(c0, c1, 0.1) * 0.52, umbra);

  // Flat styles: two opaque tones, a deeper umbra inside a lighter penumbra.
  float umbraFlat = fillw(r - inner, 0.6);
  float aFlat = max(fillw(r - outer * 0.82, 0.5), umbraFlat);
  vec3 flatCol = mix(mix(c0, c1, 0.2) * mix(0.62, 0.86, p_dense), mix(c0, c1, 0.1) * mix(0.42, 0.62, p_dense), umbraFlat);

  return vec4(mix(flatCol, softCol, softTheme), mix(aFlat, aSoft, softTheme) * sub);
}`,
});
