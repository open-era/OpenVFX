import { defineShape } from '../core/define.ts';

// The plate is in road coordinates. The two broken lines lead up to its long edges.
export const roadSocket = defineShape({
  name: 'road-socket',
  about: 'A recessed track in stippled pavement with lane paint and a pair of locking rails.',
  params: { depth: 0.28, grain: 0, open: 0, reveal: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float end = q.y - 0.93 * p_reveal;
  float outer = max(q.x - 0.96, end);
  float rag = vnoise(uv * vec2(21.0, 9.0) + p_grain);
  float fleck = hash21(floor(uv * vec2(110.0, 67.0)) + p_grain);
  float dist = max(outer, q.x + end * 0.55 - 0.78) + 0.075 * rag;
  float line = min(abs(q.x - 0.815) - 0.017, max(q.x - 0.026, abs(q.y - 0.68) - 0.145));
  float shoulder = smoothstep(0.62, 0.635, q.x);
  float aggregate = 0.71 + 0.19 * fleck + 0.10 * rag;
  vec3 road = mix(c0, c1, shoulder) * aggregate;
  road *= 1.0 - 0.22 * fillw(abs(q.x - 0.46) - 0.078, 0.09);
  road = mix(road, c2, fillw(line, 0.035) * step(0.07, fleck));
  float bed = max(q.x - 0.87, q.y - p_depth);
  float rail = abs(bed + 0.037) - 0.018;
  vec3 steel = mix(c0 * 0.115, c1 * 0.74, fillw(rail, 0.045));
  float tick = max(abs(fract(uv.x * 6.0 + 0.5) - 0.5) - 0.21, abs(q.y - p_depth + 0.036) - 0.016);
  steel = mix(steel, c2, fillw(tick, 0.03) * p_open);
  return vec4(inked(mix(road, steel, fillw(bed, 0.07)), dist), fillw(dist, 0.15));
}`,
});

// Project the near half of a barrel onto the upright face. The foot stays pinned as the crown rises.
export const humpTread = defineShape({
  name: 'hump-tread',
  about: 'Arched rubber segments with contrasting bands, inset bolts and a polished crown.',
  params: { bands: 5, stripe: 0.52, lift: 0, wear: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y * 0.5 + 0.5;
  float x = abs(uv.x);
  float cap = 0.94 - 0.16 * y * y;
  float edge = max(x - cap, abs(uv.y) * 0.34 - 0.30);
  float wrap = asin(clamp(y * 1.89 - 0.94, -0.99, 0.99));
  float coord = (uv.x + 0.048 * wrap) * p_bands / 1.75;
  float panel = abs(fract(coord + 0.5) - 0.5);
  float band = fillw(panel - 0.5 * p_stripe, 0.07);
  float shine = smoothstep(0.1, 0.83, y) + 0.26 * exp(-110.0 * (y - 0.76) * (y - 0.76));
  float grain = hash21(floor(vec2(uv.x * 135.0, wrap * 15.0)) + p_wear);
  vec3 rubber = mix(c1 * 0.29, c0, band) * (0.42 + 0.56 * shine + 0.12 * grain);
  rubber *= 1.0 - 0.63 * smoothstep(0.465, 0.495, panel);
  rubber = mix(rubber, c2, 0.75 * fillw(abs(y - 0.78) - 0.025, 0.04) * (0.4 + 0.6 * p_lift));
  float bolt = length(vec2(panel - 0.35, (y - 0.29) * 1.3));
  rubber = mix(rubber, c2, fillw(bolt - 0.054, 0.04));
  return vec4(inked(rubber, edge * 2.0), fillw(edge, 0.08));
}`,
});
