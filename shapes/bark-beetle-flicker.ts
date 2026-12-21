import { defineShape } from '../core/define.ts';

export const splitBark = defineShape({
  name: 'beetle-split-bark',
  about: 'Two torn strips of bark with fluted grain splitting around a knot on each side.',
  params: { gap: 0.36, ridges: 5, offset: 0.2, reflection: 0, side: 0, center: 0.64, half: 0.29 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  if (p_side != 0.0) q.x = p_side * p_center + uv.x * p_half;
  float side = sign(q.x);
  float y = q.y + side * 0.045;
  float seed = p_offset + 3.2 * side;
  float bend = 0.035 * sin(6.0 * y + seed) + 0.018 * sin(13.0 * y - seed);
  float rough = 0.09 * (vnoise(vec2(y * 16.0, seed)) - 0.5);
  float x = abs(q.x) + bend + rough;
  float a = (x - p_gap) / (0.91 - p_gap);
  float knot = length(vec2((a - 0.47) * 0.62, (y - side * 0.32) * 0.65));
  float grain = (a + 0.065 * sin(5.0 * y + seed) + 0.28 * exp(-64.0 * knot * knot)
    + 0.13 * (vnoise(vec2(a * 3.0, 3.5 * y + seed)) - 0.5)) * p_ridges;
  float ridge = fract(grain);
  float torn = vnoise(vec2(grain * 0.82, sign(y) + seed));
  float end = 0.82 - 0.32 * abs(a - 0.46) + 0.29 * (torn - 0.5);
  float split = smoothstep(0.26, 0.72, vnoise(vec2(floor(grain), y * 4.0 + seed)));
  float crack = 1.0 - smoothstep(0.0, 0.13, abs(ridge - 0.5));
  float d = max(max(p_gap - x, x - 0.91), abs(y) - end + 0.18 * crack * split);
  float groove = smoothstep(0.51, 0.98, ridge) * split + 0.48 * crack;
  float fibre = 0.5 + 0.5 * cos(knot * 85.0);
  float rim = 1.0 - smoothstep(0.045, 0.26, a + 0.06 * groove);
  float bounce = (1.0 - smoothstep(0.0, 0.78, a)) * ridge * (1.0 - groove);
  vec3 wood = mix(c0, c1, 0.12 + 0.32 * ridge + 0.12 * sin(3.0 * grain));
  wood *= (0.34 + 0.33 * ridge) * (1.0 - 0.74 * groove);
  wood = mix(wood, c0 * (0.26 + 0.4 * fibre), 1.0 - smoothstep(0.05, 0.145, knot));
  wood = mix(wood, c2, (0.58 + 0.39 * p_reflection) * max(rim, 0.54 * bounce));
  return vec4(inked(wood, 1.7 * d), fillw(d, 0.17));
}`,
});

export const beetleFrame = defineShape({
  name: 'bark-beetle-frame',
  about: 'Jointed legs grip the fissure in alternating tripods below a domed collar and clubbed antennae.',
  params: { stepPhase: 0 },
  glsl: `float beetleLine(vec2 q, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(q - a - v * clamp(dot(q - a, v) / dot(v, v), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float swing = sign(uv.x) * p_stepPhase;
  float width = max(0.036, PIXEL * 0.59);
  float legs = 1.0;
  for (int i = 0; i < 3; i++) {
    float j = float(i) - 1.0;
    float lift = swing * (1.0 - 2.0 * abs(j));
    vec2 root = vec2(0.24, 0.26 * j - 0.06);
    vec2 knee = vec2(0.56 - 0.08 * abs(j), 0.47 * j + 0.08 + 0.06 * lift);
    vec2 foot = vec2(0.76 - 0.10 * abs(j) + 0.04 * lift, 0.56 * j - 0.08 + 0.1 * lift);
    legs = min(legs, min(beetleLine(q, root, knee) - 1.32 * width, beetleLine(q, knee, foot) - width));
    legs = min(legs, beetleLine(q, foot, foot + vec2(0.078, 0.066 * j - 0.04)) - width * 0.79);
  }
  vec2 tip = vec2(0.32 + swing * 0.048, 0.84);
  float feeler = min(beetleLine(q, vec2(0.08, 0.52), tip) - width * 0.72, length(q - tip) - 0.046);
  float head = length(q * vec2(1.0, 1.16) - vec2(0.0, 0.58)) - 0.213;
  float collar = length(vec2(q.x, 1.58 * (q.y - 0.28))) - 0.343;
  float body = length(vec2(q.x, 0.79 * (q.y + 0.17))) - 0.43;
  float d = min(min(head, collar), min(body, min(legs, feeler)));
  vec3 rgb = mix(c0 * 0.5, c1, 0.6 * smoothstep(-0.24, -0.01, collar));
  if (min(legs, feeler) < min(body, min(head, collar))) rgb = mix(c1, c2, 0.25);
  if (head < collar && head < 0.0) rgb = c0 * 0.64;
  rgb = mix(rgb, c2, fillw(length(q - vec2(0.15, 0.534)) - max(0.052, PIXEL * 0.6), 0.07));
  return vec4(inked(rgb, d * 2.8), fillw(d, 0.095));
}`,
});

export const wingCases = defineShape({
  name: 'bark-beetle-wing-cases',
  about: 'A travelling colour band catches fluted twin wing cases at slightly different times.',
  params: { shine: 0, band: 0.25, spots: 3, side: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float xx = p_side == 0.0 ? uv.x : p_side * 0.25 + 0.75 * uv.x;
  if (p_side != 0.0 && xx * p_side < 0.0) return vec4(0.0);
  vec2 q = vec2(abs(xx), uv.y + 0.17);
  float r = length(vec2(q.x, q.y * 0.77));
  float d = max(max(r - 0.398, q.y - 0.369 + 0.45 * q.x * q.x), max(0.016, PIXEL * 0.31) - q.x);
  float arc = q.y + 0.82 * q.x * q.x + xx * 0.25;
  float wave = 0.5 + 0.5 * cos(4.3 * arc - p_shine);
  float flash = smoothstep(1.0 - p_band, 1.0, wave);
  float flute = 0.5 + 0.5 * sin(70.0 * q.x * (1.0 + 0.66 * q.y * q.y));
  vec3 shell = mix(c0, c1, smoothstep(0.08, 0.9, wave));
  shell *= (1.0 - 0.5 * smoothstep(0.21, 0.4, r)) * (0.84 + 0.16 * flute);
  float spotY = (q.y + 0.36) * p_spots / 0.67;
  vec2 spots = vec2(q.x - 0.276 + q.y * q.y * 0.69, (fract(spotY) - 0.5) * 0.67 / p_spots);
  float fleck = fillw(length(spots) - 0.051, 0.08) * step(0.0, spotY) * step(spotY, p_spots);
  shell = mix(shell, c2, max(fleck, flash * (0.36 + 0.48 * flute)));
  return vec4(inked(shell, 2.4 * d), fillw(d, 0.13));
}`,
});
