// Custom WGSL-portable shapes for ice.wing-frost-crackle:
// a parked swept aluminum aircraft wing with riveted panel seams, flap line, wingtip fairing,
// and creeping feathery rime, plus bold fanned 6-branch hoarfrost crystal plates.
import { defineShape } from '../core/define.ts';

/**
 * A parked swept-tapered aircraft wing panel seen from an elevated three-quarter top-down angle:
 * straight swept leading edge, tapered trailing edge with flap seam and wingtip navigation bezel,
 * riveted aluminum skin, and bold feathery rime creeping back from the leading edge along the seams.
 */
export const aircraftWingFrost = defineShape({
  name: 'aircraft-wing-frost',
  about: 'A parked swept aircraft wing with riveted panel seams, wingtip bezel and creeping feathery rime.',
  thin: '',
  params: {
    reach: 0.72,
    wave: 0,
    tint: 1,
    bloom: 0.55,
  },
  glsl: `float sdWingShape(vec2 q, float halfSpan) {
  // Broad swept wing from root (-halfSpan) to rounded wingtip (+halfSpan).
  float s = clamp((q.x + halfSpan) / max(2.0 * halfSpan, 1e-4), 0.0, 1.0);
  float yLead = mix(0.58, 0.34, s);
  float yTrail = mix(-0.56, -0.18, s);
  float yMid = 0.5 * (yLead + yTrail);
  float halfChord = 0.5 * (yLead - yTrail);

  float tipX = halfSpan - halfChord * 0.82;
  float dMain = max(max(-halfSpan - q.x, q.x - tipX), abs(q.y - yMid) - halfChord);
  float dTip = length(vec2((q.x - tipX) / max(halfChord * 0.92, 0.08), (q.y - yMid) / max(halfChord, 0.08))) - 1.0;
  float dTipMetric = dTip * halfChord;
  float dWing = q.x > tipX ? dTipMetric : min(dMain, dTipMetric);

  // Two subtle trailing-edge flap track fairings integrated cleanly into the trailing edge.
  float f1x = mix(-halfSpan, halfSpan, 0.30);
  float f1y = mix(-0.56, -0.18, 0.30) - 0.015;
  float dFair1 = length(vec2((q.x - f1x) * 1.35, q.y - f1y)) - 0.092;
  float f2x = mix(-halfSpan, halfSpan, 0.62);
  float f2y = mix(-0.56, -0.18, 0.62) - 0.012;
  float dFair2 = length(vec2((q.x - f2x) * 1.35, q.y - f2y)) - 0.082;

  return min(dWing, min(dFair1, dFair2));
}

vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float flatStyle = step(EDGE, 0.2);

  float halfSpan = ASPECT * 0.84;
  float dWing = sdWingShape(q, halfSpan);

  // Normalized wing coordinates: s along span (0 root .. 1 tip), chord from leading edge (0 lead .. 1 trail).
  float s = clamp((q.x + halfSpan) / max(2.0 * halfSpan, 1e-4), 0.0, 1.0);
  float yLead = mix(0.58, 0.34, s);
  float yTrail = mix(-0.56, -0.18, s);
  float chord = clamp((yLead - q.y) / max(yLead - yTrail, 0.08), 0.0, 1.0);

  // Brushed nocturnal aluminum wing skin: c1 (secondary) deep metal shaded lighter toward leading edge.
  float metalShade = (1.0 - smoothstep(0.08, 0.95, chord)) * 0.36;
  vec3 metalRgb = mix(c1, c0, metalShade * 0.42);

  // Panel seams (3 chordwise ribs + 1 spanwise aileron/flap hinge seam) and crisp rivet dots.
  float rib1 = 1.0 - smoothstep(0.012, 0.032, abs(s - 0.28));
  float rib2 = 1.0 - smoothstep(0.012, 0.032, abs(s - 0.56));
  float rib3 = 1.0 - smoothstep(0.012, 0.032, abs(s - 0.80));
  float flapSeam = 1.0 - smoothstep(0.014, 0.032, abs(chord - 0.72));
  float seamMask = max(max(rib1, rib2), max(rib3, flapSeam));
  metalRgb = mix(metalRgb, c1 * 0.62, seamMask * 0.78);

  // Subtle wingtip navigation lens bezel on the rounded tip.
  float navD = length(q - vec2(halfSpan * 0.90, 0.14)) - 0.075;
  float navCov = fillw(navD, 0.35);
  metalRgb = mix(metalRgb, c0, navCov * 0.65);

  float riv = step(0.76, sin(chord * 32.0)) * max(max(rib1, rib2), rib3) + step(0.80, sin(s * 48.0)) * flapSeam;
  metalRgb = mix(metalRgb, c2, clamp(riv, 0.0, 1.0) * 0.38);

  // ---- Bold creeping feathery rime & needle frost spreading back from the leading edge ----
  // Lower-frequency chevron fern crystal veins so feathery plates read crisply even at 96px and pixel art.
  float fA = abs(fract((q.x * 2.5 + q.y * 3.4) + 0.14 * sin(q.x * 6.0)) - 0.5);
  float fB = abs(fract((q.x * 2.5 - q.y * 3.4) + 0.14 * cos(q.y * 6.0)) - 0.5);
  float feather = 1.0 - smoothstep(0.08, 0.28, min(fA, fB));
  float noiseEdge = vnoise(vec2(s * 6.5 + 1.3, chord * 4.5 + 2.7)) * 0.28;

  // Sweeping freezing wave along span s that visibly advances the rime front across the wing skin.
  float waveBand = 0.5 + 0.5 * sin(s * 6.2831853 - p_wave);
  float seamAdvance = seamMask * 0.30
    + (1.0 - smoothstep(0.0, 0.13, abs(s - 0.28))) * 0.14
    + (1.0 - smoothstep(0.0, 0.13, abs(s - 0.56))) * 0.14;
  float frostFront = clamp(p_reach * (0.76 + 0.34 * waveBand) + seamAdvance + noiseEdge - 0.14, 0.08, 1.18);
  float inFrost = 1.0 - smoothstep(frostFront - 0.20, frostFront + 0.02, chord);

  // Crisp leading-edge white rime crust (thickest right at chord = 0).
  float leadCrust = 1.0 - smoothstep(0.0, 0.18 + 0.14 * p_reach, chord);

  // Frost tint shifts cleanly between crisp pale rime (c2) and icy crystalline colour (c0).
  float tMix = clamp(p_tint * 0.62, 0.08, 0.96);
  vec3 frostCol = mix(c2, c0, tMix * (0.42 + 0.58 * (1.0 - leadCrust)));
  float ridgeHi = feather * inFrost * (0.42 + 0.58 * waveBand);
  frostCol = mix(frostCol, c2, clamp(ridgeHi * 0.78 + leadCrust * 0.54, 0.0, 0.94));

  float frostCov = clamp(inFrost * (0.52 + 0.48 * feather) + leadCrust * 0.92, 0.0, 1.0);
  vec3 rgb = mix(metalRgb, frostCol, mix(frostCov, step(0.36, frostCov), flatStyle));

  // Bright crystalline crackle pulse racing along the panel seams.
  float seamSpark = seamMask * inFrost * smoothstep(0.42, 0.98, waveBand);
  rgb = mix(rgb, c2, seamSpark * 0.82);

  float cov = fillw(dWing, 0.50);
  float edgeFade = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.98, abs(uv.y)));
  float frostGlow = EDGE * 0.42 * p_bloom * (0.45 + 0.55 * leadCrust) * halo(max(dWing, 0.0), 0.16) * edgeFade;
  float a = max(cov, frostGlow);
  vec3 outRgb = mix(c0, inked(rgb, dWing), smoothstep(0.0, 0.35, cov));
  return vec4(outRgb, a);
}`,
});

