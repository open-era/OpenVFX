import { defineShape } from '../core/define.ts';

/** A climbing cabin: rounded shell, three lit view windows and clamp collars. c0 lit shell, c1 shade, c2 windows and rim. */
export const spaceClimber = defineShape({
  name: 'space-climber',
  about: 'A climbing elevator cabin with lit window slots and clamp collars: c0 lit shell, c1 shade, c2 windows and rim.',
  params: { lit: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(ASPECT, 1.0);
  float r = ASPECT * 0.80;
  float h = 0.94 - r;
  float bodyD = length(vec2(p.x, max(abs(p.y) - h, 0.0))) - r;
  float shade = clamp(0.5 + 0.42 * (p.x / max(r, 0.001)) + 0.18 * (p.y / 0.94), 0.0, 1.0);
  vec3 col = mix(c1, c0, shade);
  // Clamp collars near the top and bottom of the shell.
  float band = fillw(abs(abs(p.y) - 0.68) - 0.075, 0.35);
  col = mix(col, c1, 0.75 * band);
  col = mix(col, c2, 0.38 * band);
  // Three view windows stacked down the shell.
  float win = 0.0;
  for (int i = 0; i < 3; i++) {
    float cy = 0.42 - float(i) * 0.42;
    vec2 q = abs(p - vec2(0.0, cy)) - vec2(r * 0.52, 0.070);
    float wd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.028;
    win = max(win, fillw(wd, 0.22));
  }
  win *= p_lit * (0.72 + 0.28 * sin(T * 5.0 + PLAY * 31.0));
  col = mix(col, c2, clamp(win, 0.0, 1.0) * 0.95);
  // Bright rim along the shell.
  float rim = stroke(bodyD, 0.040);
  col = mix(col, c2, 0.55 * rim * (1.0 - 0.5 * clamp(win, 0.0, 1.0)));
  return vec4(inked(col, bodyD), fill(bodyD));
}`,
});

/** Floor ticks along the cable; the tick nearest the climber lights as it passes. */
export const floorScale = defineShape({
  name: 'floor-scale',
  about: 'Floor ticks along a vertical cable: c0 primary ticks, c1 major ticks, c2 the tick lit as the climber reaches it.',
  params: { ticks: 7, climb: 0.5, gap: 0.035, sway: 0, wave: 0, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(ASPECT, 1.0);
  float y = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  float span = max(p_ticks, 1.0);
  float cell = y * span;
  float id = floor(cell);
  float dy = abs(fract(cell) - 0.5) / span;
  float center = p_sway * sin(3.14159265 * y) * p_wave;
  float x = abs(p.x - center);
  float gap = max(p_gap, 0.01);
  float outer = max(ASPECT * 0.28, ASPECT * 0.90 - abs(p_sway));
  float block = mod(id, 4.0) < 0.5 ? 1.0 : 0.0;
  float thick = mix(0.008, 0.014, block);
  float sd = max(max(dy - thick, gap - x), x - outer);
  float ddy = y - p_climb;
  float near = exp(-22.0 * ddy * ddy);
  vec3 base = mix(c0, c2, 0.22 + 0.34 * block);
  vec3 col = mix(base, c2, clamp(near * 1.2, 0.0, 1.0));
  float keep = smoothstep(0.02, 0.06, y) * smoothstep(0.02, 0.06, 1.0 - y);
  return vec4(inked(col, sd), fillw(sd, 0.20) * keep * p_bloom);
}`,
});
