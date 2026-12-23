import { defineShape } from '../core/index.ts';

/**
 * Squat cast-iron orchard smudge pot with a flared round belly, riveted belly band, short tapered chimney
 * with glowing breather vents, and a bright burning paraffin pool at its lip.
 * Paints `secondary` (c1: cast-iron kettle body & chimney), `primary` (c0: warm firelight rim & vent glow),
 * and `accent` (c2: hot paraffin wick ring, specular rim glint & glowing breather coals).
 */
export const smudgeKettle = defineShape({
  name: 'smudge-kettle',
  about: 'Squat iron orchard smudge pot with flared belly, chimney breather vents and glowing paraffin lip.',
  thin: '',
  params: {
    heat: 1,
    potW: 1,
  },
  glsl: `
vec4 shape(vec2 uv) {
  if (abs(uv.x) > 0.96 || abs(uv.y) > 0.96) return vec4(0.0);

  float softK = smoothstep(0.15, 0.40, EDGE);
  float aa = max(PIXEL * 1.0, 0.015);
  float heat = clamp(p_heat, 0.0, 1.5);
  float pw = clamp(p_potW, 0.65, 1.35);

  // Seamless firelight flicker inside the breather slots (2 cycles per loop period).
  float pulse = 0.86 + 0.14 * cos(U * 6.2831853 * 2.0);
  float glowStr = heat * pulse;

  // 1) Squat flared iron reservoir belly (y = -0.80 .. +0.16, wider in the middle like a classic smudge pot).
  float bellyY = (uv.y + 0.34) / 0.48;
  float bellyHalf = (0.72 - 0.16 * bellyY * bellyY) * pw;
  float bellySdf = max(abs(uv.x) - bellyHalf, max(-0.80 - uv.y, uv.y - 0.14));

  // 2) Short tapered chimney collar rising above the belly (y = +0.10 .. +0.68).
  float stackT = clamp((uv.y - 0.10) / 0.58, 0.0, 1.0);
  float stackHalf = mix(0.42, 0.28, stackT) * pw;
  float stackSdf = max(abs(uv.x) - stackHalf, max(0.10 - uv.y, uv.y - 0.68));

  // 3) Flared rolled lip ring at the chimney top (y = +0.62 .. +0.76).
  vec2 lipD = abs(uv - vec2(0.0, 0.69)) - vec2(0.35 * pw, 0.07);
  float lipSdf = max(lipD.x, lipD.y);

  // Combined cast-iron kettle silhouette SDF.
  float kettleSdf = min(min(bellySdf, stackSdf), lipSdf);

  // Riveted horizontal iron belly seam band (y ~ -0.34).
  float seamMask = 1.0 - smoothstep(-aa, aa, abs(uv.y + 0.34) - max(0.045, PIXEL * 0.85));

  // Three glowing breather-vent slots across the upper stack (x = -0.17, 0, +0.17, y = +0.34).
  float v1 = length((uv - vec2(-0.18 * pw, 0.34)) / vec2(0.055 * pw, 0.11));
  float v2 = length((uv - vec2(0.0, 0.34)) / vec2(0.055 * pw, 0.11));
  float v3 = length((uv - vec2(0.18 * pw, 0.34)) / vec2(0.055 * pw, 0.11));
  float ventDist = min(v1, min(v2, v3)) - 1.0;
  float ventMask = 1.0 - smoothstep(-aa * 4.0, aa * 4.0, ventDist);

  // Glowing paraffin hearth pool across the top lip & shoulder catch-light.
  float topPool = (1.0 - smoothstep(-aa, aa, abs(uv.y - 0.72) - max(0.055, PIXEL * 0.9)))
                * (1.0 - smoothstep(0.28 * pw - aa, 0.32 * pw + aa, abs(uv.x)));
  float shoulderCatch = smoothstep(-0.02, 0.16, uv.y) * (1.0 - smoothstep(0.14, 0.24, uv.y))
                      * (1.0 - smoothstep(bellyHalf * 0.92, bellyHalf + aa, abs(uv.x)));

  // ---- Soft-theme cast-iron smudge pot lit from above by its own paraffin bloom ----
  float inKettle = 1.0 - smoothstep(-aa, aa, kettleSdf);
  float haloAmt = exp(-max(kettleSdf, 0.0) * 9.5) * 0.42 * glowStr
                * smoothstep(-0.60, 0.45, uv.y) * (1.0 - smoothstep(0.76, 0.96, max(abs(uv.x), abs(uv.y))));

  // Curved cylindrical shading on the iron pot + warm top bounce light.
  float shade = 0.72 + 0.34 * (1.0 - abs(uv.x) / max(bellyHalf, 0.2));
  vec3 ironCol = c1 * (shade * (0.85 + 0.18 * glowStr));
  ironCol = mix(ironCol, c0 * 0.88, seamMask * 0.55);
  ironCol = mix(ironCol, c0 * (1.02 + 0.22 * glowStr), shoulderCatch * 0.78);
  ironCol = mix(ironCol, mix(c0, c2, 0.65) * (1.08 + 0.28 * glowStr), ventMask * 0.95);
  ironCol = mix(ironCol, c2 * (1.16 + 0.26 * glowStr), topPool * 0.96);

  vec3 colSoft = mix(c0 * 0.65 + c2 * 0.40, ironCol, inKettle);
  float aSoft = clamp(max(inKettle, haloAmt), 0.0, 1.0);

  // ---- Flat-theme (toon / pixel) crisp squat iron kettle with glowing vents & lip ----
  float fKettle = step(kettleSdf, 0.0);
  float fVent = step(ventDist, 0.0);
  float fPool = step(abs(uv.y - 0.71), max(0.06, PIXEL * 0.95)) * step(abs(uv.x), 0.30 * pw);
  float fShoulder = step(0.02, uv.y) * step(uv.y, 0.15) * step(abs(uv.x), bellyHalf * 0.92);
  float fSeam = step(abs(uv.y + 0.34), max(0.048, PIXEL * 0.85)) * fKettle;

  vec3 colFlat = c1;
  if (fSeam > 0.5 || fShoulder > 0.5) colFlat = c0;
  if (fVent > 0.5 || fPool > 0.5) colFlat = c2;
  if (PIXEL < 0.03 && fKettle > 0.5) {
    colFlat = inked(colFlat, kettleSdf);
  }
  float aFlat = fKettle;

  vec3 col = mix(colFlat, colSoft, softK);
  float a = mix(aFlat, aSoft, softK);
  a *= (1.0 - smoothstep(0.86, 0.96, max(abs(uv.x), abs(uv.y))));
  return vec4(col, clamp(a, 0.0, 1.0));
}
`,
});

