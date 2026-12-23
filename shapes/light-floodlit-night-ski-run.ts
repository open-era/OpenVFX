import { defineShape } from '../core/index.ts';

/**
 * Sleek tapered steel lattice floodlight mast standing on a snow plinth, with a cantilevered floodlight boom arm
 * and twin lamp lenses aimed diagonally down the ski piste.
 * Paints `primary` (c0: steel lattice legs & X-truss), `secondary` (c1: base plinth & cantilevered lamp hood),
 * and `accent` (c2: twin blazing lamp lenses, ignition glare & icy rim highlight).
 */
export const floodlightMast = defineShape({
  name: 'floodlight-mast',
  about: 'Tapered steel lattice ski-run floodlight mast with X-bracing, plinth, cantilevered hood and twin lamp lenses.',
  thin: '',
  params: {
    lit: 1,
    width: 1,
    glow: 1,
  },
  glsl: `
vec4 shape(vec2 uv) {
  if (abs(uv.x) > 0.96 || abs(uv.y) > 0.96) return vec4(0.0);

  float softK = smoothstep(0.15, 0.40, EDGE);
  float aa = max(PIXEL * 0.95, 0.015);
  float lit = clamp(p_lit, 0.0, 1.3);
  float wScale = clamp(p_width, 0.5, 1.6);
  float glowAmt = clamp(p_glow, 0.35, 1.9);

  // Offset mast column slightly left (x = -0.14) so its cantilevered floodlight hood aims out over the piste (+x).
  float mx = uv.x + 0.14;

  // Tapered vertical tower span from y = -0.82 to y = +0.64.
  float ty = clamp((uv.y + 0.82) / 1.46, 0.0, 1.0);
  float towerHalfW = mix(0.21, 0.085, ty) * wScale;
  float legThick = max(0.038 * wScale, PIXEL * 0.85);
  float inTowerY = step(-0.82, uv.y) * step(uv.y, 0.64);

  // Left and right tapered steel legs.
  float legDist = abs(abs(mx) - towerHalfW) - legThick;
  float legsMask = (1.0 - smoothstep(-aa, aa, legDist)) * inTowerY;

  // Horizontal steel lattice rungs + crisp X-truss diagonal bracing inside the legs.
  float rungPhase = abs(sin((uv.y + 0.82) * 10.5));
  float rungDist = rungPhase - max(0.14, PIXEL * 1.35);
  float diagA = abs(sin((uv.y + 0.82) * 10.5 + mx * 16.0)) - max(0.16, PIXEL * 1.4);
  float diagB = abs(sin((uv.y + 0.82) * 10.5 - mx * 16.0)) - max(0.16, PIXEL * 1.4);
  float latticeDist = min(rungDist, min(diagA, diagB));
  float inLegSpan = 1.0 - smoothstep(towerHalfW - aa, towerHalfW + aa, abs(mx));
  float rungsMask = (1.0 - smoothstep(-aa * 2.0, aa * 2.0, latticeDist)) * inLegSpan * inTowerY;

  // Heavy concrete/steel base plinth sitting on the snow (y = -0.88 .. -0.70).
  vec2 plinthD = abs(vec2(mx, uv.y + 0.79)) - vec2(0.32 * wScale, 0.09);
  float plinthSdf = max(plinthD.x, plinthD.y);
  float plinthMask = 1.0 - smoothstep(-aa, aa, plinthSdf);

  // Cantilevered floodlight hood arm extending out over the piste (x = -0.22 .. +0.44, y = +0.58 .. +0.78).
  vec2 hoodD = abs(uv - vec2(0.10, 0.68)) - vec2(0.36 * wScale, 0.10);
  float hoodSdf = max(hoodD.x, hoodD.y);
  float hoodMask = 1.0 - smoothstep(-aa, aa, hoodSdf);

  // Twin floodlight lamp lenses angled downward under the cantilevered hood (x = +0.04 and +0.30, y = +0.57).
  float lensR = max(0.092 * wScale, PIXEL * 1.0);
  float lens1 = length(uv - vec2(0.02, 0.57)) - lensR;
  float lens2 = length(uv - vec2(0.28, 0.56)) - lensR;
  float lensD = min(lens1, lens2);
  float lensMask = 1.0 - smoothstep(-aa, aa, lensD);

  // Crisp silhouette union of mast structure.
  float towerSdf = max(abs(mx) - (towerHalfW + legThick), max(-0.82 - uv.y, uv.y - 0.64));
  float outerSdf = min(min(plinthSdf, hoodSdf), min(towerSdf, lensD));
  float structMask = clamp(max(max(legsMask, rungsMask), max(plinthMask, max(hoodMask, lensMask))), 0.0, 1.0);

  // ---- Soft-theme glowing steel mast & warm-up lamp halo ----
  float haloD = length(vec2((uv.x - 0.16) * 0.82, uv.y - 0.56));
  float lampHalo = exp(-haloD * haloD * 9.5) * lit * (0.48 + 0.45 * glowAmt)
                 * (1.0 - smoothstep(0.68, 0.96, max(abs(uv.x), abs(uv.y))));

  vec3 mastColSoft = c0 * (0.72 + 0.34 * ty * (0.4 + 0.6 * lit));
  vec3 colSoft = mastColSoft;
  colSoft = mix(colSoft, c1 * (0.84 + 0.24 * lit), clamp(plinthMask + hoodMask, 0.0, 1.0));
  colSoft = mix(colSoft, c2 * (0.94 + 0.55 * lit * glowAmt), lensMask);
  colSoft += c2 * (0.28 * lit * smoothstep(0.25, 0.95, ty) * legsMask);

  float aSoft = clamp(max(structMask, lampHalo), 0.0, 1.0);
  vec3 outSoft = mix(c2 * 0.74 + c0 * 0.34, colSoft, structMask);

  // ---- Flat-theme (toon / pixel) solid steel mast & crisp cantilevered lamp hood ----
  float flatLegs = step(legDist, 0.0) * inTowerY;
  float flatRungs = step(latticeDist, 0.0) * step(abs(mx), towerHalfW) * inTowerY;
  float flatPlinth = step(plinthSdf, 0.0);
  float flatHood = step(hoodSdf, 0.0);
  float flatLens = step(lensD, 0.0);
  float flatBody = clamp(max(max(flatLegs, flatRungs), max(flatPlinth, max(flatHood, flatLens))), 0.0, 1.0);

  vec3 colFlat = c0;
  if (flatPlinth > 0.5 || flatHood > 0.5) colFlat = c1;
  if (flatLens > 0.5) {
    colFlat = lit > 0.22 ? c2 : c0;
  }
  if (PIXEL < 0.03 && flatBody > 0.5) {
    colFlat = inked(colFlat, outerSdf);
  }
  float aFlat = flatBody;

  vec3 col = mix(colFlat, outSoft, softK);
  float a = mix(aFlat, aSoft, softK);
  a *= (1.0 - smoothstep(0.86, 0.96, max(abs(uv.x), abs(uv.y))));
  return vec4(col, clamp(a, 0.0, 1.0));
}
`,
});

