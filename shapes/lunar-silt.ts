import { defineShape } from '../core/define.ts';

/** A compressed front leaves a longer, broken wake on its outside. */
export const lunarSilt = defineShape({
  name: 'lunar-silt',
  about: 'Uneven banks of fine powder trailing the inward edge of a lunar ring.',
  params: { radius: 0.65, spread: 0.16, phase: 0, drift: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 ray = uv / max(r, 0.001);
  float h = (r - p_radius) / max(p_spread, 0.001);
  vec2 q = ray * 4.5 + vec2(p_phase, -p_phase);
  float bank = vnoise(q + ray * (h * 0.64 + p_drift));
  float grit = vnoise(q * 5.0 + ray * (h * 3.1 + p_drift * 1.8));
  float dust = 0.72 * bank + 0.28 * grit;
  float ridge = abs(h - 0.24 - 0.34 * (bank - 0.5));
  float d = (ridge - (dust - 0.33) * 1.42) * p_spread;
  float cover = fillw(d, p_spread * 0.52);
  vec3 col = mix(c0, c1, smoothstep(0.32, 0.78, dust));
  col = mix(col, c2, 1.0 - smoothstep(0.04, 0.42, abs(h)));
  float veil = halo(max(0.0, d), p_spread * 0.46) * dust;
  float wane = 1.0 - smoothstep(0.78, 1.28, h);
  return vec4(col, mix(cover, (0.46 * cover + 0.45 * veil) * wane, EDGE) * (1.0 - smoothstep(1.14, 1.29, h)));
}`,
});
