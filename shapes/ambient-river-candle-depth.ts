import { defineShape } from '../core/define.ts';

// The wick flame framed on its own centre so an upright fire volume sits over the waterline. Its uv is mapped
// back into the waterline-centred frame of the candle's flame drawing, so the 2D projection is the same flame.
// Colour slots follow the fire law's heat order: c0 hottest heart (core), c1 body (accent), c2 cooler tip (primary).
export const riverCandleFlame = defineShape({
  name: 'river-candle-flame',
  about: 'The candle wick flame, framed on its flame centre for an upright volume box above the waterline.',
  params: { base: 0.45, length: 0.43, lean: 0, width: 0.12, sx: 0.24, sy: 0.42, gy: 0.67 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 o = vec2(uv.x * p_sx, uv.y * p_sy + p_gy);
  float t = (o.y - p_base) / p_length;
  float s = clamp(t, 0.0, 1.0);
  float x = o.x + 0.011 - p_lean * s * (1.6 * s - 0.6);
  float r = p_width * 2.05 * sqrt(s) * (1.0 - s) * (1.32 - 0.41 * s);
  float d = max(abs(x) - r, max(-t, t - 1.0) * p_length);
  float heart = length(vec2((x + 0.12 * r) / (0.51 * p_width), (t - 0.285) / 0.26)) - 1.0;
  vec3 hot = mix(c1, c2, smoothstep(0.1, 1.0, s));
  hot = mix(hot, c0, fillw(heart * p_width, 0.085));
  float aura = halo(length(vec2(o.x, o.y - p_base - 0.35 * p_length)), p_width * 3.8);
  float edge = smoothstep(0.0, 0.14, 1.0 - max(abs(uv.x), abs(uv.y)));
  return vec4(inked(hot, d * 2.5), max(fillw(d, 0.12), 0.44 * EDGE * aura * edge));
}`,
});
