import { defineShape } from '../core/define.ts';

// Depth shape for ambient.knuckle-redden: the contact shadow the standing clenched fist casts on the floor under it.
// Soft styles feather it into a penumbra with a firmer umbra and a dense core where the wrist meets the floor; flat
// styles keep two opaque tones so it never reads as a see-through smudge.
export const knuckleContact = defineShape({
  name: 'knuckle-contact-shadow',
  about: 'The oval contact shadow of a standing clenched fist on the floor, broader under the knuckle row and pinched toward the wrist.',
  params: { press: 0, soft: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  // Broad under the knuckles (top of the footprint) and pinched toward the wrist contact at the bottom.
  vec2 q = uv;
  float pinch = mix(0.72, 1.0, smoothstep(-0.9, 0.45, q.y));
  q.x /= pinch;
  float body = length(q / vec2(0.78, 0.66)) - 1.0;
  float core = length((uv - vec2(0.0, -0.28)) / vec2(0.42, 0.26)) - 1.0;
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  float pen = mix(0.07, 0.24, p_soft);
  float foot = fwidth(body) + 1e-4;
  float sub = clamp(2.0 / (foot * foot), 0.0, 1.0);

  // Soft styles: a feathered penumbra, a firmer umbra and a dense core pressed darker by the clench.
  float outer = 1.0 - smoothstep(-pen, pen, body);
  float umbra = 1.0 - smoothstep(-0.2, -0.04, body);
  float coreA = 1.0 - smoothstep(-0.1, 0.06, core);
  float aSoft = clamp(outer * (0.22 + 0.12 * p_press) + umbra * (0.13 + 0.1 * p_press) + coreA * (0.08 + 0.1 * p_press), 0.0, 0.76);
  vec3 softCol = mix(mix(c0, c1, 0.4) * 0.5, mix(c1, c0, 0.25) * 0.3, clamp(umbra + coreA, 0.0, 1.0));

  // Flat styles: two opaque tones, the deeper one inside the lighter penumbra.
  float umbFlat = fillw(body + 0.2 + core * 0.1, 0.5);
  float aFlat = max(fillw(body, 0.5), umbFlat);
  vec3 colFlat = mix(mix(c0, c1, 0.3) * (0.72 - 0.12 * p_press), mix(c1, c0, 0.2) * (0.48 - 0.1 * p_press), umbFlat);

  return vec4(mix(colFlat, softCol, softTheme), mix(aFlat * 0.6, aSoft, softTheme) * sub);
}`,
});
