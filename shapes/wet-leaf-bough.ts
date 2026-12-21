import { defineShape } from '../core/define.ts';

/** A broad ovate leaf on a short stalk, drawn along local +y from its base near uv.y = -0.9 to its tip near +0.92. */
export const wetLeaf = defineShape({
  name: 'wet-leaf',
  about: 'A broad rain-wet leaf with a bowed midrib, side veins and a glint running down its lit half.',
  params: { bend: 0.08, glint: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((uv.y + 0.9) / 1.82, 0.0, 1.0);
  float bow = 4.0 * t * (1.0 - t);
  float x = uv.x - p_bend * bow;
  float w = 1.46 * sqrt(max(t, 0.0)) * pow(max(1.0 - t, 0.0), 0.78);
  float blade = max(abs(x) - w, max(-0.9 - uv.y, uv.y - 0.92));
  float stalk = max(abs(uv.x) - 0.026, abs(uv.y + 0.94) - 0.075);
  float d = min(blade, stalk);
  float r = abs(x) / max(0.02, w);
  float lit = clamp(0.48 - 0.42 * x / max(0.05, w) + 0.2 * t, 0.0, 1.0);
  vec3 leaf = mix(c1, c0, lit);
  float mid = fillw(abs(x) - 0.026 * (1.0 - 0.62 * t), 0.05);
  float phase = 5.2 * t - abs(x) * (1.15 + 0.45 * t) + 0.2;
  float ribs = fillw(abs(fract(phase) - 0.5) - 0.05, 0.06) * step(r, 0.88) * step(0.09, t) * step(t, 0.87);
  leaf = mix(leaf, c2, 0.92 * max(mid, ribs));
  // Wet glint: a long reflection down the lit side and a round bead sitting on the blade.
  float streakD = length((vec2(x + 0.34, uv.y - 0.2)) * vec2(0.8, 2.3)) - 0.085;
  float beadD = length((vec2(x - 0.2, uv.y + 0.14)) * vec2(0.95, 1.18)) - 0.062;
  float glint = max(fillw(streakD, 0.1), fillw(beadD, 0.07));
  float beadShade = fillw(beadD + 0.035, 0.08);
  leaf = mix(leaf, c2, 0.55 * beadShade);
  leaf = mix(leaf, c2, clamp(0.85 * glint * p_glint, 0.0, 1.0));
  vec3 col = mix(mix(c1, c2, 0.3), leaf, step(blade, stalk));
  return vec4(inked(col, d), fillw(d, 0.36));
}`,
});
