import { defineShape } from '../core/define.ts';

/** Scattered four-point glints that twinkle across the rims of stacked glasses. */
export const glassGlints = defineShape({
  name: 'glass-glints',
  about: 'Small four-point star glints twinkling in a loose grid, for sparkles on glass rims and polished edges.',
  params: { amount: 8, phase: 0, salt: 0, spread: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 g = (uv * 0.5 + 0.5) * 4.0;
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  float h = hash21(cell + p_salt * 13.0 + 1.7);
  float h2 = hash21(cell * 1.7 + p_salt * 7.0 + 4.3);
  float h3 = hash21(cell * 2.3 + p_salt * 5.0 + 8.1);
  float show = step(h, clamp(p_amount / 16.0, 0.0, 1.0));
  vec2 q = (f - (vec2(h2, h3) - 0.5) * 0.5 * p_spread) * 0.5;
  float tw = 0.32 + 0.68 * pow(0.5 + 0.5 * sin(T * 6.5 + h * 39.0 + p_phase), 2.0);
  float ax = abs(q.x), ay = abs(q.y);
  float core = fillw(length(q) - 0.034 * tw, 0.06);
  float rayH = fillw(ay - 0.014, 0.06) * fillw(ax - 0.18 * tw, 0.06);
  float rayV = fillw(ax - 0.014, 0.06) * fillw(ay - 0.18 * tw, 0.06);
  float env = EDGE > 0.2 ? smoothstep(0.02, 0.14, U) * (1.0 - smoothstep(0.84, 0.98, U))
    : step(0.08, U) * step(U, 0.92);
  float a = show * env * max(core, max(rayH, rayV));
  vec3 col = mix(c1, c0, clamp(core * 1.6, 0.0, 1.0));
  return vec4(col, a);
}`,
});
