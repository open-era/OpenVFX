// Custom shapes for buff.burn-status-ember-tick: asymmetric charred-ember scorch fissures and an anchored ember
// seed with crisp star-glint landing and burn-tick flashes.
import { defineShape } from '../core/define.ts';

/**
 * Asymmetric charred ember scorch fissures around a burning target that flare on burn damage ticks.
 * c0 = outer char rim (secondary), c1 = burning ember seam (primary), c2 = glowing fissure crest (accent).
 */
export const cinderChar = defineShape({
  name: 'cinder-char',
  about: 'Asymmetric charred ember scorch arcs and glowing heat fissures around a burning target.',
  params: { radius: 0.6, width: 0.11, pulse: 0.5, arcs: 5, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float soft = smoothstep(0.15, 0.4, EDGE);
  float hw = p_width * 0.5;
  if (soft < 0.01 && hw < 1.25 * px) return vec4(0.0);

  float r = length(uv);
  float ang = atan(uv.y, uv.x) + p_phase * 6.2831853;
  float nArc = max(3.0, floor(p_arcs + 0.5));
  // Combine incommensurate harmonics so the scorch fissures read organically rather than as symmetric petals.
  float wob = 0.045 * sin(ang * (nArc - 1.0) + 0.7)
            + 0.03 * cos(ang * (nArc + 1.0) - 1.1)
            + 0.02 * sin(ang * 2.0 + 2.3);
  float arcWave = 0.5
                + 0.32 * cos(ang * nArc + 0.4 * sin(ang * 2.0))
                + 0.18 * sin(ang * (nArc + 1.0) - 1.3)
                + 0.10 * cos(ang * 2.0 + 1.9);
  arcWave = clamp(arcWave, 0.0, 1.0);

  float taper = smoothstep(0.24, 0.76, arcWave);
  float gapLift = (1.0 - smoothstep(0.18, 0.42, arcWave)) * 0.16;

  float r0 = p_radius + wob;
  float localHW = hw * (0.2 + 0.8 * taper) * (1.0 + 0.3 * p_pulse * taper);
  if (soft < 0.01 && localHW < 1.0 * px) localHW = 0.0;
  float d = abs(r - r0) - localHW + gapLift + (localHW < 0.001 ? 0.12 : 0.0);

  // Subtle radial ember crackle along the scorch seam; outer band carries secondary char colour cleanly in all themes.
  float seam = 0.5 + 0.5 * sin(ang * (nArc * 2.0) + r * 9.0);
  float radialT = clamp((r - (r0 - max(localHW, 1e-4))) / max(2.0 * localHW, 1e-4), 0.0, 1.0);
  vec3 col = mix(c2, c1, smoothstep(0.08, 0.34, radialT));
  col = mix(col, c0, smoothstep(0.32, 0.58, radialT));
  col = mix(col, c2, 0.42 * p_pulse * seam * (1.0 - radialT));

  float body = fill(d);
  float outerHalo = soft * (0.42 + 0.34 * p_pulse) * halo(max(d, 0.0), 0.13 + 0.05 * p_pulse);
  float innerHaze = soft * (0.1 + 0.12 * p_pulse) * smoothstep(r0 + 0.06, 0.0, r) * step(0.02, p_width);
  float edgeFade = (1.0 - smoothstep(0.8, 0.96, r));
  float a = max(body, max(outerHalo, innerHaze)) * edgeFade;

  float inkD = d * max(1.0, 0.12 / max(localHW * 2.0, 1e-4));
  vec3 outCol = mix(mix(c0, c1, 0.45), inked(col, inkD), smoothstep(0.0, 0.5, body));
  return vec4(outCol, a);
}`,
});

/**
 * Anchored cinderwick ember seed with a faceted hot kernel and crisp star-glint flash rays on landing & ticks.
 * c0 = ember body (primary), c1 = hot core (core), c2 = crisp tick glint & rim (accent).
 */
export const cinderSeed = defineShape({
  name: 'cinder-seed',
  about: 'A hot faceted ember seed that drifts onto a target and snaps with crisp star-glint flash ticks.',
  params: { core: 0.28, flash: 0.4, rot: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float soft = smoothstep(0.15, 0.4, EDGE);
  if (p_core < 0.03) return vec4(0.0);

  vec2 q = rot2(p_rot) * uv;
  vec2 ab = abs(q);
  float r = length(q);
  float diamond = (ab.x + ab.y) * 0.7071;
  float seedR = max(p_core, 0.95 * PIXEL);
  if (soft < 0.01 && seedR < 0.95 * px) return vec4(0.0);
  float seedD = mix(r, diamond, 0.42) - seedR;

  float fl = clamp(p_flash, 0.0, 1.0);
  float rayLen = seedR + (0.86 - seedR) * fl;
  float rayW = max(mix(0.036, 0.105, fl), 0.75 * PIXEL);
  float dRayX = max(ab.x - rayLen, ab.y - rayW * max(0.0, 1.0 - ab.x / max(rayLen, 1e-4)));
  float dRayY = max(ab.y - rayLen, ab.x - rayW * max(0.0, 1.0 - ab.y / max(rayLen, 1e-4)));
  float rayD = min(dRayX, dRayY);

  // Secondary short diagonal spikes during sharp flash ticks.
  vec2 dq = abs(rot2(0.785398) * q);
  float dLen = seedR + (0.56 - seedR) * smoothstep(0.32, 1.0, fl);
  float dW = max(rayW * 0.65, 0.65 * PIXEL);
  float dDiagX = max(dq.x - dLen, dq.y - dW * max(0.0, 1.0 - dq.x / max(dLen, 1e-4)));
  float dDiagY = max(dq.y - dLen, dq.x - dW * max(0.0, 1.0 - dq.y / max(dLen, 1e-4)));
  float diagD = min(dDiagX, dDiagY);
  float allRays = mix(rayD, min(rayD, diagD), step(0.4, fl));

  float hasRay = step(0.1, fl);
  float d = mix(seedD, min(seedD, allRays), hasRay);

  float body = fill(d);
  float inRay = hasRay * step(allRays, seedD);
  float radial = clamp(r / max(seedR, 1e-4), 0.0, 1.0);
  vec3 seedCol = mix(c1, c0, smoothstep(0.2, 0.68, radial));
  seedCol = mix(seedCol, c2, smoothstep(0.6, 1.02, radial));
  vec3 rayCol = mix(c1, c2, smoothstep(seedR * 0.5, max(rayLen, seedR + 0.05), r));
  vec3 col = mix(seedCol, rayCol, inRay);

  float edgeFade = (1.0 - smoothstep(0.76, 0.96, r));
  float glowA = soft * (0.48 + 0.44 * fl) * halo(max(d, 0.0), 0.24) * edgeFade;
  float a = max(body * edgeFade, glowA);

  float inkD = d * max(1.0, 0.14 / max(seedR, 1e-4));
  vec3 outCol = mix(mix(c0, c2, 0.5), inked(col, inkD), smoothstep(0.0, 0.5, body));
  return vec4(outCol, a);
}`,
});