/**
 * Angled downward floodlight cone projecting from the cantilevered mast head out across an illuminated
 * ski-piste snow pool with groomed corduroy ridges.
 * Paints `primary` (c0: volumetric beam cone), `secondary` (c1: broad snow slope pool & beam penumbra),
 * and `accent` (c2: central hot searchlight core ray & glittering corduroy snow crests).
 */
export const floodlightCone = defineShape({
  name: 'floodlight-cone',
  about: 'Angled downward floodlight cone illuminating a broad ski-piste snow pool with corduroy ridges.',
  thin: '',
  params: {
    lit: 1,
    spread: 0.85,
    glow: 1,
    tilt: 0.26,
  },
  glsl: `
vec4 shape(vec2 uv) {
  if (abs(uv.x) > 0.96 || abs(uv.y) > 0.96) return vec4(0.0);

  float softK = smoothstep(0.15, 0.40, EDGE);
  float aa = max(PIXEL * 1.05, 0.014);
  float lit = clamp(p_lit, 0.0, 1.3);
  float sp = clamp(p_spread, 0.42, 1.25);
  float glowAmt = clamp(p_glow, 0.35, 1.9);

  // Apex sits slightly left-top (-0.18, +0.80) at the cantilevered lamp lenses and throws diagonally downhill (+x).
  float down = clamp((0.80 - uv.y) / 1.40, 0.0, 1.0);
  float cx = -0.18 + p_tilt * down * 1.35;
  float dx = abs(uv.x - cx);

  // Cone half-width widens diagonally across the piste snow.
  float coneHalf = mix(0.09, min(0.68, 0.56 * sp), down);
  float inConeY = (1.0 - smoothstep(0.74, 0.84, uv.y)) * smoothstep(-0.78, -0.46, uv.y);

  // Broad snow-piste light pool laid diagonally across the lower slope.
  vec2 poolC = vec2(-0.18 + p_tilt * 1.35, -0.60);
  vec2 poolR = vec2(min(0.76, 0.50 * sp + 0.16), 0.22);
  vec2 poolQ = (uv - poolC) / max(poolR, vec2(0.05));
  float poolLen = length(poolQ);

  // Groomed ski-piste corduroy ridge shimmer running diagonally down the snow pool.
  float corduroy = 0.5 + 0.5 * sin(uv.x * 18.0 - uv.y * 16.0);
  float ridgeGlint = smoothstep(0.52, 0.90, corduroy) * (1.0 - smoothstep(0.36, 1.0, poolLen));

  // ---- Soft-theme volumetric angled floodlight beam + glowing corduroy piste pool ----
  float edgeBound = (1.0 - smoothstep(0.78, 0.96, max(abs(uv.x), abs(uv.y))));

  float coreRay = smoothstep(coneHalf * 0.46 + aa, coneHalf * 0.14, dx) * inConeY * (1.0 - 0.30 * down);
  float mainCone = smoothstep(coneHalf * 0.90 + aa, coneHalf * 0.40, dx) * inConeY * (1.0 - 0.22 * down);
  float outerCone = smoothstep(coneHalf * 1.18 + aa, coneHalf * 0.68, dx) * inConeY * (0.76 - 0.18 * down);
  float snowPoolSoft = (1.0 - smoothstep(0.30, 1.04, poolLen)) * (0.76 + 0.24 * corduroy);

  float beamStr = lit * (0.68 + 0.32 * glowAmt);
  float mainOnly = mainCone * (1.0 - 0.72 * coreRay);
  float poolOnly = snowPoolSoft * (1.0 - 0.65 * ridgeGlint);
  vec3 colSoft = c1 * (outerCone * 0.62 + poolOnly * 0.98)
               + c0 * (mainOnly * 0.94 + poolOnly * 0.28)
               + c2 * (coreRay * 1.12 + ridgeGlint * 1.08);
  float aSoft = clamp(
    (outerCone * 0.42 + mainOnly * 0.58 + coreRay * 0.62 + poolOnly * 0.84 + ridgeGlint * 0.52) * beamStr,
    0.0, 0.96
  ) * edgeBound;
  colSoft = colSoft / max(aSoft / max(beamStr, 0.25), 0.22);

  // ---- Flat-theme (toon / pixel) crisp angled searchlight beam & snow pool: solid alpha = 1 or 0 ----
  float flatVis = step(0.18, lit);
  float flatScale = clamp(0.46 + 0.54 * lit, 0.0, 1.06);
  float fConeW = max(coneHalf * flatScale, PIXEL * 1.25);
  float fCoreW = max(fConeW * 0.36, PIXEL * 0.95);
  float fMainW = max(fConeW * 0.74, PIXEL * 1.15);

  float fInCone = step(dx, fConeW) * step(-0.60, uv.y) * step(uv.y, 0.78) * flatVis;
  float fPoolLen = length((uv - poolC) / max(poolR * flatScale, vec2(0.05)));
  float fInPool = step(fPoolLen, 0.96) * flatVis;
  float fUnion = max(fInCone, fInPool);

  vec3 colFlat = c1;
  if (fInCone > 0.5 && fInPool < 0.5) {
    colFlat = dx < fCoreW ? c2 : (dx < fMainW ? c0 : c1);
  }
  if (fInPool > 0.5) {
    colFlat = c1;
    if (fPoolLen < 0.68 && corduroy > 0.54) colFlat = c2;
    else if (dx < fMainW * 0.85 && uv.y > -0.60) colFlat = c0;
    if (dx < fCoreW * 0.88 && uv.y > -0.58) colFlat = c2;
  }

  // Crisp outer ink outline on toon only (skips coarse pixel art).
  if (PIXEL < 0.03 && fUnion > 0.5) {
    float coneSdf = max(dx - fConeW, max(-0.60 - uv.y, uv.y - 0.78));
    float poolSdf = (fPoolLen - 0.96) * min(poolR.x, poolR.y) * flatScale;
    colFlat = inked(colFlat, min(coneSdf, poolSdf));
  }
  float aFlat = fUnion;

  vec3 col = mix(colFlat, colSoft, softK);
  float a = mix(aFlat, aSoft, softK);
  a *= (1.0 - smoothstep(0.86, 0.96, max(abs(uv.x), abs(uv.y))));
  return vec4(col, clamp(a, 0.0, 1.0));
}
`,
});
