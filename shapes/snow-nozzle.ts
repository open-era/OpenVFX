import { defineShape } from '../core/define.ts';

export const snowThroat = defineShape({
  name: 'snow-throat',
  about: 'A compressed powder jet splitting into three tapered fingers at the mouth.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = abs(uv.y);
  float spine = y - 0.36 * (1.0 - x);
  float split = abs(y - 0.48 - 0.26 * x) - 0.30 * (1.0 - 1.36 * x);
  float d = max(-x - 0.02, min(spine, split));
  vec3 color = mix(c0, c1, smoothstep(0.05, 0.6, y));
  color = mix(color, c2, smoothstep(0.1, 0.85, x));
  return vec4(inked(color, d * 2.0), fillw(d, 0.24));
}`,
});

/** Side view, with the mouth at the origin so the jet can be used without the barrel. */
export const snowNozzle = defineShape({
  name: 'snow-nozzle',
  about: 'Flared snow gun with a louvred intake, reinforced lip and pivot pin.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = abs(uv.y);
  float shell = max(abs(x + 0.48) - 0.39, y - (0.24 - 0.10 * x));
  float intake = max(abs(x + 0.84) - 0.095, y - 0.365);
  float collar = max(abs(x + 0.09) - 0.09, y - 0.31);
  float hub = length(uv - vec2(-0.56, 0.0));
  float d = min(min(shell, intake), collar) - 0.014;
  vec3 paint = mix(c1, c0, smoothstep(-0.18, 0.16, uv.y));
  paint = mix(paint, c2, fillw(abs(uv.y - 0.19) - 0.024, 0.05));
  float slot = max(abs(y - 0.15) - 0.027, abs(x + 0.84) - 0.063);
  paint = mix(paint, c1, fillw(intake, 0.15));
  paint = mix(paint, c0, fillw(slot, 0.06));
  paint = mix(paint, c1, fillw(abs(x + 0.24) - 0.036, 0.08));
  paint = mix(paint, c2, fillw(collar, 0.17));
  paint = mix(paint, c1, fillw(abs(x + 0.05) - 0.026, 0.05));
  paint = mix(paint, c1, fillw(hub - 0.16, 0.2));
  paint = mix(paint, c2, fillw(hub - 0.083, 0.1));
  return vec4(inked(paint, d), fillw(d, 0.24));
}`,
});
