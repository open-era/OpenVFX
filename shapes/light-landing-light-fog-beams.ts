// Shapes for light.landing-light-fog-beams: an aircraft nose pod with twin recessed landing-lamp lenses,
// volumetric damp-air landing-light cones that widen and soften as the approach steepens, and twin
// overlapping light pools washed onto the runway below.
import { defineShape } from '../core/define.ts';

/**
 * Sleek shadowed aircraft nose cowling with twin recessed landing lamps spaced by `gap` (in effect units).
 * `haze` scales lens halo brightness.
 * c0 = dark aircraft nose fairing, c1 = metallic lamp bezels & trim seam, c2 = bright landing-lamp lenses.
 */
export const aircraftNosePod = defineShape({
  name: 'aircraft-nose-pod',
  about: 'A sleek aircraft nose cowling holding two bright recessed landing-lamp lenses.',
  params: { gap: 0.56, haze: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 sz = max(SIZE, vec2(0.01));
  vec2 p = uv * sz;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Generous quad margins so halos and outlines never touch the quad border.
  float halfGap = clamp(p_gap * 0.5, 0.08, sz.x * 0.52);
  float wingRx = min(sz.x * 0.80, halfGap + 0.42);
  float noseRx = min(wingRx * 0.58, halfGap * 0.82 + 0.16);
  float noseRy = sz.y * 0.64;

  // Head-on descending aircraft nose silhouette: rounded fuselage nose dome + swept low wing-root shoulders.
  vec2 qN = vec2(p.x / max(noseRx, 0.05), (p.y - noseRy * 0.06) / max(noseRy, 0.05));
  float dNose = (length(qN) - 1.0) * min(noseRx, noseRy);
  dNose = max(dNose, -noseRy * 0.68 - p.y);

  // Subtle tapered wing roots flanking the nose fuselage on left and right.
  float wingT = clamp(abs(p.x) / max(wingRx, 0.05), 0.0, 1.0);
  float wingY = -noseRy * (0.14 + 0.08 * wingT);
  float wingH = noseRy * mix(0.28, 0.07, wingT);
  float dWing = max(abs(p.x) - wingRx, abs(p.y - wingY) - wingH);

  // Clean union of nose dome and swept wing roots.
  float dPod = min(dNose, dWing);
  float dNorm = dPod / sz.y;
  float bodyA = fill(dNorm);

  // Aircraft fuselage shading with a crisp upper cockpit windscreen band (accent) and nose trim seam.
  float inNose = fill(dNose / sz.y);
  vec3 cowling = mix(mix(c0, INK, 0.28), c0, 0.42 + 0.58 * clamp(0.5 + 0.5 * qN.y, 0.0, 1.0));
  float windShield = (1.0 - smoothstep(0.04, 0.22, abs(qN.y - 0.36))) * (1.0 - smoothstep(0.22, 0.68, abs(qN.x))) * inNose;
  float wingEdge = smoothstep(wingH * 0.85, 0.0, abs(p.y - (wingY + wingH * 0.45))) * (1.0 - inNose * 0.6);
  cowling = mix(cowling, c1, max(windShield * 0.82, wingEdge * 0.45));

  // Twin recessed landing-lamp housings sitting low on the nose/wing-root junction at x = +/- halfGap.
  float lampY = -noseRy * 0.28;
  float lampR = clamp(noseRy * 0.32, 0.06, 0.13);
  float dL = length(p - vec2(-halfGap, lampY));
  float dR = length(p - vec2(halfGap, lampY));
  float dLamp = min(dL, dR);

  float bezelMask = fill((dLamp - lampR * 1.42) / sz.y);
  float lensMask = fill((dLamp - lampR * 0.94) / sz.y);
  vec3 col = mix(cowling, c1, bezelMask * 0.94);
  col = mix(col, c2, lensMask);

  vec3 rgb = inked(col, dNorm);
  // Soft damp-air bloom around the twin lenses in soft themes.
  float lensHalo = EDGE * 0.56 * clamp(0.45 + 0.35 * p_haze, 0.0, 1.0) * halo(max((dLamp - lampR) / sz.y, 0.0), 0.26);
  float a = max(bodyA, lensHalo);
  vec3 outRgb = mix(mix(c1, c2, 0.55), rgb, bodyA / max(a, 1e-4));
  return vec4(outRgb, a);
}`,
});

/**
 * One volumetric landing-light cone descending from top-centre toward the bottom of its quad.
 * Widens toward the runway with `spread` and softens at its outer damp-air skirt with `haze`.
 * Periodic U-driven fog drift ensures sustained loops close cleanly.
 * c0 = main volumetric light cone, c1 = damp-air scattered outer edge, c2 = tight bright inner shaft.
 */
export const fogLightCone = defineShape({
  name: 'fog-light-cone',
  about: 'A descending volumetric landing-light cone that widens toward the runway and softens in damp air.',
  params: { spread: 1, haze: 1, steep: 0.5 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 sz = max(SIZE, vec2(0.01));
  vec2 p = uv * sz;

  // Generous quad margins: cone starts near top (+hy) and reaches down toward (-hy).
  float hx = sz.x * 0.78;
  float hy = sz.y * 0.80;

  // ty = 0 at the lamp lens (top), 1 at the runway wash (bottom).
  float ty = clamp((hy - p.y) / max(2.0 * hy, 1e-4), 0.0, 1.0);
  float steepAmt = clamp(p_steep, 0.0, 1.0);
  float sp = clamp(p_spread, 0.3, 2.0);
  float hz = clamp(p_haze, 0.15, 2.2);

  // Cone half-width flares smoothly from narrow lens throat to wide runway spread (widening further as approach steepens).
  float topW = max(0.045, hx * 0.10);
  float botW = hx * clamp(0.32 + 0.28 * sp + 0.22 * steepAmt, 0.24, 0.94);
  float coneW = mix(topW, botW, pow(ty, 0.92));

  // Signed distance to the tapered cone silhouette (rounded softly at top and bottom).
  float dx = abs(p.x) - coneW;
  float dy = abs(p.y) - hy;
  float dCone = max(dx, dy);
  if (dx > 0.0 && dy > 0.0) dCone = length(vec2(dx, dy));
  float dNorm = dCone / min(sz.x, sz.y);

  // Periodic damp mist wisps drifting gently through the cone (exact integer cycle over U in 0..1).
  float ph = U * 6.2831853;
  float mist1 = 0.5 + 0.5 * sin(ty * 9.0 - ph + p.x * 3.2);
  float mist2 = 0.5 + 0.5 * sin(ty * 15.0 + ph * 2.0 - p.x * 4.5);
  float mistMod = mix(1.0, 0.78 + 0.34 * (mist1 * 0.65 + mist2 * 0.35), clamp(hz * 0.55, 0.0, 0.85));

  // Radial position across the cone width: 0 at centre axis, 1 at cone edge.
  float rx = abs(p.x) / max(coneW, 1e-4);
  // Longitudinal fade: intense near lamp, softening gracefully in damp air toward the bottom runway end.
  float axial = smoothstep(0.0, 0.06, ty) * (1.0 - smoothstep(0.76, 1.0, ty));
  float softEdge = mix(0.22, 0.62, clamp(hz * 0.45 + steepAmt * 0.18, 0.0, 1.0));

  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  // Soft themes: silky Gaussian/volumetric beam with wide damp-air scattering skirt;
  // Flat themes: crisp stepped volumetric light bands with zero muddy transparency.
  float softBody = (1.0 - smoothstep(1.0 - softEdge, 1.0 + softEdge * 0.45, rx)) * axial * mistMod;
  float flatBody = fill(dNorm) * step(0.01, ty) * step(ty, 0.98);
  float a = mix(clamp(softBody * (0.62 + 0.28 * hz), 0.0, 0.95), flatBody, hard);

  // Colour layers across the cone: hot core shaft (c2) -> main volumetric beam (c0) -> damp-air scatter skirt (c1).
  float coreShaft = mix(exp(-rx * rx * 5.5) * (1.0 - 0.55 * ty), step(rx, 0.34) * step(ty, 0.75), hard);
  float scatterSkirt = mix(smoothstep(0.32, 0.98, rx), step(0.64, rx), hard);

  vec3 col = mix(c0, c1, clamp(scatterSkirt * (0.65 + 0.30 * hz), 0.0, 0.95));
  col = mix(col, c2, clamp(coreShaft * (0.72 + 0.25 * (1.0 - ty)), 0.0, 1.0));

  // Crisp subtle ink outline in flat themes only along outer cone silhouette.
  vec3 rgb = mix(col, inked(col, dNorm * 1.4), hard);
  return vec4(rgb, a);
}`,
});

