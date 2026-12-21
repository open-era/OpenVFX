import { defineShape } from '../core/define.ts';

export const glazedDish = defineShape({
  name: 'paper-spiral-dish',
  about: 'An elliptical glazed plate with a tapered foot, a recessed well and a painted lozenge border.',
  params: { trim: 16 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, (uv.y - 0.17) * 1.35);
  float r = length(q);
  float top = r - 0.92;
  float foot = length(vec2(uv.x * 1.38, (uv.y + 0.28) * 1.49)) - 0.91;
  float side = length(vec2(uv.x * 1.08, (uv.y + 0.04) * 1.29)) - 0.94;
  float d = min(top, min(foot, side));
  vec3 wall = mix(c2, c1, 0.16 + 0.65 * smoothstep(-0.8, 0.1, uv.y - 0.26 * uv.x));
  wall = mix(wall, c0, 0.68 * stroke(side + 0.06, 0.055));
  float well = smoothstep(0.46, 0.65, r);
  vec3 bowl = mix(c0, c1, 0.17 + well * (0.35 + q.y * 0.39));
  float a = atan(q.y, q.x + 0.0001);
  float motif = abs(fract(a * p_trim / 6.283185 + 0.5) - 0.5) * 0.24 + abs(r - 0.764);
  vec3 rim = mix(c0, c1, 0.2 + 0.19 * q.x);
  rim = mix(rim, c2, max(stroke(r - 0.65, 0.043), stroke(r - 0.882, 0.05)));
  rim = mix(rim, c1, fillw(motif - 0.076, 0.08));
  rim = mix(rim, c0, stroke(r - 0.83, 0.035) * smoothstep(0.15, 0.62, q.y - q.x));
  vec3 glaze = mix(bowl, rim, smoothstep(0.60, 0.64, r));
  vec3 paint = mix(wall, glaze, fillw(top, 0.16));
  return vec4(inked(paint, d), fillw(d, 0.35));
}`,
});

const dishPaint = glazedDish.glsl;
export const stackGlaze = defineShape({
  name: 'paper-spiral-glaze',
  about: 'Circular painted glaze on the upper rim, with the three overlapping dishes in flat projection.',
  params: { trim: 16, bottom: 0, middle: 0, top: 0 },
  glsl: `
#define shape paintDish
${dishPaint}
#undef shape
vec4 shape(vec2 uv) {
#ifdef SHADER_TYPE
  vec4 glaze = paintDish(vec2(uv.x, uv.y / 1.35 + 0.17));
  glaze.a = fillw(length(uv) - 0.92, 0.35);
  return glaze;
#else
  vec4 base = paintDish(vec2(uv.x - p_bottom, (uv.y + 0.34) / 0.41));
  vec4 mid = paintDish(vec2(uv.x - p_middle, (uv.y + 0.204) / 0.41));
  vec4 lid = paintDish(vec2(uv.x - p_top, (uv.y + 0.068) / 0.41));
  vec3 paint = mix(mix(base.rgb, mid.rgb, mid.a), lid.rgb, lid.a);
  return vec4(paint, max(base.a, max(mid.a, lid.a)));
#endif
}`,
});

export const foldedSlip = defineShape({
  name: 'paper-spiral-slip',
  about: 'A flexible scrap of ruled paper with a turned corner and a rippling long edge.',
  params: { curl: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.y -= p_curl * sin(3.8 * q.x + 0.45);
  q.x -= 0.12 * q.y;
  float edge = max(abs(q.x) - 0.81, abs(q.y) - 0.59);
  float d = max(edge, (q.x + q.y - 1.02) * 0.707);
  float fold = max(0.43 - q.x, 0.21 - q.y);
  float stripe = max(abs(q.x + 0.075) - 0.5, abs(q.y - 0.16) - 0.052);
  float line = max(abs(q.x + 0.22) - 0.355, abs(q.y + 0.13) - 0.048);
  vec3 paper = mix(c0, c1, 0.1 + 0.64 * abs(p_curl) * (1.0 + sin(q.x * 4.2)));
  paper = mix(paper, c2, 0.8 * fillw(min(stripe, line), 0.1));
  paper = mix(paper, c1, fillw(fold, 0.18));
  return vec4(inked(paper, d), fillw(d, 0.38));
}`,
});
