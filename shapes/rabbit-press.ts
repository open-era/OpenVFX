import { defineShape } from '../core/define.ts';

// The snow piles up around the toes; the sheltered wall is darker than the floor.
export const rabbitPress = defineShape({
  name: 'rabbit-press',
  about: 'A tapered heel, four scalloped toe tips and a broken lip of displaced powder.',
  params: { lip: 0.13, span: 0.26, stagger: 0, hind: 1, second: 1, sunX: 0.6, sunY: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  // Split on the perpendicular bisector of the two paw centres, not along the trail.
  vec2 axis = vec2(p_stagger, p_span);
  vec2 pt = uv * (axis + mix(vec2(0.229, 0.272), vec2(0.423, 0.30), p_hind));
  float side = dot(pt, axis) < 0.0 ? -1.0 : 1.0;
  vec2 local = pt - side * axis;
  float toeOut = side * mix(0.05, 0.105, p_hind);
  vec2 foot = vec2(local.x + toeOut * local.y, local.y - toeOut * local.x);
  foot /= mix(vec2(0.229, 0.272), vec2(0.423, 0.30), p_hind);
  foot /= side > 0.0 ? max(0.01, p_second) : 1.0;
  vec2 q = vec2(foot.x + 0.04, foot.y / max(0.3, 0.65 + 0.17 * foot.x));
  float pad = length(vec2(q.x, q.y * 0.87)) - 0.67;
  float toes = abs(q.y);
  float inner = length((vec2(q.x, toes) - vec2(0.57, 0.16)) * vec2(1.1, 0.9)) - 0.235;
  float outer = length((vec2(q.x, toes) - vec2(0.42, 0.46)) * vec2(1.1, 0.9)) - 0.207;
  float grain = vnoise(uv * 12.0 + SEED * 13.0) - 0.5;
  float d = min(pad, min(inner, outer)) + grain * 0.06;
  float slope = dot(foot, vec2(p_sunX, p_sunY));
  float lip = p_lip * (0.84 + 0.42 * slope - grain * 0.78);
  float edge = d - lip;
  float shade = smoothstep(-0.34, -0.04, d + 0.19 * slope);
  vec3 floorTint = mix(c0, c1, 0.36 + 0.63 * shade);
  vec3 snow = mix(c0, c2, 0.36 + 0.64 * smoothstep(-0.55, 0.36, slope - grain));
  vec3 color = mix(floorTint, snow, smoothstep(-0.095, -0.03, d));
  return vec4(inked(color, edge), fillw(edge, 0.3));
}`,
});
