import { defineShape } from '../core/define.ts';

/** A luminous chime with bevels, a polished face and a wave travelling away from the strike. */
export const malletBar = defineShape({
  name: 'mallet-bar',
  about: 'A cut glass tone bar with a bright lip and a moving band of light.',
  params: { wave: 0, heat: 1, faceX: 1, faceY: 1 },
  glsl: `vec4 shape(vec2 coord) {
  // Preserve room for filtering and bloom even as the chime contracts to a point.
  vec2 uv = coord * vec2(1.45, 1.32) / max(vec2(p_faceX, p_faceY), vec2(0.0001));
  vec2 a = abs(uv);
  float d = max(max(a.x - 0.73, a.y - 0.94), (a.x + 3.0 * a.y - 3.36) * 0.316);
  float t = 0.5 - 0.5 * uv.y;
  float bevel = smoothstep(0.46, 0.52, a.x);
  float line = fillw(abs(uv.x + 0.39) - 0.052, 0.07);
  float lip = fillw(abs(uv.y - 0.84) - 0.054, 0.1);
  float foot = fillw(abs(uv.y + 0.78) - 0.022, 0.05);
  float wash = halo(abs(t - p_wave + uv.x * 0.046), 0.17);
  vec3 face = mix(c0, c1, smoothstep(0.14, 0.94, t) * 0.84);
  face = mix(face, mix(c2, c1, step(0.0, uv.x)), bevel * 0.76);
  face = mix(face, c2, max(max(line * 0.83, lip), max(foot * 0.76, wash * p_heat)));
  float shine = EDGE * 0.46 * halo(max(d, 0.0), 0.14) * (0.55 + 0.45 * p_heat);
  return vec4(inked(face, d), max(fillw(d, 0.32), shine));
}`,
});
