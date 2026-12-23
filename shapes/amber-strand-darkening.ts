import { defineShape } from '../core/define.ts';

/** Irregular loamy soil bed, winding branching amber strand, creeping darkening stain and resin sheen. */
export const amberStrandDarkening = defineShape({
  name: 'amber-strand-darkening',
  about: 'An organic patch of loamy soil holding a branching amber strand that visibly darkens behind a creeping stain front.',
  params: {
    coat: 0,
    thickness: 0.085,
    bend: 0.19,
    branches: 0.72,
    front: 0.02,
    darkness: 0.85,
    grain: 8.5,
    sheen: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float playPhase = PLAY * 6.2831853;
  float skew = (PLAY - 0.5) * 0.16;
  float bend = p_bend;

  // Main winding amber strand centreline across x in [-0.62, 0.62], well inside the soil bed and quad.
  float x = uv.x;
  float yc = bend * sin(x * 4.0 + playPhase * 0.4 + 0.5)
    + bend * 0.22 * cos(x * 8.0 - playPhase * 0.55)
    + x * skew;
  float slope = bend * 4.0 * cos(x * 4.0 + playPhase * 0.4 + 0.5)
    - bend * 0.22 * 8.0 * sin(x * 8.0 - playPhase * 0.55)
    + skew;
  float perp = (uv.y - yc) / sqrt(1.0 + slope * slope);
  float dxEnd = max(abs(x) - 0.62, 0.0);

  // Organic taper: sturdier collar at the left end, tapering naturally toward the right tip with subtle nodules.
  float sMain = clamp((x + 0.62) / 1.24, 0.0, 1.0);
  float bodyTaper = mix(1.06, 0.6, sMain) * smoothstep(0.0, 0.11, sMain) * (1.0 - smoothstep(0.86, 1.0, sMain));
  float nodule = 1.0 + 0.13 * sin(sMain * 21.0 + playPhase) + 0.07 * cos(sMain * 37.0 - playPhase * 0.6);
  float rMain = p_thickness * (0.38 + 0.65 * bodyTaper) * nodule;
  float dMain = length(vec2(perp, dxEnd)) - rMain;

  // Upper branching rootlet: forks cleanly outward along the local upward normal so it never overlaps the main stem.
  float x1 = -0.22;
  float y1 = bend * sin(x1 * 4.0 + playPhase * 0.4 + 0.5)
    + bend * 0.22 * cos(x1 * 8.0 - playPhase * 0.55)
    + x1 * skew;
  float sl1 = bend * 4.0 * cos(x1 * 4.0 + playPhase * 0.4 + 0.5)
    - bend * 0.22 * 8.0 * sin(x1 * 8.0 - playPhase * 0.55)
    + skew;
  vec2 t1 = normalize(vec2(1.0, sl1));
  vec2 up1 = vec2(-t1.y, t1.x);
  vec2 a1 = vec2(x1, y1);
  vec2 dir1 = normalize(t1 * 0.44 + up1 * 0.9);
  vec2 ba1 = dir1 * (0.36 * p_branches);
  float h1 = clamp(dot(uv - a1, ba1) / max(dot(ba1, ba1), 1e-4), 0.0, 1.0);
  vec2 bow1 = vec2(-dir1.y, dir1.x);
  vec2 pt1 = a1 + ba1 * h1 + bow1 * (0.042 * p_branches * sin(h1 * 3.14159));
  float r1 = p_thickness * mix(0.62, 0.22, h1) * (0.78 + 0.22 * p_branches);
  float dBr1 = length(uv - pt1) - r1;

  // Lower branching rootlet: forks cleanly outward along the local downward normal into the lower soil bed.
  float x2 = 0.1;
  float y2 = bend * sin(x2 * 4.0 + playPhase * 0.4 + 0.5)
    + bend * 0.22 * cos(x2 * 8.0 - playPhase * 0.55)
    + x2 * skew;
  float sl2 = bend * 4.0 * cos(x2 * 4.0 + playPhase * 0.4 + 0.5)
    - bend * 0.22 * 8.0 * sin(x2 * 8.0 - playPhase * 0.55)
    + skew;
  vec2 t2 = normalize(vec2(1.0, sl2));
  vec2 dn2 = vec2(t2.y, -t2.x);
  vec2 a2 = vec2(x2, y2);
  vec2 dir2 = normalize(t2 * 0.44 + dn2 * 0.9);
  vec2 ba2 = dir2 * (0.34 * p_branches);
  float h2 = clamp(dot(uv - a2, ba2) / max(dot(ba2, ba2), 1e-4), 0.0, 1.0);
  vec2 bow2 = vec2(dir2.y, -dir2.x);
  vec2 pt2 = a2 + ba2 * h2 + bow2 * (0.04 * p_branches * sin(h2 * 3.14159));
  float r2 = p_thickness * mix(0.58, 0.2, h2) * (0.78 + 0.22 * p_branches);
  float dBr2 = length(uv - pt2) - r2;

  // Smooth organic forks joining rootlets to the main amber strand.
  float kJoin = 0.04;
  float j1 = max(kJoin - abs(dMain - dBr1), 0.0) / kJoin;
  float d01 = min(dMain, dBr1) - j1 * j1 * kJoin * 0.25;
  float j2 = max(kJoin - abs(d01 - dBr2), 0.0) / kJoin;
  float dStrand = min(d01, dBr2) - j2 * j2 * kJoin * 0.25;

  // Continuous arc progression from 0 (left collar) to 1 (tip and branch ends).
  float sBr1 = 0.32 + h1 * 0.34 * p_branches;
  float sBr2 = 0.58 + h2 * 0.32 * p_branches;
  float wBr1 = (1.0 - smoothstep(-0.018, 0.032, dBr1 - dMain));
  float wBr2 = (1.0 - smoothstep(-0.018, 0.032, dBr2 - min(dMain, dBr1)));
  float sAlong = mix(mix(sMain, sBr1, wBr1), sBr2, wBr2);

  // Ragged organic creeping darkening front.
  float frontNoise = vnoise(vec2(uv.x * 12.0 + PLAY * 3.0, uv.y * 12.0 - PLAY * 2.0)) - 0.5;
  float frontEdge = p_front + 0.072 * frontNoise;
  float softSpan = mix(0.028, 0.08, clamp(EDGE, 0.0, 1.0));
  float darkened = smoothstep(frontEdge + softSpan, frontEdge - softSpan, sAlong);

  // Coat 0: irregular horizontal patch of textured loamy soil (kept cleanly inside quad bounds; never darkens).
  if (p_coat < 0.5) {
    vec2 sc = uv * p_grain + vec2(PLAY * 5.0, PLAY * 3.0);
    float clod = vnoise(sc);
    float grit = vnoise(sc * 2.5 + vec2(3.7, 1.9));
    float ang = atan(uv.y, uv.x);
    float lobe = 0.046 * sin(ang * 3.0 + PLAY * 4.0) + 0.03 * cos(ang * 5.0 - PLAY * 3.0);

    // Wide organic earth bed comfortably cradling the strand with generous margin inside [-1, 1].
    float padY = 0.25 + 0.045 * p_branches;
    vec2 boxP = abs(uv) - vec2(0.45, padY);
    float roundedBed = length(max(boxP, vec2(0.0))) + min(max(boxP.x, boxP.y), 0.0) - 0.25;
    float dSoil = roundedBed + lobe + (clod - 0.5) * 0.095 + (grit - 0.5) * 0.042;

    // Subtle loam furrow lip cradling the strand and its rootlets.
    float furrowLip = 1.0 - smoothstep(0.0, 0.085, abs(dStrand - 0.03));
    float bedShadow = 1.0 - smoothstep(-0.02, 0.048, dStrand);

    // Soil clod ridges, mineral strata and scattered dry loam pebbles.
    float strata = 0.5 + 0.5 * sin(uv.y * 13.0 + uv.x * 2.6 + clod * 3.0 + PLAY * 4.0);
    float pebble = smoothstep(0.62, 0.78, grit) * smoothstep(0.28, 0.7, clod);
    float mineralBand = smoothstep(0.56, 0.86, strata) * 0.42;

    vec3 loam = mix(c0, c1, 0.34 * clod + 0.16 * strata);
    loam *= 0.44 + 0.32 * clod + 0.12 * grit;
    loam = mix(loam, c2 * 0.76, max(pebble * 0.9, max(furrowLip * 0.56, mineralBand)));
    loam *= 1.0 - 0.38 * bedShadow;
    loam *= 1.0 - 0.22 * smoothstep(0.45, 0.82, length(vec2(uv.x * 1.05, uv.y * 1.3)));
    return vec4(inked(loam, dSoil), fillw(dSoil, 0.18));
  }

  // Depth inside the strand for rounded translucent resin volume.
  float inner = clamp(-dStrand / max(p_thickness * 0.86, 0.02), 0.0, 1.0);
  float fibre = 0.5 + 0.5 * sin(sAlong * 36.0 + perp * 28.0 + PLAY * 5.0);

  // Coat 1: the amber strand itself, turning from luminous golden amber to deep darkened umber.
  if (p_coat < 1.5) {
    // Luminous translucent amber ahead of the front; brightens c0 cleanly on both dark and light backdrops.
    vec3 warmCore = min(vec3(1.0), c0 * 1.32);
    vec3 lit = mix(c1 * 0.62, c0, smoothstep(0.0, 0.36, inner));
    lit = mix(lit, warmCore, 0.58 * smoothstep(0.32, 0.94, inner) * (0.78 + 0.22 * fibre));
    lit = mix(lit, c2, 0.14 * smoothstep(0.65, 1.0, inner));

    // Darkened oxidized amber-umber behind the front: low luminance, quenched core.
    float dim = 1.0 - p_darkness * 0.8;
    vec3 darkBody = mix(c1 * (0.22 * dim), c0 * (0.32 * dim), 0.28 + 0.46 * inner);
    darkBody *= 0.82 + 0.18 * fibre;

    // Slight drying contraction as the strand darkens.
    float dFit = dStrand + darkened * 0.007 * p_darkness;
    vec3 strandCol = mix(lit, darkBody, darkened * p_darkness);
    return vec4(inked(strandCol, dFit * 2.5), fillw(dFit, 0.088));
  }

  // Coat 2: creeping darkening stain front & dark oxidized crust trailing behind it.
  if (p_coat < 2.5) {
    float stainNoise = vnoise(vec2(uv.x * 16.0 + PLAY * 7.0, uv.y * 16.0 - PLAY * 4.0));
    float frontDist = sAlong - (frontEdge + (stainNoise - 0.5) * 0.06);

    // Leading creeping stain wave hugging the darkening boundary.
    float bandHalf = 0.058 + 0.024 * p_darkness;
    float dWave = abs(frontDist + 0.025) - bandHalf;

    // Trailing dark oxidized crust patches and transverse veins behind the front.
    float crustNoise = vnoise(vec2(sAlong * 20.0 + PLAY * 3.0, perp * 24.0 + 1.5));
    float dBehind = frontDist + 0.012;
    float crustThresh = 0.54 - 0.16 * p_darkness;
    float dCrust = max(dBehind, (crustThresh - crustNoise) * 0.13);

    float dCreep = max(min(dWave, dCrust), dStrand + 0.004);
    float edgeLip = 1.0 - smoothstep(0.0, 0.04, abs(frontDist));
    vec3 crustCol = mix(c0 * 0.22, mix(c2 * 0.4, c1 * 0.58, 0.55), smoothstep(0.42, 0.82, stainNoise));
    vec3 waveCol = mix(c0 * 0.26, c1 * 0.86, edgeLip);
    vec3 col = mix(crustCol, waveCol, step(dWave, dCrust));
    return vec4(inked(col, dCreep * 2.8), fillw(dCreep, 0.052));
  }

  // Coat 3: warm amber specular highlights ahead of the darkening front, winking out as darkness passes.
  float ahead = frontEdge - 0.02 - sAlong;
  float gleamBand = abs(inner - 0.58) - 0.18 * p_sheen;
  float breakWave = sin(sAlong * 24.0 + PLAY * 4.0) * 0.042 - 0.014;
  float dRibbon = max(gleamBand * p_thickness, max(breakWave, ahead));

  // Warm pinpoint reaction gleam right at the advancing front edge.
  float dBead = max(abs(sAlong - frontEdge - 0.014) - 0.024, abs(inner - 0.52) * p_thickness - 0.016);

  float dShine = max(min(dRibbon, dBead), dStrand + 0.016);
  vec3 warmHi = min(vec3(1.0), c0 * 1.38);
  vec3 shineCol = mix(warmHi, c1, 0.34 * smoothstep(0.4, 0.9, inner));
  shineCol = mix(shineCol, c2 * 0.9, step(dBead, dRibbon) * 0.42);
  return vec4(shineCol, fillw(dShine, 0.035));
}`,
});
