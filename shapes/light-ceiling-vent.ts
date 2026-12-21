import { defineShape } from '../core/index.ts';

export const ventFace = defineShape({
  name: 'ceiling-vent-face',
  about: 'A recessed rectangular vent with a double lip and a row of open slots.',
  params: { slots: 5, aperture: 0.62 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x - uv.y * 0.026, uv.y);
  vec2 edge = abs(q) - vec2(0.954, 0.86);
  float rim = max(edge.x, edge.y * 0.26);
  float col = (q.x / 1.76 + 0.5) * p_slots;
  float slit = (abs(fract(col) - 0.5) - p_aperture * 0.5) * 1.76 / p_slots;
  float inside = max(abs(q.x) - 0.88, (abs(q.y) - 0.47) * 0.26);
  float hole = max(slit, inside);
  vec3 metal = mix(c0, c1, 0.26 + 0.58 * smoothstep(0.52, 0.74, abs(q.y)));
  metal = mix(metal, c2, 0.48 * stroke((q.y - 0.66) * 0.26, 0.024));
  vec3 colr = mix(metal, mix(c1, c2, 0.74 - q.y * 0.5), fillw(hole, 0.085));
  return vec4(inked(colr, rim), fillw(rim, 0.2));
}`,
});
