import { defineShape } from '../core/define.ts';

export const targetPlate = defineShape({
  name: 'target-plate',
  about: 'Scoring bands on a bevelled steel paddle, with a chipped spot in the paint.',
  params: { lean: 0, depth: 1, bull: 0.19, markX: 0, markY: 0, chip: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Invert the projection of the hinged plane before measuring the scoring circles.
  float h = uv.y / p_depth;
  vec2 q = vec2(uv.x - p_lean * h, h) * 1.16;
  float r = length(q);
  float side = 0.066 * (1.0 - p_depth);
  float backY = min(0.0, uv.y + side) / p_depth;
  float edge = length(vec2(uv.x - p_lean * backY, backY)) * 1.16;
  float d = min(r, mix(edge, r, step(0.0, uv.y))) - 1.0;
  float band = (r - p_bull) / (0.88 - p_bull);
  float stripe = max(fillw(band, 0.12), fillw(abs(band - 0.51) - 0.132, 0.15));
  vec3 paint = mix(c2, c0, stripe);
  float tick = max(min(abs(q.x), abs(q.y)) - 0.019, abs(r - 0.81) - 0.065);
  paint = mix(paint, c1, fillw(tick, 0.05));
  float rim = fillw(r - 0.958, 0.09) - fillw(r - 0.884, 0.09);
  paint = mix(paint, c1, fillw(0.885 - r, 0.1));
  paint = mix(paint, c0, rim * smoothstep(-0.45, 0.58, q.y - 0.6 * q.x));
  vec2 dent = q - vec2(p_markX, p_markY);
  float notch = length(dent) + 0.014 * sin(atan(dent.y, dent.x) * 7.0);
  paint = mix(paint, c2, p_chip * fillw(notch - 0.094, 0.08));
  paint = mix(paint, c1 * 0.35, p_chip * fillw(notch - 0.068, 0.05));
  paint = mix(c1 * 0.48, paint, fillw(r - 1.0, 0.1));
  return vec4(inked(paint, d), fillw(d, 0.18));
}`,
});

export const targetAxle = defineShape({
  name: 'target-axle',
  about: 'A fixed sill with a cylindrical hinge pin and two bolted cheeks.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float foot = max(q.x - 0.92 + max(0.0, q.y + 0.5) * 0.22, abs(q.y + 0.56) - 0.27);
  float lug = max(abs(q.x - 0.42) - 0.143, max(q.y - 0.68, -q.y - 0.42));
  lug = max(lug, abs(q.x - 0.42) + 0.21 * q.y - 0.218);
  float pin = max(q.x - 0.68, abs(q.y) - 0.31);
  float bolt = length(vec2((q.x - 0.42) * 3.4, q.y)) - 0.236;
  float d = min(min(foot, pin), lug);
  vec3 rgb = mix(c1 * 0.56, c1, step(-0.59, q.y));
  rgb = mix(rgb, c0, fillw(pin, 0.12));
  rgb = mix(rgb, c2, fillw(max(pin, abs(q.y - 0.12) - 0.068), 0.06));
  rgb = mix(rgb, c1, fillw(lug, 0.12));
  rgb = mix(rgb, c2, fillw(bolt, 0.14));
  rgb = mix(rgb, c1, fillw(bolt + 0.14, 0.08));
  return vec4(inked(rgb, d), fillw(d, 0.15));
}`,
});
