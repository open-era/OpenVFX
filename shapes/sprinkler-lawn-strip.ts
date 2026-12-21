import { defineShape } from '../core/define.ts';

/** Two aligned passes: the turf can be hidden independently of the spreading wet footprint. */
export const lawnStrip = defineShape({
  name: 'sprinkler-lawn-strip',
  about: 'Tufts of grass with an irregular advancing edge and dew on the tips of wet blades.',
  params: { wet: 0, front: -1, depth: 0.5, blades: 28, open: 1, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float n = vnoise(vec2(q.x * 12.0 + p_grain, 3.2));
  float cut = abs(q.x) * abs(q.x);
  float border = 0.64 - 0.24 * cut * cut + 0.19 * (n - 0.5);
  float rim = max(abs(q.x) - 0.94, (abs(q.y + 0.18) - border * 0.78) * 0.32);
  float blades = 2.0;
  float shade = 0.0;
  for (int i = 0; i < 3; ++i) {
    float row = float(i);
    float h = q.y - 0.13 + 0.40 * row + 0.2 * cut * cut;
    float lane = (q.x + 1.0) * p_blades * 0.5 + 0.41 * row + p_grain;
    float toss = hash21(vec2(floor(lane), row + p_grain));
    float t = clamp(h / (0.47 + 0.35 * toss), 0.0, 1.0);
    float a = fract(lane) - 0.5 - (toss - 0.5) * 0.64 * t * t;
    float stem = min(abs(a + 0.24 * t), abs(a - 0.26 * t));
    float blade = max((stem - 0.22 * (1.0 - t)) * 2.0 / p_blades, max(-h, h - 0.46 - 0.35 * toss) * 0.24);
    blades = min(blades, blade);
    shade = mix(shade, 0.32 + 0.56 * t + 0.12 * toss, fillw(blade, 0.045));
  }
  float edge = vnoise(q * vec2(14.0, 3.0) + p_grain);
  float d = max(max(min(rim, blades), abs(q.x) - 0.96), (-0.56 - 0.16 * edge - q.y) * 0.32);
  float wetEdge = max(q.x - p_front + 0.09 * (edge - 0.5), (abs(q.y) - 0.56 - 0.48 * (edge - 0.5)) * 0.3);
  d = max(d, mix(-1.0, wetEdge, p_wet));
  float close = length(vec2(q.x * 0.76, q.y * 0.62)) + 0.08 * (edge - 0.5);
  d = max(d, (close - 1.1 * p_open) * 0.46);
  vec3 base = mix(c1, c0, 0.18 + 0.49 * edge + 0.2 * n);
  vec3 turf = mix(base, c2, shade * 0.85);
  float bead = smoothstep(0.47, 0.81, shade) * smoothstep(0.44, 0.77, edge);
  turf *= 1.0 - p_wet * p_depth * (1.0 - 0.28 * shade);
  turf = mix(turf, c2, p_wet * bead);
  return vec4(inked(turf, d * 4.0), fillw(d, 0.09));
}`,
});
