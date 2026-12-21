import { defineShape } from '../core/define.ts';

/** The wet edge advances through a fixed field of fibres, not a moving noise texture. */
export const watercolorFront = defineShape({
  name: 'watercolor-front',
  about: 'A scalloped wash with pigment pooled in a double tide mark and dry speckles in the interior.',
  params: { front: 0, span: 0.6, bend: 0.2, line: 0.04, tooth: 1, phase: 0, lean: 0, soak: 1, wet: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 paper = uv + vec2(PLAY * 11.0, PLAY * 4.7);
  float pulp = vnoise(paper * 14.0);
  float grain = vnoise(paper * 62.0);
  float tooth = (pulp - 0.5) * 0.058 + (grain - 0.5) * 0.027;
  vec2 q = paper * vec2(2.6, 3.7) + vec2(p_phase, -p_phase);
  float bloom = vnoise(q);
  float lobes = vnoise(q * 2.6);
  float wave = (bloom - 0.5) * 1.6 + (lobes - 0.5) * 0.52;
  float y = uv.y + 0.13 * sin(uv.x * 4.0 + p_phase);
  float x = uv.x - p_front + y * p_lean + wave * p_bend;
  // Backruns collect in the valleys behind the advancing line.
  float tip = x + 0.43 * y * y;
  float heel = -x - p_span * (0.86 + 0.42 * pulp) + 0.24 * y * y;
  float edge = max(tip, heel);
  float border = length(uv * vec2(0.97, 1.06)) - 0.85 + (bloom - 0.5) * 0.13;
  float d = max(edge, border) + tooth * p_tooth;
  float line = max(PIXEL * 1.15, p_line * (0.6 + 0.8 * pulp));
  float rim = stroke(d + line * 0.46, line);
  float echo = stroke(d + 1.55 * line + 0.052 * lobes, 0.38 * line) * smoothstep(0.32, 0.67, pulp);
  float pool = max(rim, echo);
  float pigment = clamp(0.18 + 0.55 * bloom + 0.27 * grain + 0.18 * pulp, 0.0, 1.0);
  float density = smoothstep(0.0, 0.19, d + 0.19);
  vec3 tint = mix(c0, c1, smoothstep(0.36, 0.91, pigment));
  vec3 paint = mix(tint, c2, max(pool, density * 0.52));
  float inside = fillw(d, 0.13);
  float wash = inside * (0.14 + 0.38 * pigment + 0.16 * density) * p_soak;
  float coverage = max(wash, pool * (0.77 + 0.23 * grain));
  if (EDGE < 0.2) {
    float patches = step(0.86 - 0.19 * p_soak, 0.65 * bloom + 0.26 * pulp + 0.09 * grain + 0.19 * density);
    coverage = max(step(0.45, pool), patches * inside);
    coverage *= step(1.0 - p_wet, 0.25 * grain + 0.75 * bloom);
  } else {
    coverage *= p_wet;
  }
  return vec4(inked(paint, d * 5.0), coverage);
}`,
});
