import { defineShape } from '../core/define.ts';

/** One strip, with both ends pinned. The front rolls over a darker reverse at each fold. */
export const wallRibbon = defineShape({
  name: 'wall-ribbon',
  about: 'A backlit ribbon with an undulating fold and a bright moving selvage.',
  params: { phase: 0, wave: 0.2, sag: 0.1, width: 0.3, shine: 1, folds: 1.3, clock: 0, reach: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float along = uv.x * 1.12;
  float x = clamp(along * 0.5 + 0.5, 0.0, 1.0);
  float pin = 4.0 * x * (1.0 - x);
  float a = 6.2831853 * (p_folds * x - p_clock) + p_phase;
  float center = pin * (p_wave * sin(a) - p_sag);
  float roll = cos(a + 0.55);
  float w = p_width * (1.0 - pin * 0.72 * roll * roll);
  float v = (uv.y - center) / max(w, 0.001);
  float cut = 1.14 - p_reach + 0.055 * clamp(v, -1.0, 1.0) - abs(along);
  float d = max(abs(uv.y - center) - w, max(cut * 2.5, (abs(along) - 1.0) * 3.0));
  float light = 0.5 + 0.5 * sin(a + v * 0.65);
  float front = smoothstep(0.12, 0.85, light);
  float hem = smoothstep(0.55, 0.84, abs(v));
  float gleam = pow(max(0.0, cos(6.2831853 * (x - p_clock) + p_phase)), 10.0);
  vec3 base = mix(c1, c0, 0.2 + 0.8 * front);
  vec3 silk = mix(base, c2, min(1.0, hem * 0.7 + gleam * 0.8 * p_shine));
  float body = fillw(d, w);
  float haze = EDGE * 0.45 * p_shine * halo(max(0.0, d), w * 1.9);
  return vec4(mix(c0, inked(silk, d * 2.8), body), max(body, haze));
}`,
});

/** The base flares out below the shaft. Each ribbon meets a lit metal collar. */
export const wallPost = defineShape({
  name: 'wall-post',
  about: 'A faceted fence post with foot, luminous sockets and a pointed crystal finial.',
  params: { rows: 4, flash: 0.6, rise: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float y = (uv.y + 0.96) / max(0.001, p_rise) - 0.96;
  float x = abs(uv.x);
  float foot = 1.0 - smoothstep(-0.88, -0.70, y);
  float row = (y + 0.72) * (p_rows - 1.0) / 1.34;
  float slot = abs(row - clamp(floor(row + 0.5), 0.0, p_rows - 1.0)) * 1.34 / (p_rows - 1.0);
  float collar = 1.0 - smoothstep(0.041, 0.058, slot);
  float width = 0.4 + foot * 0.48 + 0.24 * collar;
  float shaft = max(x - width, max(-0.96 - y, y - 0.74));
  float gem = (abs(y - 0.818) + x * 0.215 - 0.158) * 3.0;
  float d = min(shaft, gem);
  float face = 0.2 + 0.58 * step(uv.x, -0.08) - 0.16 * step(0.26, uv.x);
  vec3 metal = mix(c0, c1, face);
  metal = mix(metal, c1, max(collar, 1.0 - smoothstep(0.01, 0.026, abs(y + 0.87))));
  vec3 jewel = mix(c1, c2, (0.3 + 0.7 * step(uv.x, 0.0)) * p_flash);
  vec3 paint = mix(metal, jewel, max(1.0 - smoothstep(0.012, 0.029, slot), step(gem, shaft)));
  return vec4(inked(paint, d * 1.6), fillw(d, 0.22));
}`,
});
