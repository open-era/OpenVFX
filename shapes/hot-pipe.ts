import { defineShape } from '../core/define.ts';

/** The glowing skin of a hot pipe: a bright band with a ragged cooling front moving in from both ends. */
export const hotPipe = defineShape({
  name: 'hot-pipe',
  about: 'A glowing hot band along a pipe, with a ragged cooling front moving inward and a soft heat halo.',
  params: { rx: 0.72, ry: 0.42, front: 0, grain: 0.22, reach: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float rx = max(p_rx, 0.001), ry = max(p_ry, 0.001);
  vec2 q = uv / vec2(rx, ry);
  // Ragged cooling front: hot where |q.x| is inside b = 1 - front, so it eats in from both ends.
  float n = vnoise(vec2(q.x * 2.7 + PLAY * 9.0, q.y * 1.9 + PLAY * 5.0)) - 0.5;
  float n2 = vnoise(vec2(q.x * 6.3 - PLAY * 4.0, q.y * 4.1 + 2.7)) - 0.5;
  float t = abs(q.x);
  float b = 1.0 - p_front;
  float ragged = t + (n * 0.72 + n2 * 0.28) * p_grain * 1.5;
  float hot = 1.0 - smoothstep(b - 0.13, b + 0.07, ragged);
  float mask = EDGE > 0.2 ? hot : step(0.5, hot);
  // The band is a rounded capsule inside the pipe silhouette; uv units keep the distances true.
  float d = length(vec2(max(abs(uv.x) - max(rx - ry, 0.0), 0.0), uv.y)) - ry;
  float inside = fill(d);
  float reach = (0.16 + 0.55 * ry) * p_reach * (0.35 + 0.65 * (1.0 - p_front));
  float glowA = EDGE > 0.2 ? halo(max(d, 0.0), max(reach, 0.001)) * hot : 0.0;
  // Cylinder shading across the band: lit top, darker underside, a specular line along the crown.
  float sy = clamp(q.y, -1.0, 1.0);
  float lit = 0.42 + 0.58 * clamp(cos((sy - 0.42) * 1.3), 0.0, 1.0);
  float temp = clamp(hot * (1.0 - 0.74 * t) * (1.0 - 0.45 * p_front), 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.1, 0.5, temp));
  col = mix(col, c2, smoothstep(0.62, 0.95, temp));
  // The underside of the hot cylinder keeps the deep second colour of the metal.
  float under = (1.0 - smoothstep(0.16, 0.58, lit));
  col = mix(col, c1 * 0.9, under * 0.72);
  col *= 0.62 + 0.5 * lit;
  col += c2 * 0.32 * pow(lit, 5.0) * hot * (1.0 - p_front);
  // Bright crest right at the cooling front.
  float crest = (1.0 - smoothstep(0.0, 0.085, abs(ragged - b))) * (1.0 - 0.65 * p_front);
  col += c2 * crest * 0.65;
  vec3 haloCol = mix(c1, c0, 0.42 + 0.25 * hot);
  vec3 rgb = mix(haloCol, col, inside);
  float a = max(inside * mask, glowA * (1.0 - inside));
  return vec4(rgb, a);
}`,
});
