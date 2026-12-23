import { defineShape } from '../core/index.ts';

/**
 * Stepped soapstone quarry wall with layered mineral steatite veins and an active
 * glowing saw kerf cut biting down its right ledge and shedding pale talc powder.
 * Colors: c0=secondary soapstone body, c1=primary talc sheen & kerf dust, c2=accent mineral veins & saw-bite glint.
 */
export const quarryFace = defineShape({
  name: 'quarry-face',
  about: 'Stepped soapstone quarry wall with diagonal mineral veins and a saw kerf biting down its ledge.',
  params: {
    cut: 0.5,
    tint: 1,
    depth: 1,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float S = step(0.5, p_solid);
  float cutP = clamp(p_cut, 0.0, 1.0);
  float tintMix = clamp((p_tint - 0.2) / 1.6, 0.0, 1.0);
  float cutLen = clamp(p_depth, 0.3, 1.85);

  vec2 q = uv * 1.32;

  // 1. Stepped quarry wall silhouette: three carved stone terraces stepping down from left to right.
  // Upper-left high terrace (x in [-0.72, 0.14], y in [-0.62, 0.64])
  vec2 b1 = abs(q - vec2(-0.29, 0.01)) - vec2(0.42, 0.60);
  float tier1 = length(max(b1, 0.0)) + min(max(b1.x, b1.y), 0.0) - 0.032;

  // Middle carved quarry shelf (x in [-0.50, 0.44], y in [-0.62, 0.24])
  vec2 b2 = abs(q - vec2(-0.03, -0.19)) - vec2(0.46, 0.41);
  float tier2 = length(max(b2, 0.0)) + min(max(b2.x, b2.y), 0.0) - 0.030;

  // Lower quarry plinth ledge (x in [-0.72, 0.66], y in [-0.62, -0.22])
  vec2 b3 = abs(q - vec2(-0.03, -0.42)) - vec2(0.68, 0.19);
  float tier3 = length(max(b3, 0.0)) + min(max(b3.x, b3.y), 0.0) - 0.028;

  // Slight organic quarry-chisel rock ripple along top edges
  float rockBump = 0.014 * sin(q.x * 13.0 + 1.2) + 0.008 * cos(q.y * 17.0);
  float wallD = min(min(tier1, tier2), tier3) + rockBump;

  // 2. Stepped shelf ledge lines & diagonal steatite mineral veins
  float ledge1 = (1.0 - smoothstep(0.005, 0.024, abs(q.y - 0.22))) * step(-0.52, q.x) * step(q.x, 0.46);
  float ledge2 = (1.0 - smoothstep(0.005, 0.024, abs(q.y + 0.22))) * step(-0.72, q.x) * step(q.x, 0.66);
  float stepRim = clamp(ledge1 + ledge2, 0.0, 1.0);

  float veinWave1 = abs(sin((q.x * 4.4 + q.y * 3.1) + 0.45 * sin(q.y * 6.0)));
  float veinLine = (1.0 - smoothstep(0.02, 0.14, veinWave1));
  float strata = 0.5 + 0.5 * sin(q.y * 22.0 + q.x * 4.0);

  // 3. Active saw kerf groove biting vertically down the upper-right face (x = 0.08)
  float kerfTopY = 0.60;
  float kerfBotY = kerfTopY - (0.36 + 0.44 * cutLen) * cutP;
  float kerfX = 0.08 + 0.018 * sin(q.y * 9.0);
  float ky = clamp(q.y, kerfBotY, kerfTopY);
  float kerfD = length(vec2(q.x - kerfX, q.y - ky));
  float kerfGroove = (1.0 - smoothstep(0.012, 0.038, kerfD)) * step(0.02, cutP);
  float kerfEdge = (1.0 - smoothstep(0.030, 0.088, kerfD)) * (1.0 - kerfGroove) * step(0.02, cutP);

  // Bright saw-bite spark & talc bloom right at the descending blade tip (kerfX, kerfBotY)
  float tipDist = length(q - vec2(kerfX, kerfBotY));
  float tipFlash = exp(-tipDist * tipDist / (0.012 + 0.010 * cutLen)) * step(0.02, cutP) * (1.0 - smoothstep(0.86, 1.0, cutP));

  // Fresh pale talc dust streak spilling down and right off the kerf cut
  float spillMask = smoothstep(kerfX - 0.06, kerfX + 0.05, q.x)
    * smoothstep(kerfTopY + 0.06, kerfBotY - 0.14, q.y)
    * exp(-max(0.0, q.x - kerfX) * 3.4)
    * cutP;

  float aa = mix(max(0.014, PIXEL * 1.6), 0.004, S);
  float edgeFade = (1.0 - smoothstep(0.68, 0.96, length(uv)));

  // Base soapstone colour driven smoothly by faceTint (c0 dark slate -> pearlescent mix(c0, c1))
  float topShade = smoothstep(-0.62, 0.58, q.y);
  vec3 darkStone = c0 * mix(0.62, 0.92, topShade);
  vec3 paleStone = mix(c0 * 0.92, c1, 0.46 + 0.22 * topShade);
  vec3 stoneCol = mix(darkStone, paleStone, tintMix);
  stoneCol = mix(stoneCol, stoneCol * 0.88, strata * 0.22);
  stoneCol = mix(stoneCol, c2, veinLine * (0.42 + 0.28 * tintMix));
  stoneCol = mix(stoneCol, c1, clamp(stepRim * 0.65 + spillMask * 0.72 + kerfEdge * 0.75, 0.0, 0.92));
  // Dark shadowed cut inside the kerf slot with bright c2 saw-bite spark at tip
  stoneCol = mix(stoneCol, c0 * 0.28, kerfGroove * 0.85);
  stoneCol = mix(stoneCol, mix(c1, c2, 0.55), clamp(tipFlash * 1.15, 0.0, 1.0));

  if (S > 0.5) {
    vec3 celBase = mix(c0 * mix(0.66, 0.96, tintMix), mix(c0, c1, 0.58), step(0.52, topShade * 0.55 + tintMix * 0.55));
    celBase = mix(celBase, c2, step(0.52, veinLine));
    celBase = mix(celBase, c1, step(0.45, stepRim + spillMask * 0.8 + kerfEdge * 0.8));
    celBase = mix(celBase, c0 * 0.30, step(0.5, kerfGroove));
    celBase = mix(celBase, c2, step(0.35, tipFlash));
    vec3 celOut = inked(celBase, wallD);
    return vec4(celOut, fill(wallD) * edgeFade);
  }

  float fillA = smoothstep(aa, -aa, wallD);
  float rimGlow = exp(-max(wallD, 0.0) * 8.5) * 0.22 * edgeFade;
  vec3 outCol = stoneCol * fillA + mix(c1, c2, 0.45) * (rimGlow + tipFlash * 0.55) * (1.0 - fillA * 0.65);
  float outA = clamp(fillA + rimGlow * 0.72 + tipFlash * 0.65, 0.0, 1.0) * edgeFade;
  return vec4(outCol, outA);
}`,
});

/**
 * Cluster of three arched quarry-floor fern fronds catching the downhill-drifting
 * soapstone talc powder along their pinnate leaflets.
 * Colors: c0=accent fern fronds, c1=secondary shaded stems & quarry moss base, c2=primary settled talc coating.
 */
export const quarryFerns = defineShape({
  name: 'quarry-ferns',
  about: 'Cluster of arched pinnate fern fronds on the quarry floor gradually frosted by settling soapstone powder.',
  params: {
    dustCoat: 0.5,
    sway: 0,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float S = step(0.5, p_solid);
  float coat = clamp(p_dustCoat, 0.0, 1.0);
  vec2 q = uv * 1.32;

  // Root cluster anchor near bottom-center (0.0, -0.48)
  vec2 root = vec2(-0.06, -0.46);
  float frondD = 10.0;
  float tipMask = 0.0;

  // Three gracefully arching fern fronds fanning left-up, center-up, and right-out
  for (int i = 0; i < 3; i++) {
    float fi = float(i) - 1.0;
    float ang = 1.18 - fi * 0.62 + p_sway * (0.05 + 0.02 * float(i));
    float len = (i == 1) ? 0.92 : 0.78;
    float ca = cos(ang);
    float sa = sin(ang);
    vec2 rel = q - root;
    // Project into frond local frame (along axis uF, perpendicular vF)
    float uF = rel.x * ca + rel.y * sa;
    float vF = -rel.x * sa + rel.y * ca;

    // Gentle outward arch droop along the frond spine
    float t = clamp(uF / len, 0.0, 1.0);
    float arch = -0.16 * t * t * (fi >= 0.0 ? 1.0 : -0.75);
    float dv = vF - arch;

    // Pinnate serrated leaflets tapering smoothly from base to graceful pointed tip
    float leafEnv = sin(t * 3.14159) * (1.0 - 0.24 * t);
    float pinna = 0.64 + 0.36 * cos(t * 22.0);
    float halfW = 0.026 + 0.175 * leafEnv * pinna;

    float dEnd = max(-uF, uF - len);
    float dLeaf = max(abs(dv) - halfW, dEnd);
    // Smoothly round frond outline
    float dRound = length(vec2(max(dEnd, 0.0), max(abs(dv) - halfW, 0.0))) + min(dLeaf, 0.0) - 0.012;

    if (dRound < frondD) {
      frondD = dRound;
      tipMask = smoothstep(0.22, 0.88, t) * smoothstep(-0.08, 0.12, dv);
    }
  }

  // Mossy stone footing tuft anchoring the fern stems organically
  vec2 baseQ = vec2((q.x + 0.04) * 1.15, (q.y + 0.47) * 2.35);
  float moundD = length(baseQ) - (0.31 + 0.032 * sin(q.x * 18.0 + 0.8));
  float totalD = min(frondD, moundD);
  float isMound = step(moundD, frondD + 0.01);

  float aa = mix(max(0.014, PIXEL * 1.6), 0.004, S);
  float edgeFade = (1.0 - smoothstep(0.68, 0.96, length(uv)));

  // Settled pale talc powder dusting the upper leaflets as the quarry cloud passes over them
  float dustMix = clamp(coat * (0.28 + 0.72 * tipMask) * (1.0 - isMound * 0.55), 0.0, 0.88);
  vec3 leafCol = mix(c0 * 0.78, c0 * 1.08, tipMask);
  leafCol = mix(leafCol, c1, isMound * 0.85);
  leafCol = mix(leafCol, c2, dustMix);

  if (S > 0.5) {
    vec3 celCol = mix(c0, c1, isMound);
    celCol = mix(celCol, c2, step(0.42, dustMix));
    vec3 celOut = inked(celCol, totalD);
    return vec4(celOut, fill(totalD) * edgeFade);
  }

  float fillA = smoothstep(aa, -aa, totalD);
  float rimGlow = exp(-max(totalD, 0.0) * 9.0) * (0.22 + 0.18 * coat) * edgeFade;
  vec3 outCol = leafCol * fillA + mix(c0, c2, coat * 0.6) * rimGlow * (1.0 - fillA * 0.68);
  float outA = clamp(fillA + rimGlow * 0.75, 0.0, 1.0) * edgeFade;
  return vec4(outCol, outA);
}`,
});
