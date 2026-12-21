import { defineShape } from '../core/define.ts';

/** A line of folded peaks. The sun's horizontal position switches the lit face of each fold. */
export const solsticeRidge = defineShape({
  name: 'solstice-ridge',
  about: 'Layered alpine skyline with sunlit facets and a scalloped snow line.',
  params: { sun: 0, snow: 0.3, relief: 1, notch: 0, light: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float a = x + 0.53 + p_notch;
  float b = x - 0.34 + p_notch * 0.5;
  float c = x + 0.09;
  float d = x - 0.74;
  float left = 1.26 - abs(a) * 3.3;
  float right = 1.5 - abs(b) * 3.65;
  float middle = 0.96 - abs(c) * 3.6;
  float east = 0.85 - abs(d) * 3.4;
  float summit = max(max(left, right), max(middle, east));
  float fold = summit == left ? a : (summit == right ? b : (summit == middle ? c : d));
  float rock = abs(fract(x * 9.0 + p_notch) - 0.5) * 0.17 + abs(fract(x * 21.0) - 0.5) * 0.08;
  float crown = -0.61 + p_relief * (summit + rock - 0.07);
  float foot = -0.94 + x * x * 0.23 + 0.025 * sin(x * 21.0);
  float edge = max(max((y - crown) * 0.4, foot - y), abs(x) - 0.98);
  float crease = fold + (crown - y) * (0.052 + 0.03 * sin(x * 12.0)) - rock * 0.23;
  float facing = smoothstep(-0.14, 0.14, p_sun - x);
  float lit = mix(1.0 - facing, facing, smoothstep(-0.009, 0.009, crease));
  float cap = smoothstep(0.68 - p_snow, 0.72 - p_snow, y + 0.16 * sin(27.0 * x) + rock);
  vec3 rockColor = mix(c0, c1, 0.12 + p_light * (0.13 + 0.62 * lit));
  vec3 face = mix(rockColor, mix(c1, c2, 0.38 + 0.62 * lit), cap);
  float spur = -0.65 + max(0.64 - 1.55 * abs(x + 0.78), 0.54 - 1.15 * abs(x - 0.63)) + rock;
  face = mix(face, c0, 1.0 - smoothstep(spur - 0.015, spur + 0.015, y));
  return vec4(inked(face, edge * 1.6), fillw(edge, 0.18));
}`,
});

export const solsticeRays = defineShape({
  name: 'solstice-rays',
  about: 'A fringe of pointed solar rays with alternating tips around a clear disc.',
  params: { rays: 12 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float sector = atan(uv.y, uv.x) * p_rays / 6.2831853;
  float spike = max(0.0, 1.0 - abs(fract(sector + 0.5) - 0.5) * 2.8);
  float tip = 0.34 + 0.13 * cos(3.14159265 * floor(sector + 0.5));
  float d = max(r - 0.46 - tip * spike, 0.36 - r);
  return vec4(inked(mix(c0, c1, smoothstep(0.45, 0.95, r)), d * 2.0), fillw(d, 0.24));
}`,
});
