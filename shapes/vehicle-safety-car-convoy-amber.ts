import { defineShape } from '../core/index.ts';

/**
 * Rotating hard-edged amber light band(s) sweeping across wet tarmac and convoy car roofs.
 * Paints `primary` (c0: main beam fan), `secondary` (c1: trailing persistence & wet-tarmac outer sheen),
 * and `accent` (c2: crisp hard leading edge ray & glossy wet-asphalt reflection streaks).
 */
export const beaconSweep = defineShape({
  name: 'beacon-sweep',
  about: 'Rotating hard-edged light bands sweeping across wet tarmac with specular road streaks.',
  thin: '',
  params: {
    turn: 0,
    spin: 2,
    beams: 2,
    width: 0.48,
    glow: 1,
    wet: 0.85,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float r = length(uv);
  if (r > 0.96) return vec4(0.0);

  float softK = smoothstep(0.15, 0.40, EDGE);
  float beams = max(floor(p_beams + 0.5), 1.0);
  float sector = 6.2831853 / beams;
  float rot = (p_turn + p_spin * U) * 6.2831853;
  float ang = atan(uv.y, uv.x + 1e-5) - rot;
  float d = ang - sector * floor(ang / sector + 0.5);

  // Beam angular half-width clamped cleanly so adjacent sectors never collide.
  float bw = clamp(p_width, 0.16, sector * 0.42);
  float glowAmt = clamp(p_glow, 0.3, 2.0);
  float wetAmt = clamp(p_wet, 0.0, 1.2);
  float edgePx = max(PIXEL * 1.15, 0.012);
  float angPx = edgePx / max(r, 0.22);

  // Stationary wet-tarmac specular grooves & convoy-roof catch-bands illuminated as the beam sweeps over.
  float roadBand = 0.5 + 0.5 * sin(uv.y * 16.0 + 0.8 * sin(uv.x * 5.5));
  float puddle = smoothstep(0.50, 0.90, roadBand) * smoothstep(0.24, 0.44, r) * (1.0 - smoothstep(0.68, 0.92, r));
  float roofCatch = smoothstep(0.55, 0.92, 0.5 + 0.5 * cos(r * 19.0 - 1.8)) * smoothstep(0.42, 0.62, r) * (1.0 - smoothstep(0.72, 0.92, r));

  // ---- Soft-theme volumetric asymmetric sweep + wet tarmac sheen ----
  float radIn = smoothstep(0.10, 0.20, r);
  // Smooth volumetric falloff outward from the quartz dome so beams read as real searchlight cones, not fan blades.
  float radFade = (1.0 - smoothstep(0.22, 0.95, r));
  float radCore = pow(radFade, 1.25);
  float radTrail = pow((1.0 - smoothstep(0.28, 0.95, r)), 1.45);

  // Razor-sharp hard leading light edge (+0.18*bw .. +0.56*bw) in accent (c2).
  float leadSoft = smoothstep(0.58 * bw + angPx, 0.42 * bw, d) * smoothstep(0.10 * bw - angPx, 0.26 * bw, d);
  // Broad central amber beam fan (-0.44*bw .. +0.34*bw) in primary (c0).
  float mainSoft = smoothstep(0.42 * bw + angPx, 0.18 * bw, d) * smoothstep(-0.56 * bw - angPx, -0.22 * bw, d);
  // Asymmetric trailing persistence skirt (-1.34*bw .. -0.20*bw) + wet-tarmac mid-outer reflection sheen in secondary (c1).
  float trailSoft = smoothstep(-0.14 * bw + angPx, -0.44 * bw, d) * smoothstep(-1.36 * bw - angPx, -0.74 * bw, d);
  float midSheen = smoothstep(0.32, 0.56, r) * (1.0 - smoothstep(0.62, 0.94, r))
    * smoothstep(0.88 * bw + angPx, 0.36 * bw, abs(d + 0.28 * bw));
  float secSoft = clamp(trailSoft * 0.96 + midSheen * 0.72, 0.0, 1.0);

  // Glossy wet-tarmac puddle & convoy-roof glint streaks inside the passing beam.
  float beamMask = smoothstep(0.64 * bw + angPx, 0.28 * bw, d) * smoothstep(-1.28 * bw - angPx, -0.56 * bw, d);
  float glintSoft = wetAmt * (puddle * 0.85 + roofCatch * 0.68) * beamMask * radIn * (1.0 - smoothstep(0.66, 0.94, r));

  // Ambient tarmac glow pool around the lead car roof mount (fades cleanly to 0 before edge).
  float poolSoft = exp(-r * r * 5.2) * 0.42 * (0.55 + 0.45 * glowAmt);

  vec3 colSoft = c1 * (secSoft * radTrail * 0.96 + poolSoft * 0.48)
               + c0 * (mainSoft * radCore * (0.94 + 0.26 * glowAmt) + poolSoft * 0.56)
               + c2 * (leadSoft * radCore * (1.10 + 0.32 * glowAmt) + glintSoft * 1.08);
  float aSoft = clamp(
    (mainSoft * radCore * 0.92 + leadSoft * radCore * 1.0 + secSoft * radTrail * 0.84) * radIn
    + glintSoft * 0.80
    + poolSoft * (1.0 - smoothstep(0.50, 0.95, r)),
    0.0, 1.0
  );
  colSoft = colSoft / max(aSoft, 0.16);

  // ---- Flat-theme (toon / pixel) crisp asymmetric rotating light fans: solid alpha = 1 or 0 ----
  float flatMinAng = max(angPx * 1.15, 0.08);
  float leadW = max(0.30 * bw, flatMinAng);
  float mainW = max(0.58 * bw, flatMinAng * 1.35);
  float trailW = max(0.68 * bw, flatMinAng * 1.45);

  float leadLo = 0.20 * bw;
  float leadHi = leadLo + leadW;
  float mainLo = leadLo - mainW;
  float trailLo = mainLo - trailW;

  // Slightly stepped radial reach: the trailing reflection skirt curves back like a comet sweep.
  float trailFrac = clamp((leadHi - d) / max(leadHi - trailLo, 0.01), 0.0, 1.0);
  float maxR = 0.86 - 0.08 * trailFrac * trailFrac;
  float inRad = step(0.18, r) * step(r, maxR);
  float inWedge = step(trailLo, d) * step(d, leadHi) * inRad;

  // Outer wet-tarmac catch band + crisp road reflection bars inside the beam.
  float outerBand = step(maxR - 0.17, r) * step(r, maxR) * step(trailLo, d) * step(d, leadHi);
  float flatGlint = step(0.40, wetAmt) * step(0.64, roadBand) * step(0.32, r) * step(r, maxR - 0.06) * step(mainLo, d) * step(d, leadHi);

  vec3 colFlat = c1;
  if (d >= mainLo && d < leadLo && outerBand < 0.5) {
    colFlat = c0;
  }
  if (d >= leadLo || flatGlint > 0.5) {
    colFlat = c2;
  }
  // Outer SDF for toon ink outline (skips cleanly on coarse pixel art).
  float distR = max(0.18 - r, r - maxR);
  float distA = max(trailLo - d, d - leadHi) * max(r, 0.25);
  float wedgeSdf = max(distR, distA);
  if (PIXEL < 0.03) {
    colFlat = inked(colFlat, wedgeSdf);
  }
  float aFlat = inWedge;

  vec3 col = mix(colFlat, colSoft, softK);
  float a = mix(aFlat, aSoft, softK);
  a *= (1.0 - smoothstep(0.84, 0.96, r));
  return vec4(col, clamp(a, 0.0, 1.0));
}
`,
});

/**
 * Clear quartz roof beacon dome on a machined roof-mount collar with an internal rotating reflector and filament.
 * Paints `secondary` (c1: mounting bezel & flange bolts), `primary` (c0: glowing amber quartz dome),
 * and `accent` (c2: rotating parabolic reflector blades & curved quartz glass highlight).
 */
export const beaconDome = defineShape({
  name: 'beacon-dome',
  about: 'Clear quartz roof beacon dome on a bolted mounting collar with an internal rotating reflector.',
  thin: '',
  params: {
    turn: 0,
    spin: 2,
    beams: 2,
    glow: 1,
    width: 0.48,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float r = length(uv);
  if (r > 0.96) return vec4(0.0);

  float softK = smoothstep(0.15, 0.40, EDGE);
  float aa = max(PIXEL * 1.05, 0.014);
  float beams = max(floor(p_beams + 0.5), 1.0);
  float sector = 6.2831853 / beams;
  float rot = (p_turn + p_spin * U) * 6.2831853;
  float ang = atan(uv.y, uv.x + 1e-5) - rot;
  float d = ang - sector * floor(ang / sector + 0.5);
  float glowAmt = clamp(p_glow, 0.3, 2.0);
  float bw = clamp(p_width, 0.22, 1.05);

  // 4 mounting bolts at 45-degree corners on the roof bezel (r ~ 0.74).
  float boltAng = atan(uv.y, uv.x + 1e-5) - 0.785398;
  float boltD = boltAng - 1.570796 * floor(boltAng / 1.570796 + 0.5);
  vec2 boltP = vec2(r - 0.74, boltD * 0.74);
  float bolt = 1.0 - smoothstep(0.055 - aa, 0.055 + aa, length(boltP));

  // Curved quartz glass highlight crescent at upper-left.
  float specR = abs(r - 0.46);
  float specAng = atan(uv.y, uv.x + 1e-5) - 2.35;
  float specD = specAng - 6.2831853 * floor(specAng / 6.2831853 + 0.5);
  float glassSpec = (1.0 - smoothstep(0.048, 0.048 + aa, specR)) * (1.0 - smoothstep(0.45, 0.72, abs(specD)));

  // Internal rotating parabolic reflector spokes aligned with the sweeping beams.
  float bladeHalf = clamp(0.24 + 0.18 * bw, 0.22, sector * 0.36);
  float reflector = (1.0 - smoothstep(bladeHalf - 0.08, bladeHalf + 0.08, abs(d)))
                  * smoothstep(0.08, 0.16, r) * (1.0 - smoothstep(0.52, 0.58, r));

  // Hot bulb filament core at centre.
  float bulb = 1.0 - smoothstep(0.16, 0.23 + aa, r);

  // Dome shell (r <= 0.62) and outer machined mounting flange collar (0.62 < r <= 0.84).
  float inCollar = 1.0 - smoothstep(0.84 - aa, 0.84 + aa, r);
  float inDome = 1.0 - smoothstep(0.61 - aa, 0.61 + aa, r);
  float collarSeam = (1.0 - smoothstep(0.022, 0.042, abs(r - 0.61))) * inCollar;

  // ---- Soft-theme quartz dome ----
  float haloAmt = exp(-max(r - 0.55, 0.0) * 6.0) * 0.62 * glowAmt * (1.0 - smoothstep(0.74, 0.96, r));
  float domeGrad = 0.68 + 0.32 * (1.0 - r / 0.62);
  vec3 collarCol = mix(c1 * 0.82, c1 * 1.18, (1.0 - smoothstep(0.63, 0.84, r)));
  collarCol = mix(collarCol, c2, bolt * 0.78);

  vec3 domeCol = c0 * (domeGrad * (0.88 + 0.25 * glowAmt));
  domeCol = mix(domeCol, c2 * (1.08 + 0.22 * glowAmt), reflector * 0.88);
  domeCol = mix(domeCol, c2 * (1.22 + 0.25 * glowAmt), bulb * 0.94);
  domeCol = mix(domeCol, c2 * 1.24, glassSpec * 0.90);

  vec3 bodySoft = mix(collarCol, domeCol, inDome);
  bodySoft = mix(bodySoft, c1 * 0.45, collarSeam * 0.55);
  vec3 colSoft = mix(c0 * 0.82 + c2 * 0.26, bodySoft, inCollar);
  float aSoft = max(inCollar, haloAmt);

  // ---- Flat-theme (toon / pixel) crisp mechanical roof beacon ----
  float flatCollar = step(r, 0.84);
  float flatDome = step(r, 0.61);
  float flatRefl = step(abs(d), bladeHalf) * step(0.14, r) * step(r, 0.55);
  float flatBulb = step(r, 0.19);
  float flatSpec = step(abs(r - 0.45), max(0.052, PIXEL * 0.75)) * step(abs(specD), 0.58);
  float flatBolt = step(length(boltP), max(0.058, PIXEL * 0.75));
  float flatSeam = (1.0 - smoothstep(0.018, 0.032, abs(r - 0.61))) * flatCollar;

  vec3 colFlat = c1;
  if (flatBolt > 0.5) colFlat = c2;
  if (flatDome > 0.5) {
    colFlat = c0;
    if (flatRefl > 0.5) colFlat = c2;
    if (flatSpec > 0.5) colFlat = mix(c2, c0, 0.15) * 1.15;
    if (flatBulb > 0.5) colFlat = c2 * 1.15;
  }
  if (PIXEL < 0.03) {
    // Crisp dark interior bezel seam + single outer ink contour only.
    colFlat = mix(colFlat, INK, flatSeam * 0.85);
    colFlat = inked(colFlat, r - 0.84);
  }
  float aFlat = flatCollar;

  vec3 col = mix(colFlat, colSoft, softK);
  float a = mix(aFlat, aSoft, softK);
  return vec4(col, clamp(a, 0.0, 1.0));
}
`,
});
