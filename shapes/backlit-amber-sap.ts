// Custom shapes for light.backlit-amber-sap-glow: backlit halo, canopy sunbeams, bark cleft and translucent amber sap.
import { defineShape } from '../core/define.ts';

/** Radiant backlit solar halo blooming behind the translucent sap globule. */
export const sapBacklight = defineShape({
  name: 'sap-backlight',
  about: 'A warm backlit halo with soft canopy bloom in soft themes and a crisp sunlit aura in flat themes.',
  params: { power: 0.8, spread: 0.82, shimmer: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float wave = 0.028 * sin(ang * 3.0 + U * 6.2831853 + PLAY * 6.2831853)
             + 0.018 * cos(ang * 5.0 - U * 6.2831853);
  float lim = clamp(p_spread * (0.76 + 0.14 * p_power), 0.36, 0.92);
  // Soft themes: lush translucent radial backlight framing the sap and bark cleft.
  float innerR = lim * 0.56;
  float coreR = lim * 0.28;
  vec3 softCol = mix(c2, c1, smoothstep(coreR * 0.5, innerR, r));
  softCol = mix(softCol, c0, smoothstep(innerR * 0.72, lim, r));
  float softFall = 1.0 - smoothstep(0.12, lim + 0.05, r + wave * p_shimmer * 0.45);
  float softA = pow(clamp(softFall, 0.0, 1.0), 1.3) * (0.62 + 0.30 * p_power);
  softA *= 1.0 - smoothstep(0.86, 0.98, r);
  // Flat themes: crisp compact sunlit aura behind the sap with zero ink or muddy alpha.
  float flatLim = lim * 0.62;
  float dFlat = r - flatLim - wave * p_shimmer * 0.6;
  vec3 flatCol = mix(c0, c1, fillw(r - flatLim * 0.72, 0.22));
  flatCol = mix(flatCol, c2, fillw(r - flatLim * 0.44, 0.20));
  float flatA = fill(dFlat);
  vec3 col = EDGE > 0.2 ? softCol : flatCol;
  float a = EDGE > 0.2 ? softA : flatA;
  return vec4(col, a);
}`,
});

/** Backlit sunbeams fanning outward from behind the sap globule and bark fissure. */
export const sapSunRays = defineShape({
  name: 'sap-sun-rays',
  about: 'Tapered backlit sunbeams fanning outward from behind an amber sap droplet, with clean ink-free light wedges in flat themes.',
  params: { count: 7, reach: 0.88, pulse: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float n = max(3.0, floor(p_count + 0.5));
  float sway = 0.05 * sin(U * 6.2831853) * (0.45 + 0.55 * p_pulse);
  float a = atan(uv.y, uv.x) + PLAY * 6.2831853 + sway;
  float sector = 6.2831853 / n;
  float idx = floor((a + 3.14159265) / sector);
  float local = mod(a + 3.14159265, sector) - sector * 0.5;
  float h = hash21(vec2(idx + 3.1, floor(PLAY * 47.0) + 1.7));
  float h2 = hash21(vec2(idx + 11.7, floor(PLAY * 47.0) + 5.3));
  float rayLen = clamp(p_reach * (0.68 + 0.28 * h) * (0.88 + 0.16 * p_pulse), 0.36, 0.94);
  float tRad = clamp((r - 0.26) / max(rayLen - 0.26, 0.06), 0.0, 1.0);
  // Generous sunlit wedges tapering to clean bright tips (no ink outline so rays never look like black spikes).
  float halfW = sector * (0.14 + 0.09 * h2) * mix(1.05, 0.18, tRad);
  float angDist = abs(local) * max(r, 0.24) - halfW * max(r, 0.24);
  float radDist = max(r - rayLen, 0.26 - r);
  float dRay = max(angDist, radDist);
  float softMask = smoothstep(0.22, 0.38, r) * (1.0 - smoothstep(rayLen * 0.42, rayLen, r));
  float softBeam = exp(-pow(abs(local) / max(halfW * 1.05, 0.02), 2.0)) * softMask;
  softBeam *= (0.48 + 0.36 * p_pulse) * (1.0 - smoothstep(0.88, 0.98, r));
  vec3 col = mix(c2, c0, smoothstep(0.0, 0.42, tRad));
  col = mix(col, c1, smoothstep(0.45, 0.96, tRad));
  float flatA = fillw(dRay, 0.12);
  vec3 flatCol = mix(c2, c0, smoothstep(0.0, 0.48, tRad));
  flatCol = mix(flatCol, c1, smoothstep(0.55, 0.95, tRad));
  float aOut = EDGE > 0.2 ? clamp(softBeam, 0.0, 1.0) : flatA;
  vec3 colOut = EDGE > 0.2 ? col : flatCol;
  return vec4(colOut, aOut);
}`,
});

