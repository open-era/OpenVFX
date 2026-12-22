// Shapes for a stop-and-go traffic queue: the painted crossing on the road, the soft contact shadow
// under each car on the tarmac, and one glowing brake lamp.
import { defineShape } from '../core/define.ts';

/** Painted road marks lying on the ground: a stop line and zebra bars across the lane. */
export const roadCrossing = defineShape({
  name: 'road-crossing',
  about: 'A stop line and zebra bars painted on the road in the lane across a crossing.',
  params: {
    cx: 0.87, hx: 0.55, ha: 0.52,
    stopX: 0.445, lineHalf: 0.032,
    bar0: 0.62, bar1: 1.30, lane: 0.44, stripes: 6,
  },
  glsl: `vec4 shape(vec2 uv) {
  float x = p_cx + uv.x * p_hx;
  float a = uv.y * p_ha;
  // Zebra bars across the lane, elongated along the direction of travel.
  float period = 2.0 * p_lane / max(p_stripes, 1.0);
  float t = (a + p_lane) / period;
  float q = fract(t) - 0.5;
  float dStripe = (abs(q) - 0.25) * period;
  float dZebra = max(max(dStripe, p_bar0 - x), max(x - p_bar1, abs(a) - p_lane));
  // Stop line: a cross-lane bar just before the crossing.
  float dStop = max(max(p_stopX - p_lineHalf - x, x - (p_stopX + p_lineHalf)), abs(a) - p_lane);
  float cz = fillw(dZebra, 0.3);
  float cs = fillw(dStop, 0.3);
  float s = cs / max(cz + cs, 1e-4);
  return vec4(mix(c0, c1, s), clamp(cz + cs, 0.0, 1.0));
}`,
});

/** A soft contact shadow on the ground under each car in the queue. */
export const carShadows = defineShape({
  name: 'car-shadows',
  about: 'Soft contact shadows lying on the road under several cars at once.',
  params: {
    cx: -1.03, hx: 2.25, ha: 0.56,
    x0: 0, x1: 0, x2: 0, x3: 0, hl: 0.58, hw: 0.30,
  },
  glsl: `vec4 shape(vec2 uv) {
  float x = p_cx + uv.x * p_hx;
  float a = uv.y * p_ha;
  vec2 q0 = vec2((x - p_x0) / p_hl, a / p_hw);
  float d = (length(q0) - 1.0) * p_hw / p_hx;
  vec2 q1 = vec2((x - p_x1) / p_hl, a / p_hw);
  d = min(d, (length(q1) - 1.0) * p_hw / p_hx);
  vec2 q2 = vec2((x - p_x2) / p_hl, a / p_hw);
  d = min(d, (length(q2) - 1.0) * p_hw / p_hx);
  vec2 q3 = vec2((x - p_x3) / p_hl, a / p_hw);
  d = min(d, (length(q3) - 1.0) * p_hw / p_hx);
  float hard = step(EDGE, 0.2);
  float level = mix(0.27, 1.0, hard);
  return vec4(c0, fillw(d, 0.4) * level);
}`,
});

/** One brake lamp: a rounded lens with a hot core that grows as the brake bites. */
export const tailLamp = defineShape({
  name: 'tail-lamp',
  about: 'A glowing brake lamp lens with a hot core and a soft halo.',
  params: { lit: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.38);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.12;
  float r = length(uv);
  float hot = fillw(r - (0.12 + 0.28 * p_lit), 0.30);
  vec3 col = mix(c1, c0, hot);
  float a = max(fillw(d, 0.55), EDGE * 0.5 * halo(max(d, 0.0), 0.18) * clamp(p_lit, 0.0, 1.2));
  return vec4(inked(col, d), a);
}`,
});
