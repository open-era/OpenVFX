import { defineShape } from '../core/define.ts';

/** A damp, irregular patch of bare soil under the grass, with wet sheen pools that shift slowly. */
export const wetSoil = defineShape({
  name: 'wet-soil',
  about: 'An irregular patch of wet soil with a dark damp margin and shimmering puddle glints.',
  params: { gloss: 0.85, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float seed = p_seed;
  float lump = 0.1 * (vnoise(vec2(uv.x * 2.6 + seed, uv.y * 2.6 - 1.7)) - 0.5)
    + 0.045 * (vnoise(vec2(uv.x * 6.3 - seed, uv.y * 6.3 + 3.4)) - 0.5);
  float d = length(uv * vec2(0.97, 1.04)) - (0.8 + lump);
  float pool = vnoise(vec2(uv.x * 3.1 - seed * 0.6, uv.y * 3.7 + seed * 0.4));
  float grit = vnoise(vec2(uv.x * 12.0 + seed, uv.y * 12.0 - seed));
  float shade = clamp(0.2 + 0.52 * pool + 0.22 * (grit - 0.5) - 0.34 * max(d, 0.0), 0.0, 1.0);
  vec3 soil = mix(c1, c0, 0.28 * shade);
  float rim = fillw(abs(d + 0.055) - 0.04, 0.14);
  soil = mix(soil, c2, 0.2 * rim * p_gloss);
  vec2 drift = vec2(0.035 * sin(T * 0.9 + seed * 2.0), 0.018 * cos(T * 0.7 + seed));
  vec2 a = rot2(0.42 + seed * 0.15) * (uv - vec2(-0.22, 0.08) - drift);
  vec2 b = rot2(-0.55) * (uv - vec2(0.26, -0.06) + drift * 0.7);
  vec2 g = rot2(0.18) * (uv - vec2(0.03, 0.14) - drift * 0.5);
  float s1 = length(a * vec2(1.0, 3.6)) - 0.2;
  float s2 = length(b * vec2(1.0, 4.4)) - 0.125;
  float s3 = length(g * vec2(1.0, 3.0)) - 0.07;
  float sheen = max(fillw(s1, 0.35), max(fillw(s2, 0.3), fillw(s3, 0.24) * 0.85)) * p_gloss;
  soil = mix(soil, c2, 0.82 * sheen);
  return vec4(soil, fill(d));
}`,
});
