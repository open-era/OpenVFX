import { defineShape } from '../core/index.ts';

/**
 * Hand-carved pearwood frost-seal stamp block face catching the dusk light: wavy pearwood grain lines,
 * chamfered outer bezel, and an inlaid snowflake-rosette frost seal whose grooves fill with silver rime and then sink back.
 * Paints `primary` (c0: oiled pearwood face & grain), `secondary` (c1: chamfered bezel frame & carved recess),
 * and `accent` (c2: silver frost gathering in the carved snowflake grooves & sweeping dusk sheen).
 */
export const pearwoodStamp = defineShape({
  name: 'pearwood-stamp',
  about: 'Carved octagonal pearwood stamp face with wood grain, chamfered bezel and silver-frost snowflake grooves.',
  thin: '',
  params: {
    grain: 1,
    rime: 1,
    sheen: 0,
    arms: 6,
  },
  glsl: `
vec4 shape(vec2 uv) {
  if (abs(uv.x) > 0.96 || abs(uv.y) > 0.96) return vec4(0.0);

  float softK = smoothstep(0.15, 0.40, EDGE);
  float aa = max(PIXEL * 1.0, 0.015);
  float grainAmt = clamp(p_grain, 0.2, 1.8);
  float rimeAmt = clamp(p_rime, 0.0, 1.3);
  float arms = max(floor(p_arms + 0.5), 4.0);

  // Chamfered octagonal wooden stamp block SDF (fits comfortably inside +-0.84).
  vec2 a = abs(uv);
  float boxD = max(a.x, a.y) - 0.82;
  float octD = (a.x + a.y) * 0.70710678 - 1.02;
  float blockSdf = max(boxD, octD);

  // Inner carved face recessed inside a thick chamfered bezel frame.
  float faceBoxD = max(a.x, a.y) - 0.64;
  float faceOctD = (a.x + a.y) * 0.70710678 - 0.80;
  float faceSdf = max(faceBoxD, faceOctD);

  // Carved wavy pearwood grain bands across the wooden face (clearly modulated by grainAmt).
  float grainWave = 0.5 + 0.5 * sin(uv.y * 22.0 + 1.8 * sin(uv.x * 4.8) + uv.x * 2.5);
  float grainBand = smoothstep(0.56 - 0.18 * grainAmt, 0.84, grainWave);

  // Carved radial frost-snowflake rosette grooves inside the face:
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 1e-5);
  float sector = 6.2831853 / arms;
  float dAng = abs(ang - sector * floor(ang / sector + 0.5));
  float grooveW = max(0.032 + 0.015 * grainAmt, PIXEL * 0.88);

  // Primary radial crystal spokes.
  float spokeDist = dAng * max(r, 0.14) - grooveW * (1.0 - 0.22 * smoothstep(0.15, 0.54, r));
  float spokeMask = (1.0 - smoothstep(-aa, aa, spokeDist)) * step(0.10, r) * (1.0 - smoothstep(0.52, 0.56, r));

  // V-shaped snowflake chevron barbs branching off each spoke around r = 0.34.
  float barbCoord = abs((r - 0.34) - dAng * 0.42);
  float barbDist = barbCoord - grooveW * 0.78;
  float barbMask = (1.0 - smoothstep(-aa, aa, barbDist)) * step(0.28, r) * step(r, 0.48) * step(dAng, sector * 0.34);

  // Carved outer medallion groove ring inside the face at r ~ 0.52.
  float borderDist = abs(r - 0.52) - grooveW * 0.86;
  float borderMask = 1.0 - smoothstep(-aa, aa, borderDist);

  // Carved centre rosette star hub (r <= 0.14).
  float hubDist = r - 0.14;
  float hubMask = 1.0 - smoothstep(-aa, aa, hubDist);

  // Inner bezel chamfer groove framing the carved face.
  float bezelGroove = 1.0 - smoothstep(-aa, aa, abs(faceSdf) - max(0.024, PIXEL * 0.75));

  float carveMask = clamp(max(max(spokeMask, barbMask), max(borderMask, max(hubMask, bezelGroove * 0.82))), 0.0, 1.0);

  // Frost spreads radially outward from the centre hub into the carved grooves as rimeAmt rises.
  float rimeReach = smoothstep(r - 0.12, r + 0.08, rimeAmt * 0.80);
  float frostInGroove = carveMask * clamp(rimeAmt * 1.15, 0.0, 1.0) * rimeReach;

  // Sweeping diagonal blue-dusk light sheen gliding across the freshly oiled stamp face.
  float diag = (uv.x * 0.75 + uv.y * 0.66) - p_sheen;
  float sheenBand = exp(-diag * diag * 15.0) * (0.45 + 0.42 * rimeAmt);

  // ---- Soft-theme carved pearwood block catching dusk light ----
  float inBlock = 1.0 - smoothstep(-aa, aa, blockSdf);
  float inFace = 1.0 - smoothstep(-aa, aa, faceSdf);
  float haloAmt = exp(-max(blockSdf, 0.0) * 10.5) * 0.48 * (0.4 + 0.6 * rimeAmt)
                * (1.0 - smoothstep(0.78, 0.96, max(a.x, a.y)));

  vec3 bezelCol = c1 * (0.84 + 0.24 * (1.0 - abs(blockSdf) * 2.4));
  vec3 woodDark = mix(c0 * 0.56, c1 * 0.86, 0.35 * clamp(grainAmt * 0.6, 0.1, 0.9));
  vec3 woodLight = c0 * (1.05 + 0.14 * grainAmt);
  vec3 woodCol = mix(woodDark, woodLight, grainBand);
  woodCol = mix(woodCol, c1 * 0.62, carveMask * (1.0 - frostInGroove) * (0.48 + 0.28 * grainAmt));

  vec3 bodySoft = mix(bezelCol, woodCol, inFace);
  bodySoft = mix(bodySoft, c2 * (1.14 + 0.25 * rimeAmt), clamp(frostInGroove * 0.96, 0.0, 1.0));
  bodySoft = mix(bodySoft, c2 * 1.18, sheenBand * inFace * 0.44);

  vec3 colSoft = mix(c1 * 0.55 + c2 * 0.50, bodySoft, inBlock);
  float aSoft = clamp(max(inBlock, haloAmt), 0.0, 1.0);

  // ---- Flat-theme (toon / pixel) crisp carved block & silver frost inlay: solid alpha = 1 or 0 ----
  float fBlock = step(blockSdf, 0.0);
  float fFace = step(faceSdf, 0.0);
  float fGroove = step(0.42, carveMask);
  float fFrost = step(0.26, frostInGroove);
  float fSheen = step(abs(diag), max(0.08, PIXEL * 1.2)) * step(0.30, rimeAmt) * fFace;

  vec3 colFlat = c1;
  if (fFace > 0.5) {
    colFlat = grainBand > 0.52 ? c0 : mix(c0, c1, 0.48 * clamp(grainAmt * 0.78, 0.22, 0.90));
    if (fGroove > 0.5) colFlat = c1;
    if (fFrost > 0.5 || fSheen > 0.5) colFlat = c2;
  } else if (bezelGroove > 0.5 && rimeAmt > 0.35) {
    colFlat = c2;
  }
  if (PIXEL < 0.03 && fBlock > 0.5) {
    colFlat = inked(colFlat, blockSdf);
  }
  float aFlat = fBlock;

  vec3 col = mix(colFlat, colSoft, softK);
  float alphaOut = mix(aFlat, aSoft, softK);
  alphaOut *= (1.0 - smoothstep(0.86, 0.96, max(a.x, a.y)));
  return vec4(col, clamp(alphaOut, 0.0, 1.0));
}
`,
});

