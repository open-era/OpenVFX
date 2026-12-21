import { defineShape } from '../core/define.ts';

/** A sheet of tumbling cinders carried by a current. Work backwards through the current
 * before looking up a cell, so a fleck keeps its roll, colour and ignition time in flight.
 * `span` maps the quad onto the sheet: above 1 the field fills the quad further out and fades
 * to nothing at its border, so the quad edge never cuts a fleck. */
export const emberCurrent = defineShape({
  name: 'ember-current',
  about: 'Wind-bent flecks of coal that catch the light edge-on as they roll.',
  params: {
    cells: 7, radius: 0.1, travel: 1, rise: 0.2, curl: 0.1, band: 1, tail: 1,
    phase: 0, glint: 1, heat: 1, calm: 0, tint: 0, span: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float t = U;
  float seed = p_phase * 6.283185;
  vec2 suv = uv * p_span;
  float edgeFade = 1.0 - smoothstep(0.998, 1.0, max(abs(suv.x), abs(suv.y)));
  float flow = t * (1.15 - 0.15 * t);
  float drift = flow * p_travel;
  float x = suv.x - drift;
  float y = suv.y - p_rise * t * t - p_curl * sin(3.7 * x + 4.1 * t + seed);
  x -= p_curl * (0.65 * sin(4.2 * y + seed + 3.1 * t) + 0.3 * sin(8.0 * y - 2.5 * t));
  vec2 grid = vec2(x * ASPECT, y) * p_cells + vec2(19.0, 33.0) * p_phase;
  vec2 cell = floor(grid);
  float a = hash21(cell + vec2(5.7, 0.3));
  float b = hash21(cell + vec2(2.9, 7.8));
  float c = hash21(cell + vec2(4.8, 1.2));
  float roll = (a * 6.283185 + t * (6.0 + 6.0 * c) * (1.0 - 0.76 * p_calm));
  vec2 q = fract(grid) - 0.5 - (vec2(a, b) - 0.5) * 0.57;
  float turn = 0.25 * sin(roll) + (b - 0.5) * 0.68;
  vec2 r = vec2(q.x + turn * q.y, q.y - turn * q.x);
  float catchLight = pow(max(0.0, cos(roll)), 8.0);
  float heat = 0.5 + 0.5 * sin(roll * 0.77 + b * 6.28);
  float front = -1.38 + t * 2.76 + 0.22 * sin(3.6 * suv.y - 5.3 * t) - 0.12 * suv.y;
  float across = suv.x - front;
  float wave = 1.0 - smoothstep(0.06, 0.47, abs(across) * (across > 0.0 ? 1.85 : 0.61));
  float lit = mix(1.0, wave, p_band);
  float life = smoothstep(0.0, 0.14, t) * (1.0 - smoothstep(0.74, 0.985, t));
  float rad = p_radius * (0.54 + 0.52 * c) * (0.67 + 0.33 * heat + 0.34 * catchLight) * sqrt(lit * life);
  vec2 local = r / max(rad, 0.0001);
  float reach = p_tail * (0.72 + 0.54 * b);
  float along = local.x / reach;
  float edge = abs(local.y + 0.14 * along * sin(roll)) * (1.18 + 0.38 * sin(roll));
  float d = max(-along * 0.72 + edge, along * 1.85 + edge * edge) - 1.0;
  float star = min(abs(local.x) * 0.47 + abs(local.y) * 2.5, abs(local.y) * 0.59 + abs(local.x) * 3.2);
  d = min(d, star - p_glint * catchLight);
  float body = fillw(d * rad / p_cells, rad / p_cells);
  float ember = halo(length(local * vec2(0.75, 1.0)), 2.65) * EDGE * (0.28 + 0.37 * heat);
  float mask = 1.0 - smoothstep(0.19, 0.21, max(abs(q.x), abs(q.y)));
  float bright = clamp(0.04 + 0.57 * heat + 0.31 * catchLight, 0.0, 1.0);
  vec3 base = mix(c1, c0, bright);
  vec3 hot = mix(base, c2, clamp(p_tint + p_heat * (0.12 + 0.75 * catchLight) * body, 0.0, 1.0));
  float opacity = max(body, ember) * mask * smoothstep(0.0, 0.12, life * lit) * edgeFade;
  return vec4(inked(hot, d * 0.32), opacity);
}`,
});
