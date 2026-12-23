// Shapes for a caller's bowl seen from the side: its rim and wall, and the water that fills it. Both read the same
// numbers, in real units, so a bowl layer and a water layer of the same size line up. The quad's centre is the middle
// of the bowl's height; `top` (half the depth) is where the rim lies above it.
import { defineShape } from '../core/define.ts';

/** The shell of a half-ellipse basin with a lip across its top. */
export const bowlShell = defineShape({
  name: 'weather-weather-magic-bowl-shell',
  about: 'A half-ellipse basin seen from the side, wall in c0 and the lip across its rim in c1. halfw, depth, top and width are in units; top is half the depth.',
  params: { halfw: 1.2, depth: 0.7, top: 0.35, width: 0.09 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE - vec2(0.0, p_top);
  float rr = p_halfw;
  float dd = p_depth;
  float g = max(length(vec2(w.x / (rr * rr), w.y / (dd * dd))), 1e-4);
  float sdE = (length(vec2(w.x / rr, w.y / dd)) - 1.0) / g;
  float wall = w.y < 0.0 ? abs(sdE) : 1000.0;
  float lip = length(vec2(max(abs(w.x) - rr, 0.0), w.y));
  float line = min(wall, lip * 0.8);
  float d = (line - p_width * 0.5) / SIZE.y;
  float inkD = d * max(1.0, 0.12 / max(p_width / SIZE.y, 1e-4));
  vec3 col = mix(c0, c1, (1.0 - smoothstep(-0.02, 0.02, lip - wall)));
  return vec4(inked(col, inkD), fill(d));
}`,
});

/** The water in the bowl: filled to a level, with a surface that can ripple. */
export const bowlWater = defineShape({
  name: 'bowl-water',
  about: 'Water filling the inside of a half-ellipse basin to level (0 empty, 1 to the rim): c0 deep, c1 at the surface. amp, freq and phase ripple the surface.',
  params: { halfw: 1.2, depth: 0.7, top: 0.35, inset: 0.05, level: 0.5, amp: 0, freq: 6, phase: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE - vec2(0.0, p_top);
  float rr = max(p_halfw - p_inset, 0.05);
  float dd = max(p_depth - p_inset, 0.05);
  float g = max(length(vec2(w.x / (rr * rr), w.y / (dd * dd))), 1e-4);
  float sdE = (length(vec2(w.x / rr, w.y / dd)) - 1.0) / g;
  float ys = (p_level - 1.0) * dd + p_amp * sin(p_freq * w.x + p_phase);
  float d = max(max(sdE, w.y - ys), w.y - 0.03) / SIZE.y;
  float depthMix = clamp((ys - w.y) / max(0.5 * dd, 0.05), 0.0, 1.0);
  float a = fill(d) * step(0.005, p_level);
  return vec4(inked(mix(c1, c0, depthMix), d), a);
}`,
});
