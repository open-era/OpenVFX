// Organic creeping moss & lichen colonies: sprawling multi-colony velvety moss mat (mode 0) and raised dappled lichen cushions (mode 1).
import { defineShape } from '../core/define.ts';

export const creepingMoss = defineShape({
  name: 'creeping-moss',
  about:
    'Sprawling velvety creeping moss colony on a surface (c0 moss body, c1 deep cushion crevices, c2 pale scalloped growth rim). ' +
    'Mode 0 draws the spreading dappled moss mat; mode 1 draws raised irregular moss hummocks and lichen cushions. ' +
    'Animate spread 0..1 to creep outward and wither 0..1 to erode smoothly into shrinking moss islands and fade away.',
  params: {
    /** 0 draws the sprawling velvety moss mat; 1 draws raised irregular moss cushions and lichen patches. */
    mode: 0,
    /** How far the moss colony has crept outward, 0..1. */
    spread: 1,
    /** How far the moss has thinned and eroded into fading islands, 0..1. */
    wither: 0,
    /** Scalloped edge irregularity and puffy mossy lobe roughness, 0.3..1.8. */
    lobes: 1,
    /** Richness and plushness of the moss mat and raised lichen cushions, 0.35..1.75. */
    density: 1,
    /** Per-play seed offset in turns, 0..1. */
    phase: 0,
    /** 1 for flat/stepped themes with no translucent paint; 0 for soft velvety moss. */
    solid: 0,
  },
  glsl: `float mossSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.0001), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float sp = clamp(p_spread, 0.0, 1.0);
  float wi = clamp(p_wither, 0.0, 1.0);
  if (sp <= 0.006 || wi >= 0.992) return vec4(0.0);

  float r = length(uv);
  if (r > 0.97) return vec4(0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float sSeed = fract(PLAY * 11.37 + p_phase * 5.91);
  vec2 nOff = vec2(sSeed * 17.3, fract(sSeed * 4.31) * 21.7);
  float dens = clamp((p_density - 0.35) / 1.4, 0.0, 1.0);
  float lobeK = clamp(p_lobes, 0.3, 1.8);

  // Domain-warped coordinates give asymmetric organic moss sprawl instead of geometric symmetry.
  vec2 warp = vec2(
    vnoise(uv * 2.5 + nOff) - 0.5,
    vnoise(uv * 2.5 - nOff + vec2(5.3, 2.9)) - 0.5
  ) * (0.14 + 0.14 * lobeK);
  vec2 wuv = uv + warp;

  float nBroad = vnoise(wuv * 2.8 + nOff * 0.8);
  float nMed = vnoise(wuv * 6.4 - nOff * 1.2);
  float nFine = vnoise(uv * 13.5 + nOff * 0.6);
  float nVelvet = vnoise(uv * 24.0 - nOff * 0.9);
  float erodeMap = 0.52 * nBroad + 0.34 * nMed + 0.14 * nFine;

  if (p_mode < 0.5) {
    // ---- Mode 0: sprawling velvety multi-colony creeping moss mat.
    // Central founding moss colony.
    float shrink = 1.0 - 0.24 * wi * wi;
    float cRad = (0.35 + 0.09 * dens) * (0.26 + 0.74 * smoothstep(0.0, 0.52, sp)) * shrink;
    vec2 cPos = vec2(hash21(vec2(1.3, sSeed * 9.7)) - 0.5, hash21(vec2(2.7, sSeed * 7.3)) - 0.5) * 0.10;
    float dMat = length(wuv - cPos) - cRad;

    // 7 staggered irregular moss colonies budding progressively outward to form a sprawling organic carpet.
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      float h1 = hash21(vec2(fi * 3.17 + 0.5, sSeed * 13.1));
      float h2 = hash21(vec2(fi * 5.41 + 1.9, sSeed * 8.9));
      float h3 = hash21(vec2(fi * 7.13 + 3.1, sSeed * 15.7));
      float ang = (fi + (h1 - 0.5) * 0.78) * (TURN / 7.0) + p_phase * TURN;
      // Staggered colony emergence: inner colonies bud early, outer satellite colonies appear later.
      float ringTier = mod(fi, 2.0);
      float delay = 0.04 + 0.19 * ringTier + 0.24 * h2;
      float bud = smoothstep(delay, min(0.99, delay + 0.52), sp);
      float targetDist = mix(0.32 + 0.18 * h3, 0.48 + 0.20 * h3, ringTier);
      float dist = targetDist * (0.42 + 0.58 * bud);
      vec2 lPos = vec2(cos(ang), sin(ang)) * dist;
      float lRad = (0.21 + 0.12 * h1 + 0.06 * dens) * bud * shrink;
      // Elliptical squash per colony so lobes look like natural spreading moss patches.
      vec2 rel = wuv - lPos;
      float ca = cos(ang);
      float sa = sin(ang);
      vec2 rotRel = vec2(ca * rel.x + sa * rel.y, (-sa * rel.x + ca * rel.y) * (1.10 + 0.22 * h2));
      float dLobe = length(rotRel) - lRad;
      dMat = mossSmin(dMat, dLobe, 0.12);
    }

    // Scalloped foliose lichen ripples + granular fuzzy bryophyte margin.
    float amp = (0.048 + 0.068 * lobeK) * sp;
    float scallop = (nMed - 0.45) * amp + (nFine - 0.48) * 0.044 * lobeK * sp + (nVelvet - 0.5) * 0.020 * lobeK;
    float d = dMat - scallop;

    // Smooth progressive patchy erosion evenly paced across the full wither 0..1 window.
    float erode = wi * (0.06 + 0.34 * erodeMap) + wi * wi * 0.28 + pow(wi, 4.0) * 0.22;
    d = max(d + erode, r - 0.90);

    if (d > 0.14) return vec4(0.0);

    // Cushion ridge/crevice height map so moss reads as lush pillowy cushions even in flat toon/pixel styles.
    float pillow = clamp(0.42 * nMed + 0.38 * nFine + 0.20 * nVelvet, 0.0, 1.0);
    float rimBand = smoothstep(-0.14, 0.0, d);
    float deepMask = (1.0 - smoothstep(-0.28, -0.05, d)) * (1.0 - smoothstep(0.28, 0.58, pillow));
    float frostTip = smoothstep(0.60, 0.84, pillow) * smoothstep(-0.28, -0.02, d);

    // Three-role velvety moss palette: c1 deep damp crevices (~35%), c0 plush moss body (~40%), c2 pale scalloped rim & ash tips (~25%).
    vec3 col = mix(c0, c1, clamp(0.85 * deepMask + 0.22 * (1.0 - pillow), 0.0, 0.92));
    float rimAmt = clamp(0.76 * rimBand + 0.55 * frostTip, 0.0, 0.94);
    col = mix(col, c2, rimAmt);

    // Crisp solid inked moss in flat themes; velvety soft edge fuzz in soft themes.
    float cov = fillw(d, 0.42);
    float fuzz = (1.0 - S) * EDGE * 0.34 * halo(max(d, 0.0), 0.07) * (0.58 + 0.42 * nFine) * (1.0 - 0.45 * wi);
    float softBody = cov * clamp(0.78 + 0.18 * dens - 0.16 * wi, 0.48, 0.96);
    float a = mix(max(softBody, fuzz), cov, S);
    if (a <= 0.004) return vec4(0.0);
    return vec4(inked(col, d), clamp(a, 0.0, 1.0));
  }

  // ---- Mode 1: raised irregular pillowy moss hummocks and pale scalloped lichen patches across the mat.
  // Use noise-sculpted rounded moss pillows (never geometric stars!) that erode in lockstep with the mat.
  float dBest = 10.0;
  float bestNormR = 0.0;
  float bestRad = 0.01;
  float bestSeed = 0.0;

  for (int j = 0; j < 7; j++) {
    float fj = float(j);
    float h1 = hash21(vec2(fj * 4.13 + 2.1, sSeed * 11.7));
    float h2 = hash21(vec2(fj * 6.71 + 0.9, sSeed * 17.3));
    float h3 = hash21(vec2(fj * 2.89 + 5.3, sSeed * 6.1));

    float isCenter = step(fj, 0.5);
    float ang = (fj - 1.0 + (h1 - 0.5) * 0.65) * (TURN / 6.0) + p_phase * TURN + 0.42;
    float radial = mix((0.28 + 0.36 * h2) * (0.48 + 0.52 * sp), 0.08 * h2, isCenter);
    vec2 pos = vec2(cos(ang), sin(ang)) * radial;

    float birth = mix(0.14 + 0.44 * h2, 0.04, isCenter);
    float grow = smoothstep(birth, min(0.98, birth + 0.40), sp);
    // Match the mat's smooth patchy erosion window so hummocks fade together with the moss carpet.
    float dieStart = mix(0.16 + 0.36 * h3, 0.28, isCenter);
    float die = 1.0 - smoothstep(dieStart, min(0.96, dieStart + 0.48), wi);
    float alive = grow * die;

    float baseRad = (0.095 + 0.06 * h3) * (0.68 + 0.56 * dens) * alive;
    if (baseRad > max(0.014, 0.9 * px)) {
      vec2 rel = wuv - pos;
      // Gentle organic lumpiness from Cartesian noise — irregular spongy moss cushion, no star points.
      float ca = cos(h1 * TURN);
      float sa = sin(h1 * TURN);
      vec2 erel = vec2(ca * rel.x + sa * rel.y, (-sa * rel.x + ca * rel.y) * (1.15 + 0.25 * h2));
      float rLoc = length(erel);
      float lump = (nFine - 0.5) * 0.046 * lobeK + (nMed - 0.5) * 0.034 * lobeK;
      float dHummock = rLoc - baseRad - lump + wi * 0.05 * erodeMap;
      if (dHummock < dBest) {
        dBest = dHummock;
        bestNormR = clamp(rLoc / max(baseRad, 0.001), 0.0, 1.2);
        bestRad = baseRad;
        bestSeed = h1;
      }
    }
  }

  dBest = max(dBest, r - 0.89);
  if (dBest > 0.10) return vec4(0.0);

  float cov = fillw(dBest, 0.28);
  float glowRim = (1.0 - S) * EDGE * 0.28 * halo(max(dBest, 0.0), 0.048);
  float a = mix(max(cov * (0.80 + 0.16 * dens), glowRim), cov, S);
  if (a <= 0.004) return vec4(0.0);

  // Plush cushion shading: c2 tucked shadow collar, c1 mid cushion pile, c0 bright pale lichen crown.
  float grain = 0.55 * nFine + 0.45 * nVelvet;
  float collar = smoothstep(0.62, 1.0, bestNormR);
  float crown = (1.0 - smoothstep(0.15, 0.78, bestNormR)) * (0.65 + 0.35 * grain);
  vec3 col = mix(c1, c2, clamp(0.65 * collar + 0.20 * (1.0 - grain), 0.0, 0.88));
  col = mix(col, c0, clamp(0.75 * crown + 0.25 * bestSeed * grain, 0.0, 0.94));

  // Only ink cushions wide enough so toon never collapses them into black blobs.
  vec3 finalCol = bestRad > 0.072 ? inked(col, dBest) : col;
  return vec4(finalCol, clamp(a, 0.0, 1.0));
}`,
});
