import { defineShape } from '../core/define.ts';

/** Curved grain streaks sweeping the floor round the foot of a turning cask. */
export const floorSwirl = defineShape({
  name: 'floor-grain-swirl',
  about: 'Broken wood-grain arcs and a thinner inner ring circling the floor beneath a turning barrel.',
  params: { base: 0.7, inner: 0.58, width: 0.07, arms: 7, angle: 0, twist: 0.85, wobble: 0.075 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x) - p_angle + (r - p_base) * p_twist;
  float u = a / 6.2831853;
  float arm = floor(u * p_arms);
  float c = fract(u * p_arms);
  float h = hash21(vec2(arm + 1.3, 4.7 + PLAY * 31.0));
  float bow = p_wobble * (h * 2.0 - 1.0) * sin(3.14159265 * c);
  float rt = p_base + bow;
  float w = p_width * (0.18 + 0.82 * sin(3.14159265 * c));
  float d = abs(r - rt) - w;
  float seg = smoothstep(0.0, 0.12, c) * (1.0 - smoothstep(0.88, 1.0, c));
  float arcs = fillw(d, 0.09) * seg;
  float rc = fract(u * p_arms * 1.5 + 0.35);
  float inner = fillw(abs(r - p_inner) - p_width * 0.34, 0.04)
    * smoothstep(0.0, 0.22, rc) * (1.0 - smoothstep(0.72, 1.0, rc)) * 0.62;
  float cov = max(arcs, inner);
  float shade = clamp((rt - r) / max(w + p_width * 0.9, 0.001) * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(c1, c0, shade);
  col = mix(col, c2, arcs * 0.55);
  return vec4(col, cov);
}`,
});
