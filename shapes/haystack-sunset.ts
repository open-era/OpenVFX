import { defineShape } from '../core/define.ts';

export const harvestSun = defineShape({
  name: 'harvest-sun',
  about: 'A low sun cut by the horizon and a pair of thin, wind-stretched clouds.',
  params: { sink: 0, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = uv - vec2(0.0, 0.2 - p_sink * 0.5);
  float r = length(v);
  float d = max(r - 0.62, -uv.y - 0.36);
  float stripe = abs(uv.y - 0.17 + 0.018 * uv.x) - 0.024 * (0.78 - uv.x - p_drift);
  float low = abs(uv.y + 0.12) - 0.043 * (0.85 + uv.x + p_drift);
  d = max(d, -min(stripe, low));
  float a = fillw(d, 0.23);
  vec3 paint = mix(c0, c1, smoothstep(-0.35, 0.48, uv.y));
  float air = EDGE * 0.56 * halo(max(0.0, r - 0.55), 0.38) * smoothstep(-0.39,-0.34,uv.y);
  return vec4(mix(c2, inked(paint, d * 2.5), a), max(a, air));
}`,
});

export const hayrick = defineShape({
  name: 'hayrick',
  about: 'Layered thatch with a rounded crown, flared foot and a moving edge of sunlight.',
  params: { count: 3, warmth: 0.5, sun: 0.5, reach: 2, grain: 0, straw: 16 },
  glsl: `vec4 shape(vec2 uv) {
  float across = (uv.x + 1.0) * 0.5 * p_count;
  float cell = floor(across);
  float seed = hash21(vec2(cell, p_grain));
  float bend = hash21(vec2(p_grain, cell + 0.5)) - 0.5;
  float side = clamp((p_sun - ((cell + 0.5) * 2.0 / p_count - 1.0) * p_reach) * 1.2, -1.0, 1.0);
  float y = (uv.y + 0.77) * (1.0 + 0.18 * seed) - 0.77;
  float h = clamp((y + 0.77) / 1.57, 0.0, 1.0);
  float x = (fract(across) * 2.0 - 1.0) * (1.1 + 0.2 * bend) - 0.25 * bend * h * h;
  float spread = 0.83 - 0.24 * h - 0.18 * h * h;
  float strand = x / spread + 0.046 * sin(h * 7.0 + p_grain + x * 3.0);
  float tuft = strand * p_straw;
  float fibre = vnoise(vec2(tuft, h * 4.0 + p_grain + 8.0 * seed));
  float height = y + 0.042 * (fibre - 0.5);
  float profile = length(vec2(x / spread, max(0.0, height - 0.12) / 0.68)) - 1.0;
  float base = -height - 0.77 + 0.16 * x * x + 0.095 * (fibre - 0.5);
  float d = max(base, profile * 0.56 + 0.055 * (fibre - 0.5));
  float course = fract(2.85 * h + 0.18 * x * x + 0.19 * fibre);
  float blades = smoothstep(0.48, 0.92, fibre) * (0.5 + 0.5 * sin(6.28 * tuft));
  float facing = side * x / spread + 0.85 * h + 0.23 * fibre;
  float sun = smoothstep(1.02, 2.12, facing + 1.66 * p_warmth + 0.22 * (fibre - 0.5));
  float sheen = smoothstep(0.42, 1.12, facing) * p_warmth;
  vec3 straw = mix(c1 * 0.39, c0, 0.16 + 0.62 * sun + 0.1 * h + 0.11 * p_warmth);
  straw = mix(straw, c2, clamp(0.63 * sheen + 0.34 * blades * sun + 0.14 * sun * course, 0.0, 1.0));
  straw *= 0.68 + 0.24 * fibre + 0.21 * smoothstep(0.0, 0.32, course) + 0.18 * blades;
  return vec4(inked(straw, d * 1.45), fillw(d, 0.22));
}`,
});

export const stubble = defineShape({
  name: 'harvest-stubble',
  about: 'Broken furrows of cut stems with tapered shadows cast away from the sun.',
  params: { count: 4, length: 0.5, light: 0.5, side: 0.4, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * p_count;
  float z = uv.y;
  float furrow = vnoise(vec2(x * 1.6 + p_grain, z * 14.0));
  float border = abs(z) - 0.79 + 0.19 * (1.0 - furrow) + 0.38 * pow(abs(uv.x), 6.0);
  float d = max(border, abs(uv.x) - 0.97 + 0.06 * furrow);
  float dx = x - (p_side - uv.x) * z * p_length * 0.85;
  float offset = mod(dx + p_count, 2.0) - 1.0;
  float shade = length(vec2(offset / (0.64 + z * 0.24), (z + 0.28 * p_length) / (0.23 + p_length * 0.39))) - 1.0;
  vec3 field = mix(c1, c0, p_light * (0.48 + 0.52 * furrow));
  field = mix(field, c2, smoothstep(0.42, 0.92, furrow) * p_light);
  field *= 0.76 - 0.48 * fillw(shade, 0.3);
  return vec4(inked(field, d * 2.8), fillw(d, 0.12));
}`,
});
