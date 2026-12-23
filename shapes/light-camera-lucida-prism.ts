// Camera Lucida Prism shapes: a sloped optical glass wedge, its chromatic lower rim split fringe,
// and the refracted light pool cast on the drawing sheet below.
//
// Every animated term reads U (layer time 0..1) with whole-number passes per period and a constant
// per-play phase, so sustained loops close seamlessly with no jump.
import { defineShape } from '../core/define.ts';

/**
 * A clear optical glass wedge seen in profile: sloped entrance face on the upper left, crisp upper
 * back facet, right exit face, and flat lower viewing rim. Shows an internal bent light path inside
 * the glass, a sweeping daylight sheen, and crisp bevel highlights across soft and flat themes.
 */
export const cameraLucidaWedge = defineShape({
  name: 'camera-lucida-wedge',
  about:
    'A sloped optical glass wedge: c0 main glass face and bevels, c1 bright specular rim and internal ray, ' +
    'c2 deeper lower refraction facet. Tilts toward the drawing board with tilt.',
  params: {
    /** Sweeps of the daylight reflection band per period (rounded to a whole number; 0 is steady). */
    sweep: 1,
    /** Constant per-play phase offset 0..1. */
    phase: 0,
    /** Bevel thickness multiplier (pass fx.look.chunk so flat themes keep crisp lines). */
    edge: 1,
    /** 1 for flat/opaque themes (fx.look.solid > 0), 0 for soft translucent glass. */
    solid: 0,
    /** Reveal/close scale 0..1: shrinks and thins bevels cleanly to nothing on close. */
    open: 1,
  },
  thin: 'open',
  glsl: `
float clSegDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float clCross2(vec2 a, vec2 b) {
  return a.x * b.y - a.y * b.x;
}
vec4 clOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.001) return vec4(0.0);

  vec2 q = uv;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Convex camera-lucida glass wedge vertices in CCW order:
  // v0: bottom-left front rim corner, v1: bottom-right rim corner,
  // v2: upper-right exit shoulder, v3: top sloped apex.
  float sc = mix(0.22, 1.0, open);
  vec2 v0 = vec2(-0.68, -0.26) * sc;
  vec2 v1 = vec2(0.68, -0.26) * sc;
  vec2 v2 = vec2(0.50, 0.28) * sc;
  vec2 v3 = vec2(-0.18, 0.60) * sc;

  float d0 = clSegDist(q, v0, v1); // lower viewing rim
  float d1 = clSegDist(q, v1, v2); // right exit face
  float d2 = clSegDist(q, v2, v3); // upper back roof facet
  float d3 = clSegDist(q, v3, v0); // long sloped window entrance face
  float dEdge = min(min(d0, d1), min(d2, d3));

  float s0 = clCross2(v1 - v0, q - v0);
  float s1 = clCross2(v2 - v1, q - v1);
  float s2 = clCross2(v3 - v2, q - v2);
  float s3 = clCross2(v0 - v3, q - v3);
  float inside = (s0 >= 0.0 && s1 >= 0.0 && s2 >= 0.0 && s3 >= 0.0) ? -1.0 : 1.0;
  float d = inside * dEdge;

  float body = fill(d);
  float insideMask = mix(1.0 - smoothstep(-0.01, 0.005, d), body, S);

  // Internal optical facet crease from top apex v3 to lower mid-right, splitting upper and lower panes.
  vec2 creaseEnd = vec2(0.14, -0.26) * sc;
  float dCrease = clSegDist(q, v3, creaseEnd);
  float sideSplit = smoothstep(-0.07, 0.07, clCross2(creaseEnd - v3, q - v3));

  // Internal refracted ray bending inside the glass from entrance hit to right exit face.
  vec2 hitPt = vec2(-0.38, 0.16) * sc;
  vec2 exitPt = vec2(0.58, 0.01) * sc;
  float dIntRay = clSegDist(q, hitPt, exitPt);
  float rayW = max(0.042 * open, max(0.8 * px, 0.9 * PIXEL * S));
  float intRay = max(stroke(dIntRay, rayW), (1.0 - S) * EDGE * 0.7 * halo(dIntRay, rayW * 2.2)) * insideMask;

  // Daylight reflection sweep crossing the sloped glass face a whole number of times per cycle.
  float passes = floor(p_sweep + 0.5);
  float along = dot(q, vec2(0.76, 0.65));
  float sweepPos = mix(-0.92, 0.92, fract(U * max(passes, 1.0) + p_phase));
  float band = passes > 0.5 ? (1.0 - smoothstep(0.04, 0.28, abs(along - sweepPos))) : 0.0;
  float breath = 0.5 + 0.5 * cos(TURN * (U + p_phase));

  // Glass interior fill: soft translucent refracting glass vs crisp opaque two-tone flat glass.
  float rimDepth = smoothstep(0.32 * sc, 0.0, -d);
  float softFillA = (0.28 + 0.42 * rimDepth + 0.28 * band) * body * open;
  vec3 softPane = mix(c0, c2, 0.45 * sideSplit + 0.25 * (1.0 - smoothstep(-0.26, 0.38, q.y)));
  softPane = mix(softPane, c1, 0.55 * band);

  // Flat theme interior: crisp two-tone panes + clean diagonal glass reflection bar.
  float diagShine = 1.0 - smoothstep(0.055, 0.068 + px, abs(along - (passes > 0.5 ? sweepPos * 0.55 : -0.10)));
  vec3 flatPane = mix(c0, c2, 0.55 * step(0.5, sideSplit));
  flatPane = mix(flatPane, c1, 0.85 * diagShine);
  float flatFillA = body * step(0.12, open);

  vec4 col = vec4(mix(softPane, flatPane, S), mix(softFillA, flatFillA, S));

  // Internal bent ray & facet crease inside the prism.
  float creaseW = max((0.016 + 0.008 * p_edge) * open, max(0.65 * px, 0.75 * PIXEL * S));
  float creaseLine = max(stroke(dCrease, creaseW), (1.0 - S) * EDGE * 0.4 * halo(dCrease, creaseW * 2.0)) * insideMask;
  col = clOver(vec4(mix(c2, c1, 0.5), creaseLine * mix(0.6, 0.85, S)), col);
  col = clOver(vec4(mix(c0, c1, 0.75), intRay * mix(0.75 + 0.25 * band, 0.9, S)), col);

  // Crisp optical bevel lines on all four faces, brightest on window entrance face (d3) and lower rim (d0).
  float bw = max((0.026 + 0.012 * p_edge) * open, max(0.8 * px, 0.9 * PIXEL * S));
  float rimGlow = (1.0 - S) * EDGE * 0.55 * halo(max(d, 0.0), 0.14) * (0.75 + 0.25 * breath) * open;
  float bevel = max(stroke(dEdge, bw), (1.0 - S) * EDGE * 0.65 * halo(dEdge, bw * 2.2)) * insideMask;
  float entranceHot = max(stroke(d3, bw * 1.15), (1.0 - S) * EDGE * 0.72 * halo(d3, bw * 2.4)) * insideMask;
  float lowerHot = max(stroke(d0, bw * 1.15), (1.0 - S) * EDGE * 0.65 * halo(d0, bw * 2.2)) * insideMask;

  vec3 bevelCol = mix(c0, c1, clamp(0.45 + 0.42 * band + 0.35 * entranceHot + 0.25 * lowerHot, 0.0, 1.0));
  col = clOver(vec4(bevelCol, clamp(max(bevel, max(entranceHot, lowerHot)), 0.0, 1.0)), col);

  // Entrance strike hotspot on the sloped face + specular catchlights at top apex v3 and exit corner v1.
  float hitR = max(0.075 * open, 0.95 * PIXEL * S);
  float dHit = length(q - hitPt) - hitR;
  float dApex = min(length(q - v3), length(q - v1) * 1.15) - max(0.052 * open, 0.85 * PIXEL * S);
  float dHot = min(dHit, dApex);
  float hotA = max(fillw(dHot, 0.14), (1.0 - S) * EDGE * 0.78 * halo(max(dHot, 0.0), 0.13)) * (0.8 + 0.2 * band);
  col = clOver(vec4(c1, clamp(hotA, 0.0, 1.0) * open), col);

  // Soft outer refraction halo (soft themes only, tapered inside quad).
  float quadFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  vec4 outHalo = vec4(mix(c0, c2, 0.4), rimGlow * quadFade);
  col = clOver(col, outHalo);

  float inkD = d * max(1.0, 0.08 / max(bw, 1e-4));
  return vec4(inked(col.rgb, inkD), clamp(col.a, 0.0, 1.0));
}`,
});

