import { defineShape } from '../core/define.ts';

export const oarWake = defineShape({
  name: 'oar-wake',
  about: 'Expanding ripple rings and a foamy churn on the water surface at up to four blade waterlines.',
  params: {
    x0: 0, y0: 0, x1: 0, y1: 0, x2: 0, y2: 0, x3: 0, y3: 0,
    rx: 0.5, ry: 0.44, thin: 0.13, stagger: 0.035, phase: 0, pull: 0.5, count: 4,
  },
  glsl: `vec4 wakeSpot(vec2 uv, vec2 c, float p) {
  vec2 d = vec2((uv.x - c.x) * ASPECT, uv.y - c.y);
  vec2 q = d / vec2(max(p_rx, 0.001), max(p_ry, 0.001));
  float r = length(q);
  float m = min(p_rx, p_ry);
  float rel = fract(p - p_pull + 1.0);
  // First ring: thrown out as the blade frees the water.
  float a1 = 0.16 + 0.82 * pow(rel, 0.65);
  float w1 = smoothstep(0.0, 0.04, rel) * pow(max(0.0, 1.0 - rel), 0.55);
  float ring1 = fill(abs(r - a1) * m - 0.5 * p_thin * w1);
  // Second, smaller ring lagging behind it.
  float rel2 = fract(rel + 0.66);
  float a2 = 0.10 + 0.62 * pow(rel2, 0.68);
  float w2 = smoothstep(0.0, 0.05, rel2) * pow(max(0.0, 1.0 - rel2), 0.7);
  float ring2 = fill(abs(r - a2) * m - 0.5 * p_thin * 0.68 * w2);
  // Foam churn while the blade drags, and a burst as it lifts clear.
  float load = smoothstep(0.03, 0.16, p) * (1.0 - smoothstep(p_pull - 0.07, p_pull + 0.01, p));
  float burst = exp(-pow((rel - 0.06) / 0.10, 2.0));
  float churn = max(load * 0.9, burst);
  float wob = 0.70 + 0.30 * vnoise(q * 2.6 + vec2(c.x * 9.0, p * 4.0));
  float rad = (0.46 + 0.26 * churn) * wob * pow(clamp(churn, 0.0, 1.0), 0.85);
  float foam = fill((r - rad) * m) * step(0.02, churn);
  return vec4(ring1, ring2, foam, 0.0);
}
vec4 shape(vec2 uv) {
  vec4 acc = vec4(0.0);
  if (p_count > 0.5) acc = max(acc, wakeSpot(uv, vec2(p_x0, p_y0), fract(U - p_phase)));
  if (p_count > 1.5) acc = max(acc, wakeSpot(uv, vec2(p_x1, p_y1), fract(U - p_phase - p_stagger)));
  if (p_count > 2.5) acc = max(acc, wakeSpot(uv, vec2(p_x2, p_y2), fract(U - p_phase - 2.0 * p_stagger)));
  if (p_count > 3.5) acc = max(acc, wakeSpot(uv, vec2(p_x3, p_y3), fract(U - p_phase - 3.0 * p_stagger)));
  float total = acc.x + acc.y + acc.z;
  vec3 col = (c0 * acc.x + c2 * acc.y + c1 * acc.z) / max(total, 0.001);
  return vec4(col, clamp(total, 0.0, 1.0));
}`,
});
