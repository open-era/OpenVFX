// Custom shapes for destruction.sandstone-shell-crumble: a carved stratified sandstone shell
// splitting along branching hairline fractures that catch dusk light before crumbling away,
// plus a luminous dusk seam glint running along the fracture junction.
import { defineShape } from '../core/define.ts';

/**
 * Carved stratified sandstone shell cracking along branching hairline fractures:
 * - c0 (`primary`): sunlit sandstone relief, warm sedimentary ridges and fractured core tint
 * - c1 (`secondary`): pale weathered stone body and alternating sedimentary strata
 * - c2 (`accent`): dusk light catching along the jagged fracture lips and internal seam glow
 */
export const sandstoneShell = defineShape({
  name: 'sandstone-shell',
  about:
    'A carved stratified sandstone shell with branching hairline fractures: c1 pale stone body, c0 warm strata ridges, c2 dusk-lit fracture edges.',
  params: { progress: 0.45, crackLen: 1, crackW: 1, glint: 1, strata: 5, split: 0.25 },
  glsl: `vec4 shape(vec2 uv) {
  float prog = clamp(p_progress, 0.0, 1.0);
  if (prog >= 0.995) return vec4(0.0);

  float edgeM = (1.0 - smoothstep(0.85, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.85, 0.98, abs(uv.y)));
  float flatMode = step(EDGE, 0.2);

  // Crumble / plate separation phase (0.50..0.96): upper-right and lower-left stone halves shift slightly apart.
  float crumble = smoothstep(0.46, 0.96, prog);
  float splitAmt = crumble * 0.16 * clamp(p_split, 0.3, 1.8);

  // Main diagonal jagged fracture path running from upper-left (-0.42, +0.58) to lower-right (+0.44, -0.58).
  float mainLine = uv.x * 0.78 + uv.y * 0.62;
  float jag1 = sin(uv.y * 17.0 + 0.8) * 0.045 + sin(uv.y * 37.0 - 0.5) * 0.022;
  float dMainSigned = mainLine + jag1;

  // Offset coordinates per fractured stone plate so the shell visibly splits apart as it crumbles!
  float side = sign(dMainSigned + 0.0001);
  vec2 q = uv - vec2(0.78, 0.62) * side * splitAmt;

  // Carved standing sandstone shell / monolith silhouette (tapered shoulder dome, sculpted flanks, solid base).
  float yHalf = 0.74;
  float yNorm = clamp((yHalf - q.y) / (2.0 * yHalf), 0.0, 1.0);
  float domeTaper = smoothstep(0.0, 0.22, yNorm);
  float halfW = mix(0.32, 0.56, pow(domeTaper, 0.72)) * (1.0 - 0.07 * sin(yNorm * 6.283185));
  float dShell = max(abs(q.y) - yHalf, abs(q.x) - halfW);

  // Horizontal desert-sandstone sedimentary strata with organic cross-bedding and subtle mineral grain.
  float bandFreq = max(2.0, floor(p_strata + 0.5));
  float strataWave = sin(q.y * bandFreq * 6.283185 + sin(q.x * 3.8 + q.y * 2.2) * 0.42);
  float strataMask = mix(0.5 + 0.5 * strataWave, step(0.15, strataWave), flatMode);
  float grain = 0.5 + 0.5 * sin(q.x * 57.0 + q.y * 31.0) * cos(q.y * 71.0 - q.x * 43.0);

  // Carved relief arch bezel + upper desert crown frieze & lower plinth band (gives carved depth & accent share!).
  float dArch = abs(abs(q.x) - (halfW - 0.11)) - 0.036;
  float archTrim = (1.0 - smoothstep(0.0, 0.018, dArch)) * step(0.10, yNorm) * step(yNorm, 0.90);
  float crownBand = 1.0 - smoothstep(0.0, 0.020, abs(yNorm - 0.13) - 0.052);
  float plinthBand = 1.0 - smoothstep(0.0, 0.020, abs(yNorm - 0.88) - 0.055);
  float carveMask = clamp(max(archTrim, max(crownBand, plinthBand)), 0.0, 1.0);
  float carveHard = mix(carveMask, step(0.45, carveMask), flatMode);

  // True 2D jagged segment distances so crack tips and crumbling voids are organic with zero knife-cut edges!
  float cLen = clamp(p_crackLen, 0.35, 1.6);
  float grow = smoothstep(0.02, 0.42, prog) * cLen;

  // Main diagonal fracture from upper-left (-0.42, +0.54) to lower-right (+0.44, -0.54).
  vec2 m0 = vec2(-0.42, 0.54);
  vec2 mDir = vec2(0.62, -0.78);
  vec2 mP = uv - m0;
  float mMax = 1.38 * clamp(grow, 0.01, 1.35);
  float mProj = dot(mP, mDir);
  float mClamp = clamp(mProj, 0.0, mMax);
  float mPerp = dot(mP, vec2(0.78, 0.62)) + sin(mProj * 18.0 + 0.8) * 0.042 + sin(mProj * 39.0 - 0.5) * 0.018;
  float dMainSeg = length(vec2(mProj - mClamp, mPerp));

  // Branch 1: forks upper-right from chest junction (-0.02, +0.06) toward (+0.46, +0.28).
  float b1Grow = smoothstep(0.15, 0.46, prog) * cLen;
  vec2 b1P = uv - vec2(-0.02, 0.06);
  float b1Proj = dot(b1P, vec2(0.90, 0.44));
  float b1Max = 0.54 * clamp(b1Grow, 0.001, 1.3);
  float b1Perp = dot(b1P, vec2(-0.44, 0.90)) + sin(b1Proj * 28.0) * 0.022;
  float dB1 = b1Grow > 0.01 ? length(vec2(b1Proj - clamp(b1Proj, 0.0, b1Max), b1Perp)) : 2.0;

  // Branch 2: forks lower-left from mid-chest (-0.04, -0.08) toward (-0.48, -0.34).
  float b2Grow = smoothstep(0.20, 0.50, prog) * cLen;
  vec2 b2P = uv - vec2(-0.04, -0.08);
  float b2Proj = dot(b2P, vec2(-0.86, -0.51));
  float b2Max = 0.52 * clamp(b2Grow, 0.001, 1.3);
  float b2Perp = dot(b2P, vec2(-0.51, 0.86)) + cos(b2Proj * 31.0) * 0.020;
  float dB2 = b2Grow > 0.01 ? length(vec2(b2Proj - clamp(b2Proj, 0.0, b2Max), b2Perp)) : 2.0;

  float dCrack = min(dMainSeg, min(dB1, dB2));

  // Hairline fissure width widens as the crack opens, then organically crumbles the sandstone plates!
  float baseW = (0.018 + 0.022 * smoothstep(0.18, 0.52, prog)) * clamp(p_crackW, 0.4, 2.0);
  float roughBreak = 0.55 + 0.45 * (0.5 + 0.30 * sin(q.x * 19.0 + q.y * 13.0) + 0.20 * cos(q.y * 29.0 - q.x * 23.0));
  float crumbleEat = crumble * (0.28 + 0.58 * crumble) * roughBreak;
  float dFissure = dCrack - (baseW + crumbleEat);

  // Dissolve outer shell corners smoothly near the end of crumble so no isolated pixels linger.
  float outerDissolve = smoothstep(0.66, 0.96, prog) * (0.55 + 0.55 * roughBreak);
  float dEroded = max(dShell + outerDissolve * 0.54, -dFissure);
  float shellMask = fillw(dEroded, 0.35);

  // Sandstone face paint: pale weathered stone (c1) layered with warm ochre strata (c0) and carved accent relief (c2).
  float sideLight = 0.84 + 0.24 * clamp(0.5 - q.x * 0.85, 0.0, 1.0);
  vec3 stoneRgb = mix(c1 * 0.94, c0 * 1.04, strataMask * 0.68) * sideLight;
  stoneRgb *= mix(0.95 + 0.10 * grain, 0.97 + 0.05 * step(0.5, grain), flatMode);
  stoneRgb = mix(stoneRgb, c2 * (0.92 + 0.14 * sideLight), carveHard * 0.88);

  // Dusk light glinting vividly along the fresh fracture lips (strongly expresses accent c2!).
  float glintEnv = smoothstep(0.06, 0.28, prog) * (1.0 - smoothstep(0.58, 0.92, prog));
  float gStr = clamp(p_glint, 0.25, 2.0);
  float lipBand = stroke(dCrack - baseW * 0.85, mix(0.048, 0.038, flatMode) * (0.65 + 0.35 * gStr));
  float seamCore = stroke(dCrack, max(baseW * 0.65, 0.014)) * step(0.05, prog) * (1.0 - smoothstep(0.62, 0.88, prog));
  float seamGlow = halo(dCrack, 0.18 * (0.65 + 0.35 * gStr)) * glintEnv * (1.0 - flatMode) * fillw(dShell + 0.02, 0.4);

  vec3 glintRgb = mix(c2, vec3(1.0), 0.28 * glintEnv * (1.0 - flatMode));
  vec3 rgb = mix(stoneRgb, glintRgb, clamp(lipBand * glintEnv * 0.90 + seamGlow * 0.52, 0.0, 1.0));
  rgb = mix(rgb, mix(c2 * 1.15, vec3(1.0), 0.35 * (1.0 - flatMode)), seamCore * glintEnv * 0.92);

  rgb = inked(rgb, dEroded);

  float seamVis = seamCore * glintEnv * fillw(dShell, 0.35);
  float solidA = max(shellMask, seamVis);
  float fadeEnd = 1.0 - smoothstep(0.84, 0.98, prog);
  float a = clamp(solidA * fadeEnd + seamGlow * 0.50 * fadeEnd, 0.0, 1.0);
  a = mix(a, step(0.5, solidA) * step(0.14, fadeEnd), flatMode);
  a *= mix(edgeM, step(0.5, edgeM), flatMode);
  return vec4(rgb, a);
}`,
});

