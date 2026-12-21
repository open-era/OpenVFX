import { defineShape } from '../core/define.ts';

// Three panels of one rippling cloth panel: the soft wall glow behind it, the fabric body, and its studded trim band.
export const fabricTrim = defineShape({
  name: 'fabric-trim',
  about: 'A rippling cloth panel with a studded hem band that swells and heats with each pulse.',
  params: {
    part: 0, folds: 5, ripple: 0.62, sway: 0.03, trimWidth: 0.115, glowReach: 0.095,
    beads: 8, phase: 0, motion: 1, pulse: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float ph = 6.2831853 * U;
  float calm = p_motion;
  // Wavy hem: the loose edges billow in and out, one and two whole waves per pulse cycle so the loop closes.
  float sx = 0.58 * sin(uv.y * 2.4 + p_phase + ph) + 0.42 * sin(uv.y * 5.2 - p_phase + 2.0 * ph);
  float sy = 0.58 * sin(uv.x * 2.2 - p_phase + ph) + 0.42 * sin(uv.x * 4.6 + p_phase - 2.0 * ph);
  vec2 halfSize = vec2(0.78 + p_sway * sx * calm, 0.76 + p_sway * sy * calm);
  float corner = 0.09;
  vec2 box = abs(uv) - (halfSize - corner);
  float sd = length(max(box, 0.0)) + min(max(box.x, box.y), 0.0) - corner;
  float inside = -sd;
  float vertical = step(halfSize.x - abs(uv.x), halfSize.y - abs(uv.y));
  float along = mix(uv.x, uv.y, vertical);

  // Folds rolling down the fabric, gently breathing with the pulse.
  float wob = 0.35 * sin(ph) * calm;
  float fold = sin(uv.x * 3.14159 * p_folds + p_phase + 0.55 * sin(uv.y * 2.6 + p_phase) + wob);
  float cross = sin(uv.y * 3.2 + uv.x * 1.1 + p_phase * 1.7);
  float ripple = sin(uv.y * 3.2 + uv.x * 1.1 + p_phase * 1.7 + ph);
  float light = clamp(0.5 + p_ripple * (0.62 * fold + 0.20 * cross + 0.16 * calm * ripple), 0.0, 1.0);

  float tw = p_trimWidth * (0.70 + 0.60 * p_pulse);
  float hot = smoothstep(0.12, 0.92, p_pulse);

  if (p_part < 0.5) {
    // Fabric body (c0: secondary, c1: primary, c2: accent).
    vec3 cloth = mix(c0, c1, 0.72 * smoothstep(0.25, 0.90, light));
    cloth *= 0.80 + 0.20 * smoothstep(0.0, 0.55, light);
    cloth = mix(cloth, c2, 0.55 * smoothstep(0.72, 0.99, light));
    float spill = halo(max(inside - tw, 0.0), max(0.12, p_glowReach * 1.7)) * p_pulse;
    cloth = mix(cloth, c1, 0.70 * spill);
    return vec4(inked(cloth, sd), fill(sd));
  }

  if (p_part < 1.5) {
    // Studded trim band (c0: primary, c1: core, c2: secondary).
    float dBand = max(-inside, inside - tw);
    float across = clamp(inside / max(tw, 1e-4), 0.0, 1.0);
    float shade = 0.60 + 0.40 * light;
    vec3 band = mix(c2 * 0.9, c0, smoothstep(0.0, 0.38, across));
    band = mix(band, c0, 0.30 * smoothstep(0.40, 0.95, light));
    band *= 0.84 + 0.16 * shade;
    band = mix(band, c1, hot * (0.25 + 0.50 * across));
    // Dashed stitching just inside the trim.
    float pipOff = tw + 0.036;
    float dash = abs(fract(along * p_beads * 2.0) - 0.5);
    float stitchD = max(abs(inside - pipOff) - 0.011, (dash - 0.27) / (p_beads * 2.0));
    float stitchA = fillw(stitchD, 0.025);
    vec3 stitchCol = mix(c0, c1, 0.25 + 0.55 * hot);
    // Row of round studs down the middle of the band.
    float cell = fract(along * p_beads) - 0.5;
    float studR = min(tw * 0.28, 0.42 / p_beads);
    float studD = length(vec2(inside - tw * 0.5, cell / p_beads)) - studR;
    float studA = fillw(studD, 0.03);
    vec3 studCol = mix(c0, c1, 0.30 + 0.65 * hot);

    vec3 col = inked(band, dBand * max(1.0, 0.09 / max(tw, 0.03)));
    float a = fillw(dBand, 0.08);
    col = mix(col, stitchCol, stitchA);
    a = max(a, stitchA);
    col = mix(col, studCol, studA);
    a = max(a, studA);
    return vec4(col, a);
  }

  // Soft halo spilling outside the hem (c0: primary, c1: accent, c2: core).
  float outD = max(sd, 0.0);
  float reach = p_glowReach * (0.65 + 0.55 * p_pulse);
  float g = halo(outD, max(reach, 1e-3)) * (0.35 + 0.65 * p_pulse);
  vec3 hcol = mix(c1, c0, smoothstep(0.15, 0.70, g));
  hcol = mix(hcol, c2, (0.25 + 0.45 * p_pulse) * smoothstep(0.55, 1.0, g));
  float rimW = 0.026 + 0.052 * p_pulse;
  float dRim = max(sd - rimW, -sd);
  float flatA = fillw(dRim, 0.22);
  float softA = step(0.2, EDGE) * EDGE * g;
  return vec4(hcol, max(softA, step(EDGE, 0.2) * flatA));
}`,
});
