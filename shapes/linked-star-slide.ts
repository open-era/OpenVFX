import { defineShape } from '../core/define.ts';

/** Each half point is a triangular face running from the central peak to one edge. */
export const slideStar = defineShape({
  name: 'slide-star',
  about: 'Five cut points with a bevel, alternating facets and a travelling reflection.',
  params: { waist: 0.44, gleam: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float angle = atan(uv.x, uv.y + 0.00001);
  float fold = mod(angle + 0.62831853, 1.25663706) - 0.62831853;
  vec2 q = length(uv) * vec2(sin(abs(fold)), cos(fold));
  vec2 tip = vec2(0.0, 0.94);
  vec2 edge = vec2(0.58778525, 0.80901699) * p_waist - tip;
  vec2 normal = normalize(vec2(-edge.y, edge.x));
  float d = dot(q - tip, normal);
  float face = 0.5 + 0.5 * cos(angle - fold + sign(fold) * 1.16 + 0.75);
  vec3 jewel = mix(c1, c0, 0.18 + 0.82 * face);
  float bevel = smoothstep(-0.09, -0.065, d);
  jewel = mix(jewel, mix(c0, c2, 1.0 - face), bevel);
  float line = abs(uv.x - 0.38 * uv.y - p_gleam);
  float shine = (1.0 - smoothstep(0.035, 0.14, line)) * 0.8;
  jewel = mix(jewel, c2, max(shine, 1.0 - smoothstep(0.0, 0.2, length(uv))));
  return vec4(inked(jewel, d), fillw(d, 0.32));
}`,
});
