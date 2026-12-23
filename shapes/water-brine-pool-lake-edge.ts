// Shapes for water.brine-pool-lake-edge: a dense abyssal brine lake rim lifted by a slow internal wave,
// its sharp halocline boundary, and the thin shoreline ripples that fan out and flatten into a soft shimmer.
//
// All animation reads U (0..1) with integer cycle counts (never T or SEED), so the loop closes seamlessly.
import { defineShape } from '../core/define.ts';

/** Shared shoreline curve and travelling internal wave parameters read by all three shapes. */
const SHORE = {
  /** Normalized half-length of the shore inside the quad (leaves room at the sides for glow). */
  shore: 0.88,
  /** Quad half-height in world units, used to convert world-unit distances to uv units cleanly. */
  hy: 1.6,
  /** Quad vertical centre in world units (kept at 0 across all three shapes so close/scale stay locked together). */
  cy: 0.0,
  /** How high the slow internal wave lifts the boundary, in world units. */
  lift: 0.36,
  /** Integer wave cycles per loop period. */
  speed: 2,
  /** How strongly ripples flatten into a soft shimmer toward the far end (0..1). */
  shimmer: 0.7,
  /** Per-play phase offset, in turns. */
  phase: 0,
  /** 1 for flat themes (fx.look.solid > 0) with no see-through paint; 0 for soft-light themes. */
  solid: 0,
};

// Shared GLSL: asymmetric deep-sea shoreline contour and passing internal wave lift, matching TS rimYAt exactly.
const SHORE_GLSL = `
struct BrineRim {
  float nx;
  float wy;
  float baseY;
  float swell;
  float farFlat;
  float endTaper;
  float rimY;
};
BrineRim brineRim(vec2 uv) {
  const float TURN = 6.2831853;
  BrineRim b;
  b.nx = uv.x / max(p_shore, 0.1);
  b.wy = p_cy + uv.y * p_hy;
  float nxC = clamp(b.nx, -1.0, 1.0);
  // Gentle asymmetric shore: slightly elevated on the near shore (-x), sloping softly toward the far shimmer end (+x).
  b.baseY = -0.06 - 0.16 * nxC * nxC - 0.09 * nxC + 0.04 * sin(nxC * 3.14159265 + p_phase * TURN);
  float spd = floor(p_speed + 0.5);
  float wPhase = nxC * 2.4 - TURN * spd * U + p_phase * TURN;
  b.swell = pow(0.5 + 0.5 * cos(wPhase), 2.0);
  // The internal wave lifts sharply near/mid shore and flattens smoothly as it nears the far end.
  b.farFlat = 1.0 - 0.58 * p_shimmer * smoothstep(-0.1, 0.92, nxC);
  b.endTaper = (1.0 - smoothstep(0.7, 1.0, abs(b.nx)));
  b.rimY = b.baseY + p_lift * b.swell * b.farFlat * b.endTaper;
  return b;
}`;

export const brinePoolBody = defineShape({
  name: 'brine-pool-body',
  about:
    'Dense brine lake body below the lifted shoreline boundary: c0 deep brine, c1 luminous upper density shelf, ' +
    'c2 mineral salt-crust shelf and stratified internal wave bands.',
  params: {
    ...SHORE,
    /** Depth of the dense brine basin below the shoreline, in world units. */
    depth: 1.02,
  },
  glsl: `${SHORE_GLSL}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  BrineRim b = brineRim(uv);
  float nxC = clamp(b.nx, -1.0, 1.0);
  float arch = max(0.0, 1.0 - nxC * nxC);
  // Deeper toward the near/center brine basin, shelving gently toward the far shore (+x).
  float basinShape = pow(arch, 0.58) * (1.06 - 0.16 * nxC);
  float floorY = b.baseY - p_depth * basinShape;
  float outX = max(abs(b.nx) - 1.0, 0.0);

  // Smooth signed distance to the dense brine basin, in uv units.
  float dVert = max(b.wy - b.rimY, floorY - b.wy) / max(p_hy, 0.05);
  float dSide = outX * p_shore;
  float d = dSide > 0.0 ? length(vec2(max(dVert, 0.0), dSide)) : dVert;

  float body = fillw(d, 0.38);
  float glowOut = (1.0 - S) * EDGE * 0.34 * halo(max(d, 0.0), 0.09);
  float a = max(body, glowOut);

  // Depth fraction inside the dense brine: 0 right under the halocline rim, 1 at the basin floor.
  float thick = max(b.rimY - floorY, 0.04);
  float dep = clamp((b.rimY - b.wy) / thick, 0.0, 1.0);

  // Slow internal density strata undulating through the heavy brine.
  float spd = floor(p_speed + 0.5);
  float undul = 0.09 * sin(nxC * 4.8 - TURN * spd * U + p_phase * TURN);
  float waveBand = 0.5 + 0.5 * cos((dep * 6.5 + undul) * 3.14159265);
  float strata = smoothstep(0.52, 0.85, waveBand) * smoothstep(0.12, 0.3, dep) * (1.0 - smoothstep(0.62, 0.92, dep));

  // Subtle organic liquid density texture on soft themes.
  float tex = (1.0 - S) * fbm(vec2(nxC * 3.2 + p_phase * 5.3, dep * 3.8));

  // Upper luminous shelf right under the lifted boundary (c1) over dense brine body (c0).
  float upper = 1.0 - smoothstep(0.0, 0.36 + 0.2 * b.swell, dep);
  // Lower salt-crust mineral rim & benthic caustic strata (c2).
  float crust = smoothstep(0.64, 0.94, dep) * (0.62 + 0.38 * sin(nxC * 7.5 + p_phase * TURN));
  float accentMix = clamp(crust * 0.78 + strata * 0.62, 0.0, 1.0);

  // Flat themes keep crisp cel-shaded density bands; soft themes blend smoothly.
  float upperS = mix(upper, step(0.46, upper), S * 0.82);
  float accentS = mix(accentMix, step(0.5, accentMix) * 0.9, S * 0.82);

  vec3 col = mix(c0, c1, upperS * (0.68 + 0.32 * b.swell));
  col = mix(col, c2, accentS * (0.68 + 0.22 * (1.0 - S)));
  col *= mix(0.86 + 0.28 * tex, 1.0, S);
  col = mix(col, c1, 0.2 * b.swell * (1.0 - dep));

  return vec4(inked(col, d), a);
}`,
});