/** Smoothly curved gnarled tree bark ridge with a warm backlit cleft where the sap droplet oozes out. */
export const barkCleft = defineShape({
  name: 'bark-cleft',
  about: 'A smooth curved sliver of gnarled tree bark cradling the sap droplet, rim-lit along the fissure.',
  params: { backlight: 0.75, grain: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(-0.16) * (uv + vec2(0.06, -0.02));
  // Smooth continuous curved bark bough: distance to a curved spine segment with organic taper and cleft notch.
  float yc = clamp(q.y, -0.58, 0.58);
  float spineX = -0.32 + 0.26 * yc * yc;
  float yNorm = abs(yc) / 0.58;
  float thick = 0.20 + 0.08 * (1.0 - yNorm * yNorm);
  float cleftIndent = 0.07 * exp(-pow(abs((q.y + 0.04) * 2.8), 2.0));
  vec2 pSpine = vec2(spineX - cleftIndent * 0.5, yc);
  float dBase = length(q - pSpine) - (thick - cleftIndent * 0.5);
  float nBark = vnoise(vec2(q.x * 5.5 + PLAY * 3.1, q.y * 9.5 + PLAY * 2.3)) - 0.5;
  float d = dBase + nBark * 0.042 * (0.5 + 0.5 * p_grain);

  // Longitudinal gnarled bark ridges curving along the bough.
  float furrow = sin((q.x - spineX) * 28.0 + nBark * 4.2) * 0.5 + 0.5;
  float ridge = mix(0.40, 0.88, furrow * (0.45 + 0.55 * p_grain));
  vec3 col = c0 * ridge;

  // Warm backlit rim light glowing along the right fissure edge next to the sap.
  float rightEdge = spineX + thick - cleftIndent;
  float rimDist = abs(q.x - rightEdge);
  float rimMask = (1.0 - smoothstep(0.01, 0.24, rimDist)) * (1.0 - smoothstep(0.42, 0.78, abs(q.y)));
  float hotRim = 1.0 - smoothstep(0.0, 0.09, rimDist);
  col = mix(col, c1, rimMask * 0.80 * p_backlight);
  col = mix(col, c2, hotRim * 0.75 * p_backlight);
  return vec4(inked(col, d), fillw(d, 0.15));
}`,
});

/** Plump hanging teardrop of glowing backlit amber sap with internal caustics, trapped bubbles and glossy rim. */
export const amberSapDrop = defineShape({
  name: 'amber-sap-drop',
  about: 'A plump hanging teardrop of backlit amber sap with thick resin rim, subsurface caustic lens, trapped bubbles and glossy meniscus.',
  params: { clarity: 0.65, glow: 0.8, pulse: 0.5 },
  glsl: `float sminPoly(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  vec2 q = rot2(0.05) * (uv * 1.18);
  // Viscous resin weight gently stretches downward on the breath cycle.
  float sag = 0.038 * sin(U * 6.2831853) * (0.35 + 0.65 * p_pulse);
  // Unmistakable hanging teardrop silhouette: cling neck up-left, heavy bulbous belly, stretched pendant drip tip.
  float dNeck = length((q - vec2(-0.24, 0.44)) * vec2(1.55, 0.92)) - 0.24;
  float dUpper = length((q - vec2(-0.04, 0.18)) * vec2(1.25, 0.96)) - 0.39;
  float dBelly = length((q - vec2(0.04, -0.14 - sag)) * vec2(1.06, 0.94)) - 0.50;
  float dTip = length((q - vec2(0.06, -0.70 - sag * 1.6)) * vec2(2.35, 0.88)) - 0.17;
  float d = sminPoly(dNeck, dUpper, 0.22);
  d = sminPoly(d, dBelly, 0.24);
  d = sminPoly(d, dTip, 0.22);

  // Beer-Lambert optical amber absorption: deep rich secondary amber rim, luminous glowing primary interior.
  float rimDepth = smoothstep(-0.31, -0.015, d);
  vec3 col = mix(c0, c1, rimDepth * 0.88);

  // Subtle upper-left shade where the sap emerges out of the bark fissure.
  float barkShade = 1.0 - smoothstep(0.06, 0.52, length(q - vec2(-0.34, 0.44)));
  col = mix(col, c1 * 0.60, barkShade * 0.56);

  // Backlit subsurface focal caustic lens: sunlight concentrates warmly in the plump lower belly.
  vec2 lensPos = vec2(0.08, -0.20 - sag);
  float lensR = length((q - lensPos) * vec2(1.0, 1.12));
  float lensCore = (1.0 - smoothstep(0.02, 0.30 + 0.09 * p_pulse, lensR)) * (0.65 + 0.35 * p_pulse);
  col = mix(col, c2, clamp(lensCore * (0.68 + 0.32 * p_clarity), 0.0, 1.0));

  // Crisp curved refractive caustic crescent near the bottom of the belly (driven by clarity).
  float cArc = abs(length((q - vec2(0.05, -0.12 - sag)) * vec2(1.02, 1.08)) - 0.32) - (0.028 + 0.024 * p_clarity);
  float cMask = smoothstep(-0.04, 0.26, -q.y + 0.14 * q.x);
  float causticBand = fillw(cArc, 0.06) * cMask * (0.30 + 0.66 * p_clarity);
  col = mix(col, c2, causticBand);

  // Distinct trapped amber bubbles with dark resin rims and bright backlit centers (driven by clarity).
  float j = (PLAY - 0.5) * 0.05;
  float b1 = length(q - vec2(-0.08 + j, 0.16 - j)) - (0.052 + 0.042 * p_clarity);
  float b2 = length(q - vec2(0.21 - j, 0.00 + j)) - (0.040 + 0.032 * p_clarity);
  float b3 = length(q - vec2(-0.14 - j, -0.18 + j)) - (0.046 + 0.036 * p_clarity);
  float b4 = length(q - vec2(0.12 + j, -0.40 - j)) - (0.032 + 0.026 * p_clarity);
  float dBub = min(min(b1, b2), min(b3, b4));
  float bubRim = stroke(dBub, 0.026 + 0.016 * p_clarity) * p_clarity;
  float bubFill = fillw(dBub + 0.014, 0.05) * p_clarity;
  col = mix(col, c1 * 0.54, bubRim * 0.86);
  col = mix(col, c2, bubFill * 0.86);

  // Glossy wet-sap meniscus specular arc along the upper-right shoulder.
  float specD = abs(length((q - vec2(0.03, 0.03)) * vec2(1.06, 0.94)) - 0.37) - 0.026;
  float specMask = smoothstep(0.04, 0.22, q.x) * smoothstep(-0.02, 0.24, q.y);
  float spec = fillw(specD, 0.05) * specMask;
  col = mix(col, c2, spec * 0.95);

  float bodyA = fillw(d, 0.14);
  float rimGlow = EDGE * 0.36 * p_glow * halo(max(d, 0.0), 0.13) * (0.72 + 0.28 * p_pulse);
  float a = max(bodyA, rimGlow);
  return vec4(inked(col, d), a);
}`,
});
