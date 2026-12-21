import { defineShape } from '../core/define.ts';

// Trace a sample back through three local rotations before testing the strandline.
// A single winding coordinate keeps the froth attached to the wet edge as it folds.
export const backwash = defineShape({
  name: 'backwash-eddies',
  about: 'A scalloped tide line folded into alternating eddies, with torn foam and bubble rafts.',
  params: { layer: 0, turn: 4, swell: 1, froth: 1, grain: 1, phase: 0, drift: 0, wet: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float seed = p_phase;
  float tide = p_drift;
  for (int i = 0; i < 3; i++) {
    float k = float(i) - 1.0;
    float hand = 1.0 - 2.0 * abs(k);
    vec2 eye = vec2(0.531 * k + 0.042 * sin(seed + k * 4.0 + tide),
                    0.036 + 0.067 * sin(3.4 * k + seed + tide * 0.8));
    vec2 v = q - eye;
    float r = length(v) / ((0.39 + 0.04 * hand + 0.034 * cos(seed + 2.4 * k)) * p_swell);
    float twist = p_turn * hand * (1.0 - smoothstep(0.0, 1.0, r)) * (0.86 + 0.21 * sin(seed + k * 2.0 + 0.6 * tide) + 0.13 * k);
    q = eye + rot2(twist) * v;
  }
  float x = q.x;
  float n = vnoise(q * 14.0 + vec2(seed, -tide));
  float lace = vnoise(q * 39.0 + vec2(seed * 2.0, -tide * 2.4));
  float edge = 0.047 * sin(8.0 * x + seed + tide) + 0.024 * sin(17.0 * x - tide)
             + 0.058 * (n - 0.5) + 0.024 * (lace - 0.5);
  float y = q.y - edge;
  float tips = 1.0 - smoothstep(0.61, 0.96, abs(x));
  float wet = p_wet * tips;
  float width = p_froth * (0.052 + 0.065 * n) * wet;
  float lip = abs(y - 0.012) - width * (0.56 + 0.68 * lace);
  float limit = abs(x) - 0.94 + 0.045 * (1.0 - wet);
  if (p_layer < 0.5) {
    float depth = (0.27 + 0.094 * sin(6.0 * x + seed) + 0.105 * n) * wet;
    float d = max(limit, max(-y - width * 0.6, y - depth));
    float streak = smoothstep(0.5, 0.77, n + 0.27 * sin(y * 42.0 + x * 5.0 - tide * 2.0));
    vec3 water = mix(c0, c1, smoothstep(0.0, 0.31, y + 0.065 * n));
    water = mix(water, c2, 0.54 * streak);
    return vec4(inked(water, d * 3.2), fillw(d, 0.1));
  }
  vec2 cell = q * (15.0 * p_grain) + vec2(seed, -tide * 1.7);
  vec2 id = floor(cell);
  float roll = hash21(id);
  float bead = length(fract(cell) - 0.5 + 0.21 * (vec2(roll, hash21(id + 7.1)) - 0.5));
  if (p_layer < 1.5) {
    float hole = (0.34 * roll - bead) / (15.0 * p_grain);
    float d = max(max(lip, limit), hole);
    vec3 suds = mix(c1, c0, smoothstep(0.0, 0.072, y + 0.085 * (lace - 0.5)));
    suds = mix(suds, c2, 0.58 * smoothstep(0.54, 0.85, n));
    return vec4(suds, fillw(d, 0.031));
  }
  float bank = smoothstep(-0.016, 0.035, lip) * (1.0 - smoothstep(0.1, 0.26, lip));
  float radius = (0.22 + 0.24 * roll) * sqrt(wet) * bank * smoothstep(0.31, 0.64, n + 0.43 * roll);
  float d = max(limit, (bead - radius) / (15.0 * p_grain));
  return vec4(mix(c0, c1, roll), fillw(d, 0.016) * step(0.06, radius));
}`,
});
