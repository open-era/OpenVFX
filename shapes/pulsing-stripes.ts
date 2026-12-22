// Shapes for rippling underwater light stripes and the fading copies that trail behind each pulse.
// The echo plane redraws the live ribbon stripes at an earlier phase of the loop, shifted sideways and thinned,
// so a soft style gets translucent glowing ghosts and a flat style gets crisp thinner copies.
import { defineShape } from '../core/define.ts';

/**
 * A ghost copy of a curtain of rippling vertical stripes. Uses the same stripe layout as the live ribbons:
 * one per index i, each with its own height, phase and width, pulsing in turn across the curtain. `lag` is the
 * share of the loop the copy trails behind the live pulse, `shift` moves every copy sideways (effect units),
 * `fade` is its remaining strength, and `scale` matches the live stripes' intensity scaling.
 */
export const stripeEcho = defineShape({
  name: 'stripe-echo',
  about: 'Fading afterimage copies of rippling vertical light stripes, lagged behind the live pulse and offset sideways.',
  thin: 'alive',
  params: {
    halfW: 1.7, halfH: 1.35, baseW: 0.12, height: 2.2, stripes: 5, span: 2.1, seed: 0,
    lag: 0.14, shift: -0.06, amp: 0.2, pulse: 1, fade: 1, scale: 1, alive: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 sz = vec2(max(p_halfW, 0.05), max(p_halfH, 0.05));
  vec2 p = uv * sz;
  float y = p.y + 0.5 * p_height;
  float ph = U - p_lag;
  float n = max(floor(p_stripes + 0.5), 1.0);
  float flatness = 1.0 - step(0.2, EDGE);
  float best = 1e4;
  float bestT = 0.0;
  // Eight fixed passes cover the seven stripes a game can ask for; unused passes are skipped by the guard.
  for (int k = 0; k < 8; k++) {
    float i = float(k);
    if (i < n) {
      float fi = i / max(n - 1.0, 1.0) - 0.5;
      float hi = p_height * (0.84 + 0.16 * sin(i * 2.4 + p_seed * 0.9));
      float s = y / max(hi, 0.05);
      if (s > 0.0 && s < 1.0) {
        float phi = i * 0.6 + p_seed;
        float wave = sin(6.2831853 * (ph - s * 0.9) + phi);
        float pl = 0.5 + 0.5 * cos(6.2831853 * (ph - fi * 0.18));
        pl = pl * pl * pl;
        float wMul = 1.0 - 0.36 * p_pulse * (1.0 - pl);
        float wBase = p_baseW * (0.82 + 0.36 * (0.5 + 0.5 * sin(i * 1.9 + p_seed * 1.3)));
        float taper = (1.0 - 0.2 * (1.0 - s)) * pow(min(1.0, (1.0 - s) * 9.0), 0.45);
        float hw = 0.5 * p_scale * wBase * wMul * taper;
        // In flat themes a ghost copy fades by getting thinner, never by becoming see-through.
        hw *= mix(1.0, 0.22 + 0.78 * p_fade, flatness) * clamp(p_alive, 0.0, 1.0);
        float cx = fi * p_span * (1.0 + 0.10 * s) + p_amp * (0.35 + 0.65 * s) * wave
          + 0.07 * sin(3.14159265 * s) * pl * p_pulse + p_shift;
        float dx = abs(p.x - cx);
        float d = dx - hw;
        if (d < best) {
          best = d;
          bestT = clamp(1.0 - dx / max(hw, 1e-4), 0.0, 1.0);
        }
      }
    }
  }
  float duv = best / max(sz.y, 1e-4);
  float share = clamp(0.22 / max(sz.y, 1e-4), 0.04, 0.5);
  // Soft themes: a glowing ghost with a bright core; flat themes: a crisp solid thin copy.
  float softBody = fillw(duv, share) * (0.25 + 0.75 * p_fade);
  float softGlow = EDGE * 0.5 * p_fade * halo(max(duv, 0.0), share * 0.5);
  float aSoft = clamp(max(softBody, softGlow), 0.0, 1.0);
  float aFlat = fillw(duv, share);
  float a = mix(aSoft, aFlat, flatness);
  vec3 colSoft = mix(c2, c0, smoothstep(0.0, 0.55, bestT));
  colSoft = mix(colSoft, c1, smoothstep(0.68, 1.0, bestT) * 0.85);
  vec3 colFlat = mix(c0, c1, smoothstep(0.75, 1.0, bestT) * 0.6);
  vec3 col = mix(colSoft, colFlat, flatness);
  // Closing: the copies thin and fade away where they stand, never shrinking to a card.
  float finish = mix(smoothstep(0.0, 0.16, p_alive), step(0.01, p_alive), flatness);
  return vec4(col, a * finish);
}`,
});
