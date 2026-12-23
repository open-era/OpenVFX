import { defineShape } from '../core/index.ts';

/**
 * Organic sloping desert dune ridge burying the left elbow and sweeping downward
 * into a wind-rippled alluvial sand fan pooling at the foot of the statue.
 * Colors: c0=primary sunlit sand, c1=secondary shaded dune slope & troughs, c2=accent bright wind crests.
 */
export const duneFan = defineShape({
  name: 'dune-fan',
  about: 'Sloping desert dune bank burying the statue elbow and fanning outward into wind-rippled sand at its base.',
  params: {
    spread: 1,
    flow: 0,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float S = step(0.5, p_solid);
  float sp = clamp(p_spread, 0.35, 1.8);
  vec2 q = uv * 1.32;

  // Smooth tapered desert dune profile: tall shoulder bank on left (-0.36), sweeping low alluvial fan on right (+0.26),
  // tapering cleanly to zero height at both left and right skirts.
  float xNorm = clamp(q.x / 0.88, -1.0, 1.0);
  float env = sqrt(max(0.0, 1.0 - xNorm * xNorm));
  float taper = pow(env, 1.35);

  float leftBank = 0.56 * exp(-pow(abs((q.x + 0.36) * 1.9), 2.0));
  float rightFan = (0.18 + 0.16 * sp) * exp(-pow(abs((q.x - 0.24) * 1.45), 2.0));
  float botY = -0.36 - 0.04 * env;
  float topY = botY + (leftBank + rightFan + 0.16) * taper;

  // Smooth vertical & horizontal distance to the organic tapered sand mound (zero boxy corners!)
  float midY = 0.5 * (topY + botY);
  float halfH = max(0.008, 0.5 * (topY - botY));
  float dy = abs(q.y - midY) - halfH;
  float dx = abs(q.x) - 0.88;
  float moundD = max(dy, dx);
  // Softly round the silhouette where topY pinches into botY at left/right tips
  float tipRound = length(vec2(max(dx, 0.0), max(dy, 0.0)));
  moundD = mix(moundD, tipRound, step(0.0, max(dx, dy)));

  // Organic wind-carved sand ripples following the curved slope contour (not straight zebra bars)
  float slopeDepth = topY - q.y;
  float ripWave = sin(slopeDepth * 24.0 + q.x * 5.5 - p_flow * 4.2 + 0.9 * sin(q.x * 4.0));
  float ripple = 0.5 + 0.5 * ripWave;
  float fanZone = smoothstep(-0.22, 0.42, q.x) * (1.0 - smoothstep(0.0, 0.26, slopeDepth));
  float crestBand = smoothstep(0.60, 0.90, ripple) * (0.38 + 0.62 * fanZone);
  float troughBand = (1.0 - smoothstep(0.10, 0.45, ripple)) * smoothstep(0.02, 0.14, slopeDepth);

  // Sunlit crest along the upper dune ridge, rich shaded sand in troughs & leeward lower bank
  float sunRidge = (1.0 - smoothstep(0.01, 0.32, slopeDepth));
  float leeShadow = (1.0 - smoothstep(-0.58, -0.15, q.x)) * smoothstep(0.05, 0.30, slopeDepth);

  float aa = mix(max(0.016, PIXEL * 1.6), 0.004, S);
  float edgeFade = (1.0 - smoothstep(0.68, 0.96, length(uv)));

  vec3 col = mix(c1, c0, 0.30 + 0.64 * sunRidge);
  col = mix(col, c1 * 0.80, clamp(troughBand * 0.58 + leeShadow * 0.35, 0.0, 0.82));
  col = mix(col, c2, clamp(crestBand * 0.72 + (1.0 - smoothstep(0.0, 0.08, slopeDepth)) * 0.35, 0.0, 0.88));

  if (S > 0.5) {
    vec3 celCol = mix(c1, c0, step(0.44, sunRidge - troughBand * 0.30 - leeShadow * 0.25));
    celCol = mix(celCol, c2, step(0.58, crestBand + (1.0 - smoothstep(0.0, 0.05, slopeDepth)) * 0.35));
    vec3 celOut = inked(celCol, moundD);
    return vec4(celOut, fill(moundD) * edgeFade);
  }

  float fillA = smoothstep(aa, -aa, moundD);
  float rimGlow = exp(-max(moundD, 0.0) * 9.0) * 0.24 * edgeFade;
  vec3 outCol = col * fillA + mix(c0, c2, 0.48) * rimGlow * (1.0 - fillA * 0.7);
  float outA = clamp(fillA + rimGlow * 0.72, 0.0, 1.0) * edgeFade;
  return vec4(outCol, outA);
}`,
});

/**
 * Carved Velkhar stone statue forearm, ornate wrist bracer and poised stone hand emerging
 * from the sand bank as a loose blanket of sand peels smoothly down its curve.
 * Colors: c0=secondary carved stone, c1=primary sliding sand & sunlit ridge, c2=accent bracer relief & slip crest.
 */
export const statueForearm = defineShape({
  name: 'statue-forearm',
  about: 'Carved stone statue forearm, bracer cuff and open hand being uncovered as a sheet of loose sand slides down its curve.',
  params: {
    uncover: 0.5,
    polish: 1,
    sheet: 1,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float S = step(0.5, p_solid);
  float unc = clamp(p_uncover, 0.0, 1.0);
  float pol = clamp(p_polish, 0.2, 2.0);
  float sh = clamp(p_sheet, 0.3, 2.0);

  vec2 q = uv * 1.34;

  // 1. Sculpted tapering stone forearm shaft emerging from buried elbow (-0.62) to wrist (+0.24)
  float fx = clamp(q.x, -0.60, 0.24);
  float ft = (fx + 0.60) / 0.84;
  float armMidY = 0.04 * sin(ft * 3.14159) - 0.015 * ft;
  float armRad = mix(0.225, 0.132, ft);
  float shaftD = length(vec2(q.x - fx, q.y - armMidY)) - armRad;

  // 2. Ornate carved Velkhar stone wrist bracer cuff (x in [0.04, 0.25])
  vec2 brQ = vec2(q.x - 0.145, q.y - (armMidY - 0.004));
  vec2 brB = abs(brQ) - vec2(0.098, 0.155);
  float bracerD = length(max(brB, 0.0)) + min(max(brB.x, brB.y), 0.0) - 0.022;

  // 3. Carved stone hand: sculpted palm + raised stone thumb + articulated poised fingers
  vec2 palmQ = vec2(q.x - 0.36, q.y + 0.015);
  vec2 palmB = abs(palmQ) - vec2(0.10, 0.12);
  float palmD = length(max(palmB, 0.0)) + min(max(palmB.x, palmB.y), 0.0) - 0.032;

  // Raised thumb segment from (0.31, 0.09) to (0.47, 0.22)
  vec2 paT = q - vec2(0.31, 0.09);
  vec2 baT = vec2(0.16, 0.13);
  float hT = clamp(dot(paT, baT) / dot(baT, baT), 0.0, 1.0);
  float thumbD = length(paT - baT * hT) - 0.050;

  // Extended upper stone fingers from (0.42, 0.055) to (0.68, 0.03)
  vec2 paF1 = q - vec2(0.42, 0.055);
  vec2 baF1 = vec2(0.26, -0.025);
  float hF1 = clamp(dot(paF1, baF1) / dot(baF1, baF1), 0.0, 1.0);
  float finger1D = length(paF1 - baF1 * hF1) - 0.054;

  // Lower slightly curled stone fingers from (0.41, -0.068) to (0.61, -0.098)
  vec2 paF2 = q - vec2(0.41, -0.068);
  vec2 baF2 = vec2(0.20, -0.030);
  float hF2 = clamp(dot(paF2, baF2) / dot(baF2, baF2), 0.0, 1.0);
  float finger2D = length(paF2 - baF2 * hF2) - 0.050;

  float handD = min(min(palmD, thumbD), min(finger1D, finger2D));
  float armD = min(min(shaftD, bracerD), handD);

  // Carved Velkhar geometric relief bands on bracer cuff, elbow collar & forearm flute
  float bracerTrim = (1.0 - smoothstep(0.004, 0.018, abs(abs(q.x - 0.145) - 0.056))) * step(bracerD, 0.005);
  float bracerChevron = (1.0 - smoothstep(0.004, 0.016, abs(abs(q.y - armMidY) * 0.7 - abs(q.x - 0.145)))) * step(bracerD, 0.005);
  float elbowBand = (1.0 - smoothstep(0.006, 0.024, abs(q.x + 0.42))) * step(shaftD, 0.005);
  float fluteCrease = (1.0 - smoothstep(0.004, 0.020, abs(q.y - (armMidY - 0.01)))) * step(-0.46, q.x) * step(q.x, 0.04);
  float knuckleLine = (1.0 - smoothstep(0.004, 0.016, abs(q.y + 0.012))) * step(0.43, q.x) * step(q.x, 0.66);
  float relief = clamp(bracerTrim + bracerChevron * 0.85 + elbowBand * 0.9 + fluteCrease * 0.45 + knuckleLine * 0.55, 0.0, 1.0);

  // 4. Sliding sand blanket hugging the upper curve ahead of the sweeping slip-front
  float frontX = mix(-0.74, 0.80, unc);
  float sandThick = 0.072 * sh * (1.0 - 0.25 * unc);
  float wave = 0.018 * sin(q.x * 18.0 - unc * 14.0);
  float sandZone = smoothstep(frontX - 0.14, frontX + 0.10, q.x) * smoothstep(-0.12, 0.06, q.y - armMidY);
  float sandD = armD - sandThick * sandZone + wave * sandZone;
  float combinedD = min(armD, sandD);

  // Bright tumbling slip-lip right along the active moving avalanche front
  float slipBand = exp(-pow(abs((q.x - frontX) / (0.11 + 0.04 * sh)), 2.0)) * smoothstep(-0.12, 0.04, q.y - armMidY);
  float sandCover = clamp(sandZone * (1.0 - smoothstep(0.72, 0.96, unc)), 0.0, 1.0);

  // 3D cylindrical stone shading & wind-polished upper sheen revealed behind frontX
  float relY = clamp((q.y - armMidY) / max(armRad, 0.08), -1.0, 1.0);
  float bevel = 0.5 + 0.5 * relY;
  float polishRidge = smoothstep(0.30, 0.85, relY) * (1.0 - sandCover) * clamp(pol * 0.72, 0.12, 1.0);
  float polishSweep = exp(-pow(abs((q.x - (frontX - 0.24)) * 3.0), 2.0)) * smoothstep(0.14, 0.85, relY) * (1.0 - sandCover) * pol * 0.58;

  float aa = mix(max(0.014, PIXEL * 1.6), 0.004, S);
  float edgeFade = (1.0 - smoothstep(0.68, 0.96, length(uv)));

  // Stone base colour in rich c0 (secondary), sunlit top & polished gleam in c1/c2, carved relief in c2 (accent)
  vec3 stoneCol = c0 * mix(0.68, 1.06, bevel);
  stoneCol = mix(stoneCol, mix(c0, c1, 0.58), clamp(polishRidge * 0.65 + polishSweep, 0.0, 0.9));
  stoneCol = mix(stoneCol, c2, clamp(relief * (0.62 + 0.28 * pol), 0.0, 0.94));

  // Sliding sand sheet colour in c1 (primary) with c2 (accent) sunlit tumbling lip
  float grainTex = 0.5 + 0.5 * sin(q.x * 26.0 + q.y * 22.0 - unc * 18.0);
  vec3 sandCol = mix(c1 * 0.88, c1 * 1.08, grainTex * 0.6 + bevel * 0.4);
  sandCol = mix(sandCol, c2, clamp(slipBand * 0.85, 0.0, 0.95));

  if (S > 0.5) {
    vec3 celStone = mix(c0 * 0.76, c0, step(0.36, bevel));
    celStone = mix(celStone, mix(c0, c1, 0.62), step(0.54, polishRidge + polishSweep));
    celStone = mix(celStone, c2, step(0.40, relief));
    vec3 celSand = mix(c1, c2, step(0.48, slipBand));
    vec3 baseCol = mix(celStone, celSand, step(0.45, sandCover));
    vec3 celOut = inked(baseCol, combinedD);
    return vec4(celOut, fill(combinedD) * edgeFade);
  }

  float fillA = smoothstep(aa, -aa, combinedD);
  vec3 bodyCol = mix(stoneCol, sandCol, sandCover);
  bodyCol = mix(bodyCol, c2, clamp(slipBand * 0.55 * (1.0 - sandCover * 0.5), 0.0, 0.72));

  float rimGlow = exp(-max(combinedD, 0.0) * 8.2) * (0.24 + 0.16 * pol) * edgeFade;
  vec3 outCol = bodyCol * fillA + mix(c1, c2, 0.45) * rimGlow * (1.0 - fillA * 0.68);
  float outA = clamp(fillA + rimGlow * 0.78, 0.0, 1.0) * edgeFade;
  return vec4(outCol, outA);
}`,
});
