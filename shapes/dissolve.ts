// Dissolve shape: a crisp horizontal burning cut line with broken eroding teeth just above it and nothing below.
import { defineShape } from '../core/define.ts';

/**
 * The rising disintegration front of a dissolving body. Draws a razor-bright rippled cut line (c0 body, c1 white-hot
 * filament) spanning `span` of the quad, with jagged perforated erosion teeth (c2) breaking up strictly above it and
 * empty space below. Shrink `span`, `thick` and `fringe` to 0 to end cleanly without fading alpha.
 */
export const dissolveEdge = defineShape({
  name: 'dissolve-edge',
  about: 'A jagged glowing cut line with broken eroding teeth just above it and empty space below.',
  params: {
    /** Half-width of the cut line inside the quad (-1..1). Keep <= 0.78 so soft glow never hits the quad edge. */
    span: 0.74,
    /** Half-thickness of the bright cut line. Take to 0 at start/end for clean entry and exit. */
    thick: 0.065,
    /** Height of the eroding jagged fringe just above the cut line. */
    fringe: 0.24,
    /** Vertical crackle/waviness along the cut line. */
    jagged: 0.055,
    /** Sweep progress 0..1: scrolls the erosion pattern as the cut line climbs through the body. */
    progress: 0,
    /** Soft glow halo around the cut line on soft-edged themes. */
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_thick < 0.002 || p_span < 0.01) return vec4(0.0);

  float xAbs = abs(uv.x);
  float xNorm = xAbs / max(p_span, 0.001);
  // Keep hash inputs small so GPUs stay crisp.
  float seedX = fract(PLAY * 13.73) * 10.0;
  float seedY = fract(SEED * 7.91) * 10.0;

  // Crisp flat-ish horizontal burn seam with organic crackle, tapering only near the outer tips.
  float tipMask = 1.0 - smoothstep(0.78, 1.0, xNorm);
  vec2 nPos = vec2(uv.x * 6.5 + seedX, p_progress * 5.8 + seedY);
  float ripple = (vnoise(nPos) - 0.5) * 1.3 + (vnoise(nPos * 2.5 + 3.7) - 0.5) * 0.7;
  float yRel = uv.y - ripple * p_jagged * tipMask;

  // Flat-topped, pointed-tip SDF for the glowing cut line (avoids a puffy rounded saucer silhouette).
  float endCap = max(p_span - p_thick, 0.0);
  float dx = max(xAbs - endCap, 0.0);
  float localThick = p_thick * mix(0.22, 1.0, (1.0 - smoothstep(0.72, 1.0, xNorm)));
  float dLine = length(vec2(dx, yRel)) - localThick;

  // Jagged perforated erosion teeth strictly above the cut line (yRel >= 0): multiple broken notches, not one mound.
  float aFringe = 0.0;
  float dFringe = 1.0;
  if (p_fringe > 0.004) {
    float cols = vnoise(vec2(uv.x * 11.5 + seedX, p_progress * 4.2 + seedY));
    float notches = vnoise(vec2(uv.x * 21.0 + seedX * 1.9, p_progress * 6.5 + seedY + 2.3));
    float detail = fbm(vec2(uv.x * 9.0 + seedX, (uv.y + p_progress * 2.8) * 8.0 + seedY));
    // Carve deep gaps between teeth so the fringe reads as crumbling fragments rather than a smooth cap.
    float toothShape = clamp(cols * 0.65 + notches * 0.55 - 0.18, 0.0, 1.0);
    float fHeight = p_fringe * (0.12 + 1.15 * toothShape * (0.55 + 0.75 * detail)) * (1.0 - smoothstep(0.78, 1.0, xNorm));
    float dY = max(-yRel, yRel - fHeight);
    float dX = xAbs - p_span * 0.96;
    dFringe = max(dY, dX);
    aFringe = fillw(dFringe, 0.24) * (1.0 - smoothstep(0.8, 0.94, abs(uv.y)));
  }

  float aLine = fillw(dLine, 0.18);
  // White-hot inner filament along the cut line's centre (vivid across neon, toon and pixel).
  float hot = stroke(yRel, max(localThick * 0.45, 0.008)) * (1.0 - smoothstep(0.65, 1.0, xNorm));

  // Soft directional glow around the cut line (soft themes only; flat themes stay razor-clean with zero fuzz).
  float softEdge = smoothstep(0.08, 0.45, EDGE);
  float quadFade = (1.0 - smoothstep(0.8, 0.96, xAbs)) * (1.0 - smoothstep(0.72, 0.94, abs(uv.y)));
  float aHalo = softEdge * p_bloom * 0.8 * halo(max(dLine, 0.0), p_thick * 3.4 + 0.16) * quadFade;

  // Composite straight alpha: soft halo -> jagged crumbling fringe -> bright cut line.
  vec3 fringeRgb = inked(c2, dFringe);
  vec3 lineCore = mix(c0, c1, clamp(hot * 0.92, 0.0, 1.0));
  vec3 lineRgb = inked(lineCore, dLine - localThick * 0.12);

  vec3 rgb = c0;
  float a = aHalo;

  float nextA = aFringe + a * (1.0 - aFringe);
  rgb = (fringeRgb * aFringe + rgb * a * (1.0 - aFringe)) / max(nextA, 1e-4);
  a = nextA;

  float finalA = aLine + a * (1.0 - aLine);
  rgb = (lineRgb * aLine + rgb * a * (1.0 - aLine)) / max(finalA, 1e-4);
  a = finalA;

  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});
