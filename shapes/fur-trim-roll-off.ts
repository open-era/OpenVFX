import { defineShape } from '../core/index.ts';

// One tier of a hanging fur trim: shaggy locks rooted along the top hem, each splitting into three tapered strands
// that end in points. Wet sheen runs down the upper side of every lock and a glint sits at the tips.
export const furTrimRow = defineShape({
  name: 'fur-trim-row',
  about: 'A tier of shaggy fur locks hanging from a straight hem, with pointed split strand tips and wet sheen.',
  params: { count: 6, sway: 0.14, seed: 0.13 },
  glsl: `float furHA(float i) { return fract((i + 1.0) * 0.6180339887 + p_seed * 0.37); }
float furHB(float i) { return fract((i + 1.0) * 0.7548776662 + p_seed * 0.61); }
vec4 shape(vec2 uv) {
  vec2 p = uv / 0.94;
  float V = (1.0 - p.y) * 0.5;
  float n = max(p_count, 1.0);
  float A = 1.0 - 1.8 / n;
  float base = floor((p.x + 1.0) * 0.5 * n);
  float best = -2.0;
  vec3 tint = c0;
  for (int k = -2; k <= 2; k++) {
    float i = clamp(base + float(k), 0.0, n - 1.0);
    float h1 = furHA(i);
    float h2 = furHB(i);
    float ux0 = -A + 2.0 * A * (i + 0.5) / n;
    float dirx = ux0 >= 0.0 ? 1.0 : -1.0;
    float sweep = dirx * (0.35 + 0.65 * h2);
    float cx = ux0 + p_sway * V * V * sweep;
    float q = (p.x - cx) * n * 0.5;
    float len = 0.70 + 0.28 * h1;
    float w = clamp(V / max(len, 0.02), 0.0, 1.4);
    float wc = min(w, 1.0);
    float hw = mix(0.98, 0.34, pow(wc, 1.7))
      + (0.03 * sin(V * 15.0 + i * 2.3) + 0.025 * sin(V * 23.0 + i * 0.7)) * smoothstep(0.15, 0.6, wc);
    float cr = 0.34 + 0.05 * sin(V * 8.5 + i * 2.1) * smoothstep(0.15, 0.75, wc);
    float sc = q < -cr ? 0.0 : (q > cr ? 2.0 : 1.0);
    float qc = q < -cr ? q + 0.5 : (q > cr ? q - 0.5 : q);
    float hs = fract((i * 3.0 + sc + 1.0) * 0.6180339887 + p_seed * 0.37);
    float lenS = len * (0.68 + 0.28 * hs);
    float notch = 0.075 * smoothstep(0.30, 0.92, wc);
    float crease = min(abs(q - cr), abs(q + cr));
    float m = min(min((hw - abs(q)) * (2.0 / n), min((lenS - V - 0.32 * abs(qc)) * 2.0, (crease - notch) * (2.0 / n))), V * 2.0);
    if (m > best) {
      best = m;
      vec3 col = mix(c1, c0, smoothstep(0.0, 0.32, wc));
      col = mix(col, c2, 0.36 * smoothstep(0.68, 1.0, wc) + 0.24 * hs);
      col = mix(col, c1, 0.6 * (1.0 - smoothstep(0.0, 0.10, crease)) * smoothstep(0.22, 0.7, wc));
      col = mix(col, c1, 0.35 * smoothstep(0.6, 1.0, abs(q) / max(hw, 0.05)));
      float sheenBand = (1.0 - smoothstep(0.0, 0.32, abs(q + hw * 0.26)));
      float sheenW = smoothstep(0.07, 0.22, wc) * (1.0 - smoothstep(0.55, 0.85, wc));
      float shimmer = 0.68 + 0.32 * sin(12.56637 * U + i * 1.7 + p_seed * 9.0);
      col = mix(col, c2, 0.85 * sheenBand * sheenW * max(shimmer, 0.32));
      float glint = smoothstep(0.82, 1.0, wc) * (1.0 - smoothstep(0.05, 0.5, abs(qc) * 2.0));
      col = mix(col, c2, 0.65 * glint);
      tint = col;
    }
  }
  float d = -best;
  return vec4(inked(tint, d), fillw(d, 0.14));
}`,
});
