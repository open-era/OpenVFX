// Custom shape for death.cloak-ribbons-dissolve: a draped, pleated cloak veil whose ragged luminous hem
// dissolves upward from feet to crown as vertical ribbons peel free.
import { defineShape } from '../core/define.ts';

/**
 * Draped cloak cloth silhouette with vertical ribbon pleats that erodes and dissolves upward from the bottom hem
 * (`p_dissolve`: 0 intact down to the hem, 1 fully dissolved past the collar). Along the rising notched dissolve
 * frontier, a bright accent edge (`c2`) glows against the upper cloak folds (`c0`) and shadowed pleats (`c1`).
 */
export const cloakDissolveVeil = defineShape({
  name: 'cloak-dissolve-veil',
  about: 'A draped pleated cloak veil whose ragged luminous hem erodes and dissolves upward from bottom to top.',
  params: {
    /** Upward dissolve progress 0..1: 0 hangs full-length, 1 has dissolved cleanly past the crown. */
    dissolve: 0,
    /** Number of vertical draped ribbon pleats across the cloak. */
    pleats: 6,
    /** Billowing sway and curl of the cloak folds as they dissolve. */
    curl: 1,
    /** Thickness/shrink multiplier 0..1 for clean zero-ghost exits in flat themes. */
    thin: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float dis = clamp(p_dissolve, 0.0, 1.0);
  float th = clamp(p_thin, 0.0, 1.0);
  if (dis >= 0.985 || th <= 0.002) return vec4(0.0);

  float cl = clamp(p_curl, 0.2, 2.2);
  float pl = clamp(p_pleats, 2.0, 10.0);
  float seedX = fract(PLAY * 17.31) * 8.0;
  float seedY = fract(SEED * 11.47) * 8.0;

  // Subtle horizontal cloth billow that increases as the cloak unravels upward.
  float sway = sin(uv.y * (3.2 + 1.4 * cl) - dis * 4.2 + seedX) * 0.065 * cl * (0.35 + 0.65 * dis);
  vec2 p = vec2(uv.x - sway, uv.y);

  // Vertical coordinate t: 0 at crown/collar (topY), 1 at lowest hem (botBase).
  float topY = 0.82;
  float botBase = -0.82;
  float yNorm = clamp((topY - p.y) / (topY - botBase), 0.0, 1.0);

  // Draped cloak silhouette: curved shoulders tapering to a clear cloak collar notch, billowing wide toward a ragged hem.
  float halfSpan = (0.19 + 0.62 * pow(max(yNorm, 0.0), 0.62)) * (0.45 + 0.55 * th);
  float xFrac = abs(p.x) / max(halfSpan, 0.08);
  // Pronounced curved cloak neckline + draped shoulder curve so frame 1 reads immediately as a draped cloak, not a trapezoid.
  float collarDip = 0.16 * exp(-p.x * p.x * 22.0);
  float shoulderSlope = topY - collarDip - 0.24 * pow(max(xFrac, 0.0), 1.5);

  // Rising ragged dissolve frontier climbing from botBase (-0.82) to topY + 0.10 (+0.92).
  float sweepY = mix(botBase - 0.02, topY + 0.08, dis);
  // Deep ribbon-like vertical splits + organic fraying teeth right from frame 1 so the hem reads as tattered cloak strips.
  float pleatWave = sin(p.x * (pl * 3.14159) + seedX * 0.35);
  float erosion = (vnoise(vec2(p.x * 9.5 + seedX, dis * 5.4 + seedY)) - 0.5) * 0.26
                + (vnoise(vec2(p.x * 19.0 + seedX, p.y * 4.2 + dis * 6.5)) - 0.5) * 0.13;
  float stripSplit = max(0.0, pleatWave) * (0.14 + 0.18 * dis);
  float notch = stripSplit + erosion * (0.65 + 0.60 * dis);
  // Outer cloak edges unravel ahead of the centre mantle.
  float outerLead = 0.18 * pow(max(xFrac, 0.0), 1.35) * (0.45 + 0.55 * dis);
  float cutY = sweepY + notch + outerLead;

  // Signed distance to the remaining intact upper cloak cloth.
  float dx = abs(p.x) - halfSpan;
  float dyTop = p.y - shoulderSlope;
  float dyBot = cutY - p.y;
  float dy = max(dyTop, dyBot);
  float dCloth = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0);

  // Keep inside quad margins so bloom never clips into flat box edges.
  float quadSafe = (1.0 - smoothstep(0.84, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.96, abs(uv.y)));

  // Soft-theme vs flat-theme coverage: flat themes stay crisp and solid with zero translucent smear.
  float soft = step(0.2, EDGE);
  float bodyA = fillw(dCloth, 0.24);
  float seamDist = abs(p.y - cutY);
  float seamMask = smoothstep(halfSpan + 0.06, halfSpan - 0.04, abs(p.x)) * step(p.y, shoulderSlope + 0.04);
  float glowA = soft * EDGE * 0.46 * halo(max(dCloth, 0.0), 0.13)
              + soft * EDGE * 0.48 * exp(-seamDist * 11.0) * seamMask * (1.0 - smoothstep(0.78, 0.96, dis));
  float a = clamp(max(bodyA, glowA), 0.0, 1.0) * quadSafe;

  // Drapery shading: deep vertical ribbon pleats (c1), luminous upper folds (c0), glowing rising dissolve rim (c2).
  float fold = 0.5 + 0.5 * sin(p.x * (pl * 3.14159) + p.y * 1.1 + seedX * 0.35);
  float rimBand = (1.0 - smoothstep(0.01, 0.24, max(p.y - cutY, 0.0)));
  vec3 col = mix(c1, c0, clamp(0.26 + 0.64 * fold * (1.0 - 0.3 * yNorm), 0.0, 1.0));
  col = mix(col, c2, clamp(rimBand * 0.92, 0.0, 1.0));

  // Crisp ink outline in toon/flat themes.
  float inkD = dCloth * max(1.0, 0.10 / max(halfSpan * 0.55, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
