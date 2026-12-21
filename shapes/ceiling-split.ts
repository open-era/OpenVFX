import { defineShape } from '../core/define.ts';

// The flat fallback shows the same two banks viewed from below the ceiling.
export const splitLip = defineShape({
  name: 'ceiling-split-lip',
  about: 'One jagged, pointed edge of the widening crack in the ceiling.',
  params: { side: 1, bank: 1, gap: 0.2, reach: 1, phase: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
    float x = 0.5 + 0.5 * uv.x * p_side;
    float t = clamp(x * 7.0, 0.0, 7.0);
    float a = floor(t);
    float tooth = mix(hash21(vec2(a, p_phase)), hash21(vec2(a + 1.0, p_phase)), fract(t)) - 0.5;
    float lip = p_bank * p_gap * sin(3.14159 * x);
    float y = uv.y - lip - tooth * 0.53 * smoothstep(0.0, 0.2, x);
    float d = max(abs(y) - (0.14 - 0.12 * x), (x - p_reach) * 2.0);
    return vec4(mix(c0, c1, x), fillw(d, 0.14));
  }`,
});
