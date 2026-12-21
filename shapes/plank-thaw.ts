import { defineShape } from '../core/define.ts';

// Each board has its own end cuts, knot and growth rings. Bend the fibres around
// the knot rather than drawing the knot over an uninterrupted stripe pattern.
export const thawBoards = defineShape({
  name: 'thaw-boards',
  about: 'A short run of sawn timber with knots, end checks and staggered bevels.',
  params: { seed: 1, boards: 4, grain: 5 },
  glsl: `vec4 shape(vec2 uv) {
  float y = (uv.y / 1.8 + 0.5) * p_boards;
  float row = floor(y);
  float v = fract(y) - 0.5;
  float h = hash21(vec2(row + 7.0, p_seed));
  float end = 0.86 + 0.095 * hash21(vec2(row + 1.0, sign(uv.x) + p_seed));
  float x = uv.x;
  float edge = abs(x) - end + 0.009 * sin(47.0 * v + h * 8.0);
  float seam = (abs(v) - 0.49) * 1.8 / p_boards;
  float d = max(max(edge, seam), abs(uv.y) - 0.899);
  vec2 k = vec2((x - (h - 0.5) * 1.23) * 2.6, v + 0.12 * sin(h * 28.0));
  float knot = length(k);
  float fibre = v + 0.036 * sin(6.0 * x + h * 35.0 + v * 3.0)
              - 0.29 * k.y / (0.24 + 3.0 * knot * knot);
  float phase = (fibre * p_grain + h * 7.0) * 6.283 + 0.55 * sin(x * 8.0 + v * 13.0);
  float lines = smoothstep(0.48, 0.93, sin(phase)) * (0.55 + 0.45 * sin(5.0*x + v*20.0));
  float eye = 1.0 - smoothstep(0.08, 0.115, knot);
  float rings = (1.0 - smoothstep(0.12, 0.32, knot)) * smoothstep(0.2, 0.8, cos(knot * 60.0));
  float check = (1.0 - smoothstep(0.0, 0.018, abs(v - 0.17 * sin(h * 25.0) + 0.02 * sin(x * 36.0))))
              * smoothstep(end - 0.27, end - 0.025, abs(x));
  vec3 wood = mix(c0, c1, 0.12 + h * 0.23 + 0.09 * sin(phase * 0.49));
  wood *= (0.75 + 0.13 * v) * (1.0 - 0.39 * lines - 0.34 * max(eye, rings) - 0.46 * check);
  wood = mix(wood, c2, 0.24 * smoothstep(0.4, 0.48, v));
  wood *= 1.0 - 0.54 * smoothstep(0.39, 0.49, -v);
  return vec4(inked(wood, d * 3.4), fillw(d, 0.16));
}`,
});

// Both passes sample the same bank heights. The shallow film follows the old
// shoreline while the smaller snow islands retreat towards their high points.
export const plankSnow = defineShape({
  name: 'plank-snow',
  about: 'Scalloped snow islands and their meltwater with a moving meniscus.',
  params: { seed: 1, coverage: 1, roughness: 1, melt: 0, water: 0, spread: 0.07, dry: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(p_seed, 1.37 * p_seed);
  float r = vnoise(q * 8.0) - 0.5;
  float grit = vnoise(q * 29.0) - 0.5;
  vec2 drift = vec2(r, vnoise(q * 5.0) - 0.5) * 0.12;
  vec2 p = uv + drift * p_roughness;
  float a = length((p - vec2(-0.38, 0.34)) * vec2(0.84, 1.07)) - 0.32 * p_coverage;
  float b = length((p - vec2(0.37, -0.28)) * vec2(0.91, 1.16)) - 0.35 * p_coverage;
  float c = length((p - vec2(0.38, 0.49)) * vec2(0.81, 1.24)) - 0.193 * p_coverage;
  float e = length((p - vec2(-0.45, -0.46)) * vec2(1.05, 1.08)) - 0.205 * p_coverage;
  float f = length((p - vec2(-0.08, -0.12)) * vec2(1.12, 0.86)) - 0.127 * p_coverage;
  float base = min(min(a, b), min(c, min(e, f)));
  float textureHeight = p_roughness * (0.14 * r + 0.065 * grit);
  float border = max(abs(uv.x) - 0.824, abs(uv.y) - 0.84) + 0.054 * r + 0.024 * grit;
  if (p_water > 0.5) {
    float wet = max(border, base + textureHeight * 0.53 - p_spread + p_dry);
    float lip = smoothstep(-0.046, -0.022, wet) * (1.0 - smoothstep(-0.019, -0.003, wet));
    float streak = smoothstep(0.68, 0.85, vnoise(q * vec2(8.0, 34.0) + vec2(0.0, U + r * 0.56)))
                 * smoothstep(-0.25, 0.08, grit + r);
    vec3 film = mix(c1, c0, 0.63 + 0.38 * r + 0.16 * streak) * (0.54 + 0.28 * r);
    film = mix(film, c2, min(1.0, lip * smoothstep(-0.24, 0.13, r) + 0.65 * streak));
    return vec4(inked(film, wet * 3.8), fillw(wet, 0.17));
  }
  float snow = max(border, base + textureHeight + p_melt * (0.52 + 0.17 * r));
  float bank = smoothstep(-0.09, -0.012, snow + 0.04 * grit);
  vec3 cap = mix(c0, c1, 0.13 + 0.21 * r + 0.09 * grit);
  cap = mix(cap, c2, 0.69 * bank);
  cap = mix(cap, c0, smoothstep(0.27, 0.46, grit));
  return vec4(inked(cap, snow * 4.2), fillw(snow, 0.19));
}`,
});
