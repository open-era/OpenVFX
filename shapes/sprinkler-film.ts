import { defineShape } from '../core/define.ts';

/** The visible hemisphere of a water film. The compressed lower edge holds a thicker stripe of liquid. */
export const sprinklerFilm = defineShape({
  name: 'sprinkler-film',
  about: 'A transparent water skin with a rolling meniscus and a pair of curved reflections.',
  params: { rim: 0.07, phase: 0, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.86;
  float r = length(q);
  vec2 axis = q / max(r, 0.001);
  float z = sqrt(max(0.0, 1.0 - r*r));
  vec3 n = vec3(q, z);
  float pool = smoothstep(0.1, 1.0, -axis.y);
  float roll = sin(7.0 * axis.x + p_phase + 2.0 * axis.y);
  float thick = p_rim * (0.82 + pool * (1.25 + 0.45 * roll));
  float outer = r - 1.0;
  float band = max(outer, -outer - thick);
  float lip = fillw(band, 0.09);
  float film = (1.0 - p_flat) * (0.055 + 0.47 * pow(1.0-z, 1.6)) * fillw(outer, 0.1);
  float ridge = smoothstep(0.05, 0.85, -outer / max(thick, 0.001));
  vec3 water = mix(c0, c1, clamp(0.22 + 0.42*axis.x + 0.35*pool + 0.35*ridge, 0.0, 1.0));
  float glint = length(n - vec3(-0.49, 0.64, 0.59));
  float crescent = max(abs(r-0.805)-0.052, (glint-0.38)*0.48);
  float fleck = length(q - vec2(-0.775, 0.20)) - 0.067;
  float bounce = max(abs(r - 0.83 + 0.025*roll)-0.027, (length(axis-vec2(0.64,-0.77))-0.46)*0.35);
  float shine = fillw(min(fleck, min(crescent, bounce)), 0.07);
  vec3 tint = mix(water, c2, max(shine, 0.46*ridge*lip));
  return vec4(tint, max(max(lip, film), shine));
}`,
});
