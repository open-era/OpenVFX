import { defineShape } from '../core/define.ts';

// The same circle of confusion softens the sky, the skyline and its reflection.
// On flat palettes, use nested contours of colour rather than translucent paint.
export const horizonSun = defineShape({
  name: 'horizon-sun', about: 'A low disc seen through an adjustable veil of defocus.',
  params: { blur: 0.1, sun: 0.2, center: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv - vec2(p_center, p_sun * 0.38));
  float d = max(r - p_sun, -uv.y);
  float b = p_blur + 0.001;
  float inner = smoothstep(-b, b, d);
  float a = mix(fillw(d, 0.18), 1.0 - inner, smoothstep(0.0, 0.03, b));
  vec3 col = mix(c0, c1, smoothstep(0.0, 1.1, uv.y / p_sun));
  if (EDGE < 0.2) {
    a = fillw(d - b * 0.52, 0.2);
    col = mix(col, c2, 0.65 * step(-b * 0.48, d));
  } else {
    a = max(a, 0.32 * halo(max(d, 0.0), b + 0.04));
  }
  return vec4(col, a);
}`,
});

export const horizonRidges = defineShape({
  name: 'horizon-ridges', about: 'Broken coastal ridges resolving from two smooth banks of haze.',
  params: { blur: 0.1, rise: 0.27, phase: 0, center: 0, layer: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float h = abs(x - p_center);
  float side = sign(x - p_center);
  float t = h + 0.055 * side;
  float sharp = 1.0 - smoothstep(0.0, 0.13, p_blur);
  float profile = max(0.0, 0.84 - abs(t - 0.49) * 2.7);
  profile = max(profile, 0.62 - abs(t - 0.73) * 3.0);
  profile = max(profile, 0.43 - abs(t - 0.29) * 2.4);
  float bank = smoothstep(0.05, 0.53, t) * (0.68 + 0.12 * side) * (1.0 - smoothstep(0.54, 0.95, t));
  float peaks = vnoise(vec2(19.0 * x, p_phase)) - 0.5;
  float rock = vnoise(vec2(56.0 * x, p_phase)) - 0.5;
  float envelope = 1.0 - smoothstep(0.73, 0.915, abs(x));
  float back = p_rise * envelope * max(0.0, mix(bank, profile + peaks * 0.37 + rock * 0.16, sharp));
  float front = p_rise * envelope * max(0.0, 0.52 - abs(t - 0.63) * 1.29 + sharp * (0.1 * rock - 0.26 * peaks));
  float ridge = p_layer > 1.5 ? front : p_layer > 0.5 ? back : max(front, back);
  float d = max(uv.y - ridge, max(-uv.y, abs(x) - 0.9));
  float b = p_blur + 0.001;
  float a = fillw(d, 0.12);
  if (EDGE > 0.2) a = mix(a, 1.0 - smoothstep(-b, b, d), smoothstep(0.0, 0.03, b));
  float face = p_layer > 1.5 ? 1.0 : p_layer > 0.5 ? 0.0 : smoothstep(-b, b, front - uv.y);
  vec3 col = mix(c0, c1, face);
  float lip = (1.0 - smoothstep(0.0, 0.024, ridge - uv.y)) * sharp * (1.0 - face);
  return vec4(mix(col, c2, lip * 0.68), a);
}`,
});

export const seaGlitter = defineShape({
  name: 'sea-glitter', about: 'A broken path of reflected light with longer gaps toward the viewer.',
  params: { blur: 0.1, center: 0, rows: 7, phase: 0, depth: 0.34 },
  glsl: `vec4 shape(vec2 uv) {
  float y = max(0.0, -uv.y - 0.018) / p_depth;
  float row = (sqrt(y + 0.16) - 0.4) * p_rows / 0.677;
  float i = floor(row);
  float n = hash21(vec2(i, p_phase));
  float x = uv.x - p_center + (n - 0.5) * 0.13;
  float halfLength = (0.32 - 0.23 * min(y, 1.0)) * (0.65 + n * 0.55);
  float dist = abs(fract(row) - 0.5) - 0.26;
  float cut = hash21(vec2(p_phase, i + 3.7));
  float gap = 0.014 + 0.021 * n - abs(x - (cut - 0.5) * halfLength * 1.5);
  float shard = max(abs(x) - halfLength, gap);
  float ripple = abs(x - (0.37 + 0.24 * n) * sign(n - 0.5)) - 0.05 - n * 0.09;
  float strip = min(max(shard, dist * p_depth * 1.6 / p_rows),
                    max(ripple, (abs(fract(row) - 0.41) - 0.14) * p_depth * 1.6 / p_rows + y * 0.013));
  float d = max(strip, max(uv.y + 0.02, -uv.y - p_depth - 0.012));
  float a = fillw(d, 0.047);
  float soft = smoothstep(0.0, 0.11, p_blur);
  float smear = length(vec2((uv.x - p_center) * 0.8, uv.y + p_depth * 0.34));
  if (EDGE > 0.2) a = mix(a, 0.46 * halo(smear, p_depth * 0.65), soft);
  else a = fillw(d - soft * 0.011, 0.05);
  vec3 col = mix(c0, c1, smoothstep(0.01, 0.19, abs(x)));
  return vec4(mix(col, c2, smoothstep(0.45, 1.2, y)), a);
}`,
});

export const focusSeam = defineShape({
  name: 'focus-seam', about: 'A horizontal band of scattered light pulling tight to a hairline.',
  params: { blur: 0.1, center: 0, gleam: 0, weight: 0.018 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float taper = max(0.0, 1.0 - x * x * 1.16);
  float thick = p_weight + p_blur * 0.63;
  float d = max(abs(uv.y) - thick * taper, x - 0.925);
  float a = fillw(d, 0.075);
  float b = p_blur * 0.91 + 0.002;
  if (EDGE > 0.2) {
    a = mix(a, 0.66 * (1.0 - smoothstep(-b, b, d)), smoothstep(0.0, 0.055, b));
    a = max(a, 0.42 * halo(max(d, 0.0), 0.035 + b)) * smoothstep(0.0, 0.21, taper);
  }
  float ray = abs(uv.x - p_center);
  float spark = 1.0 - smoothstep(0.0, 0.14 + 0.61 * p_gleam, ray);
  vec3 col = mix(c0, c1, spark);
  return vec4(mix(col, c2, smoothstep(0.35, 0.94, x)), a);
}`,
});
