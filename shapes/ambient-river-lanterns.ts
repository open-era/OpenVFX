import { defineShape } from '../core/define.ts';

export const riverShade = defineShape({
  name: 'river-lantern-shade',
  about: 'Folded paper walls with a raised corner, a narrow top rim and a flared raft.',
  params: { fold: 0.23 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float ax = abs(x);
  float seam = abs(x - p_fold);
  float y = uv.y - 0.22 * seam + 0.08 * x;
  float paper = max(ax - 0.55 - 0.045 * y, abs(y - 0.055) - 0.565);
  float lip = max(ax - 0.62, abs(y - 0.60) - 0.061);
  float boat = max(ax - 0.76 - 0.98 * (y + 0.48), abs(y + 0.57) - 0.115);
  float d = min(paper, min(lip, boat));
  float lightFall = smoothstep(0.0, 0.81, length(vec2(x + 0.09, y + 0.11)));
  vec3 wall = mix(c2, c0, 0.26 + 0.74 * lightFall);
  wall = mix(wall, c1, 0.67 * smoothstep(p_fold - 0.02, p_fold + 0.02, x));
  float ribs = min(abs(ax - 0.51 - 0.04 * y) - 0.038, seam - 0.029);
  vec3 trim = mix(c1 * 0.45, c1, smoothstep(-0.67, -0.47, y));
  vec3 rgb = mix(wall, trim, fillw(min(min(lip, boat), ribs), 0.08));
  return vec4(inked(rgb, d), fill(d));
}`,
});

export const riverWick = defineShape({
  name: 'river-lantern-wick',
  about: 'A teardrop of candlelight seen through a paper panel.',
  params: { lean: 0, flicker: 0.64, fold: 0.22, bank: 0, radius: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = max(0.0001, p_radius);
  uv.y *= (r + abs(p_bank)) / r;
#ifdef SHADER_TYPE
  uv.y += p_bank / r;
#endif
  vec2 candle = (uv + vec2(0.13, 0.03)) / p_flicker;
  float y = candle.y;
  float x = candle.x - p_lean * (y + 0.34);
  float d = length(vec2(x * (1.58 + 0.77 * clamp(y, -0.65, 0.65)), y)) - 0.52 + 0.12 * y;
  float bloom = halo(max(d, 0.0), 0.23);
  float mask = 1.0 - smoothstep(0.65, 0.95, length(candle));
  float flame = mask * max(fillw(d / 1.8, 0.14), EDGE * 0.5 * bloom);
  float seam = abs(uv.x - p_fold);
  float wallY = uv.y - 0.22 * seam + 0.08 * uv.x;
  float ribs = min(abs(abs(uv.x) - 0.51 - 0.04 * wallY) - 0.038, seam - 0.029);
  float edge = max(abs(uv.x) - 0.61, abs(wallY - 0.05) - 0.61);
  float trim = fillw(max(edge, min(ribs, 0.48 - abs(wallY - 0.05))), 0.08);
  float side = fillw(max(edge, p_fold - uv.x), 0.12);
  vec3 light = mix(c0, c1, smoothstep(-0.32, 0.14, d));
  float frame = max(trim, side);
  return vec4(mix(light, c2 * (1.0 - 0.25 * trim), frame), max(flame, frame));
}`,
});

export const riverGleam = defineShape({
  name: 'river-lantern-gleam',
  about: 'Open bow wave and strips of mirrored light broken up by the current.',
  params: { tide: 0, reach: 1, bank: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float h = max(0.0001, p_reach);
  uv.y *= (h + abs(p_bank)) / h;
#ifdef SHADER_TYPE
  uv.y -= p_bank / h;
#endif
  vec2 q = vec2(uv.x + 0.12, (uv.y - 0.47) * 2.45);
  float arc = max(abs(length(q) - 0.77) - 0.082, -q.x - 0.65 + 0.12 * q.y);
  float d = 2.0;
  for (int j = 0; j < 4; j++) {
    float n = float(j);
    float phase = p_tide + 2.43 * n;
    float y = uv.y - 0.27 + 0.305 * n + 0.036 * sin(phase);
    float x = uv.x + 0.032 * n + 0.083 * cos(phase);
    float w = 0.39 - 0.075 * n + 0.04 * sin(phase);
    d = min(d, abs(y) + 0.068 * (x * x) / (w * w) - 0.082 + 0.011 * n);
  }
  vec3 reflection = mix(c1, c2, smoothstep(-0.75, 0.34, uv.y));
  float wave = fillw(arc, 0.16);
  return vec4(mix(reflection, c0, wave), max(wave, fillw(d, 0.09)));
}`,
});
