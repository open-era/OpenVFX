import { defineShape } from '../core/define.ts';

/**
 * A flexible membrane with a light-facing cleft and suspended vesicles.
 * `part` -1 draws the whole cell in one layer (the original drawing); 0 draws the membrane body alone; 1 draws the
 * vesicles and glint as a straight-alpha overlay, so the cell can stand upright in space with its inner bodies on
 * layers of their own. The two split parts composite back to the single drawing.
 */
export const recoilCell = defineShape({
  name: 'recoil-cell',
  about: 'A scalloped cell wall that tucks in on the left as the cytoplasm surges right, split into body and inner layer.',
  params: { pinch: 0, phase: 0, shine: 0, grain: 1, part: -1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x -= p_pinch * 0.37 * exp(-18.0 * q.y * q.y) * (1.0 - smoothstep(-0.4, -0.08, q.x));
  float a = atan(q.y, q.x + 0.00001);
  float r = length(q);
  float ripple = 0.043 * sin(3.0*a + p_phase) + 0.024 * cos(5.0*a - p_phase) + 0.017 * sin(8.0*a + 1.7*p_phase);
  float d = r - 0.71 - ripple;
  float lit = 1.0 - smoothstep(-0.68, 0.05, q.x);
  float rim = smoothstep(-0.17, -0.095, d);
  vec3 gel = mix(c0, c1, 0.19 + 0.43 * smoothstep(-0.45, 0.6, q.x + q.y * 0.37));
  gel = mix(gel, c1, rim);
  gel = mix(gel, c0, stroke(d + 0.054, 0.068));
  gel = mix(gel, c2, (0.26 + 0.74*p_shine) * lit * smoothstep(-0.28, -0.04, d));
  float glint = smoothstep(0.32, 0.53, q.y) * (1.0 - smoothstep(0.18, 0.38, abs(q.x + 0.19)));
  // Suspended vesicles and glint as one straight-alpha overlay: P premultiplied colour, A its coverage.
  vec3 P = vec3(0.0);
  float A = 0.0;
  for (int i = 0; i < 7; ++i) {
    float j = float(i);
    float b = 0.9*j + 0.21*p_phase + 0.2*sin(j*3.5 + PLAY*6.28);
    vec2 spot = vec2(cos(b), sin(b)) * (0.44 + 0.062*sin(5.0*j + p_phase));
    float bead = length(q - spot) - (0.079 + 0.029*cos(j*3.0))*p_grain;
    float f1 = fillw(bead, 0.08);
    float f2 = 0.96*fillw(bead + 0.026*p_grain, 0.05);
    P = P * (1.0 - f1) + c1 * f1;
    A = A + f1 * (1.0 - A);
    P = P * (1.0 - f2) + c2 * f2;
    A = A + f2 * (1.0 - A);
  }
  float g = glint * stroke(d + 0.072, 0.05);
  P = P * (1.0 - g) + c2 * g;
  A = A + g * (1.0 - A);
  // Split parts carry the additive glow share (uQ.x) in their coverages so the stack blends exactly as one layer.
  float edge = max(fill(d), EDGE*0.32*halo(abs(d), 0.12));
  float keep = 1.0 - A*edge*(1.0 - uQ.x);
  if (p_part > -0.5 && p_part < 0.5) {
    float bodyA = keep > 0.0001 ? edge * (1.0 - A) / keep : 0.0;
    return vec4(inked(gel, d), bodyA);
  }
  if (p_part > 0.5) {
    if (A < 0.001) return vec4(0.0);
    // Pixel themes quantise coverage, so the overlay carries the whole blended colour at the membrane's coverage.
    if (uStyle.x > 0.5) return vec4(inked(gel * (1.0 - A) + P, d), edge);
    return vec4(inked(P / A, d), A * edge);
  }
  gel = gel * (1.0 - A) + P;
  return vec4(inked(gel, d), edge);
}`,
});
