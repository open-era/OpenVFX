import { defineShape } from '../core/define.ts';

export const sampleTube = defineShape({
  name: 'sample-tube',
  about: 'Open specimen tube with a rolled elliptical lip, graduated wall and rounded foot.',
  params: { shine: -0.48, shell: 0, shade: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / 0.8;
  float y = uv.y;
  float foot = length(vec2(x, min(0.0, y + 0.61) / 0.33));
  float body = max((foot - 1.0) * 0.52, y - 0.79);
  float rim = (length(vec2(uv.x / 0.94, (y - 0.79) / 0.16)) - 1.0) * 0.2;
  float hole = (length(vec2(uv.x / 0.76, (y - 0.81) / 0.094)) - 1.0) * 0.13;
  float d = min(body, rim);
  float shine = abs(x - p_shine);
  vec3 wall = mix(c1, c0, 0.16 + 0.8 * (1.0 - smoothstep(0.0, 1.25, abs(x + 0.26))));
  if (p_shell > 0.5) {
    vec3 lipBack = mix(c0, c2, 0.42 - 0.32 * x);
    wall = mix(wall, lipBack, fillw(rim, 0.22));
    return vec4(inked(wall * p_shade, d * 1.6), fillw(d, 0.38));
  }
  wall = mix(wall, c2, 0.55 * fillw(shine - 0.08, 0.2) * fillw(abs(y - 0.02) - 0.67, 0.2));
  float line = abs(fract((y + 0.045) * 8.0) - 0.5) / 8.0;
  float tick = max(max(line - 0.011, abs(y) - 0.61), abs(x - 0.6) - 0.16);
  wall = mix(wall, c2, fillw(tick, 0.1));
  vec3 lip = mix(c0, c2, 0.55 - 0.4 * x);
  lip = mix(lip, c1 * 0.41, fillw(hole, 0.19));
  wall = mix(wall, lip, fillw(rim, 0.22));
  return vec4(inked(wall * p_shade, d * 1.6), fillw(d, 0.38));
}`,
});

export const serialSticker = defineShape({
  name: 'serial-sticker',
  about: 'Two printed digits on die-cut stock with a curling corner and a curved seating edge.',
  params: { serial: 27, wrap: 0, curl: 0.45, sweep: -2 },
  glsl: `float serialBar(vec2 p, vec2 halfSize) {
  vec2 h = abs(p) - halfSize;
  return length(max(h, vec2(0.0))) + min(max(h.x, h.y), 0.0);
}
float serialDigit(vec2 p, float n) {
  float d = 2.0;
  float bar = serialBar(vec2(p.x, abs(p.y) - 0.43), vec2(0.14, 0.052));
  if (n != 1.0 && n != 4.0 && (p.y > 0.0 || n != 7.0)) d = min(d, bar);
  if (n != 0.0 && n != 1.0 && n != 7.0) d = min(d, serialBar(p, vec2(0.14, 0.052)));
  float side = serialBar(vec2(abs(p.x) - 0.14, abs(p.y) - 0.215), vec2(0.055, 0.202));
  bool left = p.y > 0.0 ? (n != 1.0 && n != 2.0 && n != 3.0 && n != 7.0) : (n == 0.0 || n == 2.0 || n == 6.0 || n == 8.0);
  bool right = p.y > 0.0 ? (n != 5.0 && n != 6.0) : n != 2.0;
  if (p.x < 0.0 ? left : right) d = min(d, side);
  return d - 0.026;
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.y -= p_wrap * (0.24 * q.x * q.x - 0.05);
  q.x *= 1.0 + p_wrap * 0.12 * q.x * q.x;
  float fold = -q.x + q.y - 1.68 + p_curl;
  float d = max(serialBar(q, vec2(0.79, 0.73)) - 0.08, fold * 0.7);
  vec3 paper = mix(c0, c1, 0.34 * p_wrap * q.x * q.x);
  paper = mix(paper, c1, fillw(abs(abs(q.y) - 0.68) - 0.052, 0.16));
  paper = mix(paper, c2 * 0.44, fillw(-d - 0.044, 0.14));
  vec2 p = vec2(abs(q.x) - 0.285, q.y);
  float tens = floor(p_serial * 0.1);
  float digit = serialDigit(vec2(sign(q.x) * p.x, p.y), q.x < 0.0 ? tens : p_serial - tens * 10.0);
  paper = mix(paper, c2 * 0.24, fillw(digit, 0.12));
  // Reflect the clipped corner over its crease to show the underside of the stock.
  vec2 back = vec2(0.87 + q.x, 0.81 - q.y);
  float flap = max(max(back.x, back.y) - p_curl, fold);
  float crease = max(flap, -fold - 0.055);
  paper = mix(paper, mix(c0, c1, 0.72), fillw(flap, 0.12));
  paper = mix(paper, c2 * 0.48, fillw(crease, 0.09));
  paper = mix(paper, c0, 0.45 * fillw(abs(q.x - q.y * 0.28 - p_sweep) - 0.09, 0.25));
  return vec4(inked(paper, d * 1.5), fillw(d, 0.24));
}`,
});
