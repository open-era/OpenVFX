import { defineShape } from '../core/define.ts';

/**
 * A flour-dusted bib apron hanging from a waistband, drawn in four passes:
 * 0 the cloth with its folds, bib, waistband, neck loop, ties and pocket;
 * 1 the flour dusting in powdery patches along the hem, seams and fold ridges;
 * 2 a slanted paned window light sweeping across the cloth;
 * 3 the flour grains that catch the sun inside that light.
 */
export const apronSun = defineShape({
  name: 'apron-sun',
  about: 'A flour-dusted bib apron with folds and a paned band of window sunlight sliding across it.',
  params: {
    span: 1.3, drop: 1.1, bib: 0.48, folds: 2.8, phase: 0, pass: 0,
    hw: 1.56, hh: 1.18, cy: -0.02, bandW: 0.52, bandC: 0,
    panes: 3, slant: 0.3, flour: 0.62, glint: 1, seed: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_hw, uv.y * p_hh + p_cy);
  float x = q.x;
  float y = q.y;
  float tDrop = clamp(-y / max(p_drop, 0.001), 0.0, 1.0);

  // ---- skirt silhouette (rounded, widening toward the hem)
  float wS = p_span * (0.62 + 0.38 * smoothstep(0.0, 1.0, tDrop));
  float rS = 0.13 * p_span;
  float pxS = abs(x) - (wS - rS);
  float pyS = abs(y + 0.5 * p_drop) - (0.5 * p_drop - rS);
  float dSkirt = length(max(vec2(pxS, pyS), vec2(0.0))) + min(max(pxS, pyS), 0.0) - rS;

  // ---- bib
  float wB = 0.44 * p_span;
  float rB = min(0.10 * p_span, 0.35 * max(p_bib, 0.02));
  float pxB = abs(x) - (wB - rB);
  float pyB = abs(y - 0.5 * p_bib) - (0.5 * p_bib - rB);
  float dBib = length(max(vec2(pxB, pyB), vec2(0.0))) + min(max(pxB, pyB), 0.0) - rB;

  // ---- waistband
  float bandY = 0.015 * p_span;
  float bandHH = 0.058 * p_span;
  float dBand = max(abs(x) - 0.72 * p_span, abs(y - bandY) - bandHH);

  // ---- neck loop
  float loRx = 0.30 * p_span;
  float loRy = 0.40 * p_span;
  float le = length(vec2(x / max(loRx, 0.001), (y - p_bib + 0.03 * p_span) / max(loRy, 0.001)));
  float dLoop = max(abs(le - 1.0) * min(loRx, loRy) - 0.036 * p_span, (p_bib - 0.02 * p_span) - y);

  // ---- side ties hanging down from the waistband
  vec2 rp = vec2(abs(x), y) - vec2(0.60 * p_span, 0.0);
  float tieLen = 0.42 * p_span;
  float tAlong = (rp.x * 0.25 - rp.y) / 1.0307764;
  float tAcross = (rp.x + rp.y * 0.25) / 1.0307764;
  float tieHW = 0.050 * p_span * (1.0 - 0.30 * clamp(tAlong / max(tieLen, 0.001), 0.0, 1.0));
  float dTie = max(abs(tAcross) - tieHW, abs(tAlong - 0.5 * tieLen) - 0.5 * tieLen);

  // ---- front pocket
  float pr = 0.045 * p_span;
  float pcy = -0.52 * p_drop;
  float pxP = abs(x) - (0.27 * p_span - pr);
  float pyP = abs(y - pcy) - (0.17 * p_drop - pr);
  float dPocket = length(max(vec2(pxP, pyP), vec2(0.0))) + min(max(pxP, pyP), 0.0) - pr;

  // ---- whole cloth
  float dCloth = min(min(dSkirt, dBib), min(min(dBand, dLoop), min(dTie, dPocket)));
  float clothCover = fillw(dCloth, 0.14);

  // ---- vertical fold ridges that the sunlight and the flour follow
  float foldArg = (x / max(p_span, 0.001)) * p_folds * 2.2 + p_phase + 0.85 * tDrop + 0.30 * sin(y * 1.7 + p_phase);
  float pleat = 0.5 + 0.5 * cos(foldArg);
  float ridge = smoothstep(0.12, 0.95, pleat);
  float weave = vnoise(q * vec2(24.0, 21.0) + p_phase);

  // ---- pass 0: the apron cloth itself
  if (p_pass < 0.5) {
    float shade = 0.30 + 0.70 * pleat;
    vec3 dye = mix(c1, c0, 0.06 + 0.64 * shade);
    dye *= 0.82 + 0.22 * pleat + 0.05 * weave;
    // stitched hem line near the edge
    float seam = max(abs(dCloth + 0.095 * p_span) - 0.013 * p_span, dCloth);
    dye = mix(dye, c2, 0.62 * fillw(seam, 0.05));
    // pocket with its trim
    float pkIn = fillw(dPocket, 0.12);
    if (pkIn > 0.002) {
      vec3 pkDye = mix(c1, c0, 0.18 + 0.32 * shade) * (0.88 + 0.12 * weave);
      float pkTrim = max(abs(dPocket + 0.026 * p_span) - 0.012 * p_span, dPocket);
      pkDye = mix(pkDye, c2, 0.80 * fillw(pkTrim, 0.05));
      dye = mix(dye, pkDye, pkIn);
    }
    // waistband
    float bCov = fillw(dBand, 0.10);
    if (bCov > 0.002) {
      vec3 bDye = mix(c2, c1, 0.26);
      bDye = mix(bDye, c0, 0.40 * fillw(abs(y - bandY - bandHH * 0.34) - 0.011 * p_span, 0.04));
      bDye = mix(bDye, c1, 0.35 * fillw(abs(y - bandY + bandHH * 0.56) - 0.010 * p_span, 0.04));
      dye = mix(dye, bDye, bCov);
    }
    // neck loop
    float lCov = fillw(dLoop, 0.10);
    dye = mix(dye, mix(c2, c1, 0.30), 0.95 * lCov);
    // ties
    float tCov = fillw(dTie, 0.10);
    vec3 tDye = mix(c2, c1, 0.38);
    tDye = mix(tDye, c0, 0.45 * fillw(abs(tAcross) - 0.012 * p_span, 0.04));
    dye = mix(dye, tDye, 0.95 * tCov);
    return vec4(inked(dye, dCloth * 1.4), clothCover);
  }

  // ---- pass 1: the flour dusting on the cloth
  if (p_pass < 1.5) {
    if (clothCover < 0.002) return vec4(0.0);
    float f1 = fbm(q * vec2(4.6, 6.2) + vec2(p_phase * 2.7, 1.3));
    float f2 = fbm(q * vec2(15.0, 9.0) + vec2(4.1, p_phase));
    float speck = vnoise(q * 46.0 + p_phase * 3.1);
    float hemDust = smoothstep(0.36, 1.0, tDrop) * 0.20;
    float ridgeDust = ridge * 0.15 * (0.35 + 0.65 * smoothstep(0.05, 0.8, tDrop));
    float dust = 0.44 * f1 + 0.26 * f2 + 0.15 * speck + hemDust + ridgeDust + 0.05 * weave;
    float thr = mix(0.90, 0.58, clamp(p_flour, 0.0, 1.0));
    float cov = smoothstep(thr - 0.07, thr + 0.08, dust);
    if (EDGE < 0.2) cov = step(thr, dust);
    if (cov < 0.002) return vec4(0.0);
    vec3 fc = mix(c1, c0, 0.52 + 0.48 * f2);
    fc = mix(fc, c2, 0.35 * smoothstep(0.72, 0.96, dust));
    return vec4(fc, clothCover * cov);
  }

  // ---- the paned window light in slanted coordinates
  float a = x + p_slant * y;
  float s = a - (p_bandC - p_bandW);
  float panePitch = 2.0 * p_bandW / max(p_panes, 1.0);
  float loc = s / max(panePitch, 0.001);
  loc = loc - floor(loc);
  float dCell = min(loc, 1.0 - loc) * panePitch - 0.060 * panePitch;
  float transY = 0.015 * p_span;
  float dTrans = 0.048 * p_span - abs(y - transY);
  float dOuter = max(-s, s - 2.0 * p_bandW);
  float dLit = max(max(-dCell, dOuter), dTrans);
  float lit = EDGE < 0.2 ? fillw(dLit, 0.4) : (1.0 - smoothstep(-0.20 * p_bandW, 0.20 * p_bandW, dLit));
  float sun = lit * clothCover;

  // ---- pass 2: warm sunlight falling across the folds
  if (p_pass < 2.5) {
    if (sun < 0.002) return vec4(0.0);
    vec3 sc = mix(c0, c1, 0.08 + 0.72 * ridge);
    sc *= 0.86 + 0.18 * ridge;
    sc = mix(sc, c2, 0.22 * weave * (1.0 - 0.5 * ridge));
    return vec4(sc, sun);
  }

  // ---- pass 3: flour grains glittering in the sunlight
  if (sun < 0.002) return vec4(0.0);
  float dens = 4.6;
  vec2 gq = q * dens + vec2(p_seed * 13.7, p_phase * 2.3);
  vec2 cell = floor(gq);
  vec2 cf = gq - cell;
  float h = hash21(cell + p_seed * 5.1);
  vec2 gp = vec2(0.24 + 0.52 * hash21(cell + 1.7), 0.24 + 0.52 * hash21(cell + 5.3));
  float grW = (0.20 + 0.14 * hash21(cell + 9.1)) / dens * clamp(p_glint, 0.2, 2.0);
  float gd = length((cf - gp) / dens) - grW;
  float on = step(0.50, h);
  float tw = 0.5 + 0.5 * sin(T * (5.0 + 5.0 * h) + h * 6.2832);
  float gCov = EDGE < 0.2 ? step(gd, 0.0) * step(0.35, tw) : fillw(gd, 0.12) * (0.35 + 0.65 * tw);
  float gA = gCov * on * sun;
  if (EDGE >= 0.2) {
    float bloom = halo(max(gd, 0.0), max(grW * 2.8, 0.05)) * on * sun * (0.30 + 0.35 * tw);
    gA = max(gA, bloom);
  }
  if (gA < 0.002) return vec4(0.0);
  vec3 gc = mix(c1, c0, fillw(gd, 0.2));
  return vec4(gc, gA);
}`,
});

/**
 * The ordinary-shape fallback for the sunlit flour haze volume: a soft slanted shaft of warm dust
 * clipped to the apron in soft themes, and crisp dust flecks inside the paned band where light cannot be see-through.
 */
export const apronHaze = defineShape({
  name: 'apron-haze',
  about: 'A soft slanted shaft of sunlit flour dust with drifting grain over the apron.',
  params: {
    span: 1.3, drop: 1.1, bib: 0.48, phase: 0, hw: 1.56, hh: 1.18, cy: -0.02,
    bandW: 0.52, bandC: 0, panes: 3, slant: 0.3, haze: 0.62,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_hw, uv.y * p_hh + p_cy);
  float x = q.x;
  float y = q.y;
  float tDrop = clamp(-y / max(p_drop, 0.001), 0.0, 1.0);

  // ---- cloth silhouette to clip the airborne dust to the apron
  float wS = p_span * (0.62 + 0.38 * smoothstep(0.0, 1.0, tDrop));
  float rS = 0.13 * p_span;
  float pxS = abs(x) - (wS - rS);
  float pyS = abs(y + 0.5 * p_drop) - (0.5 * p_drop - rS);
  float dSkirt = length(max(vec2(pxS, pyS), vec2(0.0))) + min(max(pxS, pyS), 0.0) - rS;
  float wB = 0.44 * p_span;
  float rB = min(0.10 * p_span, 0.35 * max(p_bib, 0.02));
  float pxB = abs(x) - (wB - rB);
  float pyB = abs(y - 0.5 * p_bib) - (0.5 * p_bib - rB);
  float dBib = length(max(vec2(pxB, pyB), vec2(0.0))) + min(max(pxB, pyB), 0.0) - rB;
  float bandY = 0.015 * p_span;
  float dBand = max(abs(x) - 0.72 * p_span, abs(y - bandY) - 0.058 * p_span);
  float loRx = 0.30 * p_span;
  float loRy = 0.40 * p_span;
  float le = length(vec2(x / max(loRx, 0.001), (y - p_bib + 0.03 * p_span) / max(loRy, 0.001)));
  float dLoop = max(abs(le - 1.0) * min(loRx, loRy) - 0.036 * p_span, (p_bib - 0.02 * p_span) - y);
  vec2 rp = vec2(abs(x), y) - vec2(0.60 * p_span, 0.0);
  float tieLen = 0.42 * p_span;
  float tAlong = (rp.x * 0.25 - rp.y) / 1.0307764;
  float tAcross = (rp.x + rp.y * 0.25) / 1.0307764;
  float tieHW = 0.050 * p_span * (1.0 - 0.30 * clamp(tAlong / max(tieLen, 0.001), 0.0, 1.0));
  float dTie = max(abs(tAcross) - tieHW, abs(tAlong - 0.5 * tieLen) - 0.5 * tieLen);
  float dCloth = min(min(dSkirt, dBib), min(min(dBand, dLoop), dTie));

  // ---- the paned window band
  float a = x + p_slant * y;
  float s = a - (p_bandC - p_bandW);
  float panePitch = 2.0 * p_bandW / max(p_panes, 1.0);
  float loc = s / max(panePitch, 0.001);
  loc = loc - floor(loc);
  float dCell = min(loc, 1.0 - loc) * panePitch - 0.060 * panePitch;
  float transY = 0.015 * p_span;
  float dTrans = 0.048 * p_span - abs(y - transY);
  float dOuter = max(-s, s - 2.0 * p_bandW);
  float dLit = max(max(-dCell, dTrans), dOuter);

  if (EDGE < 0.2) {
    float grain = fbm(q * vec2(5.2, 6.4) + vec2(p_phase, 2.1));
    float thr = mix(0.84, 0.44, clamp(p_haze, 0.0, 1.0));
    float cov = step(dLit, 0.0) * step(thr, grain) * fillw(dCloth, 0.14);
    if (cov < 0.002) return vec4(0.0);
    vec3 col = mix(c0, c2, 0.58 + 0.38 * smoothstep(thr, thr + 0.28, grain));
    return vec4(col, cov);
  }
  float dust = 0.50 + 0.50 * fbm(q * vec2(4.2, 3.4) + vec2(p_phase + T * 0.22, -T * 0.11));
  float amount = 1.0 - smoothstep(-0.22 * p_bandW, 0.24 * p_bandW, dLit);
  float clip = 1.0 - smoothstep(-0.02 * p_span, 0.09 * p_span, dCloth);
  float aOut = amount * clip * (0.35 + 0.65 * dust) * (0.18 + 0.42 * clamp(p_haze, 0.0, 1.3));
  if (aOut < 0.002) return vec4(0.0);
  vec3 col = mix(c0, c2, 0.40 + 0.50 * dust);
  col = mix(col, c1, 0.28 * smoothstep(0.55, 0.95, dust));
  return vec4(col, aOut);
}`,
});
