import { defineShape } from '../core/define.ts';

/** Inward accretion exposes stationary mineral bands rather than scaling a ring. */
export const sedimentBank = defineShape({
  name: 'striped-sediment-bank',
  about: 'Wind-cut silt bank with a ragged wet lip, mineral seams and coarse inclusions.',
  params: { fillIn: 0, wash: 0, strata: 4, cut: 1, phase: 0, grit: 28, lip: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 key = vec2(p_phase, 4.2 - p_phase);
  vec2 q = uv;
  q.y += 0.16 * q.x * q.x - 0.05;
  q.x += 0.12 * sin(q.y * 4.0 + p_phase) * p_cut;
  float hills = vnoise(uv * 3.3 + key) - 0.5;
  float chips = vnoise(uv * 12.0 - key) - 0.5;
  float grit = hash21(floor(uv * p_grit + key));
  float r = length(q) + p_cut * (0.27 * hills + 0.062 * chips);
  float shore = r - 0.74 + 0.036 * (grit - 0.5);
  float wet = -shore - p_fillIn + (chips + grit - 0.5) * 0.066;
  float gone = p_wash - 0.76 + r + p_wash * (hills * 0.46 + chips * 0.27 + grit * 0.12);
  float d = max(max(shore, wet), gone);

  // Accumulated beds stay put as the newest seam advances into the hollow.
  float bed = q.y + 0.17 * sin(3.4 * q.x + p_phase) + 0.15 * hills;
  float level = (bed + 0.24 * r + chips * 0.045) * p_strata + p_phase;
  float band = fract(level + 0.12);
  float seam = smoothstep(0.24, 0.32, band) - smoothstep(0.64, 0.69, band);
  float ridge = smoothstep(0.68, 0.73, band) - smoothstep(0.88, 0.93, band);
  vec3 rock = mix(c0, c1, seam);
  rock = mix(rock, c2, ridge);
  rock *= (0.76 + 0.24 * grit) * (0.94 + 0.12 * hills);
  rock = mix(rock, c2, 0.68 * step(0.93, grit));
  float front = smoothstep(-p_lip, -0.012, wet);
  rock = mix(rock, c2, front);
  rock *= 1.0 - 0.32 * smoothstep(-0.075, -0.014, shore);
  return vec4(inked(rock, d * 1.9), fillw(d, 0.13));
}`,
});
