import { defineShape } from '../core/define.ts';

// Orthographic view of a flared cup. The two circular ends foreshorten as
// the axis tips towards the viewer; the printed bands follow the near wall.
export const stackCup = defineShape({
  name: 'stack-cup',
  about: 'A tapered tumbler with a hollow mouth, rolled lip and printed double band.',
  params: { tilt: 0.26, taper: 0.2, band: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  float h = 0.65 * sqrt(1.0 - p_tilt * p_tilt);
  float foot = 0.61 - p_taper;
  float x = abs(uv.x);
  float v = clamp((uv.y + h) / (2.0 * h), 0.0, 1.0);
  float r = mix(foot, 0.61, v);
  float edge = x - r;
  float lower = length(vec2(uv.x, (uv.y + h) / p_tilt)) - foot;
  float upper = length(vec2(uv.x, (uv.y - h) / p_tilt)) - 0.66;
  float body = max(edge, max(uv.y - h, -h - uv.y));
  float d = min(min(body, lower * p_tilt), upper * p_tilt);
  float arc = sqrt(max(0.0, r * r - x * x));
  float y = uv.y + p_tilt * arc;
  float shine = fillw(abs(uv.x / r + 0.56) - 0.073, 0.1);
  float shade = smoothstep(-0.45, 0.96, uv.x / r);
  vec3 wall = mix(c0, c1, 0.76 * shade);
  float stripe = min(abs(y - 0.06) - p_band, abs(y + p_band + 0.073) - 0.028);
  wall = mix(wall, c2, fillw(stripe, 0.22));
  wall = mix(wall, c1, 0.68 * fillw(y + h - 0.075, 0.1));
  wall = mix(wall, c2, 0.5 * shine);
  vec3 lip = mix(c2, c0, 0.28 * shade);
  vec3 inner = mix(c1 * 0.32, c1, smoothstep(-0.1, 0.4, (uv.y - h) / p_tilt));
  vec3 cup = mix(wall, lip, fillw(upper * p_tilt - 0.032, 0.19));
  cup = mix(cup, inner, fillw((upper + 0.113) * p_tilt, 0.12));
  return vec4(inked(cup, d), fillw(d, 0.38));
}`,
});
