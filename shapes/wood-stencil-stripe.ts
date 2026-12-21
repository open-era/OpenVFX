import { defineShape } from '../core/define.ts';

// Three sawn boards. The fibres bend around a different knot on each board.
export const stencilTimber = defineShape({
  name: 'stencil-timber',
  about: 'Bevelled deck boards with offset ends, knots, growth lines and inset fasteners.',
  params: { grain: 8, seed: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float board = clamp(floor(uv.x / 0.62 + 0.5), -1.0, 1.0);
  float key = hash21(vec2(board + 3.0, p_seed * 7.0));
  vec2 q = vec2(uv.x - board * 0.62, uv.y + (key - 0.5) * 0.07);
  vec2 b = abs(q) - vec2(0.299, 0.66 + key * 0.045);
  float d = max(max(b.x, b.y), (b.x + b.y + 0.042) * 0.707);
  vec2 k = q - vec2((key - 0.5) * 0.33, (step(0.5,key) * 2.0 - 1.0) * (0.34 + 0.11 * key));
  float eye = length(k * vec2(1.0, 0.55));
  float bow = k.x * 0.09 / (0.045 + eye);
  float fibre = q.x - bow + 0.023 * sin(q.y * 5.0 + 13.0 * key);
  float cut = vnoise(vec2(13.0 * fibre, 2.7 * q.y + key * 10.0));
  float ring = sin(6.283 * (p_grain * fibre + 0.58 * cut + key));
  float streak = vnoise(vec2(57.0 * fibre, 5.0 * q.y + key));
  float tone = 0.22 + 0.24 * cut + 0.16 * key + 0.17 * streak;
  tone -= 0.22 * smoothstep(0.62, 1.0, ring);
  tone = mix(tone, 0.32 + 0.14 * sin(eye * 196.0), 1.0 - smoothstep(0.06, 0.1, eye));
  tone *= 0.48 + 0.52 * smoothstep(0.018, 0.04, eye);
  vec3 wood = mix(c0, c1, tone * 0.55) * (0.34 + tone * 0.62);
  float bevel = max(b.x - step(0.0, q.x), b.y - step(q.y, 0.0));
  wood = mix(wood, c1, 0.43 * fillw(-bevel - 0.026, 0.06));
  vec2 nail = vec2(q.x + sign(q.y) * 0.19, abs(q.y) - 0.56);
  wood = mix(wood, c0 * 0.25, fillw(length(nail) - 0.038, 0.07));
  wood = mix(wood, c2, fillw(length(nail - vec2(-0.005, 0.006)) - 0.022, 0.04));
  return vec4(inked(wood, d * 2.6), fillw(d, 0.18));
}`,
});

export const timberMask = defineShape({
  name: 'timber-mask',
  about: 'A masked paint pass with diagonal bridges, pinstripe cutouts and a wet advancing edge.',
  params: { head: 0, band: 0.17, lean: 0.14, wear: 0.4, trim: 0, seed: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y - p_lean * uv.x);
  float n = vnoise(uv * vec2(77.0, 39.0) + p_seed * 13.0);
  float pores = vnoise(uv * vec2(105.0, 17.0) - p_seed * 6.0);
  float front = p_head - q.x + 0.058 * (n - 0.5) + 0.06 * (pores - 0.5);
  float side = abs(q.y);
  float band = side - p_band;
  if (p_trim > 0.5) {
    band = abs(side - p_band - 0.062) - 0.023;
  }
  float bridge = 0.024 - abs(abs(q.x - 0.32 * q.y) - 0.59);
  float d = max(max(band, abs(q.x) - 0.85), max(bridge, -front));
  d += (n - 0.5) * (0.008 + 0.04 * p_wear);
  float seam = 0.012 - abs(abs(q.x) - 0.31);
  float edgeWear = smoothstep(0.45 * p_band, p_band, side);
  float dry = (0.22 + 0.09 * edgeWear) * p_wear - (0.62 * pores + 0.38 * n);
  d = max(max(d, seam), 0.38 * dry);
  float wet = (1.0 - smoothstep(0.01, 0.23, front)) * (0.5 + 0.5 * n);
  vec3 paint = mix(c0, c1, 0.12 + 0.27 * pores + 0.22 * p_wear * n);
  paint = mix(paint, c2, wet + 0.23 * smoothstep(0.78, 1.0, n));
  return vec4(inked(paint, d * 4.0), fillw(d, 0.065));
}`,
});
