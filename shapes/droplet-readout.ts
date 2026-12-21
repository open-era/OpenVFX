import { defineShape } from '../core/define.ts';

export const sensorCase = defineShape({
  name: 'droplet-sensor-case',
  about: 'A recessed display with a status bezel that changes from left to right.',
  params: { scan: 0, rim: 0.045, corner: 0.13 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.94, 0.46) + p_corner;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - p_corner;
  float switched = smoothstep(uv.x - 0.05, uv.x + 0.05, p_scan);
  vec3 bezel = mix(c1, c2, switched);
  float well = smoothstep(-0.2, -0.18, uv.x);
  vec3 glass = mix(c0, c1, 0.25 * well);
  vec3 screen = mix(glass, c2, 0.36 * switched) * (0.58 + 0.17 * (uv.y + 0.46));
  screen *= 0.62 + 0.38 * smoothstep(0.0, 0.065, -d - p_rim);
  float separator = fillw(max(abs(uv.x + 0.19) - 0.009, abs(uv.y) - 0.31), 0.04);
  screen = mix(screen, bezel * 0.57, separator);
  float lip = fillw(d + max(p_rim, min(PIXEL, 0.09)), 0.12);
  vec3 face = mix(bezel * (0.86 + 0.25 * uv.y), screen, lip);
  return vec4(inked(face, d * 3.0), fillw(d, 0.18));
}`,
});

export const sampleDrop = defineShape({
  name: 'droplet-sensor-sample',
  about: 'A pointed sample icon with a rising meniscus and a tick cut into the full drop.',
  params: { radius: 0.215, level: 0.5, ready: 0, phase: 0 },
  glsl: `float dashDist(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(p - a - v * clamp(dot(p - a, v) / max(dot(v, v), 0.00001), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  vec2 p = (uv - vec2(-0.535, -0.48 * p_radius)) / p_radius;
  float d = p.y > 0.51 ? abs(p.x) * 0.86 + p.y * 0.51 - 1.0 : length(p) - 1.0;
  float level = -1.0 + 3.1 * p_level + 0.075 * sin(5.0 * p.x + p_phase);
  float liquid = fillw((p.y - level) * p_radius, 0.12);
  vec3 dye = mix(c0, c2, p_ready);
  vec3 rgb = mix(dye * 0.22, dye, liquid);
  rgb = mix(rgb, mix(c1, dye, 0.42), stroke((p.y - level) * p_radius, 0.016));
  rgb = mix(rgb, dye, smoothstep(-0.19, -0.13, d));
  float glint = dashDist(p, vec2(-0.58, 0.15), vec2(-0.43, 0.48));
  rgb = mix(rgb, c1, fillw((glint - 0.103) * p_radius, 0.08) * (1.0 - p_ready));
  vec2 a = vec2(-0.53, 0.03), b = vec2(-0.13, -0.36), c = vec2(0.6, 0.46);
  float tick = min(dashDist(p, a, mix(a, b, min(1.0, p_ready * 3.0))),
    dashDist(p, b, mix(b, c, max(0.0, p_ready * 1.5 - 0.5))));
  rgb = mix(rgb, dye * 0.08, fillw((tick - 0.145) * p_radius, 0.1) * p_ready);
  return vec4(rgb, fillw(d * p_radius, 0.17));
}`,
});

export const sampleBank = defineShape({
  name: 'droplet-sensor-bank',
  about: 'A bank of independently sampled columns and their peak markers.',
  params: { steps: 8, amplitude: 1, seed: 0, phase: 0, scan: -1 },
  glsl: `vec4 shape(vec2 uv) {
  float pitch = 0.898 / p_steps;
  float index = clamp(floor((uv.x + 0.104) / pitch), 0.0, p_steps - 1.0);
  float x = (index + 0.5) * pitch - 0.104;
  float t = (index + 0.5) / p_steps;
  float read = sin(index * 2.43 + p_seed + p_phase) * 0.09 + sin(p_phase - 4.0 * t + p_seed) * 0.06;
  float top = -0.13 + p_amplitude * (0.17 + 0.165 * t + 0.81 * read);
  float dx = abs(uv.x - x) - pitch * 0.34;
  float bar = max(dx, max(-0.135 - uv.y, uv.y - top));
  float peak = max(dx, abs(uv.y - top - 0.042) - 0.014);
  float lock = smoothstep(x - 0.06, x + 0.06, p_scan);
  vec3 rgb = mix(c0, c2, lock) * (0.90 + 0.85 * (uv.y + 0.14));
  vec3 cap = mix(c1, mix(c0, c2, lock), 0.43);
  return vec4(mix(rgb, cap, step(top + 0.02, uv.y)), fillw(min(bar, peak), 0.08));
}`,
});

export const sampleStrip = defineShape({
  name: 'droplet-sensor-strip',
  about: 'A segmented acquisition strip that latches after the last sample arrives.',
  params: { steps: 8, level: 0, scan: -1, thickness: 0.077 },
  glsl: `vec4 shape(vec2 uv) {
  float pitch = 0.898 / p_steps;
  float i = clamp(floor((uv.x + 0.104) / pitch), 0.0, p_steps - 1.0);
  float x = (i + 0.5) * pitch - 0.104;
  float d = max(abs(uv.x - x) - 0.40 * pitch, abs(uv.y + 0.261) - 0.5 * p_thickness);
  float lit = smoothstep(i, i + 0.7, p_level * p_steps);
  vec3 rgb = mix(c1 * 0.35, c0, lit);
  return vec4(mix(rgb, c2, smoothstep(x - 0.06, x + 0.06, p_scan)), fillw(d, 0.08));
}`,
});
