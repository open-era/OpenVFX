import { defineShape } from '../core/define.ts';

// The plank coordinates stay in floor space, even under the swinging projection.
export const hoistDeck = defineShape({
  name: 'hoist-deck',
  about: 'Staggered lengths of sawn timber with eased edges, grain around the knots and paired fasteners.',
  params: { rows: 7, grain: 0.5, cut: 2, padding: 1.12 },
  glsl: `vec4 shape(vec2 coord) {
  vec2 uv = coord * p_padding;
  float row = (uv.y + 0.7) * p_rows / 1.4;
  float board = floor(row);
  float seed = hash21(vec2(board + 5.0, p_cut));
  float seam = abs(fract(row) - 0.5);
  float end = 0.958 - 0.054 * seed;
  float x = uv.x + 0.022 * sin(board * 4.2 + p_cut);
  float d = max(abs(x) - end, (seam - 0.482) * 1.4 / p_rows);
  d = max(d, abs(uv.y) - 0.691);
  float knot = x - (seed - 0.5) * 1.38;
  float y = fract(row) - 0.46;
  float r = length(vec2(knot * 3.8, y));
  float curl = y * (1.0 + 0.9 * exp(-6.0 * r)) + 0.035 * sin(9.0 * x + seed * 34.0);
  float grain = sin(38.0 * curl + 2.6 * sin(4.0 * x + seed * 8.0) + 1.1 * sin(12.0 * curl));
  float stripe = smoothstep(0.42, 0.98, grain) + 0.8 * (1.0 - smoothstep(0.10, 0.16, r));
  vec3 wood = mix(c0, c1, 0.13 + 0.71 * seed);
  wood = mix(wood, c2, 0.22 + 0.2 * cos(x * 3.6 + seed));
  float contrast = mix(0.46, 0.20, smoothstep(0.01, 0.045, PIXEL));
  wood *= (1.0 - p_grain * contrast * stripe) * (0.95 - 0.24 * x * x);
  float nail = length(vec2(abs(x) - end + 0.067, (abs(y) - 0.21) * 1.4 / p_rows));
  wood = mix(wood, c1 * 0.26, fillw(nail - 0.015, 0.025));
  wood = mix(wood, c2, 0.72 * smoothstep(0.34, 0.44, y));
  return vec4(inked(wood, d * 4.0), fillw(d, 0.09));
}`,
});

export const hoistShadow = defineShape({
  name: 'hoist-shadow',
  about: 'A suspended wagon and its spoked wheels projected across the grooves of a timber deck.',
  params: { rows: 7, swing: 0, lift: 0, cart: 1, wheel: 0.14, bed: 0.23, wheels: 0, softness: 0.02, tint: 0.1 },
  glsl: `float hoistBar(vec2 q, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(q - a - v * clamp(dot(q - a, v) / dot(v, v), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  float row = (uv.y + 0.7) * p_rows / 1.4;
  float edge = abs(fract(row) - 0.5);
  vec2 floorPoint = uv;
  floorPoint.x += 0.009 * smoothstep(0.35, 0.48, edge);
  vec2 pivot = vec2(0.0, 0.68);
  vec2 q = rot2(-p_swing) * (floorPoint - pivot);
  q.y += 0.68 - p_lift;
  q /= p_cart;
  float d;
  if (p_wheels < 0.5) {
    float side = abs(q.x) - (0.307 + 0.085 * q.y / p_bed);
    d = max(side, max(-q.y - 0.06, q.y - p_bed));
    float slit = max(abs(q.y - p_bed * 0.61) - 0.015, abs(abs(q.x) - 0.157) - 0.124);
    d = max(d, -slit);
    d = min(d, max(abs(q.x) - 0.417, abs(q.y - p_bed) - 0.025));
    d = min(d, max(abs(q.x) - 0.355, abs(q.y + 0.067) - 0.024));
    d = min(d, hoistBar(q, vec2(0.30, -0.065), vec2(0.554, 0.089)) - 0.018);
    d = min(d, hoistBar(q, vec2(0.536, 0.119), vec2(0.573, 0.058)) - 0.021);
    vec2 hook = vec2(0.0, (0.68 - p_lift) / p_cart);
    d = min(d, hoistBar(vec2(abs(q.x), q.y), vec2(0.319, p_bed), hook) - max(0.011, PIXEL * 0.52));
    d = min(d, length(q - hook) - 0.028);
  } else {
    vec2 hub = vec2(abs(q.x) - 0.219, q.y + 0.167);
    float radius = length(hub);
    vec2 spokes = rot2(p_swing * 1.7) * hub;
    float bars = min(abs(spokes.x), abs(spokes.y));
    if (PIXEL < 0.018) {
      bars = min(bars, abs(abs(spokes.x) - abs(spokes.y)) * 0.707);
    }
    d = abs(radius - p_wheel) - max(0.022, PIXEL * 0.51);
    d = min(d, max(radius - p_wheel, bars - max(0.011, PIXEL * 0.43)));
    d = min(d, radius - 0.039);
    d = min(d, max(abs(hub.x) - 0.022, abs(hub.y - 0.054) - 0.065));
  }
  d *= p_cart;
  float groove = smoothstep(0.455, 0.495, edge);
  vec3 shade = mix(c0, c1, 0.16 + 0.16 * sin(uv.x * 5.0 + floor(row))) * p_tint;
  shade = mix(shade, c2 * p_tint, 0.35 * smoothstep(-0.028, 0.008, d));
  float cover = fillw(d, 0.085);
  float penumbra = halo(max(0.0, d), p_softness) * 0.36 * EDGE;
  float gap = PIXEL > 0.0 ? step(0.485, edge) : groove;
  return vec4(inked(shade, d * 4.0), max(cover, penumbra) * (1.0 - gap));
}`,
});
