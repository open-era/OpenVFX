// Custom shapes for water.sea-serpent-coil-wake: an elongated rolling sea-serpent coil with swept dorsal spines
// and a churning waterline foam wake collar.
import { defineShape } from '../core/define.ts';

/**
 * Rolling arched sea-serpent ridge with swept-back dorsal fin spines, glossy scale ribs, a trailing lower crest,
 * shedding water streaks and a frothy waterline foam collar.
 * c0 = deep serpent flank (secondary), c1 = wet arched scale back (primary), c2 = dorsal sheen, water streaks & foam collar (accent).
 */
export const serpentHump = defineShape({
  name: 'serpent-hump',
  about: 'An elongated rolling sea-serpent hump with swept dorsal spines and shedding sheets of water.',
  params: { arch: 0.8, roll: 0.3, spines: 7, thick: 0.26, shed: 0.6 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float soft = smoothstep(0.15, 0.4, EDGE);
  float rise = clamp(p_arch, 0.0, 1.0);
  if (rise < 0.03) return vec4(0.0);

  // Rolling waterline swell along the lower third of the quad.
  float wave = 0.036 * sin(uv.x * 5.2 - p_roll * 6.2831853) + 0.018 * cos(uv.x * 8.5 + p_roll * 4.0);
  float waterY = -0.40 + wave;

  // Primary elongated, forward-leaning muscular serpent arch kept strictly inside [-0.82, 0.82] even at max coilWidth.
  float cy = -0.78 + 0.60 * rise;
  float R = 0.43;
  float hw = clamp(p_thick, 0.12, 0.27) * (0.68 + 0.32 * rise);
  float tiltX = (uv.x - 0.10 * max(0.0, uv.y - waterY)) * 0.86;
  vec2 rel = vec2(tiltX, uv.y - cy);
  float cr = length(rel);
  float ang = atan(rel.x, rel.y);

  // Swept-back serpent dorsal fin spines marching forward along the arch with p_roll.
  float nSpines = max(3.0, floor(p_spines + 0.5));
  float spPhase = ang * nSpines - p_roll * 6.2831853;
  float finWave = 0.5 + 0.5 * cos(spPhase - 0.55 * sin(spPhase));
  float spineH = pow(finWave, 1.9) * 0.115 * smoothstep(0.12, 0.44, rise) * (1.0 - smoothstep(0.52, 1.36, abs(ang)));

  float outerR = R + hw + spineH;
  // Undercut opens cleanly at peak breach and seals solidly as the ridge emerges and submerges.
  float innerR = max(0.04, (R - hw * 1.12) * smoothstep(0.24, 0.62, rise));
  float mainCoilD = max(cr - outerR, innerR - cr);

  // Secondary smaller trailing coil hump peeking out to the left, kept well inside the quad bounds.
  float rise2 = smoothstep(0.20, 0.86, rise);
  vec2 rel2 = vec2((uv.x + 0.39) * 1.32, uv.y - (-0.64 + 0.30 * rise2));
  float cr2 = length(rel2);
  float ang2 = atan(rel2.x, rel2.y);
  float sp2 = 0.5 + 0.5 * cos(ang2 * (nSpines * 0.7) - p_roll * 6.2831853 + 1.2);
  float tailSpine = pow(sp2, 2.0) * 0.05 * rise2;
  float trailCoilD = cr2 - (0.22 + 0.045 * rise2 + tailSpine);
  float coilD = min(mainCoilD, mix(1.0, trailCoilD, step(0.05, rise2)));

  float d = max(coilD, waterY - uv.y);

  // Cleanly cut out sub-pixel slivers on flat themes as the serpent finishes submerging.
  if (soft < 0.01 && (cy + outerR - waterY) < 2.2 * px) return vec4(0.0);

  // Shading: secondary deep flank, primary glossy wet ridge & scales, accent dorsal spines, shedding streaks & foam collar.
  float bandT = clamp((cr - innerR) / max(outerR - innerR, 1e-4), 0.0, 1.0);
  float isTrail = step(trailCoilD, mainCoilD) * step(0.05, rise2);
  float tShade = mix(bandT, clamp(cr2 / 0.30, 0.0, 1.0), isTrail);
  float scaleRib = 0.5 + 0.5 * sin(spPhase + 0.7);
  float dorsalMask = smoothstep(0.64, 0.94, tShade);
  float shedStreak = smoothstep(0.42, 0.86, 0.5 + 0.5 * sin(uv.x * 16.0 + uv.y * 6.0 - p_roll * 5.2)) * p_shed;
  float collar = (1.0 - smoothstep(0.0, 0.15, uv.y - waterY));

  vec3 col = mix(c0, c1, smoothstep(0.30, 0.66, tShade + 0.14 * scaleRib));
  col = mix(col, c2, clamp(0.72 * dorsalMask * (0.4 + 0.6 * finWave) + 0.46 * shedStreak * smoothstep(0.15, 0.82, tShade) + 0.76 * collar, 0.0, 1.0));

  float body = fill(d);
  float edgeFade = (1.0 - smoothstep(0.88, 0.98, max(abs(uv.x), abs(uv.y))));
  float mistHalo = soft * 0.28 * halo(max(d, 0.0), 0.09) * step(waterY - 0.06, uv.y) * edgeFade;
  float a = max(body * edgeFade, mistHalo);

  float inkD = d * max(1.0, 0.14 / max(hw * 2.0, 1e-4));
  vec3 outCol = mix(c1, inked(col, inkD), smoothstep(0.0, 0.5, body));
  return vec4(outCol, a);
}`,
});

/**
 * Churning waterline wake collar and closing sea-foam patch beneath the breaching serpent coil.
 * c0 = deep swell trough (secondary), c1 = rolling wake wave (primary), c2 = white-water foam caps (accent).
 */
export const serpentWake = defineShape({
  name: 'serpent-wake',
  about: 'A churning oval wake collar of rolling waves and ragged white-water foam ridges on the sea surface.',
  params: { spread: 0.78, width: 0.34, churn: 0.7, roll: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float soft = smoothstep(0.15, 0.4, EDGE);
  float ry = p_width;
  if (soft < 0.01 && ry < 1.8 * px) return vec4(0.0);

  // Elongated churning wake patch with choppy wave-crest silhouette.
  float rx = max(0.18, p_spread);
  vec2 q = vec2(uv.x / rx, uv.y / max(ry, 1e-4));
  float qr = length(q);
  float ang = atan(q.y, q.x);
  float ripple = 0.08 * sin(ang * 5.0 - p_roll * 6.2831853) + 0.05 * cos(ang * 9.0 + p_roll * 4.5);
  float edgeR = 1.0 + ripple * p_churn;
  float d = (qr - edgeR) * min(rx, max(ry, 0.05));

  // Concentric closing ripples + ragged foam streaks across the wake surface.
  float foamWave = 0.5 + 0.5 * sin(uv.x * 10.5 - p_roll * 6.2831853 + 2.0 * sin(uv.y * 7.5));
  float innerRing = 0.5 + 0.5 * cos(qr * 8.0 - p_roll * 6.2831853);
  float crest = smoothstep(0.44, 0.84, foamWave * 0.58 + innerRing * 0.42) * p_churn;

  vec3 col = mix(c1, c0, smoothstep(0.38, 0.88, qr));
  col = mix(col, c2, clamp(crest * 0.85 + smoothstep(0.8, 0.98, qr) * 0.38 * p_churn, 0.0, 1.0));

  float body = fill(d);
  float edgeFade = (1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y))));
  float softFoam = soft * 0.38 * halo(max(d, 0.0), 0.13) * edgeFade;
  float a = max(body * edgeFade, softFoam);

  float inkD = d * max(1.0, 0.12 / max(ry * 1.4, 1e-4));
  vec3 outCol = mix(c0, inked(col, inkD), smoothstep(0.0, 0.5, body));
  return vec4(outCol, a);
}`,
});
