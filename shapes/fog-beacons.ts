import { defineShape } from '../core/define.ts';

// The two noise samples meet one travel length apart. Crossfade them in the
// moving frame so the bank can keep sliding in one direction across the seam.
export const creepingBank = defineShape({
  name: 'creeping-bank',
  about: 'Low, wind-combed mist with rolling crests and long gaps between the folds.',
  params: { phase: 0, travel: 3, grain: 1, density: 0.7, drift: 0 },
  glsl: `float bankNoise(vec2 q) {
  vec2 stepX = vec2(p_travel, 0.0);
  vec2 a = q - stepX * p_drift;
  return mix(fbm(a), fbm(a + stepX), smoothstep(0.0, 1.0, p_drift));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * 4.6 * p_grain, uv.y * 1.85) + vec2(p_phase, PLAY * 8.0);
  float swell = bankNoise(q);
  q.y += swell * 0.7;
  float folds = bankNoise(q * vec2(1.0, 2.8) + vec2(3.6, 1.7));
  float strand = bankNoise(q * vec2(1.0, 5.6) + vec2(0.2, 6.3));
  float ridge = 0.62 * swell + 0.28 * folds + 0.10 * strand;
  float y = uv.y - 0.34 * (swell - 0.5);
  float bank = 1.0 - uv.x * uv.x - y * y * 1.3;
  float d = 0.46 - ridge + 0.32 * (0.57 - bank) + 0.38 * (0.68 - p_density)
    + 0.17 * (0.5 - folds) + 0.10 * (0.5 - strand);
  float w = smoothstep(0.0, 0.18, bank);
  float a = smoothstep(-0.25, 0.32, -d) * w * p_density;
  float edge = (d + 0.026) * 1.8;
  vec3 col = mix(c2, c1, smoothstep(0.28, 0.71, ridge + y * 0.12));
  col = mix(col, c0, smoothstep(0.50, 0.76, folds + y * 0.13) * 0.62);
  if (EDGE <= 0.2) {
    float rim = max(edge - 0.024, 0.055 - bank);
    col = mix(mix(c2, c0, 0.42), mix(c1, c0, 0.38), step(0.52, ridge + y * 0.12));
    col = mix(col, c0, 0.68 * step(0.64, folds + y * 0.13));
    return vec4(col, fillw(rim, 0.3));
  }
  return vec4(col, a);
}`,
});

export const beaconLens = defineShape({
  name: 'fog-beacon-lens',
  about: 'A red warning lens with a central glint that opens as the lamp brightens.',
  params: { power: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.52;
  float glint = 1.0 - smoothstep(0.03, 0.11 + 0.22 * p_power, r);
  vec3 col = mix(c0, c1, glint * (0.16 + 0.84 * p_power));
  return vec4(inked(col, d), fillw(d, 0.36));
}`,
});

export const beaconScatter = defineShape({
  name: 'beacon-scatter',
  about: 'A small warning light scattered into a halo and a thin horizontal flare by damp air.',
  params: { power: 1, streak: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float beam = length(vec2(uv.x / p_streak, uv.y * 10.0));
  float spread = 0.28 + 0.66 * p_power;
  float haze = pow(max(0.0, 1.0 - r / spread), 2.35);
  float line = pow(max(0.0, 1.0 - beam), 2.0) * p_power;
  float a = max(haze, line) * (0.42 + 0.58 * p_power);
  if (EDGE <= 0.2) {
    float d = min(r - spread * 0.35, beam - 0.76 * p_power);
    return vec4(mix(c0, c1, 0.36 * step(r, spread * 0.24)), fillw(d, 0.14));
  }
  return vec4(mix(c0, c1, 0.32 * line), a);
}`,
});
