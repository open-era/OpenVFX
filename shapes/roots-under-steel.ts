import { defineShape } from '../core/define.ts';

/** A row of through slots reveals the growth on the far side of this plate. */
export const rootGrate = defineShape({
  name: 'root-grate',
  about: 'Brushed steel sill with countersunk fasteners, cut corners and deep vents.',
  params: { slot: 0.12, tint: 0, glint: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * 0.31);
  vec2 edge = abs(q) - vec2(0.96, 0.276);
  float rim = max(max(edge.x, edge.y), (edge.x + edge.y + 0.075) * 0.707);
  vec2 v = vec2(q.x - 0.222 * clamp(floor(q.x / 0.222 + 0.5), -3.0, 3.0), q.y - 0.018);
  vec2 a = abs(v) - vec2(p_slot * 0.5, 0.154);
  float hole = max(max(a.x, a.y), (a.x + a.y + 0.028) * 0.707);
  float d = max(rim, -hole);
  float grain = hash21(vec2(floor(q.x * 3.0 + p_phase), floor(q.y * 260.0)));
  float sweep = q.x - 0.54 * q.y - p_glint;
  float spec = 1.0 - smoothstep(0.02, 0.26, abs(sweep));
  float gloss = 0.35 + 0.19 * q.y + 0.08 * grain + 0.31 * spec;
  gloss += 0.12 * step(0.11, q.y) - 0.18 * step(q.y, -0.15);
  if (rim > -0.036) gloss = q.y > 0.0 ? 0.93 : 0.09;
  if (hole < 0.022) gloss = v.y < -0.12 || v.x > 0.04 ? 0.8 : 0.06;
  if (q.y < -0.193 && q.y > -0.226) gloss = 0.06;
  vec2 stud = vec2(abs(q.x) - 0.85, q.y - 0.01);
  float bolt = length(stud);
  if (bolt < 0.074) {
    gloss = bolt > 0.056 ? 0.04 : 0.60 + 5.4 * stud.y;
    if (abs(stud.y + 0.62 * stud.x) < 0.012 && bolt < 0.042) gloss = 0.06;
  }
  vec3 steel = mix(c0 * 0.26, c1, smoothstep(0.0, 0.76, gloss));
  steel = mix(steel, c2, smoothstep(0.56, 1.0, gloss));
  float value = (steel.r + steel.g + steel.b) / 3.0;
  steel = mix(vec3(value), steel, mix(0.15, 1.0, p_tint));
  return vec4(inked(steel, 3.5 * d), fillw(d, 0.07));
}`,
});
