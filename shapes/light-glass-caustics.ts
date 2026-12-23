// Shapes for caustic light inside glass: a curved beveled glass vessel shell, a true optical
// semicubical caustic cusp & refracted light-band field inside the glass, and a chromatic prism rim.
import { defineShape } from '../core/define.ts';

/**
 * Curved thick-walled glass shell (the object part). Draws a crisp beveled outer rim, an inner
 * glass wall refraction contour, curved specular glass reflection crescents, and a delicate
 * Fresnel glass rim sheen in soft themes. Shrinks cleanly via `open` with zero flat-theme ghosts.
 */
export const glassVesselShell = defineShape({
  name: 'glass-vessel-shell',
  about: 'A curved thick glass lens or vessel shell with beveled rim and curved specular gleam.',
  params: {
    radius: 0.85,
    thickness: 0.10,
    cycles: 1,
    open: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float on = step(0.02, p_open) * step(0.02, p_radius);
  float R = p_radius * p_open;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float ph = U * 6.2831853 * floor(p_cycles + 0.5);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Outer beveled glass contour and subtle inner glass thickness wall.
  float wallW = max(p_thickness * (0.45 + 0.55 * p_open), px * 2.0);
  float dOuter = abs(r - R) - wallW * 0.30;
  float innerR = max(0.08, R - wallW * 0.88);
  float dInner = abs(r - innerR) - wallW * 0.13;

  // Classic curved glass specular reflection crescent along the upper-left glass shoulder
  // and a smaller counter-reflection notch on the opposite lower-right lip.
  float baseA = PLAY * 6.2831853 + 0.22 * sin(ph);
  float a1 = atan(sin(ang - (baseA + 2.35)), cos(ang - (baseA + 2.35)));
  float specR1 = R - wallW * 0.32;
  float arcSpan1 = 0.52;
  float a1Clamped = clamp(a1, -arcSpan1, arcSpan1);
  vec2 specPt1 = vec2(cos(baseA + 2.35 + a1Clamped), sin(baseA + 2.35 + a1Clamped)) * specR1;
  float specTaper1 = 1.0 - 0.65 * (a1Clamped * a1Clamped) / (arcSpan1 * arcSpan1);
  float dSpec1 = length(uv - specPt1) - wallW * 0.34 * specTaper1;

  float a2 = atan(sin(ang - (baseA - 0.78)), cos(ang - (baseA - 0.78)));
  float arcSpan2 = 0.28;
  float a2Clamped = clamp(a2, -arcSpan2, arcSpan2);
  vec2 specPt2 = vec2(cos(baseA - 0.78 + a2Clamped), sin(baseA - 0.78 + a2Clamped)) * (R - wallW * 0.26);
  float dSpec2 = length(uv - specPt2) - wallW * 0.24 * (1.0 - 0.5 * abs(a2Clamped) / arcSpan2);

  float outerCov = fillw(dOuter, 0.15);
  float innerCov = fillw(dInner, 0.13) * mix(0.85, 0.58, EDGE);
  float specCov = max(fillw(dSpec1, 0.12), fillw(dSpec2, 0.12));

  // Subtle Fresnel curved glass depth and gentle diagonal glass sheen in soft themes only.
  float insideMask = 1.0 - smoothstep(R - wallW * 0.45, R + 0.01, r);
  float rn = clamp(r / max(R, 0.05), 0.0, 1.0);
  float fresnel = pow(rn, 2.8) * insideMask * EDGE * 0.22;
  vec2 sq = rot2(-baseA - 0.75) * (uv / max(R, 0.05));
  float sheenBand = (1.0 - smoothstep(0.0, 0.42, abs(sq.y - 0.22 - 0.08 * sin(ph)))) * insideMask * EDGE * 0.10;
  float outerHalo = EDGE * 0.20 * halo(max(dOuter, 0.0), wallW * 1.3 + 0.025);

  float rimAlpha = max(outerCov, max(innerCov, specCov));
  float alpha = clamp(max(rimAlpha, max(fresnel + sheenBand, outerHalo)), 0.0, 1.0);
  alpha *= (1.0 - smoothstep(0.92, 0.99, max(abs(uv.x), abs(uv.y)))) * on;

  // Colour roles: c0 = outer glass bevel (secondary), c1 = inner wall tint (primary), c2 = specular crest (accent).
  vec3 rimRgb = mix(c1, c0, clamp(outerCov / max(outerCov + innerCov * 0.6, 0.01), 0.0, 1.0));
  rimRgb = mix(rimRgb, c2, clamp(specCov, 0.0, 1.0));
  vec3 rgb = mix(c1, inked(rimRgb, min(dOuter, dSpec1) * 1.4), clamp(rimAlpha / max(alpha, 0.01), 0.0, 1.0));
  return vec4(rgb, alpha);
}`,
});

/**
 * True optical caustic cusp & nested refracted light envelopes inside curved glass.
 * Models the classic semicubical-parabola caustic envelope (nephroid/cardioid focal cusp) where
 * refracted rays converge inside a curved glass body, fanning out into a bright caustic sheet
 * with curved secondary interference arcs and a glowing focal knot.
 * c0 = hot caustic cusp core, c1 = main caustic envelope & bands, c2 = secondary refractive sheet.
 */
export const glassCausticField = defineShape({
  name: 'glass-caustic-field',
  about: 'Optical semicubical caustic cusp envelope and curved refracted light bands inside glass.',
  params: {
    radius: 0.79,
    bands: 4,
    width: 0.10,
    cycles: 1,
    shimmer: 1,
    open: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float on = step(0.02, p_open) * step(0.01, p_width) * step(0.02, p_radius);
  float R = p_radius * p_open;
  float r = length(uv);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Strictly bound all refracted caustics inside the curved glass interior.
  float hardClip = fillw(r - R, 0.16);
  float softClip = 1.0 - smoothstep(R * 0.84, R + 0.025, r);
  float interior = mix(hardClip, softClip, EDGE);

  float cycles = floor(p_cycles + 0.5);
  float ph = U * 6.2831853 * cycles;

  // Light direction rocks/sweeps smoothly around the glass as light shifts angle.
  float sunAng = PLAY * 6.2831853 + 0.38 * sin(ph);
  vec2 q0 = rot2(-sunAng) * (uv / max(R, 0.05));

  // Gentle optical glass refraction undulation so the caustic cusp shimmers organically
  // instead of reading as a rigid geometric triangle.
  vec2 warp = vec2(
    0.065 * sin(q0.y * 4.2 + ph) + 0.032 * cos(q0.x * 3.1 - ph),
    0.065 * cos(q0.x * 3.8 - ph) + 0.032 * sin(q0.y * 4.6 + ph)
  ) * (0.45 + 0.55 * p_shimmer);
  vec2 q = q0 + warp;

  // Primary semicubical optical caustic cusp: y = +/- k * (x - x0)^(3/2)
  // Cusp focal tip sits inside the glass and drifts smoothly with the light sweep.
  float x0 = -0.30 + 0.10 * sin(ph);
  float y0 = 0.06 * cos(ph);
  vec2 qc = vec2(q.x - x0, q.y - y0);
  float dx = max(0.0, qc.x);
  float yHorn = 0.68 * dx * sqrt(dx);
  float hornNorm = sqrt(1.0 + 1.04 * dx);
  float dCuspCurve = qc.x >= 0.0
    ? abs(abs(qc.y) - yHorn) / hornNorm
    : length(qc);

  // Secondary nested curved caustic envelope sweeping wider across the glass belly.
  float x1 = x0 - 0.16 + 0.05 * cos(ph);
  vec2 qc2 = vec2(q.x - x1, q.y + y0 * 0.5);
  float dx2 = max(0.0, qc2.x);
  float yHorn2 = 0.92 * dx2 * sqrt(dx2);
  float hornNorm2 = sqrt(1.0 + 1.90 * dx2);
  float dCusp2 = qc2.x >= 0.0
    ? abs(abs(qc2.y) - yHorn2) / hornNorm2
    : length(qc2);

  // Bright curved internal bounce caustic arc hugging the focal back-wall of the glass.
  float backArcR = 0.77 + 0.05 * sin(ph + q.y * 2.5);
  float backSector = smoothstep(-0.18, 0.38, q.x);
  float dBackBounce = abs(length(q) - backArcR) + (1.0 - backSector) * 0.55;

  // Curved refracted caustic light bands fanning across the glass interior,
  // strongly driven by p_bands (2..7) so fluted glass refraction visibly scales with causticBands.
  float nb = max(2.0, floor(p_bands + 0.5));
  float curvedCoord = length(q - vec2(-0.88, 0.0)) + 0.14 * sin(q.y * 3.4 + ph);
  float bandFreq = nb * 2.6;
  float dRibs = abs(sin(curvedCoord * bandFreq - ph)) / max(bandFreq, 2.0);
  // Brightest inside the illuminated forward caustic zone, softly tapering near the dark entry shoulder.
  float coneMask = smoothstep(-0.72, 0.10, q.x) * (0.42 + 0.58 * (1.0 - smoothstep(0.18, 0.98, abs(q.y))));
  float dRibsMasked = dRibs + (1.0 - coneMask) * 0.16;

  // Focal cusp hot knot where refracted rays constructively focus, plus bright horn-rib intersections.
  float dFocalTip = length(vec2(qc.x * 0.85, qc.y * 1.15));
  float dKnotCross = max(dCuspCurve, dRibsMasked * 1.15);

  // Pixel-aware minimum stroke width so flat & pixel themes stay clean and never tangle into noise.
  float minW = (px / max(R, 0.1)) * mix(1.90, 0.85, EDGE);
  float wMain = sqrt(p_width * p_width + minW * minW);
  float wSub = wMain * mix(0.72, 0.86, EDGE);
  float wRib = wMain * mix(0.56, 0.78, EDGE);

  // Combine primary optical cusp + curved back bounce.
  float dPrimary = min(dCuspCurve, dBackBounce * 1.05);

  // Soft themes: silky luminous optical caustic sheet, bright horn edges, rippled bands, and focal knot.
  float sPrimary = pow(clamp(1.0 - dPrimary / max(wMain * 2.35, 0.001), 0.0, 1.0), 1.80);
  float sSub = pow(clamp(1.0 - dCusp2 / max(wSub * 2.15, 0.001), 0.0, 1.0), 1.90) * 0.84;
  float sRibs = pow(clamp(1.0 - dRibsMasked / max(wRib * 1.95, 0.001), 0.0, 1.0), 1.85) * (0.68 + 0.22 * p_shimmer);
  // Luminous refracted light wash pooling inside the curved caustic cusp fan.
  float insideFan = (1.0 - smoothstep(-0.08, 0.08, abs(qc.y) - yHorn)) * smoothstep(-0.08, 0.22, qc.x);
  float sSheet = (insideFan * 0.36 + coneMask * 0.14) * (0.45 + 0.55 * (1.0 - smoothstep(0.0, 0.92, length(qc)))) * EDGE;
  float sCore = pow(clamp(1.0 - dCuspCurve / max(wMain * 0.96, 0.001), 0.0, 1.0), 1.95);
  float sTip = pow(clamp(1.0 - dFocalTip / max(wMain * 2.5, 0.001), 0.0, 1.0), 1.75);
  float sCross = pow(clamp(1.0 - dKnotCross / max(wMain * 1.8, 0.001), 0.0, 1.0), 1.85) * 0.75;
  float sHalo = EDGE * 0.46 * pow(clamp(1.0 - min(dPrimary, dCusp2) / max(wMain * 4.5, 0.001), 0.0, 1.0), 1.95);

  // Flat themes (toon & pixel): crisp cel-shaded caustic cusp ribbons, focal crescent, and curved band arcs.
  float fPrimary = fillw((dPrimary - wMain * 0.62) * R, 0.12);
  float fSub = fillw((dCusp2 - wSub * 0.52) * R, 0.11);
  float ribGate = PIXEL > 0.0 ? step(0.42, coneMask) : step(0.24, coneMask);
  float fRibs = fillw((dRibsMasked - wRib * 0.42) * R, 0.10) * ribGate * 0.92;
  float fCore = max(
    fillw((dCuspCurve - wMain * 0.26) * R, 0.08),
    max(
      fillw((dFocalTip - wMain * 1.0) * R, 0.10),
      fillw((dKnotCross - wMain * 0.52) * R, 0.09)
    )
  );

  float band = mix(
    max(fPrimary, max(fSub, fRibs)),
    clamp(sPrimary + sSub * 0.72 + sRibs * 0.85 + sSheet, 0.0, 1.0),
    EDGE
  );
  float core = mix(
    fCore,
    clamp(sCore + sTip * 0.95 + sCross + sSub * 0.30, 0.0, 1.0),
    EDGE
  );

  float cover = clamp(max(band, max(sHalo, sSheet)), 0.0, 1.0) * interior;
  cover *= (1.0 - smoothstep(0.92, 0.99, max(abs(uv.x), abs(uv.y)))) * on;

  // Rich 3-role caustic gradient: c2 secondary refracted arcs & outer sheet -> c1 main caustic ribbons -> c0 hot focal core.
  float secondaryMix = clamp((sSub * 0.75 + sRibs * 0.65 + sSheet * 1.1) / max(band + 0.05, 0.05), 0.0, 1.0);
  float flatSec = mix(0.0, 0.85, clamp(max(fSub, fRibs) * (1.0 - fPrimary * 0.8), 0.0, 1.0));
  vec3 midRgb = mix(c1, c2, mix(flatSec, secondaryMix * 0.65, EDGE));
  vec3 lineRgb = mix(midRgb, c0, clamp(core / max(band, 0.05), 0.0, 1.0));
  vec3 rgb = mix(c2, lineRgb, clamp(max(band, core) / max(max(band, sHalo) + sSheet * 0.5, 0.001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * Chromatic dispersion crescent bands hugging the curved glass rim where refracted light splits
 * into spectral edges. Gives vivid colour separation across accent, secondary, and primary roles.
 */
export const glassPrismRim = defineShape({
  name: 'glass-prism-rim',
  about: 'Chromatic dispersion crescent bands hugging the inner edge of a curved glass body.',
  params: {
    radius: 0.77,
    dispersion: 0.11,
    span: 1.45,
    cycles: 1,
    open: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float on = step(0.02, p_open) * step(0.01, p_dispersion) * step(0.02, p_radius);
  float R = p_radius * p_open;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float ph = U * 6.2831853 * floor(p_cycles + 0.5);
  float sunAng = PLAY * 6.2831853 + 0.34 * sin(ph);

  // Primary dispersion crescent on the focal exit rim (+sunAng) and counter-bounce on the entry shoulder.
  float a1 = atan(sin(ang - sunAng), cos(ang - sunAng));
  float a2 = atan(sin(ang - (sunAng + 3.14159265)), cos(ang - (sunAng + 3.14159265)));

  float halfSpan = clamp(p_span, 0.35, 2.5);
  float arcMask1 = 1.0 - smoothstep(halfSpan * 0.38, halfSpan, abs(a1));
  float arcMask2 = 1.0 - smoothstep(halfSpan * 0.25, halfSpan * 0.65, abs(a2));
  float arcMask = max(arcMask1, arcMask2 * 0.78);

  float disp = max(p_dispersion * (0.45 + 0.55 * p_open), px * 1.8);
  float bandW = max(disp * 0.40, px * 1.55);

  // Three offset curved spectral bands (outer c1, middle c0, inner c2) creating glass chromatic splitting.
  float rOuter = R + disp * 0.36 * arcMask;
  float rMid = R;
  float rInner = max(0.06, R - disp * 0.44 * arcMask);

  float dOuter = abs(r - rOuter) - bandW * (0.26 + 0.52 * arcMask);
  float dMid = abs(r - rMid) - bandW * (0.32 + 0.56 * arcMask);
  float dInner = abs(r - rInner) - bandW * (0.24 + 0.46 * arcMask);

  float endGate = mix(step(0.18, arcMask), arcMask, EDGE);
  float cOuter = fillw(dOuter, 0.14) * endGate;
  float cMid = fillw(dMid, 0.14) * endGate;
  float cInner = fillw(dInner, 0.14) * endGate;

  float softBloom = EDGE * 0.32 * halo(max(min(dOuter, min(dMid, dInner)), 0.0), disp * 1.3 + 0.03) * arcMask;
  float solidCov = max(cOuter, max(cMid, cInner));
  float alpha = clamp(max(solidCov, softBloom), 0.0, 1.0);
  alpha *= (1.0 - smoothstep(0.92, 0.99, max(abs(uv.x), abs(uv.y)))) * on;

  vec3 rgb = c1 * (cOuter + 0.01) + c0 * (cMid * 1.15 + 0.01) + c2 * (cInner + 0.01);
  rgb /= (cOuter + cMid * 1.15 + cInner + 0.03);
  return vec4(rgb, alpha);
}`,
});
