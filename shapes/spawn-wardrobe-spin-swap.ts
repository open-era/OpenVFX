// Custom shapes for spawn.wardrobe-spin-swap: an upright heraldic tabard silhouette swept diagonally
// from shoulder to hip with weighted hem lag and dissolving old linen ahead of the moving seam,
// plus a heraldic chest clasp emblem.
import { defineShape } from '../core/define.ts';

/**
 * Upright heraldic tabard silhouette with a diagonal shoulder-to-hip cloth wipe:
 * - c0 (`primary`): newly formed embroidered wool tabard body and cloth pleat folds
 * - c1 (`secondary`): dissolving old woven linen garment ahead of the moving edge and fold lining
 * - c2 (`accent`): embroidered hem, collar, chevron seam trim and luminous swap edge
 */
export const tabardSweep = defineShape({
  name: 'tabard-sweep',
  about:
    'An upright heraldic tabard swept diagonally from shoulder to hip: c0 embroidered wool body, c1 dissolving old linen, c2 embroidered border trim and swap seam.',
  params: { progress: 0.45, angle: 0.36, lag: 0.48, folds: 4, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.005) return vec4(0.0);

  // Strict border margin so nothing clips a quad edge in any theme or parameter mix.
  float edgeM = (1.0 - smoothstep(0.85, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.85, 0.98, abs(uv.y)));
  float flatMode = step(EDGE, 0.2);

  // Vertical garment coordinate: 0 at shoulder top (+0.78), 1 at lower hem (-0.78).
  float yHalf = 0.78;
  float yNorm = clamp((yHalf - uv.y) / (2.0 * yHalf), 0.0, 1.0);

  // Subtle cloth billow wave swaying horizontally as the heavy wool sweeps across.
  float billow = sin(yNorm * 6.283185 - p_progress * 9.0) * 0.036 * (0.35 + 0.65 * p_lag) * sin(yNorm * 3.14159);
  float gx = uv.x - billow;

  // Recognisable medieval tabard anatomy: squared shoulders, cinched waist, flared skirt hem
  // with a subtle regal V-taper along the bottom edge (authentic heraldic tabard, never shorts-like).
  float shoulderW = 0.56;
  float waistPinch = 0.11 * exp(-pow(abs((yNorm - 0.42) / 0.19), 2.0));
  float hemFlare = 0.17 * smoothstep(0.45, 1.0, yNorm);
  float topRound = 0.08 * (1.0 - smoothstep(0.0, 0.11, yNorm));
  float halfW = shoulderW - waistPinch + hemFlare - topRound;

  // Classic heraldic lower hem dipping gently at centre and curving up at the outer corners.
  float hemBot = -yHalf + 0.06 * smoothstep(0.25, 0.72, abs(gx));
  float dVert = max(uv.y - yHalf, hemBot - uv.y);
  float dOuter = max(dVert, abs(gx) - halfW);
  float dNeck = 0.18 - length(vec2(gx * 1.15, (uv.y - (yHalf + 0.02)) * 1.35));
  float dGarment = max(dOuter, dNeck);

  // Diagonal shoulder-to-hip wipe coordinate tilted by p_angle, curved by weighted p_lag at the hem.
  float cs = cos(p_angle);
  float sn = sin(p_angle);
  float diag = gx * cs - uv.y * sn;
  float hemCurve = pow(yNorm, 1.42);
  float lagShift = p_lag * 0.56 * hemCurve;

  // Leading wipe frontier sweeps across the full tabard (0..0.64); trailing exit clears smoothly (0.56..0.92).
  float sweepF = clamp(p_progress / 0.64, 0.0, 1.0);
  float sweepB = smoothstep(0.54, 0.92, p_progress);
  float frontD = mix(-0.98, 1.18, sweepF) - lagShift + billow * 0.8;
  float backD = mix(-1.12, 1.28, sweepB) - lagShift * 0.58 + billow * 0.35;

  // Newly formed embroidered wool lies between backD and frontD inside the tabard silhouette.
  float dWool = max(dGarment, max(backD - diag, diag - frontD));
  float woolMask = fillw(dWool, 0.42);

  // Dissolving old linen occupies the garment ahead of frontD and unravels into crisp woven threads.
  float linenFade = 1.0 - smoothstep(0.56, 0.82, p_progress);
  float linenSpan = 0.58 * linenFade;
  float ahead = (diag - frontD) / max(linenSpan, 0.001);
  float weaveGrid = 0.5 + 0.25 * sin(gx * 52.0) + 0.25 * sin(uv.y * 46.0);
  float frayWave = 0.50 + 0.26 * sin(uv.y * 23.0 + p_progress * 6.5) + 0.24 * cos(uv.y * 41.0 - gx * 18.0);
  float dLinenFront = frontD - diag;
  float dLinenFar = (diag - frontD) - linenSpan * (0.36 + 0.64 * frayWave);
  float dLinen = max(dGarment, max(dLinenFront, dLinenFar));
  float unravel = mix(
    smoothstep(0.18, 0.72, frayWave - ahead * 0.42 + weaveGrid * 0.24),
    step(0.42, frayWave - ahead * 0.36 + weaveGrid * 0.26),
    flatMode
  );
  float linenMask = fillw(dLinen, 0.35) * unravel * step(0.02, linenSpan);

  // Vertical cloth pleat folds across the new wool tabard.
  float foldFreq = max(2.0, floor(p_folds + 0.5));
  float pleatPhase = gx * foldFreq * 9.2 + yNorm * 2.1 * p_lag - p_progress * 2.5;
  float pleat = 0.5 + 0.5 * sin(pleatPhase);
  float pleatShade = mix(pleat, step(0.42, pleat), flatMode);
  vec3 woolRgb = mix(mix(c0 * 0.74, c1 * 0.70, 0.28), c0 * 1.12, pleatShade);

  // Embroidered heraldic trim: bottom hem band, collar/shoulder trim, waist belt, and sweeping seam chevron.
  float hemBand = 1.0 - smoothstep(0.0, 0.022, abs(yNorm - 0.86) - 0.058);
  float collarBand = 1.0 - smoothstep(0.0, 0.022, abs(yNorm - 0.12) - 0.044);
  float beltBand = 1.0 - smoothstep(0.0, 0.020, abs(yNorm - 0.46) - 0.036);
  float dFront = frontD - diag;
  float chev = abs(fract(uv.y * foldFreq * 1.9 + 0.5) - 0.5) * 0.07;
  float leadTrim = (1.0 - smoothstep(0.0, 0.022, abs(dFront - (0.095 + chev)) - 0.038)) * step(0.015, dFront);
  float trimRaw = clamp(max(max(hemBand, collarBand), max(beltBand, leadTrim)), 0.0, 1.0);
  float trimMask = mix(trimRaw, step(0.45, trimRaw), flatMode);
  woolRgb = mix(woolRgb, c2 * (0.94 + 0.14 * pleatShade), trimMask);

  // Old linen paint strongly expresses secondary colour c1 with crisp woven crosshatch.
  vec3 linenRgb = c1 * mix(0.84 + 0.18 * weaveGrid, 0.92 + 0.10 * step(0.5, weaveGrid), flatMode);

  // Luminous diagonal swap seam riding directly along frontD.
  float seamActive = step(backD - 0.02, frontD) * fillw(dGarment + 0.01, 0.35);
  float seamCore = stroke(diag - frontD, mix(0.036, 0.028, flatMode)) * seamActive;
  float seamGlow = halo(abs(diag - frontD), 0.15) * seamActive * (1.0 - flatMode);

  float clothA = max(woolMask, linenMask);
  vec3 baseRgb = mix(linenRgb, woolRgb, woolMask / max(clothA, 1e-4));
  vec3 seamRgb = mix(c2, vec3(1.0), 0.34 * (1.0 - flatMode));
  vec3 rgb = mix(baseRgb, seamRgb, clamp(seamCore * 0.92 + seamGlow * 0.46, 0.0, 1.0));

  float dCombined = min(dWool, mix(1.0, dLinen, step(0.02, linenSpan)));
  rgb = inked(rgb, dCombined);

  float a = clamp(max(clothA, seamCore) + seamGlow * 0.42, 0.0, 1.0);
  a = mix(a * open, step(0.5, a) * step(0.18, open), flatMode);
  a *= mix(edgeM, step(0.5, edgeM), flatMode);
  return vec4(rgb, a);
}`,
});

/**
 * Heraldic diamond clasp emblem flashing at chest centre when the wardrobe swap locks into place:
 * - c0 (`primary`): inner embroidered shield diamond
 * - c1 (`core` or `primary`): four-point metallic clasp glint at centre
 * - c2 (`accent`): outer stitched diamond border
 */
export const claspEmblem = defineShape({
  name: 'clasp-emblem',
  about:
    'A heraldic diamond clasp emblem: c0 inner shield, c1 four-point clasp glint, c2 outer stitched diamond border.',
  params: { radius: 0.62, width: 0.14, spin: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = p_radius;
  float w = p_width;
  if (r <= 0.015 || w <= 0.005) return vec4(0.0);

  float edgeM = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.98, abs(uv.y)));
  float flatMode = step(EDGE, 0.2);

  float cs = cos(p_spin);
  float sn = sin(p_spin);
  vec2 q = vec2(cs * uv.x - sn * uv.y, sn * uv.x + cs * uv.y);

  // Tall heraldic diamond lozenge SDF.
  float dDia = (abs(q.x) * 1.18 + abs(q.y) * 0.86) - r;
  float frameMask = stroke(dDia, w * 0.55);
  float innerMask = fillw(dDia + w * 0.45, 0.4);

  // Crisp four-point clasp star across the inner shield.
  float dStarX = abs(q.x) * 0.9 + abs(q.y) * 3.1 - r * 0.72;
  float dStarY = abs(q.y) * 0.9 + abs(q.x) * 3.1 - r * 0.72;
  float dStar = min(dStarX, dStarY);
  float starMask = fillw(dStar, 0.35);

  // Soft outer glow on neon/soft themes only.
  float outerGlow = halo(max(dDia, 0.0), 0.22) * (1.0 - flatMode) * step(0.08, r);

  float solidA = max(max(frameMask, innerMask), starMask);
  vec3 rgb = c0;
  rgb = mix(rgb, c2, frameMask);
  rgb = mix(rgb, c1, starMask);
  rgb = inked(rgb, min(dDia - w * 0.5, dStar));
  if (solidA < 0.01) rgb = c2;

  float a = clamp(solidA + outerGlow * 0.48, 0.0, 1.0);
  a = mix(a, step(0.5, solidA), flatMode);
  a *= mix(edgeM, step(0.5, edgeM), flatMode);
  return vec4(rgb, a);
}`,
});
