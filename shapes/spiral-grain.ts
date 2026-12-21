import { defineShape } from '../core/define.ts';

// Inverse-map the fibres instead of rotating the whole patch. Outside the knot's
// catchment the same growth lines stay pinned to the floor throughout the play.
export const spiralGrain = defineShape({
  name: 'spiral-grain',
  about: 'A tapered swath of timber fibres wound around an oval knot.',
  params: { pass: 0, phase: 0, angle: 0, reach: 0.74, rows: 5, knot: 0.14, wave: 0.05, span: 1, weight: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.0, 0.78);
  float r = length(q);
  float a = p_angle * (1.0 - smoothstep(0.0, p_reach, r));
  vec2 wood = vec2(q.x*cos(a) + q.y*sin(a), q.y*cos(a) - q.x*sin(a));
  float x = wood.x;
  float y = wood.y;
  float bend = sin(5.0*x + p_phase + y*3.0) + 0.38*sin(11.0*x - p_phase + 7.0*y);
  float eye = length(wood * vec2(0.78, 1.25)) / p_knot;
  float fibre = y + p_wave*bend*smoothstep(0.14, 0.67, r);
  // The fibres part around the eye, and return to their original spacing beyond it.
  fibre *= 1.0 - 0.85*exp(-0.62*eye*eye);
  float grain = fibre*p_rows + 0.076*sin(16.0*fibre + p_phase) + 0.025*sin(36.0*fibre - x*4.0);
  float tooth = sin(38.0*fibre + p_phase)*0.032 + sin(87.0*fibre)*0.018;
  float edge = length(vec2(uv.x, uv.y*1.09)) + tooth - 0.89*p_span;
  float mask = fillw(edge, 0.13);
  float band = abs(fract(grain + 0.5) - 0.5);
  float ridge = p_weight*(0.41 + 0.12*sin(6.0*x + 17.0*y + p_phase));
  float line = fillw((band - ridge)/p_rows, 0.055);
  if (p_pass < 0.5) {
    float tone = 0.5 + 0.28*cos(6.283185*grain) + 0.15*sin(32.0*y + 3.0*x);
    vec3 body = mix(c1, c0, tone)*0.68;
    return vec4(mix(body, c2, line*0.76), mask*fillw(edge + 0.085, 0.16));
  }
  if (p_pass < 1.5) {
    float split = abs(fract(grain + 0.26) - 0.5);
    float fine = fillw((split - 0.17*p_weight)/p_rows, 0.035) * (1.0 - smoothstep(0.008, 0.025, PIXEL));
    float ray = fillw(0.18 - sin(4.0*x - 14.0*y + p_phase), 0.09);
    float fibres = max(line, fine*ray);
    vec3 latewood = mix(c0, c1, 0.26*smoothstep(0.17, 0.65, r));
    return vec4(mix(latewood, c2, fine*ray), mask*fibres*fillw((0.98-eye)*p_knot, 0.05));
  }
  float ring = abs(eye - 1.15) - 0.11;
  float inner = eye - 0.84;
  float rim = fillw(ring*p_knot, 0.05);
  float heart = fillw(inner*p_knot, 0.06);
  vec3 burl = mix(c1*0.45, c0, smoothstep(0.32, 0.8, eye));
  return vec4(mix(burl, c2, rim), mask*max(heart, rim));
}`,
});
