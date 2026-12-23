// Shapes for heal.revive: a descending, widening vertical shaft of soft light and a floor ring that traces itself
// around a fallen ally. Soft themes render a volumetric cathedral sunbeam; flat themes render crisp stylized
// parallel god-ray ribbons that narrow cleanly to zero without grey fade smudges or pixel dither.
import { defineShape } from '../core/define.ts';

export const reviveShaft = defineShape({
  name: 'revive-shaft',
  about:
    'A vertical shaft of soft light that descends from above onto the floor, widens and brightens with rising light ' +
    'curtains, then narrows away cleanly: c0 outer light, c1 pale inner core, c2 subtle rising accent.',
  params: {
    /** How far down the shaft has descended (0 at top, 1 reaching the floor). */
    drop: 1,
    /** Half-width of the shaft in uv units (0..0.6). Animate down to 0 to close cleanly on flat themes. */
    width: 0.36,
    /** Core brightness and intensity of rising internal light bands (0..1). */
    bright: 0.7,
    /** Upward scroll offset for internal light curtains during the slow lift. */
    rise: 0,
    /** Soft floor-contact flare strength at the base of the shaft (0..1). */
    flare: 0.6,
    /** Outer soft halo strength on glowing themes. */
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_width <= 0.002 || p_drop <= 0.002) return vec4(c0, 0.0);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float yTop = 0.88;
  float yBot = mix(0.84, -0.80, clamp(p_drop, 0.0, 1.0));
  float tDown = (1.0 - smoothstep(-0.80, 0.88, uv.y));
  // Subtle cathedral-beam flare: slender high above, gently wider around the body on the floor.
  float halfW = p_width * (0.58 + 0.50 * tDown);

  // Clean vertical column SDF with slightly rounded base touching the floor.
  float dx = abs(uv.x) - halfW;
  float dy = max(yBot - uv.y, uv.y - yTop);
  float d = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0);

  // Subtle upward-scrolling vertical light curtains inside the beam (wrapped for GPU hash precision).
  float scroll = mod(p_rise * 4.5 + PLAY * 13.7, 64.0);
  float ray1 = vnoise(vec2(uv.x * 6.0 + PLAY * 5.3, uv.y * 1.2 - scroll));
  float ray2 = vnoise(vec2(uv.x * 14.0 - PLAY * 3.1, uv.y * 2.0 - scroll * 1.65));
  float streaks = 0.55 + 0.45 * (ray1 * 0.62 + ray2 * 0.38);

  // Edge fades guarantee exact zero brightness before the quad border (zero quad-clipped).
  float topFade = (1.0 - smoothstep(0.16, 0.95, uv.y));
  float botFade = smoothstep(-0.95, -0.76, uv.y);
  float sideFade = 1.0 - smoothstep(0.70, 0.95, abs(uv.x));
  float mask = topFade * botFade * sideFade;

  // ---- Soft themes (neon): genuinely airy, translucent volumetric light shaft so petals & motes shine through it.
  float xNorm = abs(uv.x) / max(halfW, 1e-4);
  float dropMask = smoothstep(yBot - 0.14, yBot + 0.14, uv.y);
  float coreRay = exp(-xNorm * xNorm * mix(4.2, 2.2, p_bright));
  float sideRays = 0.45 * exp(-pow(abs((xNorm - 0.58) * 3.6), 2.0)) * streaks;
  float beam = (coreRay * (0.48 + 0.34 * p_bright) + sideRays * (0.35 + 0.25 * p_bright)) * dropMask * topFade * sideFade;
  float softHalo = p_bloom * 0.26 * halo(max(d, 0.0), 0.28) * mask;
  // Soft elliptical light pool where the shaft meets the floor.
  float baseDist = length((uv - vec2(0.0, yBot + 0.06)) * vec2(1.0 / max(halfW * 1.35, 0.08), 3.4));
  float baseGlow = p_flare * 0.46 * exp(-baseDist * baseDist * 1.7) * botFade * sideFade * smoothstep(0.65, 1.0, p_drop);
  float softA = clamp(beam + softHalo + baseGlow, 0.0, 0.88);

  // ---- Flat themes (toon, pixel): stylized multi-ray god-beam (a bright centre shaft + two flanking light strips
  // with staggered upper tips), never a flat opaque rectangle. Closes cleanly when halfW falls below ~0.75 art pixels.
  float flatCut = step(0.75 * px, halfW) * step(0.03, p_drop);
  float mainW = halfW * (0.42 + 0.16 * p_bright);
  float sideOff = halfW * 0.78;
  float sideW = halfW * (0.14 + 0.08 * p_bright);
  // Gently taper the top of the flanking rays lower than the centre ray for a classic anime/pixel sunbeam silhouette.
  float sideTop = yTop - 0.26 + 0.12 * sin(PLAY * 6.2831 + 1.2);
  float dMain = max(abs(uv.x) - mainW, max(yBot - uv.y, uv.y - yTop));
  float dSide = max(abs(abs(uv.x) - sideOff) - sideW, max((yBot + 0.08) - uv.y, uv.y - sideTop));
  float mainFill = fill(dMain) * flatCut;
  float sideFill = fill(dSide) * step(0.75 * px, sideW) * flatCut;
  // Crisp flat ground-contact ellipse on flat themes once the shaft touches down (reads as floor light, not a bulb).
  float flatBase = fill(length((uv - vec2(0.0, yBot + 0.02)) * vec2(1.0 / max(halfW * 1.25, 0.05), 9.5)) - 1.0) * smoothstep(0.78, 0.98, p_drop) * flatCut;
  float flatA = max(max(mainFill, sideFill), flatBase * 0.9);
  // Inner core highlight stripe inside the centre ray.
  float coreBand = fill(abs(uv.x) - mainW * (0.42 + 0.18 * p_bright)) * mainFill;

  float a = mix(flatA, softA, EDGE);
  float sideCurtain = clamp(smoothstep(0.28, 0.85, xNorm) * 0.72 + 0.25 * (1.0 - ray1), 0.0, 0.88);
  vec3 softCol = mix(mix(c0, c2, sideCurtain), c1, clamp(coreRay * (0.45 + 0.30 * p_bright) + baseGlow * 0.55, 0.0, 0.92));
  float isSide = sideFill * (1.0 - mainFill);
  vec3 flatCol = mix(mix(c0, c2, 0.92 * isSide), c1, clamp(coreBand * (0.72 + 0.24 * p_bright) + flatBase * 0.40, 0.0, 1.0));
  vec3 rgb = mix(flatCol, softCol, EDGE);
  return vec4(rgb, a);
}`,
});

export const traceRing = defineShape({
  name: 'trace-ring',
  about:
    'A floor ring that traces itself around a circle from trace 0 to 1 with a bright leading tip: c0 outer rim, ' +
    'c1 bright core and tip glint. Thin width down to 0 to exit cleanly on flat themes.',
  params: {
    /** Ring radius in uv units (leave room outside for bloom). */
    radius: 0.74,
    /** Ring band width in uv units. */
    width: 0.1,
    /** Fraction of the full circle traced so far, 0..1. */
    trace: 1,
    /** Starting angle in turns, 0..1. */
    start: 0,
    /** Soft outer halo strength on glowing themes. */
    bloom: 0.9,
  },
  glsl: `vec4 shape(vec2 uv) {
  float tr = clamp(p_trace, 0.0, 1.0);
  if (tr <= 0.002 || p_width <= 0.001) return vec4(c0, 0.0);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float a0 = p_start * 6.2831853;
  vec2 q = rot2(-a0) * uv;
  float r = length(q);
  float sweep = tr * 6.2831853;

  // Exact Euclidean distance to the circular arc [0, sweep] of radius p_radius.
  float ang = mod(atan(q.y, q.x), 6.2831853);
  vec2 pStart = vec2(p_radius, 0.0);
  vec2 pEnd = vec2(cos(sweep), sin(sweep)) * p_radius;
  float dArc = tr >= 0.998
    ? abs(r - p_radius)
    : (ang <= sweep ? abs(r - p_radius) : min(length(q - pStart), length(q - pEnd)));

  float halfW = p_width * 0.5;
  float d = dArc - halfW;
  float tipDist = length(q - pEnd);
  float tipActive = (1.0 - smoothstep(0.88, 1.0, tr)) * smoothstep(0.0, 0.08, tr);
  float dTip = tipDist - halfW * 1.45;

  // Soft bloom fades out well before the quad border.
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, r);
  float softFill = max(fill(d), tipActive * fill(dTip));
  float softGlow = EDGE * p_bloom * 0.58 * max(halo(max(d, 0.0), p_width * 1.6 + 0.04), tipActive * 0.9 * halo(max(dTip, 0.0), 0.14)) * edgeFade;

  // On flat themes, cut off cleanly below 0.75 art pixels so thinning rings never turn into stray dots.
  float flatCut = step(0.75 * px, halfW);
  float flatBand = max(stroke(dArc, max(halfW, 0.75 * PIXEL)), tipActive * fill(dTip)) * flatCut;

  float a = mix(flatBand, max(softFill, softGlow), EDGE);
  float hotBand = 1.0 - clamp(dArc / max(halfW, 1e-4), 0.0, 1.0);
  float hotTip = tipActive * (1.0 - smoothstep(0.0, halfW * 2.2 + 0.04, tipDist));
  vec3 base = mix(c0, c1, clamp(hotBand * (0.45 + 0.35 * EDGE) + hotTip * 0.85, 0.0, 1.0));
  // Keep toon ink slim as the ring thins.
  float inkD = d * max(1.0, 0.12 / max(halfW, 1e-4));
  vec3 painted = mix(base, inked(base, inkD), clamp(mix(flatBand, softFill, EDGE) / max(a, 1e-4), 0.0, 1.0));
  return vec4(painted, a);
}`,
});
