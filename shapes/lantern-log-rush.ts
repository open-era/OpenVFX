import { defineShape } from '../core/define.ts';

export const cageLamp = defineShape({
  name: 'rush-cage-lamp',
  about: 'A hanging lamp with a curled bail, flared lid, framed glass and a bright wick.',
  params: { heat: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float bail = abs(length(uv - vec2(0.0, 0.72)) - 0.155) - 0.043;
  float cap = max(abs(y - 0.49) - 0.15, x - 0.44 + (y - 0.49) * 0.86);
  float foot = max(abs(y + 0.58) - 0.105, x - 0.49);
  float pane = max(abs(y + 0.06) - 0.45, x - 0.45 - y * 0.08);
  float d = min(min(bail, cap), min(foot, pane));
  vec3 metal = mix(c1, c0, 0.28 + 0.19 * cos(uv.x * 10.0 + 1.0));
  float trim = min(abs(y - 0.36), abs(y + 0.5));
  metal = mix(metal, c0, fillw(trim - 0.034, 0.11));
  float bars = abs(x - 0.24 - 0.04 * y) - 0.022;
  float windowD = max(pane + 0.065, -bars);
  float wick = length((uv + vec2(0.0, 0.14)) * vec2(2.6, 1.15));
  vec3 glass = mix(c0, c2, clamp(1.1 - wick * 0.95 + p_heat * 0.4, 0.0, 1.0));
  vec3 rgb = mix(metal, glass, fillw(windowD, 0.16));
  return vec4(inked(rgb, d * 1.5), fillw(d, 0.32));
}`,
});

export const rollingTimber = defineShape({
  name: 'rush-rolling-timber',
  about: 'A foreshortened trunk with ridged bark and a rotating split in its sawn end.',
  params: { roll: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2((uv.x - clamp(uv.x, -0.52, 0.52)) * 1.42, uv.y);
  float knots = sin(uv.x * 19.0 + SEED * 9.0) * sin(uv.x * 7.0);
  float d = length(q) - 0.43 + 0.024 * knots;
  float stub = max(abs(uv.x + 0.14 + 0.41 * (uv.y - 0.4)) - 0.093, abs(uv.y - 0.45) - 0.18);
  d = min(d, stub);
  float phase = asin(clamp(uv.y / 0.43, -1.0, 1.0)) + p_roll;
  float ridges = sin(phase * 7.0 + sin(uv.x * 6.0 + SEED * 8.0) * 0.36);
  float lit = smoothstep(-0.4, 0.36, uv.y);
  vec3 bark = mix(c1, c0, 0.15 + 0.62 * lit + 0.19 * ridges);
  bark = mix(bark, c1 * 0.42, 0.88 * smoothstep(0.46, 0.88, ridges));
  bark = mix(bark, c2, smoothstep(0.55, 0.61, uv.y));
  vec2 face = vec2((uv.x - 0.52) * 1.42, uv.y);
  float r = length(face);
  float a = cos(p_roll);
  float b = sin(p_roll);
  vec2 grain = vec2(a * face.x - b * face.y, b * face.x + a * face.y);
  float rings = length(grain - vec2(0.037, -0.035)) + 0.013 * sin(grain.x * 24.0);
  float cut = min(abs(rings - 0.10), abs(rings - 0.235));
  vec3 wood = mix(c2, c0, 0.25 + 0.48 * smoothstep(0.05, 0.37, r));
  wood = mix(wood, c1 * 0.34, 0.9 * fillw(cut - 0.031, 0.06));
  float split = max(abs(grain.y + 0.04) - 0.09 * grain.x, 0.1 - grain.x);
  wood = mix(wood, c1, fillw(split, 0.06));
  vec3 rgb = mix(bark, c1, fillw(r - 0.426, 0.2));
  rgb = mix(rgb, wood, fillw(r - 0.36, 0.2));
  return vec4(inked(rgb, d), fillw(d, 0.25));
}`,
});
