import { defineShape } from '../core/define.ts';

// Rings spread from every entry point along the waterline and then one wider ring
// swells from the centre, so the separate wakes visibly merge into a single swell.
export const diveRipples = defineShape({
  name: 'fish-dive-ripples',
  about: 'Rings spreading from each entry point along a waterline, then one merged ring from the centre.',
  params: {
    spread: 0.38, count: 3, radius: 0.5, width: 0.05, gap: 0.05, span: 0.47,
    merge: 0.5, mergeSpan: 0.5, mergeRadius: 0.84, mergeWidth: 0.085,
  },
  glsl: `vec4 shape(vec2 uv) {
  float n = clamp(floor(p_count + 0.5), 1.0, 5.0);
  vec3 prem = vec3(0.0);
  float alpha = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float age = (U - fi * p_gap) / max(p_span, 0.001);
    if (fi < n && age > 0.0 && age < 1.0) {
      vec2 c = vec2(p_spread * ((2.0 * fi + 1.0) / n - 1.0), 0.0);
      float dist = length(uv - c);
      // Leading crest and a smaller echo trailing inside it.
      float grow = 1.0 - pow(1.0 - age, 3.0);
      float r1 = p_radius * (0.1 + 0.9 * grow);
      float w1 = 0.5 * p_width * (1.05 - 0.68 * age) * smoothstep(0.0, 0.1, age);
      float a1 = fillw(abs(dist - r1) - w1, 0.13);
      float echo = clamp(age * 1.25 - 0.25, 0.0, 1.0);
      float r2 = p_radius * 0.62 * (0.08 + 0.92 * (1.0 - pow(1.0 - echo, 3.0)));
      float w2 = 0.5 * p_width * 0.64 * (1.0 - 0.72 * echo) * smoothstep(0.0, 0.2, echo);
      float a2 = fillw(abs(dist - r2) - w2, 0.13);
      vec3 col = mix(c1, c0, smoothstep(0.0, 0.45, age));
      col = mix(col, c2, 0.82 * a2 * (1.0 - a1));
      float a = clamp(max(a1, 0.7 * a2), 0.0, 1.0);
      prem = col * a + prem * (1.0 - a);
      alpha = a + alpha * (1.0 - a);
    }
  }
  // The merged swell from the centre, with a lagging ring riding inside it.
  float merged = (U - p_merge) / max(p_mergeSpan, 0.001);
  if (merged > 0.0 && merged < 1.0) {
    float grow = 1.0 - pow(1.0 - merged, 3.0);
    float rm = p_mergeRadius * (0.06 + 0.94 * grow);
    float wm = 0.5 * p_mergeWidth * (1.06 - 0.7 * merged) * smoothstep(0.0, 0.07, merged);
    float am = fillw(abs(length(uv) - rm) - wm, 0.16);
    float lag = clamp(merged * 1.2 - 0.2, 0.0, 1.0);
    float rl = p_mergeRadius * 0.66 * (0.08 + 0.92 * (1.0 - pow(1.0 - lag, 3.0)));
    float wl = 0.5 * p_mergeWidth * 0.64 * (1.0 - 0.72 * lag) * smoothstep(0.0, 0.2, lag);
    float al = fillw(abs(length(uv) - rl) - wl, 0.3);
    vec3 col = mix(c2, c0, smoothstep(0.0, 0.55, merged));
    col = mix(col, c1, 0.78 * al * (1.0 - am));
    float a = clamp(max(am, 0.68 * al), 0.0, 1.0);
    prem = col * a + prem * (1.0 - a);
    alpha = a + alpha * (1.0 - a);
  }
  return vec4(prem / max(alpha, 0.001), alpha);
}`,
});