export const brineHalocline = defineShape({
  name: 'brine-halocline',
  about:
    'The sharp luminous halocline lip between dense brine and clear seawater: c0 hot lifted crest, c1 rim glow, ' +
    'c2 far-end shimmer sheath.',
  params: {
    ...SHORE,
    /** Half-width of the sharp halocline lip, in uv units. */
    width: 0.032,
  },
  thin: 'width',
  glsl: `${SHORE_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  BrineRim b = brineRim(uv);
  float along = clamp((b.nx + 1.0) * 0.5, 0.0, 1.0);
  // Tuck cleanly inside the tapered basin ends so no hairline whisker sticks past the shoreline tips.
  float endMask = (1.0 - smoothstep(0.70, 0.91, abs(b.nx)));
  float endSolid = step(abs(b.nx), 0.89);

  // Distance to the lifted shoreline boundary, in uv units.
  float d = (b.wy - b.rimY) / max(p_hy, 0.05);

  // Sharp lip near/mid shore, softening into a wider pearlescent shimmer band toward the far end.
  float farStart = 0.72 - 0.38 * p_shimmer;
  float farZone = smoothstep(farStart, 0.94, along);
  float farBroad = 1.0 + 1.55 * p_shimmer * farZone;
  float w = p_width * (0.78 + 0.48 * b.swell) * mix(farBroad, 1.0 + 0.45 * p_shimmer * farZone, S) * mix(1.0, endMask, 0.5);
  float wMin = max(w, 0.85 * PIXEL * S);
  float on = step(mix(1e-4, 0.65 * px, S), w) * mix(endMask, endSolid, S);

  float coreW = max(wMin * 0.46, 0.75 * PIXEL * S);
  float coreA = stroke(d, coreW);
  float bandA = stroke(d, wMin);
  float softHalo = (1.0 - S) * EDGE * (0.72 + 0.35 * b.swell) * halo(abs(d), w * (2.8 + 1.6 * p_shimmer * farZone));

  float a = clamp(max(bandA, softHalo) * on, 0.0, 1.0);
  float farTint = farZone * p_shimmer;
  vec3 edgeCol = mix(c1, c2, clamp(farTint * 0.88 + 0.18, 0.0, 1.0));
  vec3 col = mix(edgeCol, c0, clamp(coreA * (0.9 - 0.35 * farTint + 0.25 * b.swell), 0.0, 1.0));

  float inkD = (abs(d) - wMin) * max(1.0, 0.16 / max(wMin, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

export const brineRippleFan = defineShape({
  name: 'brine-ripple-fan',
  about:
    'Thin ripples fanning outward along the brine shoreline and flattening into a soft shimmer at the far end: ' +
    'c0 inner ripple crests, c1 fanned outer ripples and far shimmer, c2 bright near-rim glints.',
  params: {
    ...SHORE,
    /** Spacing between ripple ridges, in world units. */
    spacing: 0.24,
    /** Maximum outward height of the ripple fan, in world units. */
    spread: 1.15,
    /** Ripple ridge half-width in uv units. */
    width: 0.024,
  },
  thin: 'width',
  glsl: `${SHORE_GLSL}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  BrineRim b = brineRim(uv);

  // Normalized position from near shore (-1 -> 0) to far shimmer end (+1 -> 1).
  float along = clamp((b.nx + 1.0) * 0.5, 0.0, 1.0);
  float dy = b.wy - b.rimY;

  // Fan opens clearly from narrow near-shore origin out into a wide arched fan toward the far shore.
  float flare = 0.18 + 0.82 * pow(along, 0.68);
  float ends = smoothstep(0.02, 0.14, along) * (1.0 - smoothstep(0.74, 0.98, along));
  float fanH = max(p_spread * flare * ends, 0.02);
  float v = dy / fanH;

  // Clean fan envelope above the lifted shoreline boundary, tapering to zero at both shore ends so it never hits the quad border.
  float inFan = smoothstep(-0.01, 0.06, v) * (1.0 - smoothstep(0.76, 1.0, v)) * ends;
  float inFanS = step(0.03, v) * step(v, 0.94) * step(0.07, along) * step(along, 0.93) * step(0.08, ends);

  // Ripples start tight near the near shore and fan wider apart toward the far end.
  float fanScale = mix(0.56, 1.55, along);
  float localSpace = max(p_spacing * fanScale, 0.07);
  float spd = floor(p_speed + 0.5);

  // Gentle fan arch so ripples peel smoothly outward along the shoreline.
  float archShift = 0.62 * along - 0.22 * b.swell;
  float rCoord = dy / localSpace - spd * U - archShift;
  float ridgeFrac = abs(fract(rCoord) - 0.5);
  float ridgeD = (ridgeFrac * localSpace) / max(p_hy, 0.05);

  // Toward the far end, ripples flatten into a soft luminous shimmer; shimmerFade shifts how early it begins.
  float farStart = 0.72 - 0.42 * p_shimmer;
  float farMix = smoothstep(farStart, 0.94, along) * p_shimmer;
  float outFade = 1.0 - smoothstep(0.18, 0.98, v);
  float lineW = p_width * (0.92 + 0.34 * b.swell) * (1.0 - 0.32 * v) * (1.0 - 0.28 * farMix);
  // Pixel & toon themes keep solid, unbroken curves (at least 0.85 art pixels half-width).
  float wSolid = max(lineW * 1.32, 0.85 * PIXEL * S);
  float onLine = step(mix(1e-4, 0.55 * px, S), lineW);

  // Soft-theme thin glowing ripple crests + flattened luminous shimmer sheet at the far end.
  float ridgeSoft = max(stroke(ridgeD, lineW), EDGE * 0.8 * halo(ridgeD, lineW * 3.0));
  float crestSoft = ridgeSoft * inFan * (1.0 - 0.58 * farMix) * (0.55 + 0.45 * outFade);

  // Soft far-end shimmer veil with fine horizontal refracted shimmer bands where ripples flatten out.
  float shimHoriz = 0.5 + 0.5 * sin(v * 18.0 - TURN * spd * U + along * 5.0 + p_phase * TURN);
  float shimBand = 0.45 + 0.35 * sin(along * 12.0 - TURN * spd * U + p_phase * TURN) + 0.2 * shimHoriz;
  float shimEnv = smoothstep(0.0, 0.14, v) * (1.0 - smoothstep(0.42, 0.94, v));
  float shimmerSoft = (1.0 - S) * inFan * farMix * (0.52 + 0.44 * shimBand) * shimEnv;

  // Flat-theme unbroken ripple arcs that thin cleanly toward the outer edge, plus crisp horizontal far-end shimmer bands.
  float ridgeSolid = stroke(ridgeD, wSolid) * inFanS * onLine * step(v, 0.92 - 0.3 * farMix);
  float shimW = max(wSolid * 0.95, 0.85 * PIXEL);
  float barStart = clamp(0.84 - 0.38 * p_shimmer, 0.44, 0.82);
  float barMask = step(barStart, along) * step(along, 0.92) * step(0.22, p_shimmer);
  float bar1 = stroke(abs(v - 0.22) * fanH / max(p_hy, 0.05), shimW) * barMask;
  float bar2 = stroke(abs(v - 0.46) * fanH / max(p_hy, 0.05), shimW * 0.88) * barMask * step(barStart + 0.08, along) * step(0.4, p_shimmer);
  float flatShim = max(bar1, bar2);

  float aSoft = clamp(max(crestSoft, shimmerSoft), 0.0, 1.0);
  float aSolid = clamp(max(ridgeSolid, flatShim), 0.0, 1.0);
  float a = mix(aSoft, aSolid, S);

  // Colour progression: c2 bright near-rim glints -> c0 inner ripples -> c1 fanned outer ripples & far shimmer.
  vec3 col = mix(c0, c1, clamp(v * 0.72 + farMix * 0.7, 0.0, 1.0));
  float nearHot = (1.0 - smoothstep(0.0, 0.34, v)) * (0.45 + 0.55 * b.swell) * (1.0 - 0.6 * farMix);
  col = mix(col, c2, clamp(nearHot * (0.78 - 0.18 * S), 0.0, 1.0));
  if (S > 0.5 && flatShim > 0.5 && ridgeSolid < 0.5) col = c1;

  return vec4(col, a);
}`,
});