/**
 * Undulating paraffin flame bloom rising cleanly from the smudge pot lip: a low pilot base band (c1),
 * billowing main fire plume (c0), and blazing inner tongue core (c2), looping seamlessly over U.
 */
export const kettleFlame = defineShape({
  name: 'kettle-flame',
  about: 'Seamlessly undulating paraffin flame bloom with pilot base collar, billowing plume and hot core.',
  thin: '',
  params: {
    sway: 0.24,
    pilot: 0.25,
    bloom: 1,
  },
  glsl: `
vec4 shape(vec2 uv) {
  if (abs(uv.x) > 0.96 || abs(uv.y) > 0.96) return vec4(0.0);

  float softK = smoothstep(0.15, 0.40, EDGE);
  float aa = max(PIXEL * 1.05, 0.015);
  float swayAmt = clamp(p_sway, 0.0, 0.55);
  float pilotAmt = clamp(p_pilot, 0.0, 1.0);
  float bloomAmt = clamp(p_bloom, 0.25, 1.8);

  // Flame base anchored right at uv.y = -0.04 (so shrinking on close pulls straight down into the chimney lip!)
  // and rises to uv.y = +0.88.
  if (uv.y < -0.18) return vec4(0.0);
  float h = clamp((uv.y + 0.04) / 0.92, 0.0, 1.0);
  // Seamless integer-cycle waves over U (2 cycles & 3 cycles per loop period).
  float phase2 = U * 6.2831853 * 2.0;
  float phase3 = U * 6.2831853 * 3.0;
  float bend = (sin(h * 4.8 - phase2) * 0.62 + sin(h * 7.8 - phase3 + 1.1) * 0.38) * swayAmt * pow(h, 1.15);
  float x = uv.x - bend;

  // Lively organic paraffin flame silhouette: broad hot belly, asymmetric side flame tongues, whipping tip.
  float swell = 1.0 + 0.10 * sin(phase2 + h * 3.4);
  float baseProfile = 0.62 * pow(sin(clamp(h, 0.0, 1.0) * 3.14159265), 0.52) * (1.24 - 0.62 * h);
  float leftTongue = 0.14 * exp(-pow(abs((h - 0.44) * 5.2), 2.0)) * (0.55 + 0.45 * sin(phase2 + 0.8)) * step(x, 0.0);
  float rightTongue = 0.14 * exp(-pow(abs((h - 0.52) * 5.2), 2.0)) * (0.55 + 0.45 * cos(phase3 - 0.6)) * step(0.0, x);
  float maxW = (baseProfile + leftTongue + rightTongue) * swell;
  float flameSdf = abs(x) - max(maxW, 0.0);
  flameSdf = max(flameSdf, max(-0.04 - uv.y, uv.y - 0.88));

  // Inner blazing core tongue (c2 / accent).
  float coreH = clamp((uv.y + 0.01) / 0.66, 0.0, 1.0);
  float coreW = 0.36 * pow(sin(clamp(coreH, 0.0, 1.0) * 3.14159265), 0.60) * (1.14 - 0.50 * coreH);
  float coreSdf = max(abs(x) - coreW, max(-0.01 - uv.y, uv.y - 0.65));

  // Low paraffin pilot flame collar hugging the wick base (c1 / secondary).
  float pilotBand = smoothstep(0.38 + 0.30 * pilotAmt, 0.08, h);

  // ---- Soft-theme luminous paraffin flame ----
  float inFlame = 1.0 - smoothstep(-aa * 1.4, aa * 1.6, flameSdf);
  float inCore = 1.0 - smoothstep(-aa * 1.6, aa * 1.6, coreSdf);
  float haloAmt = exp(-max(flameSdf, 0.0) * 7.5) * 0.58 * bloomAmt
                * (1.0 - smoothstep(0.76, 0.96, max(abs(uv.x), abs(uv.y))));

  vec3 flameCol = mix(c0 * (0.95 + 0.24 * bloomAmt), c1 * (1.06 + 0.22 * bloomAmt), pilotBand * (0.72 + 0.25 * pilotAmt));
  flameCol = mix(flameCol, c2 * (1.16 + 0.26 * bloomAmt), inCore * (0.92 - 0.30 * pilotBand));

  vec3 colSoft = mix(c0 * 0.72 + c1 * 0.32, flameCol, inFlame);
  float aSoft = clamp(max(inFlame, haloAmt), 0.0, 1.0);

  // ---- Flat-theme (toon / pixel) crisp 3-zone cel-shaded flame: solid alpha = 1 or 0 ----
  float fFlame = step(flameSdf, 0.0);
  float fCore = step(coreSdf, 0.0);
  float fPilot = step(h, 0.28 + 0.24 * pilotAmt) * fFlame;

  vec3 colFlat = c0;
  if (fCore > 0.5) colFlat = c2;
  if (fPilot > 0.5 && fCore < 0.5) colFlat = c1;
  if (fPilot > 0.5 && h < 0.14) colFlat = c1;
  if (PIXEL < 0.03 && fFlame > 0.5) {
    colFlat = inked(colFlat, flameSdf);
  }
  float aFlat = fFlame;

  vec3 col = mix(colFlat, colSoft, softK);
  float a = mix(aFlat, aSoft, softK);
  a *= (1.0 - smoothstep(0.84, 0.96, max(abs(uv.x), abs(uv.y))));
  return vec4(col, clamp(a, 0.0, 1.0));
}
`,
});
