import { defineShape } from '../core/define.ts';

/**
 * Rhythm dash corridor with parallel guardrails, evenly spaced beat stripe bars,
 * and a crisp downbeat shutter light bar that snaps edge-to-edge on each beat.
 */
export const rhythmStripeTrack = defineShape({
  name: 'rhythm-stripe-track',
  about:
    'Rhythm dash track rails (c0), beat-lit stripe rungs (c2), and downbeat shutter flash bar sweeping across the track (c1).',
  params: { stripes: 5, flashWidth: 0.28, beatEnv: 0.5, phase: 0, scale: 1 },
  glsl: `float sdBoxT(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = clamp(p_scale, 0.0, 1.2);
  float flatMode = 1.0 - smoothstep(0.08, 0.28, EDGE);
  float env = clamp(p_beatEnv, 0.0, 1.0);
  float fw = clamp(p_flashWidth, 0.08, 0.6);
  float count = clamp(floor(p_stripes + 0.5), 2.0, 8.0);

  // Track corridor bounds inside [-0.84, 0.84] x [-0.74, 0.74]
  float trackHalfY = 0.64 * sc;
  float trackHalfX = 0.82 * sc;
  float railThick = 0.064 * sc;

  // Top & bottom parallel dash guardrails
  float dRailY = abs(abs(uv.y) - trackHalfY) - max(railThick, 0.0005);
  float dRailX = abs(uv.x) - trackHalfX;
  float dRails = max(dRailY, dRailX);

  // Beat stripe bars spaced evenly along the track, scrolling seamlessly with p_phase
  float spanX = 1.54 * sc;
  float cellW = spanX / count;
  float localX = uv.x + 0.77 * sc - fract(p_phase) * cellW;
  float cellIdx = floor(localX / max(cellW, 0.05));
  float inCell = localX - (cellIdx + 0.5) * cellW;
  // Chevron slant so stripes read as high-speed forward dash rungs
  float slanted = inCell + abs(uv.y) * 0.22;

  float stripeHalf = (0.046 + 0.044 * fw * (0.35 + 0.65 * env)) * sc;
  float inCorridorX = abs(uv.x) - (trackHalfX - 0.05 * sc);
  float inCorridorY = abs(uv.y) - (trackHalfY - railThick - 0.03 * sc);
  float dStripes = max(abs(slanted) - max(stripeHalf, 0.0005), max(inCorridorX, inCorridorY));

  // Downbeat shutter bar: snaps across the entire track width on each beat and holds/decays with env
  float shutterX = mix(-0.74, 0.72, fract(p_phase * 2.0)) * sc;
  float shutterHalf = fw * 0.36 * (0.22 + 0.78 * env) * sc;
  float shutterSpanY = (trackHalfY + 0.09 * sc) * smoothstep(0.02, 0.2, env);
  float dShutter = sdBoxT(vec2(uv.x - shutterX + abs(uv.y) * 0.16, uv.y), vec2(max(shutterHalf, 0.0005), max(shutterSpanY, 0.0005)));

  // Centre rhythm guide line running down the middle of the track
  float centerHalf = 0.026 * sc;
  float dCenter = sdBoxT(uv, vec2(trackHalfX - 0.04 * sc, max(centerHalf, 0.0005)));

  float dAll = min(min(dRails, dStripes), min(dShutter, dCenter));
  float edgeMask = (1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y))));

  // Soft-theme rendering
  float sRails = smoothstep(0.022 + px, -0.008, dRails);
  float sRailGlow = exp(-max(dRails, 0.0) * 14.0) * (0.32 + 0.32 * env) * sc;
  float sStripes = smoothstep(0.024 + px, -0.008, dStripes);
  float sStripeGlow = exp(-max(dStripes, 0.0) * 12.0) * (0.34 + 0.44 * env) * sc;
  float sShutter = smoothstep(0.026 + px, -0.008, dShutter) * env;
  float sShutterGlow = exp(-max(dShutter, 0.0) * 9.0) * env * 0.74 * sc;
  float sCenter = smoothstep(0.018 + px, -0.006, dCenter) * 0.55;
  float deckWash = (1.0 - smoothstep(-0.06, 0.06, max(inCorridorX, inCorridorY))) * (0.14 + 0.15 * env) * sc;

  vec3 softCol = c0 * (sRails + sRailGlow * 0.7 + sCenter * 0.75 + deckWash * 0.85)
    + c2 * (sStripes * (0.76 + 0.24 * env) + sStripeGlow * 0.72)
    + c1 * (sShutter * 1.1 + sShutterGlow * 0.85 + sStripes * env * 0.32);
  float softA = clamp(max(max(sRails + sRailGlow * 0.5, sStripes + sStripeGlow * 0.55), max(sShutter + sShutterGlow * 0.65, max(sCenter, deckWash))), 0.0, 1.0);
  softCol = softCol / max(softA, 0.08) * min(softA, 1.0);
  softA *= smoothstep(0.0, 0.14, sc) * edgeMask;

  // Flat / toon / pixel rendering (strictly 1.0 or 0.0 alpha; pixel-safe thickness floors)
  float alive = step(0.08, sc) * step(0.4 * px, railThick);
  float fRails = fill(max(abs(abs(uv.y) - trackHalfY) - max(railThick, 0.75 * PIXEL), dRailX));
  float fStripes = fill(max(abs(slanted) - max(stripeHalf, 0.75 * PIXEL), max(inCorridorX, inCorridorY))) * step(0.4 * px, stripeHalf);
  float fShutter = fill(sdBoxT(vec2(uv.x - shutterX + abs(uv.y) * 0.16, uv.y), vec2(max(shutterHalf, 0.8 * PIXEL), max(shutterSpanY, 0.0005)))) * step(0.12, env) * step(0.4 * px, shutterHalf);
  float fCenter = fill(dCenter) * step(0.55 * px, centerHalf);
  float fAll = max(max(fRails, fStripes), max(fShutter, fCenter));

  vec3 flatCol = c0;
  flatCol = mix(flatCol, c2, fStripes);
  flatCol = mix(flatCol, c1, fShutter);
  float inkD = dAll * max(1.0, 0.11 / max(railThick, 0.01));
  flatCol = inked(flatCol, inkD);
  float flatA = fAll * alive;

  vec3 col = mix(softCol, flatCol, flatMode);
  float a = mix(softA, flatA, flatMode);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/**
 * Forward-pointing rhythm dash chevron crest & gathering charge core at the head of the track.
 */
export const dashChargeGate = defineShape({
  name: 'dash-charge-gate',
  about:
    'Forward-pointing dash chevron crest (c0), beat-synced timing bracket (c2), and downbeat charge nucleus (c1).',
  params: { charge: 0.5, beatEnv: 0.5, scale: 1 },
  glsl: `float sdChevSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = clamp(p_scale, 0.0, 1.4);
  float ch = clamp(p_charge, 0.0, 1.0);
  float env = clamp(p_beatEnv, 0.0, 1.0);
  float flatMode = 1.0 - smoothstep(0.08, 0.28, EDGE);
  vec2 p = uv / max(sc, 0.001);

  // Outer aerodynamic forward chevron (> pointing +x)
  float thick = 0.098 + 0.035 * env;
  vec2 tip = vec2(0.58 + 0.10 * env, 0.0);
  vec2 wingT = vec2(-0.14, 0.62);
  vec2 wingB = vec2(-0.14, -0.62);
  float dChev1 = min(sdChevSeg(p, wingT, tip), sdChevSeg(p, wingB, tip)) - thick;

  // Inner trailing charge chevron bracket (pulses forward as charge gathers)
  float shiftX = -0.34 + 0.14 * ch;
  vec2 tip2 = vec2(shiftX + 0.42, 0.0);
  vec2 w2T = vec2(shiftX, 0.42);
  vec2 w2B = vec2(shiftX, -0.42);
  float dChev2 = min(sdChevSeg(p, w2T, tip2), sdChevSeg(p, w2B, tip2)) - (0.072 + 0.025 * ch);

  // Central gathering charge diamond/core
  vec2 cp = p - vec2(-0.08, 0.0);
  float coreRad = 0.15 + 0.09 * ch + 0.08 * env;
  float dCore = (abs(cp.x) * 0.78 + abs(cp.y) * 1.15) - coreRad;

  float dAll = min(min(dChev1, dChev2), dCore);
  float edgeMask = (1.0 - smoothstep(0.78, 0.99, max(abs(uv.x), abs(uv.y))));

  // Soft-theme rendering
  float sChev1 = smoothstep(0.024 + px, -0.01, dChev1);
  float sChev2 = smoothstep(0.022 + px, -0.01, dChev2);
  float sCore = smoothstep(0.026 + px, -0.01, dCore);
  float sGlow = exp(-max(dAll, 0.0) * 8.5) * (0.36 + 0.44 * max(ch, env));

  vec3 softCol = c0 * (sChev1 + sGlow * 0.55)
    + c2 * (sChev2 + sGlow * 0.42)
    + c1 * (sCore * 1.0 + sChev1 * env * 0.36 + sGlow * 0.32 * env);
  float softA = clamp(max(max(sChev1, sChev2), max(sCore, sGlow * 0.65)), 0.0, 1.0);
  softCol = softCol / max(softA, 0.08) * min(softA, 1.0);
  softA *= smoothstep(0.0, 0.14, sc) * edgeMask;

  // Flat / toon / pixel rendering (pure solid 1.0/0.0 alpha)
  float alive = step(0.05, sc);
  float fChev1 = fill(dChev1);
  float fChev2 = fill(dChev2);
  float fCore = fill(dCore);
  float fAll = max(max(fChev1, fChev2), fCore);

  vec3 flatCol = c0;
  flatCol = mix(flatCol, c2, fChev2);
  flatCol = mix(flatCol, c1, fCore);
  flatCol = inked(flatCol, dAll * max(1.0, 0.42 / max(sc, 0.1)));
  float flatA = fAll * alive;

  vec3 col = mix(softCol, flatCol, flatMode);
  float a = mix(softA, flatA, flatMode);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
