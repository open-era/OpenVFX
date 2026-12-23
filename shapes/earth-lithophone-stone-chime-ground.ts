// Custom shapes for earth.lithophone-stone-chime-ground:
// - `lithophoneStair`: ascending broad staircase of 3..7 carved flagstone steps (with laid flag seams & chime-bar inlays) that light sequentially from bottom to top.
// - `chimeWaveRing`: perspective elliptical chime ripple & crisp 4-point harmonic glint expanding off each struck flagstone.
// Both are 100% WGSL-portable (fixed loop <= 7, no discard/while, guarded divisions) with generous quad margin.
import { defineShape } from '../core/define.ts';

const LITH_HELPERS = `
float lithRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float lithTrapezoid(vec2 p, float botHalfW, float topHalfW, float halfH, float r) {
  float t = clamp((p.y + halfH) / max(2.0 * halfH, 1e-4), 0.0, 1.0);
  float w = mix(botHalfW, topHalfW, t);
  return lithRoundBox(p, vec2(w, halfH), r);
}
`;

export const lithophoneStair = defineShape({
  name: 'lithophone-stair',
  about:
    'Broad ascending flight of 3 to 7 flat beveled lithophone flagstones with carved mortar seams and chime inlays lighting one by one from the bottom step upward: c0 lit chime glow, c1 carved stone slab body, c2 chime inlay & highlight.',
  params: {
    /** Number of stair flagstones (3..7). */
    flagCount: 5,
    /** Continuous cascade cursor from -0.4 (before bottom step) up to flagCount + 0.8. */
    cursor: 2.0,
    /** Hold/fade persistence per step in step-units (0.55..2.3). */
    fadeSpan: 1.25,
    /** Normalized vertical spacing multiplier (0.55..1.45). */
    stepSpacing: 1.0,
    /** 0..1 clean geometric close/retract at end of cascade so flat/pixel themes end spotless. */
    close: 0,
  },
  glsl: `${LITH_HELPERS}
vec4 shape(vec2 uv) {
  float cl = clamp(p_close, 0.0, 1.0);
  float scale = max(1.0 - pow(cl, 1.35), 0.001);
  if (cl >= 0.94 || (EDGE < 0.2 && scale < 0.26)) return vec4(c0, 0.0);

  vec2 p = uv / scale;
  if (abs(p.x) > 0.85 || abs(p.y) > 0.85) return vec4(c0, 0.0);

  float count = clamp(floor(p_flagCount + 0.5), 3.0, 7.0);
  float cur = p_cursor;
  float span = clamp(p_fadeSpan, 0.45, 2.5);
  float sp = clamp(p_stepSpacing, 0.55, 1.45);

  // Total vertical stack fits cleanly inside [-0.67, +0.67] regardless of flagCount or stepSpacing.
  float totalH = min(1.28, 0.68 + 0.46 * sp);
  float stepDy = totalH / max(count, 1.0);
  float yBase = -totalH * 0.5 + stepDy * 0.5;
  float treadHalfH = min(stepDy * 0.39, 0.14);
  float riserH = min(stepDy * 0.17, 0.052);

  float minD = 1.0;
  float bestBodyA = 0.0;
  float bestGlow = 0.0;
  vec3 bestCol = c1;
  float bestInkD = 1.0;

  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < count - 0.5) {
      float frac = fi / max(count - 1.0, 1.0);
      // Perspective width narrows gracefully up the broad stone stair from 0.72 at bottom to 0.42 at top landing.
      float halfW = mix(0.72, 0.42, frac);
      float topHalfW = halfW * 0.92;
      float cy = yBase + fi * stepDy;

      // Activation wave: step lights swiftly as cursor reaches fi, holds briefly, then dims smoothly over fadeSpan!
      float age = cur - fi;
      float rise = smoothstep(-0.22, 0.16, age);
      float holdFade = 1.0 - smoothstep(0.32 * span, 1.45 * span, age);
      float lit = clamp(rise * holdFade, 0.0, 1.0);
      float strike = exp(-pow(abs((age - 0.14) / 0.30), 2.0)) * step(-0.25, age);

      // Subtle resonant upward float when struck.
      float lift = 0.018 * strike;
      vec2 lp = p - vec2(0.0, cy + lift);

      float dTread = lithTrapezoid(lp, halfW, topHalfW, treadHalfH, min(treadHalfH * 0.36, 0.032));
      float dRiser = lithRoundBox(lp - vec2(0.0, -treadHalfH - riserH * 0.42), vec2(halfW * 0.99, riserH * 0.68), 0.014);
      float dSlab = min(dTread, dRiser);

      minD = min(minD, dSlab);
      float glowTerm = lit * halo(max(dTread, 0.0), 0.13) * (0.42 + 0.58 * strike);
      bestGlow = max(bestGlow, glowTerm);

      float treadA = fillw(dTread, 0.40);
      float riserA = fillw(dRiser, 0.40);
      float slabA = max(treadA, riserA);
      if (slabA > bestBodyA * 0.5 && slabA > 0.01) {
        // Carved stone mineral grain + staggered courtyard flagstone vertical mortar joints!
        float grain = 0.5 + 0.5 * sin(lp.x * 26.0 + fi * 2.1) * cos(lp.y * 34.0 - fi * 1.7);
        float bevel = smoothstep(-treadHalfH, treadHalfH, lp.y);
        float jointOff = mod(fi, 2.0) < 0.5 ? 0.34 : 0.24;
        float joint = stroke(abs(abs(lp.x) - halfW * jointOff), max(0.012, PIXEL * 0.42)) * treadA;

        // Engraved chime-bar inlay groove in the center of each flagstone.
        float dInlay = lithRoundBox(lp, vec2(halfW * 0.56, treadHalfH * 0.34), 0.012);
        float inlayMask = fillw(dInlay, 0.36);
        float rimBand = smoothstep(-treadHalfH * 0.48, -0.006, dTread) * treadA;

        // High-contrast carved stone (c1) vs luminous struck chime glow (c0) and bright chime inlay (c2)!
        vec3 stoneFace = mix(c1 * 0.44, c1 * 0.68, 0.40 + 0.36 * grain + 0.24 * bevel);
        stoneFace = mix(stoneFace, c1 * 0.26, joint * 0.65);
        vec3 riserCol = mix(c1 * 0.30, c0 * 0.56, lit * 0.70);
        vec3 litFace = mix(stoneFace, c0, clamp(0.10 + 0.90 * lit, 0.0, 1.0));
        litFace = mix(litFace, c2, clamp(inlayMask * (0.48 + 0.50 * lit) + rimBand * (0.34 + 0.48 * strike) + joint * lit * 0.45, 0.0, 1.0));

        vec3 slabCol = mix(riserCol, litFace, treadA);
        bestCol = mix(bestCol, slabCol, slabA);
        bestBodyA = max(bestBodyA, slabA);
        bestInkD = min(bestInkD, dSlab);
      }
    }
  }

  float edgeMask = (1.0 - smoothstep(0.66, 0.85, max(abs(p.x), abs(p.y))));
  float glowA = EDGE * bestGlow * 0.78 * edgeMask * (1.0 - cl);
  float a = max(bestBodyA, glowA);
  if (a < 0.002) return vec4(c0, 0.0);

  vec3 outCol = mix(mix(c0, c2, 0.45), inked(bestCol, bestInkD), bestBodyA);
  return vec4(outCol, a);
}`,
});

