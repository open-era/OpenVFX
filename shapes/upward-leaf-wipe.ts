import { defineShape } from '../core/define.ts';

export const leafSprig = defineShape({
  name: 'upward-leaf-sprig',
  about: 'Paired curved leaf blades on a bent stem, with an optional coat cut at a shared height.',
  params: { pairs: 3, span: 0.79, fullness: 1, bend: 0.07, phase: 0, front: -1, band: 0.17, arch: 0.12, coat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x -= p_bend * sin(3.6 * q.y + p_phase);
  float side = q.x < 0.0 ? -1.0 : 1.0;
  float d = length(vec2(q.x, q.y - clamp(q.y, -0.90, 0.42))) - max(0.031 - 0.011 * q.y, 0.58 * PIXEL);
  float shade = 0.45 + 0.22 * side;
  float vein = 0.0;
  float gleam = 0.0;
  // Work in the frame of each blade. Its spine bows away from the straight base-to-tip chord.
  for (int i = 0; i < 5; ++i) {
    float row = min(float(i), p_pairs);
    bool crown = row == p_pairs;
    float f = row / max(p_pairs - 1.0, 1.0);
    float twist = sin(p_phase + 3.9 * row + 1.6 * side);
    float spread = p_pairs < 2.5 ? 0.69 : 0.975;
    float root = crown ? 0.33 : -0.2575 + spread * (f - 0.5) + 0.041 * side;
    vec2 axis = crown ? vec2(0.0, 0.58) : vec2(p_span * (1.0 - 0.21 * f + 0.042 * twist), 0.27 + 0.15 * f + 0.033 * twist);
    vec2 v = vec2(crown ? q.x : abs(q.x), q.y - root);
    float len = length(axis);
    float a = dot(v, axis) / (len * len);
    float t = clamp(a, 0.0, 1.0);
    float arc = 4.0 * t * (1.0 - t);
    float b = dot(v, vec2(-axis.y, axis.x)) / len - arc * (crown ? 0.015 : 0.052 + 0.025 * twist);
    float w = p_fullness * (crown ? 0.152 : (0.272 - 0.035 * p_pairs) * (1.0 - 0.14 * f));
    float edge = w * arc * (1.16 - 0.36 * t) * (1.0 + 0.026 * sin(42.0 * t));
    float blade = max(abs(b) - edge, max(-a, a - 1.0) * len);
    if (blade < d) {
      d = blade;
      shade = 0.16 + 0.13 * t + 0.105 * sin(4.0 * row + p_phase) + 0.44 * smoothstep(-0.01, 0.01, b);
      float ribs = abs(fract(4.3 * t - 1.9 * abs(b) + 0.2) - 0.5);
      float mid = fillw(abs(b) - 0.013 * (1.0 - 0.78 * t), 0.08);
      vein = max(mid, 0.62 * fillw(ribs - 0.035, 0.12) * smoothstep(0.0, 0.055, edge - abs(b)));
      gleam = smoothstep(-0.05, 0.57, b / max(0.001, edge)) * (0.7 + 0.3 * arc);
    }
  }
  float depth = p_front - uv.y - p_arch * uv.x * uv.x;
  float wash = p_coat * (1.0 - smoothstep(0.0, p_band, depth));
  vec3 body = c0 * (0.59 + 0.48 * shade);
  float tint = mix(0.4 * gleam, 0.86, vein);
  body = mix(body, c1, mix(tint, 0.94, wash));
  body = mix(body, c2, 0.36 * vein * shade + 0.45 * wash * wash);
  float cover = p_coat > 0.5 ? fillw(-depth, 0.14) : 1.0;
  return vec4(inked(body, d * 3.7), fillw(d, 0.18) * cover);
}`,
});

export const leafCrest = defineShape({
  name: 'upward-leaf-crest',
  about: 'A curved hairline with little four-point reflections along the dye front.',
  params: { front: 0, arch: 0.12, span: 0.79, phase: 0, glint: 0.063 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y + p_arch * uv.x * uv.x - p_front;
  float gain = smoothstep(-0.95, -0.68, p_front) * (1.0 - smoothstep(0.71, 0.95, p_front));
  float reach = p_span * (1.01 - 0.66 * smoothstep(0.13, 0.89, p_front)) * max(gain, 0.02);
  float d = abs(y) - max(0.014, PIXEL * 0.56) * (1.0 - smoothstep(0.48, 1.0, abs(uv.x) / reach));
  float line = fillw(max(d, abs(uv.x) - reach), 0.06);
  float x = uv.x / reach * 3.0;
  float cell = floor(x + 0.5);
  float wave = sin(2.7 * cell + p_phase + 6.0 * p_front);
  vec2 v = abs(vec2((x - cell - 0.13 * wave) * reach / 3.0, y - wave * 0.042));
  float star = fillw((v.x + 0.75 * v.y + 3.0 * sqrt(v.x * v.y)) - p_glint * (0.75 + 0.25 * wave), 0.09);
  star *= (1.0 - step(3.5, abs(cell))) * gain;
  return vec4(mix(c0, c1, star), max(line * step(0.02, gain), star));
}`,
});
