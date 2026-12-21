import { defineShape } from '../core/define.ts';

/** The straight legs meet a semicircle tangent to both; y = -0.72 is the contact plane. */
export const nailMagnet = defineShape({
  name: 'nail-horseshoe',
  about: 'Bevelled horseshoe magnet with polished pole shoes and a travelling enamel reflection.',
  params: { band: 0.22, shine: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), max(uv.y, 0.0));
  float radial = length(q) - 0.48;
  vec2 edge = vec2(abs(radial) - p_band, -uv.y - 0.72);
  float d = min(max(edge.x, edge.y) + 0.017, 0.0) + length(max(edge + 0.017, 0.0)) - 0.017;
  float v = radial / p_band;
  float face = smoothstep(-0.94, -0.63, v) * (1.0 - smoothstep(0.55, 0.76, v));
  float left = 1.0 - smoothstep(-0.022, 0.022, uv.x);
  vec3 enamel = mix(c1, c0, mix(0.25 * face, 0.16 + 0.84 * face, left));
  float gloss = 1.0 - smoothstep(0.035, 0.115, abs(v - 0.53));
  float ray = 1.0 - smoothstep(0.04, 0.22, abs(uv.x + 0.42 * uv.y - p_shine));
  enamel = mix(enamel, c2, 0.55 * gloss + 0.36 * ray * face);
  float shoe = 1.0 - smoothstep(-0.466, -0.45, uv.y);
  vec3 steel = mix(c1, c2, 0.32 + 0.68 * face);
  steel = mix(steel, c0, 0.63 * smoothstep(0.65, 0.7, -uv.y));
  vec3 body = mix(enamel, steel, shoe);
  body = mix(body, c1, 1.0 - smoothstep(0.009, 0.023, abs(uv.y + 0.45)));
  return vec4(inked(body, d), fillw(d, 0.45));
}`,
});

/** One continuous silhouette, including the upset head and the two ground facets of the point. */
export const ironNail = defineShape({
  name: 'iron-nail',
  about: 'A flat headed iron nail with a split specular edge and a tapered point.',
  params: { gauge: 0.115 },
  glsl: `vec4 shape(vec2 uv) {
  float w = max(p_gauge, min(0.18, PIXEL * 0.63));
  float point = clamp((uv.y + 0.94) / 0.41, 0.0, 1.0);
  float shaft = max(abs(uv.x) - w * point, max(-0.94 - uv.y, uv.y - 0.75));
  vec2 b = abs(uv - vec2(0.0, 0.78)) - vec2(w * 2.15, 0.057);
  float head = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.038;
  float d = min(shaft, head);
  float side = uv.x / w;
  vec3 metal = mix(c1, c0, 1.0 - smoothstep(0.15, 0.38, side));
  float shine = 1.0 - smoothstep(0.12, 0.45, abs(side + 0.38));
  metal = mix(metal, c2, shine * (0.5 + 0.5 * point));
  metal = mix(metal, c1, 0.7 * smoothstep(0.54, 0.7, uv.y));
  vec3 cap = mix(c1, c2, smoothstep(0.71, 0.83, uv.y));
  return vec4(inked(mix(metal, cap, step(head, shaft)), d * 1.35), fillw(d, 0.17));
}`,
});
