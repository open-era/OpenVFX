// Sandstorm atmospheric haze shape: slow horizontal dust waves thicker near the ground.
import { defineShape } from '../core/define.ts';

/**
 * Rolling desert haze for fx.post. Thickens and thins in slow periodic waves along +x over each 0..1 loop cycle,
 * denser near the floor and thinner toward the sky. Coloured with c0 (main sand), c1 (deeper dust) and c2 (highlight).
 */
export const sandHaze = defineShape({
  name: 'sand-haze',
  about: 'Rolling horizontal waves of dusty haze across the view, denser near the floor. Seamless over U 0..1.',
  params: { strength: 0.32, swell: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float ph = U * 6.2831853;
  float w1 = 0.5 + 0.5 * sin(q.x * 1.25 - ph + sin(q.y * 1.7 + 0.4) * 0.7);
  float w2 = 0.5 + 0.5 * sin(q.x * 2.5 - ph * 2.0 + q.y * 1.1);
  float band = 0.5 + 0.5 * sin(q.y * 3.4 + sin(q.x * 1.6 - ph) * 1.1);
  // Denser near the floor where low dust rolls, thinning gently toward the sky.
  float low = (1.0 - smoothstep(-0.85, 1.05, uv.y));
  float wave = mix(0.46, 1.0, w1 * 0.65 + w2 * 0.35);
  float density = (0.34 + 0.66 * low) * mix(1.0, wave, p_swell) * (0.82 + 0.18 * band);
  // Layered sandstorm palette: warm main sand (c0), deeper low shadow troughs (c1), bright sunlit ridge bands (c2).
  float trough = clamp(0.12 + 0.56 * low * (1.0 - 0.5 * w1), 0.0, 0.72);
  float ridge = clamp(0.52 * w2 * (0.35 + 0.65 * (1.0 - low)), 0.0, 0.62);
  vec3 col = mix(c0, c1, trough);
  col = mix(col, c2, ridge);
  return vec4(col, clamp(density * p_strength, 0.0, 0.82));
}`,
});