/**
 * Crisp dusk light glint catching on the branching hairline fracture junction:
 * - c0 (`primary`): warm stone halo
 * - c1 (`core` or `primary`): razor-bright dusk specular star catch
 * - c2 (`accent`): diagonal hairline gleam streak running along the crack
 */
export const fractureGlint = defineShape({
  name: 'fracture-glint',
  about:
    'A dusk-light specular catch along the sandstone crack junction: c2 diagonal gleam streak, c1 bright star catch, c0 soft dusk halo.',
  params: { radius: 0.65, width: 0.10, streak: 0.72 },
  glsl: `vec4 shape(vec2 uv) {
  float r = p_radius;
  float w = p_width;
  if (r <= 0.02 || w <= 0.005) return vec4(0.0);

  float edgeM = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.98, abs(uv.y)));
  float flatMode = step(EDGE, 0.2);

  // Diagonal hairline glint streak aligned with the main fracture axis.
  float along = uv.x * 0.62 - uv.y * 0.78;
  float across = uv.x * 0.78 + uv.y * 0.62;
  float streakLen = clamp(p_streak, 0.05, 0.82);
  float taper = clamp(1.0 - abs(along) / max(streakLen, 0.05), 0.0, 1.0);
  float dStreak = max(abs(along) - streakLen, abs(across) - w * (0.25 + 0.75 * taper));
  float streakMask = fillw(dStreak, 0.32);

  // Sleek four-point dusk specular catch at the fork junction (never hides the jagged crack branches).
  float dStar = min(abs(uv.x) + abs(uv.y) * 5.8, abs(uv.y) + abs(uv.x) * 5.8) - r * 0.58;
  float starMask = fillw(dStar, 0.28);

  float softHalo = halo(length(uv), r * 0.78) * (1.0 - flatMode);

  float solidA = max(streakMask, starMask);
  vec3 rgb = c0;
  rgb = mix(rgb, c2, streakMask);
  rgb = mix(rgb, c1, starMask);
  rgb = inked(rgb, min(dStreak, dStar));
  if (solidA < 0.01) rgb = c2;

  float a = clamp(solidA + softHalo * 0.45, 0.0, 1.0);
  a = mix(a, step(0.5, solidA), flatMode);
  a *= mix(edgeM, step(0.5, edgeM), flatMode);
  return vec4(rgb, a);
}`,
});
