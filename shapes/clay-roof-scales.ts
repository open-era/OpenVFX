import { defineShape } from '../core/define.ts';

/** Each course is laid over the heads of the previous course, starting at the eave. */
export const clayCourse = defineShape({
  name: 'clay-roof-course',
  about: 'Staggered fired tiles with round toes, thick lower lips and fluted faces.',
  params: { row: 0, rows: 5, count: 8, roundness: 0.58, taper: 0.25, salt: 0, seat: 1, sun: 0, beam: 0, shine: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float rise = (uv.y + 0.68) / 1.26;
  float breadth = 0.91 - p_taper * rise;
  float x = (uv.x - 0.065 * (rise - 0.5)) / max(breadth, 0.42);
  float slot = (x + 1.0) * 0.5 * p_count + 0.5 * mod(p_row, 2.0);
  float u = fract(slot) * 2.0 - 1.0;
  float kiln = hash21(vec2(floor(slot) + p_salt, p_row + 2.0));
  float h = 1.26 / p_rows;
  float v = rise * p_rows - p_row - 0.055 * (kiln - 0.5);
  float arc = p_roundness * (1.0 - sqrt(max(0.0, 1.0 - u * u)));
  float lip = v - arc;
  float side = (abs(x) - 1.0) * breadth;
  float head = min(1.0 + p_roundness + 0.1, p_rows - p_row + 0.03);
  float toe = lip;
  float laidHead = mix(arc - 0.16, head, p_seat);
  float d = max(side, max(-toe, v - laidHead) * h);
  float bevel = min(toe, (1.0 - abs(u)) * 0.55);
  float crown = 1.0 - smoothstep(0.04, 0.98, abs(u + 0.27));
  float light = 1.0 - smoothstep(0.04, 0.42, abs(uv.x + 0.38 * uv.y - p_beam));
  if (p_sun > 0.5) {
    float streak = length(vec2(u + 0.36 - 0.12 * lip, (lip - 0.52) * 0.50)) - 0.17;
    float glint = max(streak + 0.32 * (1.0 - light * p_shine), 0.1 - bevel);
    return vec4(mix(c1, c0, light), fillw(max(d, glint * h), 0.045));
  }
  float above = 1.0 - abs(u);
  float shadowEdge = 1.0 + p_roundness * (1.0 - sqrt(max(0.0, 1.0 - above * above)));
  float shade = smoothstep(-0.34, -0.015, v - shadowEdge);
  float line = smoothstep(0.015, 0.072, bevel);
  vec3 face = mix(c1, c0, 0.30 + 0.55 * crown + 0.14 * kiln);
  face = mix(face, c2, 0.34 * crown + 0.18 * kiln);
  face *= (0.73 + 0.27 * kiln) * (1.0 - 0.54 * shade);
  face *= 0.94 + 0.12 * vnoise(vec2(u * 8.0, v * 18.0) + p_salt);
  face = mix(0.35 * c1, face, smoothstep(0.075, 0.12, toe));
  face = mix(face, c2, 0.62 * (1.0 - smoothstep(0.012, 0.045, abs(toe - 0.14))));
  face *= mix(0.29, 1.0, line);
  return vec4(inked(face, d * 4.0), fillw(d, 0.085));
}`,
});

export const clayRidge = defineShape({
  name: 'clay-roof-ridge',
  about: 'A roll of interlocking half-round cap tiles over the top course.',
  params: { count: 5, taper: 0.25, cap: 0.09, laid: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float span = 0.96 - p_taper;
  float x = uv.x - 0.0325;
  float y = uv.y - 0.60;
  float f = fract(0.5 * (x / span + 1.0) * p_count);
  float radius = p_cap * (1.0 - 0.14 * f) * p_laid;
  float d = length(vec2(max(0.0, abs(x) - span + radius), y)) - radius + 0.03 * (1.0 - p_laid);
  float t = y / max(0.001, radius);
  vec3 col = mix(c1 * 0.38, c0, smoothstep(-0.95, 0.2, t));
  col = mix(col, c2, 0.83 * (1.0 - smoothstep(0.06, 0.44, abs(t - 0.44))));
  col *= 0.42 + 0.58 * smoothstep(0.0, 0.11, f);
  return vec4(inked(col, d * 3.5), fillw(d, 0.09));
}`,
});
