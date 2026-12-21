import { defineShape } from '../core/define.ts';

/** The threads and the light use the same seam coordinates, even when the sac flexes. */
export const silkSac = defineShape({
  name: 'silk-sac',
  about: 'A gathered silk casing, the light caught on its torn edges and the open seam itself.',
  params: { layer: 0, gap: 0.075, reach: 0.5, slant: 0.24, turns: 9, phase: 0, pulse: 0.5, spill: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y + 0.06;
  float x = uv.x;
  float v = y / p_reach;
  float axis = x - y * p_slant - 0.025 * sin(y * 10.0 + p_phase);
  float rip = min(0.014, 0.36 * p_gap) * (0.64 * sin(39.0 * y + p_phase) + 0.36 * sin(73.0 * y));
  float curve = max(0.0, 1.0 - v * v);
  float cut = max(abs(axis) - (p_gap + rip) * curve, abs(y) - p_reach);
  float hot = halo(max(0.0, cut), p_spill);
  if (p_layer > 1.5) {
    float middle = 1.0 - smoothstep(0.0, max(0.01, p_gap * 0.90), abs(axis));
    float filament = fillw(cut, 0.1);
    vec3 light = mix(c1, c0, 0.35 + 0.65 * middle);
    // On a pale backdrop the palette can supply a dark core. Lift its value against the silk itself.
    float peak = max(light.r, max(light.g, light.b));
    light = mix(light, sqrt(sqrt(max(light, vec3(0.0)))), (0.54 + 0.44 * middle) * (1.0 - smoothstep(0.6, 1.0, peak)));
    return vec4(mix(light, c2, 0.32 * min(v * v, 1.0)), filament);
  }
  if (p_layer > 0.5) {
    float fold = abs(cut - 0.015) - (0.009 + 0.075 * p_spill) * (0.55 + curve);
    float lit = fillw(fold, 0.08);
    float soft = EDGE * hot * (0.5 + 0.38 * p_pulse);
    return vec4(mix(c0, c1, lit * 0.74), max(lit, soft));
  }

  // Project diagonal windings onto the rounded belly. The two pitches drift apart at the neck.
  float h = y / 0.79;
  float r = 0.78 * (1.0 - 0.27 * h - 0.13 * h * h);
  float side = x / max(0.22, r);
  float dist = (length(vec2(side, h)) - 1.0) * 0.68;
  float wrap = y + 0.14 * side * side - 0.13 * side + 0.016 * sin(side * 8.0 + p_phase + 6.0 * y);
  float crossWrap = y + 0.09 * side * side + 0.38 * side + 0.019 * sin(11.0 * y - side * 4.0);
  float a = abs(fract(wrap * p_turns + p_phase) - 0.5);
  float b = abs(fract(crossWrap * p_turns * 0.66) - 0.5);
  float threads = max(1.0 - smoothstep(0.027, 0.105, a), 0.8 * (1.0 - smoothstep(0.03, 0.078, b)));
  float ply = 1.0 - smoothstep(0.015, 0.05, abs(a - 0.16));
  float rim = 1.0 - smoothstep(0.0, 0.075, abs(dist + 0.04));
  float sheen = max(0.0, 1.0 - length(vec2(side + 0.38, h - 0.26) * vec2(1.26, 0.9)));
  float shade = clamp(0.32 + 0.43 * sheen - 0.27 * side + 0.14 * h + 0.19 * a, 0.0, 1.0);
  vec3 silk = mix(c1, c0, shade) * (0.48 + 0.29 * shade);
  silk = mix(silk, c2, 0.28 * rim + (0.32 + 0.34 * sheen) * threads + 0.13 * ply);
  silk *= 1.0 - 0.54 * halo(abs(cut - 0.047), 0.07);
  // A short twisted tuft leads into a cinched band at the top.
  float neck = max(abs(x + 0.028 * sin(22.0 * y)) - 0.055 - 0.45 * abs(y - 0.79), abs(y - 0.83) - 0.14);
  float tie = length(vec2(x * 0.44, (y - 0.78) + 0.14 * x)) - 0.057;
  if (min(neck, tie) < dist) {
    silk = mix(c1, c2, 0.46 + 0.36 * sin(x * 47.0 + y * 20.0));
    if (tie < neck) silk = mix(c0, c2, 0.5 + 0.45 * cos(79.0 * (y + x * 0.14)));
  }
  float body = min(dist + 0.014 * sin(p_turns * 6.283 * wrap), min(neck, tie));
  return vec4(inked(silk, body * 1.8), fillw(body, 0.22));
}`,
});
