import { defineShape } from '../core/define.ts';

// Wet floor mark under the upright fogged pane: a shallow puddle of run-off hugging the pane's foot, a soft
// reflection of the mist in the water, a bright bead line where the pane meets the floor and rings from drops
// landing in the puddle. Soft themes grade the water with alpha; flat themes get a crisp, two-tone, inked pool.
export const spiralPool = defineShape({
  name: 'spiral-pool',
  about: 'A shallow wet pool at the foot of a fogged pane, with reflected mist sheen and spreading drip rings.',
  params: { ripple: 0, wet: 1, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 seed = vec2(p_seed, 0.61 * p_seed + 3.7);
  float cloud = vnoise(uv * vec2(2.3, 2.9) + seed);
  float fleck = vnoise(uv * vec2(6.6, 5.3) - seed);
  // The puddle huddles at the foot of the standing pane (uv.y = 0) and reaches out in front of it.
  vec2 q = uv * vec2(1.04, 1.18) + vec2(0.03 * (cloud - 0.5), 0.20);
  float d = length(q) - 0.76 + 0.15 * (cloud - 0.5) + 0.05 * (fleck - 0.5);
  // Soft haze of the fogged pane mirrored in the water, strongest near the pane's foot.
  float sheen = halo(abs(uv.y + 0.22) * 0.82, 0.86) * (0.58 + 0.42 * cloud);
  // Run-off gathers as a bright wet bead line right where the pane meets the floor.
  float foot = fillw(abs(uv.y - 0.005) - (0.034 + 0.022 * cloud), 0.30)
    * fillw(abs(uv.x) - 0.70 - 0.05 * fleck, 0.9) * fill(d + 0.03);
  // Drops landing in the puddle send rings travelling outward and dying.
  float rings = 0.0;
  for (int i = 0; i < 3; i++) {
    vec2 at = i == 0 ? vec2(-0.40, -0.34) : i == 1 ? vec2(0.33, -0.42) : vec2(0.03, -0.60);
    float t = fract(p_ripple + float(i) * 0.41);
    float reach = 0.04 + 0.42 * t;
    float r = length((uv - at) * vec2(1.0, 1.22));
    float ring = stroke(r - reach, 0.011 + 0.007 * (1.0 - t)) + 0.55 * stroke(r - reach * 0.56, 0.008 + 0.005 * (1.0 - t));
    rings = max(rings, ring * (1.0 - t) * (1.0 - t));
  }
  rings *= fill(d + 0.035) * p_wet;
  float rim = stroke(d, 0.020) * fillw(-d - 0.12, 0.6);
  float body = fill(d) * clamp(0.30 + 0.44 * sheen + 0.22 * (cloud - 0.5), 0.0, 1.0);
  if (EDGE <= 0.2) {
    vec3 col = mix(c1, c0, clamp(0.34 + 0.55 * sheen + 0.2 * (cloud - 0.5), 0.0, 1.0));
    col = mix(col, c2, clamp(0.55 * foot + 0.85 * rings + 0.35 * rim, 0.0, 1.0));
    return vec4(inked(col, d), fillw(d, 0.9) * p_wet);
  }
  float wet = clamp(body + 0.55 * foot + 0.75 * rings + 0.3 * rim, 0.0, 1.0) * p_wet;
  vec3 col = mix(c1, c0, clamp(0.22 + 0.58 * sheen + 0.22 * (cloud - 0.5), 0.0, 1.0));
  col = mix(col, c0, rim * 0.5);
  col = mix(col, mix(c0, c2, 0.6), clamp(0.65 * foot + 0.85 * rings, 0.0, 1.0));
  return vec4(col, wet);
}`,
});
