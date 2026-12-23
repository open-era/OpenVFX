// Custom shapes for tech.skate-sharpening-sparks: a spinning abrasive grinder wheel with bolted steel flange and a
// curved industrial metal spark guard whose inner rim lights up as the wheel reaches full speed.
import { defineShape } from '../core/define.ts';

/** Spinning stone grinding wheel whose radial grit ribs blur into a pale luminous ring as RPM climbs. */
export const grinderWheel = defineShape({
  name: 'grinder-wheel',
  about: 'A stone grinding wheel with a bolted central flange; spin turns the stone and blur blends the face into a glowing ring.',
  params: { spin: 0, blur: 0.5, heat: 0.5, bloom: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float dWheel = r - 0.57;
  float flatMode = step(EDGE, 0.2);

  // Rotate coordinates clockwise with accumulated spin angle.
  float ca = cos(p_spin);
  float sa = sin(p_spin);
  vec2 q = vec2(ca * uv.x + sa * uv.y, -sa * uv.x + ca * uv.y);
  float ang = atan(q.y, q.x);

  // Radial stone grit ribs soften as blur increases, while concentric pale speed rings brighten.
  float ribs = 0.5 + 0.5 * sin(ang * 6.0);
  float ribSharp = smoothstep(0.30, 0.72, ribs) * (1.0 - p_blur * 0.85);
  float gritBands = 0.5 + 0.5 * sin(r * 54.0 - p_spin * 2.0);
  float speedRing = smoothstep(0.37, 0.46, r) * (1.0 - smoothstep(0.54, 0.575, r));
  float outerRim = smoothstep(0.49, 0.565, r);

  // Central bolted steel flange and axle hub.
  float dFlange = r - 0.235;
  float inFlange = 1.0 - smoothstep(-0.015, 0.015, dFlange);
  float flangeSeam = (1.0 - smoothstep(0.0, 0.024, abs(r - 0.235)));
  float grooveBand = smoothstep(0.235, 0.265, r) * (1.0 - smoothstep(0.315, 0.345, r));
  vec2 boltPos = abs(q) - vec2(0.105, 0.105);
  float bolt = 1.0 - smoothstep(0.024, 0.036, length(boltPos));
  float axle = 1.0 - smoothstep(0.055, 0.072, r);

  // Paint roles: c0 stone body (primary), c2 flange & grit recesses (secondary), c1 hot blurred ring & axle (core).
  vec3 stoneCol = mix(c0, c2, ribSharp * 0.56 + grooveBand * 0.78 + gritBands * 0.14 * (1.0 - p_blur * 0.5));
  float paleRing = speedRing * (0.26 + 0.64 * p_blur) + outerRim * (0.16 + 0.60 * p_heat);
  stoneCol = mix(stoneCol, c1, clamp(paleRing, 0.0, 0.90));

  vec3 flangeCol = mix(c2, c0, 0.22 + 0.22 * smoothstep(0.08, 0.22, r));
  flangeCol = mix(flangeCol, c1, max(axle, bolt * 0.85));

  vec3 col = mix(stoneCol, flangeCol, inFlange);
  col = mix(col, c2, flangeSeam * 0.68);

  float body = fillw(dWheel, 0.18);
  float softHalo = EDGE * 0.45 * p_bloom * (0.3 + 0.7 * p_heat) * halo(max(dWheel, 0.0), 0.10);
  float alpha = mix(max(body, softHalo), body, flatMode);
  return vec4(inked(col, dWheel), alpha);
}`,
});

/** Curved industrial half-guard wrapping the upper-left wheel with a glowing heated inner rim. */
export const wheelGuard = defineShape({
  name: 'wheel-guard',
  about: 'A curved grinder spark hood leaving the right blade mouth wide open, with a warming inner rim glow.',
  params: { glow: 0.7, bloom: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);

  // Arc symmetric around midAngle = 166 deg (2.897 rad), half-aperture = 90 deg (1.571 rad):
  // covers 76 deg (top spark visor) counterclockwise around the left to 256 deg (bottom-left mount),
  // leaving the entire right & lower-right stone face open for the skate blade and spark fan.
  float ca = -0.9703;
  float sa = 0.2419;
  vec2 p = vec2(ca * uv.x + sa * uv.y, -sa * uv.x + ca * uv.y);
  p.y = abs(p.y);

  // Endpoint unit vector for half-aperture 1.571 rad: cos = 0.0, sin = 1.0.
  vec2 e = vec2(0.0, 1.0);
  float R = 0.675;
  float th = 0.076;
  float inWedge = step(0.0, p.x * e.y - p.y * e.x);
  float dCenter = mix(length(p - e * R), abs(length(p) - R), inWedge);
  float dHood = dCenter - th;

  // Inner luminous rim band hugging the concave inside of the hood, thickening cleanly with p_glow.
  float glowBandTh = 0.018 + 0.036 * clamp(p_glow, 0.0, 1.45);
  float Rinner = 0.59;
  float dInnerCenter = mix(length(p - e * Rinner), abs(length(p) - Rinner), inWedge);
  float dGlowRim = dInnerCenter - glowBandTh;

  // Stout bench-mount bracket base below the lower-left arc end.
  vec2 lugP = uv - vec2(-0.24, -0.68);
  vec2 lugQ = abs(lugP) - vec2(0.14, 0.058);
  float dLug = length(max(lugQ, 0.0)) + min(max(lugQ.x, lugQ.y), 0.0) - 0.016;

  // Angled top spark-deflector visor lip projecting forward above the open mouth.
  vec2 lipP = uv - vec2(0.24, 0.65);
  vec2 lipQ = abs(lipP) - vec2(0.115, 0.036);
  float dLip = length(max(lipQ, 0.0)) + min(max(lipQ.x, lipQ.y), 0.0) - 0.014;

  float dMetal = min(min(dHood, dLug), dLip);
  float dAll = min(dMetal, dGlowRim);

  // Paint roles: c0 metal hood shell (secondary), c1 glowing inner guard rim (accent), c2 hot inner edge (core).
  float r = length(uv);
  float bevel = smoothstep(0.64, 0.74, r);
  vec3 metalCol = mix(c0, c1, 0.14 + 0.22 * bevel);

  float rimMask = 1.0 - smoothstep(-0.016, 0.016, dGlowRim);
  float hotStrip = (1.0 - smoothstep(-0.024, 0.026, dGlowRim)) * clamp(p_glow, 0.0, 1.4);
  vec3 glowCol = mix(c1, c2, clamp(0.14 + 0.34 * hotStrip, 0.0, 0.68));

  // Inner warm bounce glow washing onto the underside of the hood as speed climbs.
  float innerWash = (1.0 - smoothstep(0.56, 0.67, r)) * clamp(p_glow * 0.68, 0.0, 0.85);
  vec3 col = mix(metalCol, glowCol, max(rimMask, innerWash));

  float body = fillw(dAll, 0.18);
  float rimHalo = EDGE * 0.55 * p_bloom * clamp(p_glow, 0.0, 1.5) * halo(max(dGlowRim, 0.0), 0.085);
  float alpha = mix(max(body, rimHalo), body, flatMode);
  float inkD = dAll * max(1.0, 0.10 / max(th, 0.01));
  return vec4(inked(col, inkD), alpha);
}`,
});
