import { defineShape } from '../core/define.ts';

// Project a shallow rolled lip below the printed face. Only the printing spins;
// the reflected light stays on the same side of the lip as the disc banks.
export const flightPlate = defineShape({
  name: 'flight-plate',
  about: 'A sports disc with a rolled edge, a recessed deck and three swept stripes.',
  params: { phase: 0, depth: 0.34, lip: 0.14 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 face = vec2(uv.x, (uv.y - 0.5 * p_lip) / p_depth);
  float r = length(face);
  vec2 wall = vec2(uv.x, max(abs(uv.y) - 0.5 * p_lip, 0.0) / p_depth);
  float d = (length(wall) - 0.9) * p_depth;
  float edge = (r - 0.87) * p_depth;
  float a = atan(face.y, face.x + 0.00001) - p_phase;
  float sweep = cos(3.0 * a + 5.4 * r);
  float fins = smoothstep(0.02, 0.16, sweep - 0.83 * r) * smoothstep(0.13, 0.28, r) * (1.0 - smoothstep(0.60, 0.68, r));
  vec3 paint = mix(c0, c2, fins);
  paint = mix(paint, c1, 1.0 - smoothstep(0.10, 0.17, r));
  paint = mix(paint, c1, smoothstep(0.66, 0.71, r));
  paint = mix(paint, c2, smoothstep(0.74, 0.78, r));
  vec3 band = mix(c1, c0, 0.32 * (1.0 - smoothstep(-0.6, 0.7, uv.x)));
  vec3 col = mix(band, paint, fillw(edge, 0.09));
  return vec4(inked(col, 1.7 * d), fillw(d, 0.25));
}`,
});
