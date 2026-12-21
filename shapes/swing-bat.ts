import { defineShape } from '../core/define.ts';

/** A round-ended barrel, taped grip and flared knob, in a shallow horizontal box. */
export const swingBat = defineShape({
  name: 'swing-bat',
  about: 'A baseball bat with a rounded cap, a lacquer highlight and diagonal grip tape.',
  params: { shoulder: 0.15, sheen: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y * 0.23;
  float r = mix(0.055, 0.143, smoothstep(-0.34, p_shoulder + 0.29, x));
  float shaft = abs(y) - r;
  float cap = length(vec2(max(x - 0.842, 0.0), max(abs(y) - 0.062, 0.0))) - 0.081;
  float body = max(max(shaft, cap), -0.86 - x);
  float knob = length(max(abs(vec2(x + 0.862, y)) - vec2(0.019, 0.057), 0.0)) - 0.029;
  float d = min(body, knob);
  float side = y / r;
  float band = 1.0 - smoothstep(0.033, 0.044, abs(x - 0.49));
  float stripe = 1.0 - smoothstep(0.010, 0.018, abs(x - 0.578));
  vec3 paint = mix(c1, c0, smoothstep(-0.86, -0.28, side));
  paint = mix(paint, c2, max(band, stripe));
  float shine = (1.0 - smoothstep(0.07, 0.25, abs(side - 0.46))) * smoothstep(-0.39, 0.32, x);
  paint = mix(paint, c2, p_sheen * shine * (1.0 - smoothstep(0.78, 0.87, x)));
  float wrap = smoothstep(0.32, 0.66, cos((x + 0.35 * y) * 79.0));
  if (x < -0.45) paint = mix(c1, c2, 0.15 + 0.7 * wrap);
  if (x < -0.816 || abs(x + 0.436) < 0.025) paint = c2;
  return vec4(inked(paint, d * 2.8), fillw(d, 0.13));
}`,
});
