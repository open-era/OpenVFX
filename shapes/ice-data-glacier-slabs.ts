// Custom shapes for ice.data-glacier-slabs: the stacked translucent ice-data slab tower with branching descending
// inner light veins, the keeper's descending brass seal stamp, and the thin crystalline frost ring settling around
// the locked seal. All three share one unified coordinate frame. GLSL ES 3.00 and WGSL-portable.
import { defineShape } from '../core/define.ts';

/**
 * Stacked tower of translucent beveled glacier slabs resting on a vault plinth:
 * displays `slabCount` ordered ice slabs, each carrying unique seeded branching inner light veins that ignite
 * sequentially from the top slab downward as the seal's light cascades through the tower.
 * c0: translucent ice slab face & bright veins (primary), c1: deep vault plinth & unlit slab depth (secondary), c2: ignited vein branches & top bevel glow (accent).
 */
export const glacierSlabTower = defineShape({
  name: 'glacier-slab-tower',
  about: 'A stacked tower of translucent beveled ice slabs with branching inner light veins cascading downward.',
  params: {
    /** Number of stacked slabs in the tower (3..6, rounded). */
    slabs: 4,
    /** Cascade progress from top slab down to bottom slab (0 = unlit, 1 = all slabs lit). */
    cascade: 0,
    /** Vein brightness and thickness multiplier (0.35..1.85). */
    veinGain: 1,
    /** Clean open/close scale factor (1 open, 0 closed cleanly). */
    open: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `
float slabBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.04) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Tower occupies y in [-0.76, +0.28] (leaving generous headroom above for the raised brass seal + halo without quad clipping!).
  float botY = -0.76 * op;
  float topY = 0.28 * op;
  float towerH = max(0.08, topY - botY);
  float towerHalfW = 0.6 * op;
  if (min(towerHalfW, towerH) <= max(0.05, 1.0 * px)) return vec4(0.0);

  // Subtle tapered vault plinth pedestal under the lowest slab.
  float plinthH = 0.085 * op;
  float dPlinth = slabBox(uv - vec2(0.0, botY - plinthH * 0.45), vec2(towerHalfW * 1.16, plinthH * 0.65), 0.025 * op);
  float plinthBody = fillw(dPlinth, 0.35);

  float N = clamp(floor(p_slabs + 0.5), 3.0, 6.0);
  float stepH = towerH / N;
  float slabIdx = clamp(floor((uv.y - botY) / max(stepH, 1e-4)), 0.0, N - 1.0);
  float inStackBand = step(botY, uv.y) * step(uv.y, topY);

  // Center of the current slab in uv space, with slight natural architectural taper toward the top.
  float slabCenterY = botY + (slabIdx + 0.5) * stepH;
  float taper = 1.0 - 0.06 * (slabIdx / max(N - 1.0, 1.0));
  float sHalfW = towerHalfW * taper;
  float seamGap = max(0.015 * op, 0.55 * PIXEL);
  float sHalfH = max(0.02, stepH * 0.5 - seamGap);

  vec2 sp = uv - vec2(0.0, slabCenterY);
  float dSlab = slabBox(sp, vec2(sHalfW, sHalfH), min(0.032 * op, sHalfH * 0.34));
  float slabBody = fillw(dSlab, 0.32) * inStackBand;

  // Local slab coordinates: lx in -1..1, ly in -1..1.
  float lx = clamp(sp.x / max(sHalfW, 1e-4), -1.0, 1.0);
  float ly = clamp(sp.y / max(sHalfH, 1e-4), -1.0, 1.0);

  // Top-to-bottom sequential ignition: slab N-1 lights first, slab 0 lights last!
  float rankFromTop = (N - 1.0 - slabIdx) / max(N, 1.0);
  float slabSlot = 1.0 / max(N, 1.0);
  float litLocal = clamp((p_cascade - rankFromTop * 0.86) / max(slabSlot * 1.15, 0.14), 0.0, 1.0);
  // Travelling bright wave crest inside the slab as its veins first ignite.
  float crest = exp(-pow(abs((litLocal - 0.52) * 3.8), 2.0)) * step(0.01, litLocal);

  // Branching crystalline data-vein rivers etched inside each slab (unique per slabIdx and PLAY seed).
  float seedOff = hash21(vec2(slabIdx + 1.3, floor(PLAY * 43.0) + 0.7));
  float branchShift = (seedOff - 0.5) * 0.45;
  // Main central downward vein spine + twin forked lateral tributaries.
  float spineX = branchShift * 0.4 + 0.08 * sin(ly * 3.1 + slabIdx * 2.1 + PLAY * 6.283);
  float dSpine = abs(lx - spineX) * sHalfW;

  float forkY = 0.15 * sin(slabIdx * 1.7 + PLAY * 5.2);
  float leftFork = abs((lx + 0.42 + 0.14 * ly) - 0.12 * sin(lx * 5.0 + seedOff * 6.0)) * sHalfW;
  float rightFork = abs((lx - 0.42 - 0.14 * ly) + 0.12 * cos(lx * 5.0 - seedOff * 6.0)) * sHalfW;
  float hBus = abs(ly - forkY - 0.18 * sin(lx * 4.2 + slabIdx)) * sHalfH;

  float dVein = min(min(dSpine, hBus), min(leftFork, rightFork));
  float veinW = (0.017 + 0.013 * clamp(p_veinGain, 0.3, 1.9)) * op;
  float veinLine = stroke(dVein, max(veinW, 0.78 * PIXEL)) * slabBody;
  float veinHalo = (1.0 - S) * EDGE * 0.58 * halo(max(dVein, 0.0), veinW * 3.4) * slabBody;

  // Top beveled glass highlight lip, diagonal crystal ice sheen facet, and icy outer rim.
  float topBevel = step(0.56, ly) * slabBody;
  float diagFacet = (1.0 - smoothstep(-0.02, 0.18, abs((lx - 0.12 + slabIdx * 0.08) + ly * 0.35))) * slabBody;
  float rimLine = stroke(dSlab + max(0.011, 0.65 * PIXEL), max(0.008, 0.5 * PIXEL)) * slabBody;

  // Assemble translucent ice colours using c0 (primary), c1 (secondary), c2 (accent).
  float gainK = clamp(p_veinGain, 0.35, 1.85);
  // Unlit slab: cool shaded c1/c0 translucent ice; brightens richly as veins ignite!
  vec3 slabCol = mix(c1, c0, 0.34 + 0.22 * topBevel + 0.1 * diagFacet + 0.24 * litLocal);
  slabCol = mix(slabCol, c0, rimLine * (0.45 + 0.35 * litLocal));
  // Subtle unlit etched veins visible before cascade hits, then blazing vibrantly in c2 (accent) + c0!
  vec3 unlitVein = mix(c1, c0, 0.62);
  vec3 litVein = mix(c0, c2, clamp(0.45 + 0.38 * gainK * 0.65 + 0.25 * crest, 0.0, 1.0));
  vec3 veinCol = mix(unlitVein, litVein, litLocal);
  float veinVis = clamp(veinLine * (0.35 + 0.65 * litLocal * min(gainK, 1.4)) + veinHalo * litLocal * 0.7, 0.0, 1.0);
  slabCol = mix(slabCol, veinCol, veinVis);
  // Extra crisp accent node glint at the spine-bus junction when lit.
  float nodeDist = length(vec2((lx - spineX) * sHalfW, (ly - forkY) * sHalfH));
  float nodeDot = fillw(nodeDist - max(0.026 * op, 0.8 * PIXEL), 0.25) * slabBody * litLocal;
  slabCol = mix(slabCol, c2, nodeDot * 0.9);

  // Plinth base in deep c1 (secondary) with subtle c0 bevel edge.
  vec3 plinthCol = mix(c1, c0, 0.18 + 0.35 * step(botY - plinthH * 0.2, uv.y));

  float body = max(slabBody, plinthBody);
  float dAll = min(inStackBand > 0.5 ? dSlab : 1.0, dPlinth);
  float haloA = (1.0 - S) * EDGE * (0.34 + 0.28 * p_cascade) * halo(max(dAll, 0.0), 0.11);

  vec3 finalCol = slabBody > 0.01 ? slabCol : plinthCol;
  float inkD = dAll * max(1.0, 0.085 / max(sHalfH, 1e-4));
  float alpha = clamp(max(body * mix(0.92, 1.0, S), haloA), 0.0, 1.0);
  return vec4(inked(finalCol, inkD), alpha);
}`,
});

/**
 * Keeper's ornate brass seal stamp descending onto the top of the slab tower:
 * sculpted circular/chamfered medallion base with engraved seal rings and an upright fluted handle knob.
 * Drawn in the shared tower frame so it presses cleanly onto `topY = +0.42` with zero detachment.
 * c0: ornate brass/accent medallion & handle (accent), c1: deep engraved grooves & shadow (secondary), c2: metallic specular highlight & lock flash (core/primary).
 */
export const glacierBrassSeal = defineShape({
  name: 'glacier-brass-seal',
  about: 'A descending keeper seal stamp with beveled medallion base and upright knob handle that locks onto the top slab.',
  params: {
    /** Vertical lift offset above the top slab seat in uv (0 = locked flat on top slab, +0.34 = raised). */
    lift: 0.28,
    /** Overall diameter scale of the seal (0.6..1.5). */
    sealScale: 1,
    /** Lock impact flash strength when the seal seats (0..1). */
    lockFlash: 0,
    /** Clean open/close scale factor (1 open, 0 closed). */
    open: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `
float sealBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.05) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = clamp(p_sealScale, 0.55, 1.55) * op;

  // Seated base sits squarely on the top face of the top slab (y = 0.28 * op) + p_lift.
  float baseY = (0.29 + p_lift) * op;
  vec2 p = uv - vec2(0.0, baseY);

  // Heavy beveled octagonal-profile archival seal base foot with stepped plinth rim.
  float plateW = 0.28 * sc;
  float plateH = 0.068 * sc;
  if (min(plateW, plateH) <= max(0.018, 0.6 * px)) return vec4(0.0);
  float dPlate = sealBox(p - vec2(0.0, plateH * 0.52), vec2(plateW, plateH * 0.52), min(0.022 * sc, plateH * 0.38));

  // Stepped collar shoulder & turned waist stem.
  float colW = 0.185 * sc;
  float colH = 0.04 * sc;
  float dCollar = sealBox(p - vec2(0.0, plateH * 1.15), vec2(colW, colH), 0.016 * sc);
  float stemW = 0.092 * sc;
  float stemH = 0.07 * sc;
  float dStem = sealBox(p - vec2(0.0, plateH * 1.48 + stemH * 0.45), vec2(stemW, stemH), 0.018 * sc);

  // Faceted chamfered octagonal brass pommel grip at the top of the keeper's seal.
  vec2 kp = abs(p - vec2(0.0, plateH * 1.55 + stemH * 1.45));
  float knobR = 0.105 * sc;
  float dKnob = max(max(kp.x - knobR, kp.y - knobR * 0.85), (kp.x + kp.y) * 0.7071 - knobR * 1.24);

  float dAll = min(min(dPlate, dCollar), min(dStem, dKnob));
  float body = fillw(dAll, 0.3);
  float haloA = (1.0 - S) * EDGE * (0.42 + 0.45 * p_lockFlash) * halo(max(dAll, 0.0), 0.09);

  // Cylindrical metallic shading across x so the brass seal reads with solid 3D weight.
  float nx = clamp(p.x / max(plateW, 1e-4), -1.0, 1.0);
  float spec = pow(max(0.0, 1.0 - abs(nx + 0.22) * 2.5), 2.3);
  float specMask = mix(spec, step(0.45, spec) * 0.9, S);

  // Engraved recessed band around the medallion waist & faceted knob crest.
  float groove = stroke(p.y - plateH * 0.5, max(0.013 * sc, 0.65 * PIXEL)) * fillw(dPlate, 0.3);
  float knobHi = fillw(length(p - vec2(-knobR * 0.28, plateH * 1.55 + stemH * 1.45 + knobR * 0.24)) - knobR * 0.34, 0.25) * fillw(dKnob, 0.3);

  vec3 col = mix(c1, c0, 0.58 + 0.34 * (1.0 - abs(nx) * 0.65));
  col = mix(col, c1, groove * 0.7);
  col = mix(col, c2, clamp(specMask * 0.58 + knobHi * 0.72 + p_lockFlash * 0.62, 0.0, 1.0));

  float inkD = dAll * max(1.0, 0.085 / max(plateH, 1e-4));
  float alpha = clamp(max(body, haloA), 0.0, 1.0);
  return vec4(inked(col, inkD), alpha);
}`,
});

/**
 * Thin crystalline ring of frost settling outward around the locked brass seal on the top slab face:
 * foreshortened 3/4 ellipse with delicate faceted frost needles around its rim that expand cleanly
 * when the seal locks and thin smoothly to zero before the play ends.
 * c0: crisp frost ring body (primary), c1: crystalline rim facets (accent), c2: icy specular glint (core/primary).
 */
export const glacierSealFrostRing = defineShape({
  name: 'glacier-seal-frost-ring',
  about: 'A thin foreshortened crystalline ring of frost settling around the locked keeper seal.',
  params: {
    /** Horizontal radius of the frost ellipse in shared uv (0.1..0.85). */
    radiusX: 0.52,
    /** Ring stroke half-width in uv (thins cleanly to 0 on exit). */
    ringW: 0.036,
    /** Expansion/crystalline sharpness factor (0..1). */
    open: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  float w = p_ringW * op;
  if (op <= 0.05 || w <= 0.004) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (w < mix(0.005, 0.55 * px, S)) return vec4(0.0);

  // Centred right at the brass seal's contact collar on the top slab face (y = 0.305), sleek 3/4 ellipse so top slab veins stay unobstructed!
  vec2 p = uv - vec2(0.0, 0.305);
  float rx = max(0.08, p_radiusX);
  float ry = rx * 0.21;

  // Thin crisp elliptical frost ring with subtle sharp crystalline rim facets.
  vec2 ep = vec2(p.x / rx, p.y / ry);
  float ang = atan(ep.y, ep.x);
  float crystal = 1.0 + 0.032 * cos(ang * 12.0 + PLAY * 6.283) + 0.018 * sin(ang * 6.0 - PLAY * 4.1);
  float eDist = (length(ep) - crystal) * ry;
  float dRing = abs(eDist) - w;

  float body = fillw(dRing, 0.25);
  float haloA = (1.0 - S) * EDGE * 0.58 * halo(max(dRing, 0.0), w * 2.8 + 0.04);

  // Crisp inner frost crest & crystalline facet highlights.
  float crest = stroke(eDist, max(w * 0.42, 0.65 * PIXEL)) * body;
  float facetHi = step(0.45, cos(ang * 12.0 + PLAY * 6.283)) * body;

  vec3 col = mix(c0, c1, 0.35 + 0.45 * facetHi);
  col = mix(col, c2, crest * 0.72);

  float inkD = dRing * max(1.0, 0.085 / max(w, 1e-4));
  float alpha = clamp(max(body, haloA), 0.0, 1.0);
  return vec4(inked(col, inkD), alpha);
}`,
});
