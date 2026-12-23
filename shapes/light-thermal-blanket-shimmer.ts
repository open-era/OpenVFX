// Shapes for light.thermal-blanket-shimmer: a crackling metallised foil blanket unfurling
// into irregular angular mylar creases, and a finish-chute crowd barrier rail catching its flash.
import { defineShape } from '../core/define.ts';

/**
 * Unfurling metallised thermal blanket with irregular angular foil facets, vertical shoulder drape
 * pleats, and sweeping specular crease flashes.
 * c0: bright metallic mid-foil (primary), c1: shaded crease valleys (secondary), c2: sharp flash ridges (accent).
 */
export const foilSheet = defineShape({
  name: 'light-thermal-blanket-foil-sheet',
  about: 'A crinkled metallised foil sheet unfurling into a draped shoulder blanket with irregular angular creases.',
  params: { unfurl: 1, crinkle: 0.9, sweep: 0.45, drape: 0.5, bloom: 0.65 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  // 26% inner padding so billowing corners, drape curves and glow stay cleanly inside the quad border.
  vec2 q = vec2(uv.x * ASPECT, uv.y) * 1.26;

  float open = clamp(p_unfurl, 0.14, 1.0);
  float topW = ASPECT * mix(0.22, 0.72, open);
  float botW = ASPECT * mix(0.28, 0.88, open);
  float ySpan = mix(0.42, 0.74, open);

  // Draped cape silhouette: curved shoulder arch at top, gracefully flared hem below.
  float yFrac = clamp((ySpan - q.y) / max(2.0 * ySpan, 0.05), 0.0, 1.0);
  float halfW = mix(topW, botW, pow(yFrac, 0.85));
  float xNorm = clamp(abs(q.x) / max(halfW, 0.05), 0.0, 1.0);

  // Curved shoulder arch + gentle collar dip at top center, billowing foil folds at bottom hem.
  float collarDip = 0.08 * exp(-pow(abs(q.x / max(ASPECT * 0.24, 0.1)), 2.0)) * p_drape;
  float shoulderSlope = p_drape * 0.30 * xNorm * xNorm;
  float hemFlutter = sin(q.x * 3.8 + p_sweep * 5.2 + fract(SEED * 9.3) * 6.28) * 0.065 * p_crinkle * open;
  float hemArch = 0.08 * (1.0 - xNorm * xNorm) * p_drape;

  float topY = ySpan - shoulderSlope - collarDip + hemFlutter * 0.25;
  float botY = -ySpan + hemArch + hemFlutter;
  float midY = 0.5 * (topY + botY);
  float halfH = max(0.5 * (topY - botY), 0.07);

  // Subtle organic billow along the left and right edges.
  float sideWave = sin(q.y * 3.4 - p_sweep * 4.5 + fract(SEED * 5.1) * 6.28) * 0.05 * p_crinkle * open;
  vec2 bD = abs(vec2(q.x, q.y - midY)) - vec2(max(halfW + sideWave, 0.08), halfH) + vec2(0.08);
  float d = length(max(bD, 0.0)) + min(max(bD.x, bD.y), 0.0) - 0.08;

  // Crisp angular crumpled-mylar facets: light perturbation + non-orthogonal angled fold ridges
  // at asymmetric frequencies (neither checkerboard gingham nor swirly marble).
  float sSeed = fract(SEED * 13.7) * 11.0;
  vec2 warp = vec2(
    vnoise(q * 1.15 + vec2(sSeed, p_sweep * 0.6)) - 0.5,
    vnoise(q * 1.25 + vec2(sSeed + 4.3, -p_sweep * 0.5)) - 0.5
  ) * (0.14 + 0.10 * p_crinkle);

  vec2 fq = q + warp;
  // Three asymmetric angular fold planes (diagonal creases + steep shoulder pleats + sharp cross-folds).
  float pA = abs(vnoise(rot2(0.46) * fq * vec2(2.7, 1.15) + vec2(sSeed, p_sweep * 0.55)) - 0.5) * 2.0;
  float pB = abs(vnoise(rot2(-0.84) * fq * vec2(2.1, 3.3) + vec2(sSeed + 6.7, -p_sweep * 0.45)) - 0.5) * 2.0;
  float pC = abs(fract(dot(rot2(0.28) * fq, vec2(1.45, 0.55)) + pA * 0.32 * p_crinkle + p_sweep * 0.22) - 0.5) * 2.0;
  float pD = abs(fract(dot(rot2(-0.62) * fq, vec2(1.15, 0.85)) - pB * 0.28 * p_crinkle - p_sweep * 0.16) - 0.5) * 2.0;

  // Crisp flat metallic facet planes (stepped angular response) and razor-thin bright crease ridges.
  float creaseMin = min(min(pA, pB), min(pC, pD));
  float creaseSharp = clamp(1.0 - creaseMin * 2.8, 0.0, 1.0);
  float creaseLine = pow(creaseSharp, 1.65) * clamp(p_crinkle, 0.25, 1.8);
  float facetRaw = pA * 0.34 + (1.0 - pB) * 0.26 + pC * 0.24 + (1.0 - pD) * 0.16;
  // Quantise slightly into crisp flat mylar facet faces so it reads as folded metal foil.
  float facetPlane = smoothstep(0.22, 0.78, facetRaw) * 0.72 + floor(clamp(facetRaw, 0.0, 0.999) * 3.0) * 0.14;

  // Diagonal sweeping stadium-light sheen across the unfurling foil.
  float sweepCoord = (q.x * 0.72 + q.y * 0.48) / max(ASPECT * 0.85, 0.3);
  float sweepPos = mix(-1.25, 1.25, clamp(p_sweep, 0.0, 1.0));
  float sweepBand = exp(-pow(abs((sweepCoord - sweepPos) / 0.38), 2.0));

  // Shoulder collar specular highlight band.
  float collarLit = smoothstep(0.42, 0.90, (q.y - midY) / max(halfH, 0.1)) * (1.0 - 0.35 * xNorm);

  // Paint with balanced role separation: c1 deep foil valleys, c0 mid silver foil, c2 sharp flash ridges.
  float midLit = clamp(facetPlane * 0.86 + sweepBand * 0.28 + collarLit * 0.18, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.24, 0.66, midLit));

  float flashMask = clamp(creaseLine * 0.72 + sweepBand * (0.42 + 0.58 * creaseLine) + collarLit * 0.22, 0.0, 1.0);
  col = mix(col, c2, smoothstep(0.22, 0.68, flashMask));

  float dUv = d / 1.26;
  float a = max(fill(dUv), EDGE * 0.36 * p_bloom * halo(max(dUv, 0.0), 0.14));
  return vec4(inked(col, dUv), a);
}`,
});

/**
 * Horizontal finish-chute crowd barrier rail with end stanchions sitting prominently below
 * the foil blanket and catching a bright sweeping reflection flash.
 * c0: barrier bar metal (secondary), c1: hot specular flash (core), c2: glint rim (accent).
 */
export const crowdRail = defineShape({
  name: 'light-thermal-blanket-crowd-rail',
  about: 'A finish-chute crowd barrier rail with double bars and stanchions catching a sweeping foil reflection.',
  params: { width: 0.86, thickness: 0.22, flashPos: 0.5, flashStrength: 1.0, bloom: 0.62 },
  thin: 'thickness',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y) * 1.24;
  float span = max(ASPECT * p_width, 0.18);
  float halfT = max(p_thickness * 0.5, 0.0);

  // Prominent upper finish-chute crowd bar + secondary lower rail bar.
  vec2 topD = abs(vec2(q.x, q.y - 0.22)) - vec2(span, halfT) + vec2(0.03);
  float dTop = length(max(topD, 0.0)) + min(max(topD.x, topD.y), 0.0) - 0.03;

  vec2 lowD = abs(vec2(q.x, q.y + 0.18)) - vec2(span * 0.94, halfT * 0.68) + vec2(0.02);
  float dLow = length(max(lowD, 0.0)) + min(max(lowD.x, lowD.y), 0.0) - 0.02;

  // Vertical barrier stanchions at the outer ends and mid-thirds.
  vec2 outerPost = vec2(abs(q.x) - span * 0.86, q.y + 0.06);
  vec2 oD = abs(outerPost) - vec2(halfT * 1.05, 0.44) + vec2(0.02);
  float dOuter = length(max(oD, 0.0)) + min(max(oD.x, oD.y), 0.0) - 0.02;

  vec2 innerPost = vec2(abs(q.x) - span * 0.36, q.y + 0.02);
  vec2 iD = abs(innerPost) - vec2(halfT * 0.72, 0.26) + vec2(0.02);
  float dInner = length(max(iD, 0.0)) + min(max(iD.x, iD.y), 0.0) - 0.02;

  float d = min(min(dTop, dLow), min(dOuter, dInner));

  // Sweeping specular flash bouncing off the metal crowd rail from the crackling foil above.
  float fX = mix(-span * 0.95, span * 0.95, clamp(p_flashPos, 0.0, 1.0));
  float flashBand = exp(-pow(abs((q.x - fX) / max(span * 0.30, 0.18)), 2.0)) * clamp(p_flashStrength, 0.0, 1.6);
  float topSheen = smoothstep(-halfT, halfT, q.y - 0.22);

  vec3 col = mix(c0, c2, clamp(0.36 + topSheen * 0.28 + flashBand * 0.64, 0.0, 1.0));
  col = mix(col, c1, clamp(flashBand * flashBand * 0.85, 0.0, 1.0));

  float px = max(PIXEL, 0.7071 * length(fwidth(q)));
  float keep = step(0.45 * px, halfT);
  float dUv = d / 1.24;
  float a = max(fill(dUv), EDGE * 0.48 * p_bloom * (0.40 + 0.60 * flashBand) * halo(max(dUv, 0.0), 0.14)) * keep;
  float inkD = dUv * max(1.0, 0.11 / max(p_thickness, 0.01));
  return vec4(inked(col, inkD), a);
}`,
});
