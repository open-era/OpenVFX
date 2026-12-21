import { defineShape } from '../core/define.ts';

export const springTile = defineShape({
  name: 'spring-tile',
  about: 'A rounded keycap with a recessed lower skirt, a lit bevel and a travelling reflection.',
  params: { corner: 0.3, skirt: 0.2, shine: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 box = vec2(0.92, 0.92 - p_skirt * 0.5);
    vec2 q = abs(uv) - vec2(0.92) + p_corner;
    float outer = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - p_corner;
    vec2 v = uv - vec2(0.0, p_skirt * 0.5);
    vec2 f = abs(v) - box + p_corner;
    float face = length(max(f, 0.0)) + min(max(f.x, f.y), 0.0) - p_corner;
    float strip = fillw(abs(v.x - 0.42 * v.y - p_shine) - 0.13, 0.22);
    float bevel = fillw(abs(face + 0.095) - 0.044, 0.09);
    float up = smoothstep(-0.75, 0.77, v.y - 0.25 * v.x);
    vec3 paint = mix(c1, c0, 0.46 + 0.54 * up);
    paint = mix(paint, c2, bevel * (0.32 + 0.58 * up) + 0.14 * strip);
    vec3 rgb = mix(c1, paint, fillw(face + 0.028, 0.18));
    return vec4(inked(rgb, outer), fill(outer));
  }`,
});

export const insetGem = defineShape({
  name: 'spring-tile-gem',
  about: 'A cut diamond with a smaller raised table and four sloping facets.',
  params: { table: 0.49 },
  glsl: `vec4 shape(vec2 uv) {
    float d = (abs(uv.x) + abs(uv.y) - 0.9) * 0.7071;
    vec3 facet = mix(c1, c0, 0.2 + 0.65 * step(0.0, uv.y) + 0.15 * step(uv.x, 0.0));
    vec3 face = mix(c0, c2, smoothstep(-0.55, 0.55, uv.y - uv.x) * 0.82);
    vec3 rgb = mix(facet, face, fillw(d + 0.6364 * (1.0 - p_table), 0.32));
    return vec4(inked(rgb, d), fill(d));
  }`,
});
