import { defineShape } from '../core/define.ts';

// The straight section extends from -span to +span, in units of the track radius.
export const liquidSliderTrack = defineShape({
  name: 'liquid-slider-track',
  about: 'A graduated glass channel with a recessed bore and rolled rim.',
  params: { span: 5, ticks: 8 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_span + 1.5, 1.5);
  float r = length(vec2(max(abs(q.x) - p_span, 0.0), q.y));
  float d = r - 0.94;
  vec3 bore = c0 * (0.22 + 0.13 * (1.0 - q.y));
  float i = (q.x / p_span + 1.0) * 0.5 * p_ticks;
  float dx = abs(i - floor(i + 0.5)) * 2.0 * p_span / p_ticks;
  float tick = max(dx - 0.042, abs(q.y - 0.44) - 0.16);
  bore = mix(bore, c2, fillw(tick, 0.1) * step(abs(q.x), p_span + 0.1));
  vec3 rim = mix(c0, c1, 0.45 + 0.46 * q.y);
  rim = mix(rim, c2, fillw(abs(r - 0.83) - 0.041, 0.12));
  vec3 col = mix(rim, bore, fillw(r - 0.74, 0.3));
  return vec4(inked(col, d), fillw(d, 0.4));
}`,
});

export const liquidSliderWave = defineShape({
  name: 'liquid-slider-wave',
  about: 'Two rolling crests and trapped air behind the moving stop of a slider.',
  params: { span: 5, front: 0, phase: 0, wave: 0.2, cells: 9, flow: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_span + 1.5, 1.5);
  float wall = length(vec2(max(abs(q.x) - p_span, 0.0), q.y)) - 0.70;
  float crest = 0.27 + p_wave * (sin(2.45*q.x - p_flow + p_phase) + 0.32*sin(4.1*q.x - 1.3*p_flow));
  float back = 0.36 + p_wave * 0.73 * sin(2.9*q.x + p_flow * 0.64 + p_phase);
  float d = max(wall, max(q.x - p_front, q.y - max(crest, back)));
  vec3 water = mix(c0, c1, clamp(0.45 - 0.72*q.y, 0.0, 1.0));
  water = mix(c1, water, fillw(q.y - crest, 0.18));
  water = mix(water, c2, fillw(abs(q.y - crest + 0.055) - 0.051, 0.12));
  // A cell stays inside the glass. The air pocket rolls with the current, not with world wind.
  float cell = (q.x + p_span) * p_cells / (2.0*p_span);
  float key = floor(cell) + p_phase;
  float roll = key * 5.73 + p_flow * 0.66;
  float spacing = p_span / p_cells;
  vec2 bubble = vec2((fract(cell) - 0.5) * 2.0 * spacing - min(0.09, spacing * 0.16) * sin(roll),
                     q.y + 0.23 - 0.15*cos(roll));
  float radius = min(spacing * 0.59, 0.156 + 0.053*sin(key*3.48));
  float pearl = length(bubble) - radius;
  water = mix(water, c0 * 0.62, fillw(pearl, 0.14));
  float lip = 0.041 + 0.023 * smoothstep(-radius, radius, bubble.y - bubble.x*0.5);
  water = mix(water, c2, fillw(abs(pearl) - lip, 0.08));
  return vec4(inked(water, d*2.5), fillw(d, 0.24));
}`,
});

export const liquidSliderThumb = defineShape({
  name: 'liquid-slider-thumb',
  about: 'A raised round thumb with a water drop inset into its face.',
  params: { gleam: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.92;
  vec3 bezel = mix(c1, c0, 0.5 + 0.5*uv.y);
  bezel = mix(bezel, c2, fillw(abs(r - 0.76) - 0.074, 0.12));
  vec3 face = mix(c1, c0, smoothstep(-0.65, 0.7, uv.y) * 0.42 + p_gleam*0.26);
  face *= 0.56 + 0.22 * smoothstep(0.24, 0.61, r);
  vec2 q = uv + vec2(0.0, 0.117);
  float drop = q.y < 0.135 ? length(q) - 0.30 : abs(q.x)*0.893 + q.y*0.45 - 0.30;
  face = mix(face, c2, fillw(drop, 0.35));
  face = mix(face, c0, fillw(length(q - vec2(-0.121, -0.054)) - 0.069, 0.08));
  vec3 col = mix(bezel, face, fillw(r - 0.63, 0.3));
  return vec4(inked(col, d), fillw(d, 0.45));
}`,
});
