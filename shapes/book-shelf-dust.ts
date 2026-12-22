import { defineShape } from '../core/define.ts';

// A pale drift of settled dust lying along the foot of a shelf of book spines, spreading over the board.
export const shelfDust = defineShape({
  name: 'shelf-dust',
  about: 'A soft irregular band of settled dust with scattered grit flecks, spreading over a flat surface.',
  params: { grow: 0.5, grit: 0.5 },
  thin: 'grow',
  glsl: `vec4 shape(vec2 uv) {
  float seed = fract(SEED * 7.3 + 0.17);
  float n = fbm(uv * vec2(2.2, 2.9) + vec2(2.3, 1.1) + seed * 8.0);
  float n2 = fbm(uv * vec2(5.8, 4.4) + vec2(-1.7, 3.4) - seed * 5.0);
  float sx = 0.06 + 0.94 * p_grow;
  float sy = 0.08 + 0.92 * p_grow;
  float reach = length(vec2(uv.x / sx, uv.y / sy));
  float edge = 0.70 + 0.36 * (n - 0.5) + 0.18 * (n2 - 0.5);
  float d = (reach - edge) * 0.5;
  float inside = smoothstep(0.0, 0.55, edge - reach);
  vec2 cell = floor(uv * vec2(15.0, 7.0) + 8.0 + seed * 11.0);
  float grit = hash21(cell);
  float fleck = step(0.80, grit) * inside * p_grit;
  vec3 col = mix(c1, c0, clamp(0.32 + 0.55 * n2 + 0.12 * uv.y, 0.0, 1.0));
  col = mix(col, c2, 0.35 * smoothstep(0.25, 0.9, reach / max(edge, 0.05)) + 0.45 * fleck);
  col = mix(col, c0, 0.45 * fleck * (1.0 - p_grit * 0.5));
  return vec4(inked(col, d), fillw(d, 0.06));
}`,
});
