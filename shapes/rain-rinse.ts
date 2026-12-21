import { defineShape } from '../core/define.ts';

/** A tall bubble and the smaller beads clinging to its foot share a padded quad. */
export const rinseFilm = defineShape({
  name: 'rinse-film',
  about: 'A cluster of soap films with pearly rims, crescent reflections and clear centres.',
  params: { bead: 0.29, shift: 0.04 },
  glsl: `vec4 filmBubble(vec2 point, float radius, float rim) {
  vec2 q = point / radius;
  float r = length(q);
  float w = rim * (1.0 - 0.32 * q.y);
  float edge = abs(r - (0.87 - w * 0.5)) - w * 0.5;
  float crescent = max(abs(r - 0.59) - 0.085, 0.46 - dot(q, vec2(-0.65, 0.76)));
  float bead = length(q - vec2(0.17, 0.52)) - 0.085;
  float shine = min(crescent, bead);
  float base = max(abs(r - 0.56) - 0.065, q.y + 0.39);
  float d = min(min(edge, shine), base) * radius;
  vec3 tint = mix(c2, c0, smoothstep(-0.86, -0.22, q.y));
  tint = mix(tint, c1, 1.0 - smoothstep(-0.02, 0.02, base));
  tint = mix(tint, c0, 1.0 - smoothstep(0.0, 0.04, shine));
  float film = EDGE * 0.16 * fillw((r - 0.84) * radius, radius);
  return vec4(inked(tint, d * 3.8), max(fillw(d, 0.32 * radius), film));
}
vec4 shape(vec2 uv) {
  vec4 a = filmBubble(uv - vec2(p_shift, 0.13), 0.52, 0.22);
  vec4 b = filmBubble(uv - vec2(-0.39, -0.27), p_bead, 0.29);
  vec4 c = filmBubble(uv - vec2(0.34, -0.32), 0.54 - p_bead, 0.29);
  vec4 pair = b.a > a.a ? b : a;
  return c.a > pair.a ? c : pair;
}`,
});