/**
 * Chromatic lower rim split fringe: three crisp stacked dispersion bands (c0, c1, c2) running
 * cleanly along the lower rim of the glass wedge and fanning wider toward the exit side as the
 * wedge is tipped toward the board.
 */
export const cameraLucidaFringe = defineShape({
  name: 'camera-lucida-fringe',
  about:
    'Three-band chromatic dispersion fringe along the lower rim of a glass wedge: c0 leading rim band, ' +
    'c1 middle dispersion band, c2 trailing lower fringe. Widens with spread and tips with tilt.',
  params: {
    /** Total vertical thickness of the three-band chromatic fringe in uv units (0..0.95). */
    spread: 0.62,
    /** Horizontal half-length along the lower rim in uv units (matches wedge bottom span 0.68). */
    span: 0.68,
    /** Shimmer waves travelling along the rim per period (rounded to integer; 0 is steady). */
    sweep: 1,
    /** Constant per-play phase offset 0..1. */
    phase: 0,
    /** 1 for flat/opaque themes, 0 for soft luminous bands. */
    solid: 0,
    /** Open/close scale 0..1: thins bands cleanly to 0 on stop. */
    open: 1,
  },
  thin: 'spread',
  glsl: `
vec4 clfOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float open = clamp(p_open, 0.0, 1.0);
  float spread = p_spread * open;
  if (spread <= 0.004) return vec4(0.0);

  vec2 q = uv;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Position along the lower rim: t = 0 at left apex, t = 1 at right exit corner.
  float span = max(p_span * mix(0.22, 1.0, open), 0.05);
  float t = clamp((q.x + span) / (2.0 * span), 0.0, 1.0);
  float endDist = abs(q.x) - span;

  // Dispersion fans visibly wider from the left rim corner toward the right exit corner.
  float localSpread = spread * (0.48 + 0.76 * t);
  float bandH = max(localSpread * 0.33, max(1.0 * px, 1.15 * PIXEL * S));

  // Travelling shimmer wave along the chromatic rim, looping seamlessly over U.
  float passes = floor(p_sweep + 0.5);
  float wave = passes > 0.5 ? 0.5 + 0.5 * cos(TURN * (t * 1.5 - U * passes + p_phase)) : 0.65;

  // Three crisp stacked chromatic bands starting cleanly at yTop = 0.72 and fanning downward,
  // leaving generous halo room inside the quad so no edge is ever clipped.
  float yTop = 0.72 - 0.05 * t * spread;
  float y0 = yTop - bandH * 0.50;
  float y1 = yTop - bandH * 1.50;
  float y2 = yTop - bandH * 2.50;

  // Softly rounded horizontal caps so the fringe ends cleanly without hard box corners.
  float dB0 = max(abs(q.y - y0) - bandH * 0.48, endDist);
  float dB1 = max(abs(q.y - y1) - bandH * 0.48, endDist + 0.015 * span);
  float dB2 = max(abs(q.y - y2) - bandH * 0.48, endDist + 0.03 * span);

  float quadFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));

  float softEdge = max(bandH * 1.35, 0.05);
  float a0 = max(fillw(dB0, softEdge), (1.0 - S) * EDGE * 0.70 * halo(max(dB0, 0.0), bandH * 1.35)) * mix(0.82 + 0.18 * wave, 1.0, S);
  float a1 = max(fillw(dB1, softEdge), (1.0 - S) * EDGE * 0.66 * halo(max(dB1, 0.0), bandH * 1.35)) * mix(0.78 + 0.22 * (1.0 - wave), 1.0, S);
  float a2 = max(fillw(dB2, softEdge), (1.0 - S) * EDGE * 0.60 * halo(max(dB2, 0.0), bandH * 1.45)) * mix(0.74 + 0.24 * wave, 1.0, S);

  float cut = step(mix(0.008, max(0.85 * px, 0.95 * PIXEL), S), bandH);
  a0 *= cut * quadFade;
  a1 *= cut * quadFade;
  a2 *= cut * quadFade;

  vec4 col = vec4(0.0);
  col = clfOver(vec4(c2, clamp(a2, 0.0, 1.0)), col);
  col = clfOver(vec4(c1, clamp(a1, 0.0, 1.0)), col);
  col = clfOver(vec4(c0, clamp(a0, 0.0, 1.0)), col);

  // Clean outer ink only on the combined envelope, kept thin so all three chromatic bands show pure colour.
  float dAll = min(dB0, min(dB1, dB2));
  float inkD = dAll * max(1.0, 0.16 / max(bandH, 1e-4));
  return vec4(inked(col.rgb, inkD), clamp(col.a, 0.0, 1.0));
}`,
});

