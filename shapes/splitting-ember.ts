import { defineShape } from '../core/define.ts';

/** Both halves sample the same coordinates until the split, including the grain and the fault. */
export const emberHalf = defineShape({
  name: 'splitting-ember-half',
  about: 'One side of a coal with a hot zigzag fault and faceted crust.',
  params: { side: 1, heat: 1, seam: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x - uv.y * 0.14, uv.y * 1.16);
  float grain = vnoise(q * 5.4 + PLAY * 11.0);
  float edge = max(max(abs(q.x) - 0.78, abs(q.y + 0.10 * q.x) - 0.71),
                   max(abs(dot(q, vec2(0.78, 0.63))) - 0.74, abs(dot(q, vec2(-0.58, 0.82))) - 0.68));
  edge += 0.13 * (grain - 0.45);
  float zig = abs(fract(q.y * 1.43 + PLAY * 0.36) - 0.5);
  float cut = p_side * (q.x - 0.52 * (zig - 0.25) + 0.17 * q.y);
  float d = max(edge, -cut);
  float veins = abs(grain - 0.48) + 0.19 * abs(q.x);
  float heat = p_heat * (1.0 - smoothstep(0.015, 0.19, veins));
  float rim = 1.0 - smoothstep(0.0, 0.17, -edge);
  vec3 crust = mix(c1 * (0.42 + 0.32 * step(0.48, grain)), c0, clamp(heat + rim * 0.66, 0.0, 1.0));
  float band = max(PIXEL, p_seam * (0.34 + 0.98 * p_heat));
  vec3 face = mix(crust, c0, 1.0 - smoothstep(band, band + 0.15, cut));
  face = mix(face, c2, (1.0 - smoothstep(band * 0.48, band, cut)) * p_heat);
  return vec4(inked(face, edge), fillw(d, 0.3));
}`,
});
