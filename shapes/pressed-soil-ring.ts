import { defineShape } from '../core/define.ts';

// The packed face and its shallow scrape share the same moving, chipped boundary.
export const soilPress = defineShape({
  name: 'soil-press',
  about: 'A compressed earthen lip with a bevel, radial splits and embedded gravel.',
  params: { opening: 0.52, band: 0.22, rough: 0.05, splits: 14, salt: 1, scrape: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(p_salt, 2.7);
  float r = length(uv);
  float coarse = vnoise(q * 6.0) - 0.5;
  float grain = vnoise(q * 29.0);
  float grit = vnoise(q * 67.0);
  float edge = p_rough * (coarse + 0.5 * (grain - 0.5) + 0.24 * (grit - 0.5));
  float outer = max(0.0, p_opening) + p_band;
  float innerD = p_opening - r - edge;
  float outerD = r - outer + edge;
  float d = max(innerD, outerD);
  float depth = clamp(-outerD / p_band, 0.0, 1.0);
  float a = atan(uv.y, uv.x + 0.00001);
  float turn = a * (p_splits / 6.2831853) + p_salt + coarse * 0.64 + 0.18 * grain;
  float crack = abs(fract(turn) - 0.5);
  float cut = 1.0 - smoothstep(0.012, 0.055, crack);
  float split = cut * smoothstep(0.18, 0.72, 1.0 - depth + coarse) * smoothstep(0.05, 0.19, r);
  if (p_scrape > 0.5) {
    float ridge = 0.045 + 0.128 * grain + 0.052 * coarse;
    float rim = max(-outerD - 0.05, outerD - ridge);
    float track = max(rim, (0.34 - grain - 0.22 * coarse) * 0.13 + min(outerD - 0.077, 0.0));
    vec3 soil = mix(c1, c0, 0.24 + 0.48 * grit);
    soil *= 0.47 + 0.28 * grain - 0.21 * cut;
    return vec4(inked(soil, track * 3.0), fillw(track, 0.1));
  }
  d += split * 0.042;
  float bevel = smoothstep(0.02, 0.25, depth) * (1.0 - smoothstep(0.66, 0.88, depth));
  float facing = dot(uv / max(r, 0.001), vec2(-0.6, 0.8));
  float fleck = smoothstep(0.63, 0.75, grain * 0.65 + grit * 0.35);
  vec3 clay = mix(c1, c0, 0.18 + 0.77 * bevel);
  float seal = 1.0 - smoothstep(-0.07, 0.07, p_opening);
  float plug = seal * (1.0 - smoothstep(0.49, 0.97, r / p_band));
  float lip = smoothstep(0.4, 0.57, depth) * (1.0 - smoothstep(0.65, 0.78, depth));
  clay = mix(clay, c0, plug * (0.62 + 0.32 * grain));
  clay = mix(clay, c2, clamp(lip * (0.75 - facing * 0.32) * (1.0 - seal) + fleck, 0.0, 1.0));
  float seam = abs(uv.x + 0.09 * coarse + uv.y * 0.28);
  clay *= 1.0 - plug * (1.0 - smoothstep(0.003, 0.017, seam)) * 0.65;
  clay *= (0.66 + 0.27 * grain + 0.18 * coarse + 0.14 * facing * (1.0 - 2.0 * depth)) * (1.0 - split * 0.85);
  return vec4(inked(clay, d * 2.3), fillw(d, 0.16));
}`,
});
