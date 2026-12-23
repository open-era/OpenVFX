import { defineShape } from '../core/define.ts';

/**
 * A soft screen-wide snowstorm haze with wind-streaked mist and a rolling pale gust band.
 * Seamless over U in 0..1 via dual-phase scrolling noise; colours come from c0 (core), c1 (secondary) and c2 (accent).
 */
export const blizzardHaze = defineShape({
  name: 'blizzard-haze',
  about: 'Screen-wide blowing snow mist with a pale whiteout band that sweeps across the view in sync with gusts.',
  params: { gust: 0.5, sweep: 0, tilt: 0.22, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  // Slanted wind coordinates: snow mist drives almost sideways along +x, angled slightly downward.
  vec2 w = vec2(q.x - q.y * p_tilt, q.y + q.x * p_tilt * 0.35);
  float f0 = fract(U);
  float f1 = fract(U + 0.5);
  float m0 = 1.0 - abs(2.0 * f0 - 1.0);
  float m1 = 1.0 - m0;
  float drift = mix(4.6, 1.2, p_calm);
  float seed = fract(PLAY * 13.7) * 5.0;
  float n0 = vnoise(vec2(w.x * 1.15 - f0 * drift, w.y * 3.6) + seed);
  float n1 = vnoise(vec2(w.x * 1.15 - f1 * drift, w.y * 3.6) + seed + vec2(3.7, 1.9));
  float streaks = n0 * m0 + n1 * m1;

  // Rolling gust curtain band sweeping left to right across the screen.
  float bandDist = abs(uv.x - p_sweep);
  float band = (1.0 - smoothstep(0.0, 1.2, bandDist)) * p_gust;
  // Slightly thicker near the windward edges and floor for atmospheric depth.
  float edge = 0.58 + 0.42 * smoothstep(0.18, 1.15, length(uv * vec2(0.85, 1.0)));
  float mist = clamp(0.36 + 0.38 * streaks + 0.58 * band * (0.65 + 0.35 * streaks), 0.0, 1.0);
  vec3 col = mix(mix(c0, c1, 0.45 + 0.35 * (1.0 - streaks)), c2, 0.2 + 0.22 * band);
  return vec4(col, mist * edge);
}`,
});
