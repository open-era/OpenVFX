import { defineShape } from '../core/define.ts';

// The shoreline, sediment and wet glints all sample the same moving waterline.
export const mudBasin = defineShape({
  name: 'mud-basin',
  about: 'Four low spots overflow their banks, share a shoreline and empty into a central eddy.',
  params: { pass: 0, phase: 0, join: 0, spread: 1, rough: 0.06, grit: 7, suction: 0, turn: 0 },
  glsl: `float mudUnion(float a, float b, float k) {
  float m = max(0.0, k - abs(a - b));
  return min(a, b) - 0.25 * m * m / k;
}
vec4 shape(vec2 uv) {
  float j = p_join;
  float v = p_suction;
  vec2 key = vec2(p_phase, 3.1 * p_phase);
  float bank = p_rough * (1.0 - 0.67 * v);
  vec2 q = uv + bank * vec2(vnoise(uv * 4.1 + key) - 0.5, vnoise(uv * 5.3 - key) - 0.5);
  float gap = p_spread * (1.0 - 0.43 * j) * (1.0 - 0.66 * v);
  float k = 0.07 + 0.14 * j;
  float a = length((q - gap * vec2(-0.52, 0.12)) * vec2(0.91, 1.1)) - (0.24 + 0.19 * j);
  float b = length((q - gap * vec2(0.51, -0.08)) * vec2(0.98, 1.12)) - (0.22 + 0.24 * j);
  float c = length(q - gap * vec2(0.15, 0.56)) - (0.15 + 0.20 * j);
  float e = length((q - gap * vec2(-0.16, -0.51)) * vec2(0.89, 1.04)) - (0.19 + 0.22 * j);
  float d = mudUnion(mudUnion(a, b, k), mudUnion(c, e, k), k);
  d += bank * 0.54 * (vnoise(uv * 12.0 + key) - 0.5);
  float r = length(uv);
  float angle = p_turn + 6.5 * r * v;
  vec2 flow = vec2(uv.x * cos(angle) - uv.y * sin(angle), uv.y * cos(angle) + uv.x * sin(angle));
  if (p_pass < 0.5) {
    float clouds = vnoise(3.6 * flow + key) * 0.65 + 0.35 * vnoise(9.0 * flow - key);
    float shelf = smoothstep(-0.19, -0.075, d + 0.12 * (clouds - 0.5));
    vec3 deep = mix(c1, c0, smoothstep(0.22, 0.78, clouds)) * 0.58;
    vec3 water = mix(deep, mix(c0, c2, 0.38) * 0.82, shelf);
    water = mix(water, c1 * 0.42, smoothstep(-0.048, -0.03, d));
    water *= 1.0 - v * 0.88 * (1.0 - smoothstep(0.095, 0.22, r));
    return vec4(inked(water, d), fillw(d, 0.28));
  }
  if (p_pass < 1.5) {
    vec2 grid = flow * p_grit + key + 0.42 * sin(flow.yx * 8.0 + key);
    vec2 cell = floor(grid);
    float h = hash21(cell);
    vec2 local = fract(grid) - 0.23 - 0.54 * vec2(h, hash21(cell + 5.4));
    float grain = (length(local * vec2(0.9, 1.18)) - 0.055 - 0.14 * h) / p_grit;
    vec3 silt = mix(c1 * 0.28, mix(c0, c2, 0.52) * 0.85, step(0.76, h));
    return vec4(silt, fillw(max(grain, d + 0.062), 0.045));
  }
  float ridge = abs(d + 0.074) - 0.016;
  float sky = vnoise(uv * vec2(3.3, 8.6) + key);
  float glint = max(ridge, (0.56 - sky) * 0.25);
  float spiral = abs(flow.y) - 0.032 * v;
  spiral = max(spiral, max(0.075 - r, r - 0.42 * v));
  float shine = min(glint, max(spiral, d + 0.08));
  return vec4(mix(c0, c1, smoothstep(0.54, 0.83, sky)), fillw(shine, 0.055));
}`,
});