/**
 * Refracted light pool cast onto the drawing paper beneath the camera lucida prism: a slanted
 * illuminated paper patch with a bold chromatic rim and drifting caustic guide bands.
 */
export const cameraLucidaPool = defineShape({
  name: 'camera-lucida-pool',
  about:
    'A slanted refracted light pool cast onto a drawing sheet: c0 illuminated sheet patch, c1 chromatic dispersion rim, ' +
    'c2 bright caustic shimmer stripes.',
  params: {
    /** Horizontal half-width in uv units. */
    width: 0.72,
    /** Vertical half-height in uv units. */
    height: 0.50,
    /** Sideways optical shear from wedge tilt. */
    skew: 0.22,
    /** Caustic ripple passes per period (rounded to integer; 0 is steady). */
    sweep: 1,
    /** Constant per-play phase offset 0..1. */
    phase: 0,
    /** 1 for flat/opaque themes, 0 for soft light pools. */
    solid: 0,
    /** Open/close scale 0..1. */
    open: 1,
  },
  thin: 'open',
  glsl: `
vec4 clpOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.002) return vec4(0.0);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width * mix(0.18, 1.0, open);
  float h = p_height * mix(0.18, 1.0, open);

  // Slanted parallelogram light patch on the drawing paper.
  vec2 q = vec2(uv.x - uv.y * p_skew, uv.y);
  vec2 b = abs(q) - vec2(w, h);
  float dBox = length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - 0.07 * open;

  float body = fill(dBox);
  float insideMask = mix(1.0 - smoothstep(-0.01, 0.005, dBox), body, S);

  // Two drifting caustic light bands crossing the projected paper sheet.
  float passes = floor(p_sweep + 0.5);
  float wavePos = passes > 0.5 ? fract(U * passes + p_phase) : 0.38;
  float diag = (q.x / max(w, 0.05)) * 0.75 + (q.y / max(h, 0.05)) * 0.25;
  float ca1 = abs(fract(diag * 0.85 - wavePos + 0.5) - 0.5) * 0.75;
  float cLineW = max(0.055 * open, max(0.9 * px, 1.1 * PIXEL * S));
  float caustic = max(stroke(ca1, cLineW), (1.0 - S) * EDGE * 0.55 * halo(ca1, cLineW * 2.0)) * insideMask;

  float quadFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));

  // Soft theme: luminous translucent pool + glow rim; flat theme: crisp opaque illuminated sheet patch!
  float centerGrad = 1.0 - smoothstep(0.0, 1.0, length(q / max(vec2(w, h), vec2(0.05))));
  float softPoolA = body * (0.34 + 0.36 * centerGrad) * open;
  float flatPoolA = body * step(0.14, open);

  // Chromatic accent dispersion edge along the lower-right side of the projected sheet.
  vec2 qAcc = vec2(uv.x - uv.y * p_skew - 0.08 * open, uv.y + 0.06 * open);
  vec2 bAcc = abs(qAcc) - vec2(w, h);
  float dAccBox = length(max(bAcc, vec2(0.0))) + min(max(bAcc.x, bAcc.y), 0.0) - 0.07 * open;
  float accFill = fill(dAccBox) * step(0.14, open);

  // Start with the offset chromatic accent lip behind/under the main pool edge.
  vec4 col = vec4(c1, mix(accFill * 0.65 * open, accFill, S) * quadFade);

  // Main projected light patch in c0 (secondary).
  vec3 patchRgb = mix(c0, mix(c0, c2, 0.22), centerGrad);
  col = clpOver(vec4(patchRgb, mix(softPoolA, flatPoolA, S) * quadFade), col);

  // Bright caustic highlight ribbons sweeping inside the projected patch.
  float breath = 0.75 + 0.25 * cos(TURN * (U + p_phase));
  vec3 causticCol = mix(c1, c2, 0.68);
  col = clpOver(vec4(causticCol, clamp(caustic * mix(0.68 * breath, 0.95, S) * quadFade, 0.0, 1.0)), col);

  // Crisp bright upper-left rim edge on soft themes.
  float rimW = max(0.045 * open, max(0.85 * px, 1.0 * PIXEL));
  float dRim = abs(dBox + rimW * 0.45) - rimW * 0.45;
  float rimA = max(fillw(dRim, 0.14), (1.0 - S) * EDGE * 0.6 * halo(max(dRim, 0.0), 0.12)) * step(0.14, open) * quadFade;
  col = clpOver(vec4(mix(c0, c2, 0.45), rimA * mix(0.85, 0.35, S)), col);

  // Subtle theme ink strictly on the outer silhouette of the combined pool + accent lip.
  float dAll = min(dBox, dAccBox);
  float inkD = dAll * max(1.0, 0.09 / max(rimW, 1e-4));
  return vec4(inked(col.rgb, inkD), clamp(col.a, 0.0, 1.0));
}`,
});
