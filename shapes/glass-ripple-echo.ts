import { defineShape } from '../core/define.ts';

export const glassPane = defineShape({
  name: 'echo-glass-pane',
  about: 'Polished glass with a bevel, two streaks of reflected light and receding corners.',
  params: { cx: 0.1, cy: 0, height: 0.6, width: 0.02, sheen: 0.05, hold: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(p_cx, p_cy);
  vec2 h = vec2(0.81, p_height);
  vec2 side = abs(q) - h;
  float d = max(side.x, side.y);
  float w = max(PIXEL, p_width);
  float ends = min(abs(q.x) / h.x, abs(q.y) / h.y);
  float rim = stroke(d, w) * fillw(1.0 - p_hold * 1.04 - ends, 0.05);
  float bevel = stroke(d + w * 1.65, w * 0.63) * fillw(0.58 - ends + (1.0 - p_hold), 0.05);
  float slope = q.x - q.y * 0.46;
  float s = min(abs(slope + 0.52) - p_sheen, abs(slope + 0.52 - p_sheen * 1.8) - p_sheen * 0.34);
  float clipD = max(d + w * 2.6, abs(q.y - h.y * 0.51) - h.y * 0.39 * (1.5 * p_hold - 0.5));
  float gleam = fillw(max(s, clipD), 0.06);
  float lightSide = smoothstep(-0.7, 0.65, q.y - q.x * 0.75);
  vec3 edge = mix(c0, c1, lightSide);
  vec3 col = mix(edge, c2, max(bevel, gleam) * 0.75);
  float a = max(max(rim, bevel), gleam * (EDGE > 0.2 ? 0.33 : 1.0));
  return vec4(col, a);
}`,
});

export const glassWaves = defineShape({
  name: 'echo-glass-waves',
  about: 'A cut-glass wavefront and its four mirror sources clipped to the same pane.',
  params: { cx: 0.1, cy: 0, height: 0.6, radius: 0.4, width: 0.04, echo: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 center = vec2(p_cx, p_cy);
  vec2 h = vec2(0.81, p_height);
  vec2 side = abs(uv - center) - h;
  float d = max(side.x, side.y);
  float wave = length(uv) - p_radius;
  if (p_echo > 0.5) {
    // Reflect the tap through each edge. At the boundary both path lengths agree.
    vec2 nearSide = 2.0 * (center - h);
    vec2 farSide = 2.0 * (center + h);
    float left = length(uv - vec2(nearSide.x, 0.0)) - p_radius;
    float right = length(uv - vec2(farSide.x, 0.0)) - p_radius;
    float low = length(uv - vec2(0.0, nearSide.y)) - p_radius;
    float high = length(uv - vec2(0.0, farSide.y)) - p_radius;
    float a = abs(left) < abs(right) ? left : right;
    float b = abs(low) < abs(high) ? low : high;
    wave = abs(a) < abs(b) ? a : b;
  }
  float shimmer = 0.5 + 0.5 * sin(8.0 * uv.x - 5.0 * uv.y + p_phase);
  float w = max(PIXEL, p_width * (0.78 + 0.45 * shimmer));
  float band = fillw(abs(wave) - w * 0.5, 0.06);
  float glint = smoothstep(0.06, 0.42, wave / w) * (0.45 + 0.55 * shimmer);
  vec3 col = mix(mix(c1, c0, smoothstep(-0.46, -0.08, wave / w)), c2, glint);
  float touch = 1.0 - smoothstep(0.0, 0.085, abs(d));
  float spread = halo(abs(wave), w * (1.8 + touch));
  float a = max(band, EDGE * (0.32 + touch * 0.52) * spread);
  return vec4(mix(col, c2, touch * 0.65), a * fillw(d, 0.05));
}`,
});
