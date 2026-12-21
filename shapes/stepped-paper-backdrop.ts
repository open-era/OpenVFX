import { defineShape } from '../core/define.ts';

export const steppedPaper = defineShape({
  name: 'stepped-paper-backdrop',
  about: 'A strip of fibrous card with stair-cut edges, turned tips and a narrow cast shadow.',
  params: { shift: 0, left: -0.3, right: 1.3, rows: 6, rise: 0.34, fold: 0.045, grain: 0.25, pulp: 1, exposure: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv + 1.0) * 0.5;
  q.x -= p_shift;
  vec2 paper = q * vec2(ASPECT, 1.0) + vec2(p_pulp, 0.0);
  float tooth = vnoise(paper * 93.0) - 0.5;
  float lint = hash21(floor(paper * vec2(97.0, 219.0))) - 0.5;
  float cut = (tooth + lint * 0.46) * 0.009;
  float row = (q.y + cut) * p_rows;
  float run = p_rise / p_rows;
  float x = q.x - (floor(row) + 0.5 - 0.5 * p_rows) * run - cut;
  float y = fract(row) / p_rows;
  float a = (x - p_left) * ASPECT;
  float b = (p_right - x) * ASPECT;
  float stepWidth = run * ASPECT;
  // Each tread is also bounded by the neighbouring riser. Use its distance at the elbow.
  float up = 1.0 / p_rows - y;
  float nearL = min(a, length(max(vec2(up, a - stepWidth), vec2(0.0))));
  float nearR = min(b, length(max(vec2(y, b - stepWidth), vec2(0.0))));
  float edge = min(nearL, nearR);
  float lip = min(p_fold, min(0.61 * stepWidth, 0.62 / p_rows));
  float corner = b + y;
  float dogEar = min(corner - lip, min(lip - b, lip - y));
  float d = max(-edge, 0.7071 * (lip - corner));
  float shade = 0.86 + (0.66 * tooth + 0.26 * lint) * p_grain;
  float crease = abs(x - mix(p_left, p_right, 0.54) + q.y * 0.08);
  shade -= 0.07 * (1.0 - smoothstep(0.0, 0.018, crease));
  vec3 stock = mix(c0, c1, 0.22) * shade;
  float turn = fillw(-dogEar, 0.014);
  stock *= 0.72 + 0.28 * smoothstep(0.0, 0.014, max(-dogEar, 0.0));
  stock = mix(stock, mix(c1, c2, 0.72 + 0.19 * tooth), turn);
  float fibre = 1.0 - smoothstep(0.0, 0.006, abs(d));
  stock = mix(stock, c2, fibre * 0.63);
  float face = fillw(d, 0.05);
  float shadow = 0.42 * (1.0 - smoothstep(0.0, 0.032, d));
  return vec4(p_exposure * mix(c0 * 0.13, inked(stock, d * 9.0), face), mix(shadow, 1.0, face));
}`,
});
