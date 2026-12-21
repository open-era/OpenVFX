import { defineShape } from '../core/define.ts';

export const spiritJar = defineShape({
  name: 'spirit-jar',
  about: 'Hollow blown glass with a rolled lip, a tapered grainy stopper and a travelling reflection.',
  params: { gleam: 0 },
  glsl: `float jarBox(vec2 q, vec2 b, float r) {
  vec2 d = abs(q) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float x = uv.x, y = uv.y;
  float body = jarBox(uv + vec2(0.0, 0.245), vec2(0.71, 0.615), 0.26);
  float neck = jarBox(uv - vec2(0.0, 0.37), vec2(0.365, 0.145), 0.055);
  float wall = min(body, neck);
  float lip = jarBox(uv - vec2(0.0, 0.49), vec2(0.47, 0.082), 0.064);
  float heel = jarBox(uv + vec2(0.0, 0.836), vec2(0.53, 0.059), 0.055);
  float rim = clamp(0.55 * PIXEL, 0.058, 0.14);
  float side = abs(wall + rim) - rim;
  float glass = min(side, min(lip, heel));
  float glint = jarBox(uv + vec2(0.545, 0.099), vec2(0.04, 0.232), 0.039);
  glint = min(glint, length(uv + vec2(0.545, 0.44)) - 0.044);
  glint = min(glint, jarBox(uv - vec2(0.56, -0.47), vec2(0.025, 0.115), 0.024));
  float base = max(abs(wall + 0.15) - 0.027, y + 0.54);
  float shine = min(base, glint);
  vec3 edge = mix(c1, c0, 0.35 + 0.55 * smoothstep(-0.25, 0.5, y - x));
  edge = mix(edge, c2, max(p_gleam, 1.0 - smoothstep(0.005, 0.04, abs(y - 0.507))));
  vec3 paint = mix(inked(edge, glass * 2.8), c2, fillw(shine, 0.12));
  float coverage = max(fillw(glass, 0.21), fillw(shine, 0.12));
  float plug = jarBox(uv - vec2(0.0, 0.654), vec2(0.306 + (y - 0.65) * 0.15, 0.119), 0.036);
  float top = length(vec2(x, (y - 0.75) * 4.8)) - 0.322;
  float grain = step(0.83, hash21(floor(uv * vec2(17.0, 28.0)) + PLAY));
  vec3 cork = mix(c1, c0, (0.78 - 0.42 * grain) * (1.0 - smoothstep(-0.1, 0.4, x)));
  cork = mix(cork, mix(c0, c2, 0.45 + p_gleam * 0.55), fillw(top, 0.18));
  float stopD = max(min(plug, top), 0.555 - y);
  float seal = fillw(stopD, 0.25);
  return vec4(mix(paint, inked(cork, stopD * 2.0), seal), max(coverage, seal));
}`,
});
