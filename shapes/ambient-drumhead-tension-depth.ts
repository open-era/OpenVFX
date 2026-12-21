import { defineShape } from '../core/define.ts';

// The floor contact mark under the standing drum: an elliptical cast shadow of the shell's base with a
// darker contact band where the bottom hoop meets the floor. Soft styles feather the penumbra into the
// floor and deepen the umbra; flat styles keep two opaque tones and a dark rim so it never reads as a
// see-through smudge. p_soft widens the feather, p_dense deepens the shadow as the skin goes taut and
// p_rim strengthens the hoop's contact band.
export const drumContact = defineShape({
  name: 'drum-contact',
  about: 'Cast floor shadow of the drum base with a dark contact band under the bottom hoop, feathered in soft styles and two opaque tones in flat ones.',
  params: { soft: 0.55, dense: 0.5, rim: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  // The base rim sits at 0.82 of the quad, leaving room outside it for the penumbra.
  float r = length(uv);
  float d = r - 0.82;
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  float pen = mix(0.06, 0.20, p_soft);
  float foot = fwidth(r) + 1e-4;
  float sub = clamp(2.0 / (foot * foot), 0.0, 1.0);

  // Contact band just inside the rim, where the bottom hoop presses on the floor.
  float band = p_rim * smoothstep(0.46, 0.82, r);

  // Soft styles: a feathered penumbra spilling past the base, a denser umbra beneath the shell, and the
  // contact band darker still.
  float outer = 1.0 - smoothstep(-pen * 0.35, pen, d);
  float umbra = 1.0 - smoothstep(-0.34 - 0.14 * p_soft, 0.02, d);
  float aSoft = clamp(outer * mix(0.30, 0.72, p_dense) + umbra * mix(0.10, 0.26, p_dense), 0.0, 0.95);
  vec3 softCol = mix(mix(c1, c0, 0.18) * 0.16, mix(c0, c1, 0.20) * 0.40, umbra);
  softCol *= mix(1.0, 0.52, band);

  // Flat styles: two opaque tones, an outer penumbra band and a deeper umbra, with a dark contact band.
  float rimFlat = fillw(d, 0.42);
  float umbFlat = fillw(d + 0.17, 0.5);
  float aFlat = max(rimFlat, umbFlat);
  vec3 colFlat = mix(mix(c1, c0, 0.22) * mix(0.58, 0.42, p_dense),
    mix(c0, c1, 0.20) * mix(0.32, 0.18, p_dense), umbFlat);
  colFlat *= mix(1.0, 0.52, band);

  return vec4(mix(colFlat, softCol, softTheme), mix(aFlat, aSoft, softTheme) * sub);
}`,
});