/**
 * Spreading crystalline frost-seal halo ring blooming around the lifted stamp with radial ice-needle fronds.
 * Paints `primary` (c0: main frost ring), `secondary` (c1: outer dusk-ice scalloped rim),
 * and `accent` (c2: crisp radial ice-needle tips & crystalline shimmer).
 */
export const frostPrintRing = defineShape({
  name: 'frost-print-ring',
  about: 'Expanding crystalline frost-seal ring with radial hoarfrost needles blooming around the stamp.',
  thin: '',
  params: {
    progress: 0.5,
    arms: 6,
    width: 1,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float r = length(uv);
  if (r > 0.96) return vec4(0.0);

  float softK = smoothstep(0.15, 0.40, EDGE);
  float aa = max(PIXEL * 1.05, 0.014);
  float prog = clamp(p_progress, 0.0, 1.0);
  float arms = max(floor(p_arms + 0.5), 4.0);
  float wScale = clamp(p_width, 0.0, 1.6);
  if (wScale < 0.03) return vec4(0.0);

  float ang = atan(uv.y, uv.x + 1e-5);
  float sector = 6.2831853 / arms;
  float dAng = abs(ang - sector * floor(ang / sector + 0.5));
  float petalWave = 0.5 + 0.5 * cos(ang * arms);

  // Main frost ring radius expands smoothly with progress; scalloped gently along the rosette arms.
  float ringR = mix(0.28, 0.80, prog) + 0.045 * petalWave;
  float flatFloor = mix(0.046, 0.0, softK);
  float bandW = max(max(0.072 * wScale, flatFloor), PIXEL * 0.95);
  float ringD = abs(r - ringR) - bandW;

  // Radial crystalline ice needles radiating outward from the ring along each rosette arm.
  float needleW = max(0.034 * wScale, PIXEL * 0.85);
  float needleDist = dAng * max(r, 0.25) - needleW;
  float needleSpan = step(ringR - 0.14, r) * (1.0 - smoothstep(ringR + 0.11, ringR + 0.15, r));
  float needleMask = (1.0 - smoothstep(-aa, aa, needleDist)) * needleSpan;

  // ---- Soft-theme crystalline frost halo ----
  float inRing = 1.0 - smoothstep(-aa, aa * 1.4, ringD);
  float outerAura = exp(-max(ringD, 0.0) * 10.5) * 0.55 * wScale * (1.0 - smoothstep(0.78, 0.96, r));
  float outerEdge = smoothstep(ringR - 0.01, ringR + bandW * 0.85, r) * inRing;

  vec3 colSoft = c1 * (outerAura * 0.88 + outerEdge * 0.82)
               + c0 * (inRing * (1.0 - outerEdge * 0.55) * 0.95)
               + c2 * (needleMask * 1.12 + (1.0 - smoothstep(0.0, bandW * 0.45, abs(r - ringR))) * 0.65);
  float aSoft = clamp(max(max(inRing, needleMask), outerAura), 0.0, 1.0);
  colSoft = colSoft / max(aSoft, 0.20);

  // ---- Flat-theme (toon / pixel) solid crystalline ring & needles ----
  float fRing = step(ringD, 0.0);
  float fNeedle = step(needleDist, 0.0) * step(ringR - 0.12, r) * step(r, ringR + 0.13);
  float fUnion = max(fRing, fNeedle);

  vec3 colFlat = r > ringR + bandW * 0.22 ? c1 : c0;
  if (fNeedle > 0.5) colFlat = c2;
  if (PIXEL < 0.03 && fUnion > 0.5) {
    float needleSdf = max(needleDist, max(ringR - 0.12 - r, r - (ringR + 0.13)));
    colFlat = inked(colFlat, min(ringD, needleSdf));
  }
  float aFlat = fUnion;

  vec3 col = mix(colFlat, colSoft, softK);
  float a = mix(aFlat, aSoft, softK);
  a *= (1.0 - smoothstep(0.84, 0.96, r));
  return vec4(col, clamp(a, 0.0, 1.0));
}
`,
});
