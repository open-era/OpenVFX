import { defineShape } from '../core/define.ts';

export const mirageCap = defineShape({
  name: 'thermal-dome-cap',
  about: 'A transparent cap with a wavering double contour that tears as the air cools.',
  params: { width: 0.052, phase: 0, bend: 0.03, erosion: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.8;
  float a = atan(q.y, q.x + 0.00001);
  float drift = sin(a * 12.0 - p_phase) + 0.45 * sin(a * 21.0 + p_phase * 0.6);
  float r = length(q) + p_bend * drift * smoothstep(0.0, 0.35, q.y);
  float gleam = 0.5 + 0.5 * sin(a * 7.0 + 1.9 * drift + p_phase * 0.45);
  float w = p_width * (0.72 + 0.64 * gleam);
  float tear = p_erosion - (0.55 + 0.21 * drift + 0.16 * gleam);
  float d = max(max(abs(r - 1.0) - w * 0.5, -q.y), tear * 0.18);
  float echo = max(max(abs(r - 0.90 - 0.014 * drift) - w * 0.29, 0.035 - q.y), (0.41 + p_erosion - gleam) * 0.14);
  float veil = EDGE * (0.11 + 0.28 * smoothstep(0.5, 1.0, r)) * fill(max(r - 0.99, -q.y));
  float shine = max(fillw(d, 0.12), 0.36 * EDGE * halo(max(d, 0.0), 0.09));
  vec3 tint = mix(c1, c0, smoothstep(0.52, 1.0, r));
  tint = mix(tint, c1, 0.67 * smoothstep(0.99, 1.02, r));
  tint = mix(tint, c2, clamp(0.78 * gleam * shine + fillw(echo, 0.08), 0.0, 1.0));
  return vec4(tint, max(veil, max(shine, fillw(echo, 0.08))));
}`,
});

/** A hot hemisphere seen just above its equator. The near skirt falls below the anchor. */
export const thermalDome = defineShape({
  name: 'thermal-dome-refraction',
  about: 'An expanding lens with a compressed leading edge and rippling air behind it.',
  params: { radius: 1, height: 0.9, depth: 0.2, phase: 0, strength: 0.1 },
  warp: true,
  glsl: `vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001);
  vec2 p = q / max(p_radius, 0.001);
  p.y /= p.y < 0.0 ? p_depth : p_height;
  float r = length(p);
  float edge = 1.0 - smoothstep(0.0, 0.16, abs(r - 0.94));
  float inside = 1.0 - smoothstep(0.82, 1.02, r);
  float wav = sin(p.y * 29.0 - p_phase + 1.6 * sin(p.x * 8.0 + p_phase * 0.45));
  float fold = sin(p.y * 48.0 - p_phase * 1.4 + p.x * 6.0 + wav);
  vec2 flow = vec2(wav + 0.45 * fold, 0.38 * fold - 0.3);
  return (inside * flow * 0.65 - edge * p / max(r, 0.01)) * p_strength * UNIT * 0.5;
}`,
});