/**
 * Twin overlapping elliptical landing-light pools spilled across the damp runway surface at the foot of the beams.
 * `gap` = lamp spacing; `spread` = pool width; `haze` = outer damp spill halo strength.
 * c0 = main lit runway pool, c1 = damp outer scatter ring, c2 = bright twin centre hotspots.
 */
export const runwayLightPool = defineShape({
  name: 'runway-light-pool',
  about: 'Twin overlapping elliptical landing-light pools spilled across a damp runway surface.',
  params: { gap: 0.56, spread: 1, haze: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 sz = max(SIZE, vec2(0.01));
  vec2 p = uv * sz;

  // Generous quad margins so soft runway wash never clips the quad border.
  float halfGap = clamp(p_gap * 0.55, 0.08, sz.x * 0.42);
  float rx = min(sz.x * 0.44, (0.28 + 0.22 * clamp(p_spread, 0.3, 2.0)));
  float ry = sz.y * 0.58;

  vec2 qL = vec2((p.x + halfGap) / max(rx, 0.05), p.y / max(ry, 0.05));
  vec2 qR = vec2((p.x - halfGap) / max(rx, 0.05), p.y / max(ry, 0.05));
  float rL = length(qL);
  float rR = length(qR);
  // Smooth union of the two overlapping elliptical runway light pools.
  float rMin = min(rL, rR);
  float dPool = (rMin - 1.0) * min(rx, ry);
  float dNorm = dPool / sz.y;

  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float hz = clamp(p_haze, 0.15, 2.2);
  float softA = clamp((exp(-rL * rL * 2.1) + exp(-rR * rR * 2.1)) * (0.48 + 0.24 * hz), 0.0, 0.92);
  float flatA = fill(dNorm);
  float a = mix(softA, flatA, hard);

  float hotSpot = mix(clamp(exp(-rL * rL * 5.8) + exp(-rR * rR * 5.8), 0.0, 1.0), step(rMin, 0.44), hard);
  float outerSpill = mix(smoothstep(0.35, 1.05, rMin), step(0.68, rMin), hard);

  vec3 col = mix(c0, c1, clamp(outerSpill * (0.68 + 0.25 * hz), 0.0, 0.95));
  col = mix(col, c2, clamp(hotSpot * 0.85, 0.0, 1.0));
  vec3 rgb = mix(col, inked(col, dNorm * 1.4), hard);
  return vec4(rgb, a);
}`,
});
