// Rising cylinder of thin vertical light pillars and a fading column trail left behind a climbing ring.
// Coloured purely from c0 (gold/main), c1 (core highlight) and c2 (secondary/accent).
import { defineShape } from '../core/define.ts';

export const levelColumn = defineShape({
  name: 'level-column',
  about:
    'Tapering vertical pillars of light rising from a circular edge up to `climb`, then sweeping upward and fading away. ' +
    'c0 is the main colour, c1 the hot highlight at the leading edge, and c2 the deeper edge shade.',
  params: {
    /** Normalized climb progress from bottom (0) to top (1). */
    climb: 1,
    /** Normalized remaining visibility after the climb finishes (1 full, 0 gone). Sweeps shafts upward and thins them to 0. */
    fade: 1,
    /** Number of vertical pillars around the column perimeter (3..8). */
    pillars: 6,
    /** Half-width of the column in uv units (leaves room for glow). */
    width: 0.72,
    /** Constant per-play angular offset, 0..1. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_fade <= 0.01 || p_climb <= 0.01) return vec4(0.0);
  // PIXEL uses screen derivatives, so compute the shared width before any per-fragment clipping or looping.
  float minPixelW = 0.58 * PIXEL * smoothstep(0.08, 0.3, p_fade);
  // Vertical coordinate h in 0..1 from bottom (uv.y = -0.92) to top (uv.y = 0.92).
  float h = (uv.y + 0.92) / 1.84;
  // As p_fade drops from 1 -> 0, lift the bottom edge up so the light column sweeps upward into the burst.
  float lift = (1.0 - p_fade) * 0.72;
  if (h < lift - 0.05 || h > p_climb + 0.06) return vec4(0.0);

  float bottomClip = smoothstep(lift - 0.02, lift + 0.1, h);
  float topClip = 1.0 - smoothstep(p_climb - 0.08, p_climb + 0.02, h);
  float frontBoost = exp(-pow(max(0.0, p_climb - h) * 3.8, 2.0));
  float bodyMask = bottomClip * topClip;
  if (bodyMask <= 0.002) return vec4(0.0);

  float count = clamp(floor(p_pillars + 0.5), 3.0, 8.0);
  float flatMode = 1.0 - clamp(EDGE * 2.0, 0.0, 1.0);
  // On flat themes, thin the shafts cleanly to 0 as p_fade drops so nothing turns into a grey box or checker.
  float baseW = (0.044 + 0.014 * flatMode) * mix(1.0, p_fade, flatMode);
  if (baseW < 0.004) return vec4(0.0);

  float minD = 10.0;
  float minD0 = 10.0;
  float minD2 = 10.0;
  float glow0 = 0.0;
  float glow2 = 0.0;
  for (int i = 0; i < 8; i += 1) {
    float on = step(float(i) + 0.5, count);
    float ang = (float(i) / count + p_phase + PLAY * 0.35) * 6.2831853 + 0.28;
    // Project around the circular floor ring so shafts bunch organically at the sides like a 3D cylinder.
    float px = cos(ang) * p_width;
    float stagger = 0.74 + 0.26 * sin(float(i) * 2.3 + PLAY * 6.2831853);
    float tip = p_climb * stagger;
    float shaftH = clamp((h - lift) / max(tip - lift, 0.06), 0.0, 1.2);
    // Pointed upward lance: fuller near the rising base, tapering gracefully to a sharp tip.
    // On pixel themes keep shafts at least half an art pixel wide while visible so rays stay unbroken up to the hoop.
    float taper = clamp(1.0 - shaftH * 0.72, 0.14, 1.0) * smoothstep(-0.02, 0.14, shaftH);
    float w = max(baseW * taper * (0.82 + 0.32 * frontBoost), minPixelW);
    float dY = max(lift - h, h - tip);
    float dX = abs(uv.x - px) - w;
    float dShaft = max(dX, dY * 0.9);
    float dActive = mix(10.0, dShaft, on);
    minD = min(minD, dActive);
    float isSec = mod(float(i), 2.0);
    minD0 = min(minD0, mix(dActive, 10.0, isSec));
    minD2 = min(minD2, mix(10.0, dActive, isSec));
    float softX = exp(-pow(abs((uv.x - px) / max(w * 2.5, 0.02)), 2.0));
    float softY = smoothstep(lift - 0.01, lift + 0.1, h) * (1.0 - smoothstep(tip - 0.14, tip + 0.02, h));
    float g = softX * softY * (0.55 + 0.35 * abs(sin(ang))) * on;
    glow0 += g * (1.0 - isSec);
    glow2 += g * isSec;
  }

  // Soft cylindrical light veil on glowing themes only (flat themes draw pure crisp tapering shafts).
  float cylX = abs(uv.x) / max(p_width, 0.05);
  float veil = EDGE * 0.42 * (1.0 - smoothstep(0.12, 1.12, cylX)) * bodyMask * (0.55 + 0.45 * frontBoost);

  float sharpA = fill(minD) * bodyMask;
  float glowSum = glow0 + glow2;
  float softA = EDGE * clamp(glowSum * 0.68 + veil, 0.0, 0.95);
  float alpha = mix(max(sharpA, softA) * p_fade, sharpA, flatMode);
  if (alpha <= 0.003) return vec4(0.0);

  // Even pillars draw in c0, odd pillars in c2; the soft cylindrical veil stays mostly c0 with c2 near the base.
  float sharpSec = step(minD2, minD0);
  float softSec = (glow2 + veil * 0.35 * smoothstep(0.0, 0.75, 1.0 - h)) / max(glowSum + veil * 0.65, 1e-4);
  float secMix = mix(softSec, sharpSec, clamp(sharpA + flatMode, 0.0, 1.0));
  vec3 col = mix(c0, c2, secMix);
  col = mix(col, c1, clamp(frontBoost * 0.45, 0.0, 1.0));
  vec3 outRgb = mix(col, inked(col, minD), sharpA * flatMode * 0.45);
  return vec4(outRgb, alpha);
}`,
});