/**
 * A bold fanned 6-branch feathery hoarfrost crystal plate / needle rosette blooming along a wing seam.
 * Uses polar sector folding (6 symmetric needle arms with chevron barbs) — zero loops, 100% WGSL-portable.
 */
export const rimeFeatherFan = defineShape({
  name: 'rime-feather-fan',
  about: 'A six-pointed feathery hoarfrost crystal plate with bold needle arms and chevron barbs.',
  thin: '',
  params: {
    spread: 0.80,
    shimmer: 0.6,
    tint: 1,
    bloom: 0.85,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float flatStyle = step(EDGE, 0.2);

  // Fold into 6 symmetric 60-degree crystal sectors (zero loops!).
  float r = length(q);
  float ang = atan(q.y, q.x);
  float sector = 1.04719755; // PI / 3
  float a = mod(ang + sector * 0.5 + 6.2831853, sector) - sector * 0.5;
  vec2 p = vec2(cos(a), abs(sin(a))) * r;

  float rad = clamp(p_spread, 0.15, 0.82);

  // Bold crystalline needle arm along +x from 0 to rad, tapering cleanly to a sharp tip.
  float armW = mix(0.115, 0.032, clamp(p.x / max(rad, 0.05), 0.0, 1.0)) * mix(1.0, 1.25, flatStyle);
  float dArm = max(max(-p.x, p.x - rad), p.y - armW);

  // Proud feathery chevron barbs fanning outward at 45 degrees along each crystal arm.
  vec2 b1 = rot2(-0.785398) * (p - vec2(rad * 0.34, 0.0));
  float b1Len = rad * 0.42;
  float dBarb1 = max(max(-b1.x, b1.x - b1Len), abs(b1.y) - mix(0.068, 0.022, clamp(b1.x / max(b1Len, 0.04), 0.0, 1.0)));

  vec2 b2 = rot2(-0.785398) * (p - vec2(rad * 0.62, 0.0));
  float b2Len = rad * 0.28;
  float dBarb2 = max(max(-b2.x, b2.x - b2Len), abs(b2.y) - mix(0.052, 0.020, clamp(b2.x / max(b2Len, 0.04), 0.0, 1.0)));

  // Faceted hexagonal crystal core plate at the center.
  float dCore = (p.x * 0.866025 + p.y * 0.5) - rad * 0.30;

  float dCrystal = min(min(dArm, dCore), min(dBarb1, dBarb2));

  float tMix = clamp(p_tint * 0.62, 0.1, 0.96);
  float rNorm = clamp(r / max(rad, 0.05), 0.0, 1.0);
  vec3 outerCol = mix(c1, c0, 0.35 + 0.55 * tMix);
  vec3 rgb = mix(c2, outerCol, smoothstep(0.14, 0.80, rNorm));
  rgb = mix(rgb, c2, clamp(p_shimmer * 0.48 * (1.0 - rNorm * 0.55), 0.0, 0.88));

  float cov = fillw(dCrystal, 0.42);
  float edgeFade = (1.0 - smoothstep(0.80, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.98, abs(uv.y)));
  float glowA = EDGE * 0.56 * p_bloom * (0.45 + 0.55 * p_shimmer) * halo(max(dCrystal, 0.0), 0.20) * edgeFade;
  float outA = max(cov, glowA);
  if (flatStyle > 0.5) {
    // Keep inner feathery needles crisp and bright in toon/pixel without over-inking the delicate barbs.
    rgb = inked(rgb, dCrystal * 1.35);
    outA = cov;
  }
  return vec4(rgb, outA);
}`,
});