export const chimeWaveRing = defineShape({
  name: 'chime-wave-ring',
  about:
    'Perspective elliptical acoustic chime ripple and crisp 4-point musical glint expanding off a struck stone flag: c0 chime ring accent, c1 inner glow core, c2 outer harmonic rim.',
  params: {
    /** 0..1 expansion progress of the chime ripple off the struck flagstone. */
    progress: 0.35,
    /** 0..1 clean geometric close. */
    close: 0,
  },
  glsl: `${LITH_HELPERS}
vec4 shape(vec2 uv) {
  float cl = clamp(p_close, 0.0, 1.0);
  float prog = clamp(p_progress, 0.0, 1.0);
  float scale = max(1.0 - cl * cl, 0.001);
  if (cl >= 0.92 || prog <= 0.01 || prog >= 0.98) return vec4(c0, 0.0);

  vec2 p = uv / scale;
  vec2 pe = vec2(p.x, p.y * 2.15);
  float re = length(pe);
  if (re > 0.84) return vec4(c0, 0.0);

  float ringR = mix(0.14, 0.70, prog);
  float ringW = max(mix(0.068, 0.024, prog), PIXEL * 0.58);
  float fadeOut = 1.0 - smoothstep(0.55, 0.96, prog);
  if (EDGE < 0.2 && fadeOut < 0.28) return vec4(c0, 0.0);

  float dRing = abs(re - ringR) - ringW * (0.45 + 0.55 * fadeOut);

  float starScale = (1.0 - smoothstep(0.15, 0.88, prog)) * 0.36;
  vec2 ps = p - vec2(0.0, 0.08 * prog);
  float dStarH = lithRoundBox(ps, vec2(starScale * 1.15, max(0.020, starScale * 0.15)), 0.012);
  float dStarV = lithRoundBox(ps, vec2(max(0.020, starScale * 0.15), starScale * 1.40), 0.012);
  float dStar = starScale > 0.03 ? min(dStarH, dStarV) : 1.0;

  float dAll = min(dRing, dStar);
  if (dAll > 0.16) return vec4(c0, 0.0);

  float ringA = fillw(dRing, 0.38) * (EDGE < 0.2 ? 1.0 : fadeOut);
  float starA = fillw(dStar, 0.38) * (EDGE < 0.2 ? step(0.18, fadeOut) : fadeOut);
  float bodyA = max(ringA, starA);

  float edgeMask = (1.0 - smoothstep(0.56, 0.84, re));
  float glowA = EDGE * 0.58 * fadeOut * halo(max(dAll, 0.0), 0.14) * edgeMask * (1.0 - cl);
  float a = max(bodyA, glowA);
  if (a < 0.002) return vec4(c0, 0.0);

  vec3 col = mix(c0, c2, smoothstep(0.15, 0.70, prog));
  col = mix(col, c1, starA * 0.88);
  vec3 outCol = mix(mix(c0, c1, 0.5), inked(col, dAll * 1.55), bodyA);
  return vec4(outCol, a);
}`,
});
