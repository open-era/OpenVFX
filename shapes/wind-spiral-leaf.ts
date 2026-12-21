import { defineShape } from '../core/define.ts';

/** A turning petal, its longitudinal vein and a soft halo share a single spatial centre. */
export const spiralLeaf = defineShape({
  name: 'wind-spiral-leaf',
  about: 'A pointed leaf on its long axis. The turning face, vein and halo follow the leaf through a gust.',
  params: { width: 1, length: 1, back: 0, vein: 0, mist: 0, edge: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 p = uv / max(vec2(p_length, p_width), vec2(0.001));
    float d = length(vec2(p.x, abs(p.y) + 0.62)) - 1.0525;
    float cover = fill(d);
    float rib = p_vein * fillw(max(abs(p.y) - 0.16 * smoothstep(-0.8, 0.45, p.x), abs(p.x) - 0.75), 0.08);
    vec3 face = mix(mix(c0, c1, p_back), c2, max(p_edge, rib * 0.8));
    float haze = p_mist * 0.45 * pow(1.0 - smoothstep(0.0, 0.9, length(uv)), 2.0);
    float a = cover + haze * (1.0 - cover);
    return vec4(mix(c0, inked(face, d), cover / max(a, 0.001)), a);
  }`,
});
