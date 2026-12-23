// Shapes for text.game-over: the dimming screen veil and the defeat baseline/pulse behind the letters.
import { defineShape } from '../core/define.ts';

/**
 * Full-screen dimming veil with a vignette and a subtle horizontal band behind the title.
 * In the theme's own colours (p_recol 0) it dims in c0 (`dark`) with a faint mood tint toward c1 at the outer edges.
 * A custom palette runs from an accent band at the title into secondary shadows at the edges.
 */
export const gameOverVeil = defineShape({
  name: 'game-over-veil',
  about: 'A full-screen dimming veil with a dark vignette and subtle horizontal band behind a defeat title.',
  params: { vig: 0.44, band: 0.16, recol: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float r = length(q * vec2(0.72, 1.0));
  float vignette = smoothstep(0.26, 1.48, r);
  float stripe = exp(-5.29 * q.y * q.y);
  float cover = clamp(mix(1.0 - p_vig, 1.0, vignette) + stripe * p_band, 0.0, 1.0);
  vec3 shadow = mix(c0, c1 * 0.20, vignette * 0.32);
  vec3 tinted = mix(c0, c2, stripe * (1.0 - vignette)) * (0.64 - 0.16 * vignette);
  return vec4(mix(shadow, tinted, p_recol), cover);
}`,
});

/**
 * The defeat baseline and slow travelling pulse behind the falling letters.
 * - Soft themes (EDGE > 0.2): a crisp tapered baseline rule under the letters that bows subtly as the word sags,
 *   plus a sleek horizontal defeat glow and a slow sweeping pulse wave across the word once all letters have landed.
 * - Flat themes (toon, pixel): a clean solid underscore bar with a bright travelling pulse segment and no soft
 *   translucent halo, so flat themes never show a grey smudge or dithered checkerboard.
 * Everything stays strictly inside |uv| < 0.92 so the quad boundary is never clipped.
 */
export const defeatPulse = defineShape({
  name: 'defeat-pulse',
  about: 'A horizontal baseline rule and slow travelling defeat pulse behind a game-over title.',
  params: { reveal: 1, pulse: 0, sweep: 0, barY: -0.45, barH: 0.05, shrink: 1, hot: 0.7, bow: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float halfW = 0.86 * p_reveal * p_shrink;
  float bh = max(p_barH * p_shrink, PIXEL * 0.85) * step(0.01, p_shrink) * step(0.01, p_reveal);
  // Horizontal baseline bar expanding from left (-0.86) to right as letters land, bowing gently in the middle when sagged.
  float leftX = -0.86 * p_shrink;
  float rightX = leftX + 2.0 * halfW;
  float midX = 0.5 * (leftX + rightX);
  float spanX = max(0.0001, 0.5 * (rightX - leftX));
  float xNorm = clamp(uv.x / 0.86, -1.0, 1.0);
  float arch = p_bow * (1.0 - xNorm * xNorm);
  float localY = p_barY - arch;
  float endT = clamp((1.0 - abs(uv.x - midX) / spanX) * 5.0, 0.0, 1.0);
  float localH = bh * (0.45 + 0.55 * endT);
  vec2 bq = vec2(abs(uv.x - midX) - spanX, abs(uv.y - localY) - localH);
  float barD = length(max(bq, vec2(0.0))) + min(max(bq.x, bq.y), 0.0);
  float barA = fillw(barD, max(bh * 2.0, 0.04)) * step(0.005, bh);

  // Slow travelling highlight wave sweeping left-to-right across the bar and word.
  float wavePos = mix(-0.92, 0.92, p_sweep);
  float waveDist = abs(uv.x - wavePos);
  float wave = exp(-waveDist * waveDist * 8.5) * p_pulse;

  // Sleek soft-theme atmospheric defeat halo behind the word; zero on flat/pixel themes so no ghost or dither appears.
  float soft = smoothstep(0.15, 0.45, EDGE);
  float edgeMask = (1.0 - smoothstep(0.70, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.60, 0.96, abs(uv.y)));
  float gy = uv.y + arch * 0.6;
  float coreField = exp(-(uv.x * uv.x * 1.55 + gy * gy * 4.8));
  float glowA = soft * edgeMask * coreField * (0.30 + 0.30 * p_pulse + 0.36 * wave) * p_reveal * p_shrink;

  // Bar colour blends c0 (bad) with c1 (accent) and c2 (secondary) so all three colour roles read clearly,
  // and flares toward c1 (accent) as the slow defeat pulse sweeps across it.
  vec3 barBase = mix(c2, mix(c0, c1, 0.62), 0.38 + 0.62 * endT);
  vec3 barCol = mix(barBase, c1, clamp(wave * p_hot, 0.0, 1.0));
  vec3 glowCol = mix(c2, c1, 0.68);
  glowCol = mix(glowCol, c1, clamp(wave * 0.75 * p_hot, 0.0, 0.90));

  float a = max(barA, glowA);
  vec3 col = mix(glowCol, barCol, clamp(barA / max(a, 0.001), 0.0, 1.0));
  return vec4(col, a);
}`,
});
