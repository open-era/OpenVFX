// Shapes for ui.race-briefing-room-map: an overhead briefing wall hanger rail,
// and an unfurling circuit map sheet with curled edges, tactical grid, 4 corner pins, and an 8-corner race circuit.
import { defineShape } from '../core/define.ts';

/**
 * Briefing room overhead wall map rail holding the top edge of the circuit chart.
 * c0: rail bar (secondary), c1: mounting clamps & highlight (core), c2: rail accent gleam (accent).
 */
export const mapRail = defineShape({
  name: 'map-rail',
  about: 'A wall-mounted briefing room hanger rail with end clamps holding the top of a rolled map.',
  params: { span: 0.74, scale: 1 },
  thin: 'scale',
  glsl: `float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float cut = PIXEL > 0.0 ? 0.6 * PIXEL : 0.85 * px;
  float sc = clamp(p_scale, 0.0, 1.2);
  if (sc < 0.12) return vec4(c0, 0.0);

  float halfW = p_span * mix(0.68, 1.0, smoothstep(0.0, 0.35, sc));
  float barH = 0.16 * sc;
  if (barH < cut * 1.4) return vec4(c0, 0.0);

  float dBar = sdBox(uv, vec2(halfW, barH)) - barH * 0.3;
  float dEnds = sdBox(vec2(abs(uv.x) - (halfW + 0.05), uv.y), vec2(0.055, barH * 1.65)) - 0.02;
  float dClips = sdBox(vec2(abs(uv.x) - halfW * 0.62, uv.y - barH * 0.15), vec2(0.045, barH * 1.35)) - 0.012;

  float dAll = min(min(dBar, dEnds), dClips);
  float softOnly = step(0.2, EDGE);
  float barCov = fillw(min(dBar, dEnds), 0.35) * step(cut, barH);
  float clipCov = fillw(dClips, 0.28) * step(cut, barH);
  float solidCov = max(barCov, clipCov);
  float glowCov = softOnly * EDGE * 0.34 * halo(max(dAll, 0.0), 0.14)
    * (1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y))));
  float cover = max(solidCov, glowCov);

  float yn = clamp(uv.y / max(barH, 0.01), -1.0, 1.0);
  float spec = exp(-pow(abs((yn - 0.36) * 2.5), 2.0));
  vec3 barCol = mix(c0, c2, spec * 0.5);
  barCol = mix(barCol, c1, spec * 0.45);
  barCol = inked(barCol, min(dBar, dEnds));

  vec3 clipCol = mix(c2, c1, 0.65 + 0.25 * spec);
  clipCol = inked(clipCol, dClips);

  vec3 solidRgb = mix(barCol, clipCol, step(dClips, min(dBar, dEnds)) * clipCov);
  vec3 rgb = mix(c2, solidRgb, clamp(solidCov / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * The unfurling race briefing circuit map sheet: drops from the top rail with curling side/bottom edges,
 * flattens against the pinboard, snaps 4 corner thumbtacks in place, and displays an 8-corner race circuit.
 * c0: map paper body (primary), c1: grid lines, margin frame & rolled lip shadow (secondary),
 * c2: printed circuit track loop, checkered start line, corner tacks & sector highlight (accent).
 */
export const circuitMapSheet = defineShape({
  name: 'circuit-map-sheet',
  about: 'An unfurling briefing room map with curling edges, tactical grid, corner pins and a printed 8-corner race circuit.',
  params: { width: 0.72, unroll: 0.85, curl: 0.5, track: 1, grid: 4, pinned: 0, fade: 1 },
  thin: 'fade',
  glsl: `float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

const vec2 TRACK[8] = vec2[8](
  vec2(-0.56, -0.44),
  vec2( 0.48, -0.44),
  vec2( 0.68, -0.10),
  vec2( 0.46,  0.38),
  vec2( 0.08,  0.14),
  vec2(-0.20,  0.48),
  vec2(-0.66,  0.26),
  vec2(-0.48, -0.08)
);

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float cut = PIXEL > 0.0 ? 0.6 * PIXEL : 0.85 * px;
  float env = clamp(p_fade, 0.0, 1.0);
  float len = clamp(p_unroll, 0.0, 1.0) * 1.42 * env;
  if (len < cut * 2.5 || env < 0.12) return vec4(c0, 0.0);

  float topY = 0.74;
  float botY = topY - len;
  float midY = 0.5 * (topY + botY);
  float halfH = 0.5 * len;

  float fullBot = topY - 1.42;
  float sy = clamp((topY - uv.y) / max(len, 0.04), 0.0, 1.0);
  // Side edges curl slightly inward near the rolling bottom lip while dropping, then snap flat on landing
  float edgePinch = p_curl * pow(sy, 2.2) * 0.15;
  float halfW = p_width * mix(0.7, 1.0, smoothstep(0.0, 0.3, env)) - edgePinch;

  float dSheet = sdBox(vec2(uv.x, uv.y - midY), vec2(max(halfW, 0.06), halfH));

  // Rolled bottom scroll cylinder visible while p_curl > 0.05, flattening as the paper lands
  float rollR = (0.04 + 0.078 * p_curl) * smoothstep(0.02, 0.2, p_unroll) * env;
  float dRoll = sdBox(vec2(uv.x, uv.y - (botY + rollR * 0.45)), vec2(max(halfW * 1.02, 0.06), max(rollR, 0.01))) - rollR * 0.4;

  float dAll = min(dSheet, dRoll);
  float softOnly = step(0.2, EDGE);
  float sheetCov = fillw(dSheet, 0.36) * step(cut, min(halfW, halfH));
  float rollCov = p_curl > 0.05 ? fillw(dRoll, 0.32) * step(cut, rollR) : 0.0;
  float solidCov = max(sheetCov, rollCov);
  float glowCov = softOnly * EDGE * 0.34 * halo(max(dAll, 0.0), 0.14)
    * (1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y))));
  float cover = max(solidCov, glowCov);

  // Map-local coordinates [-1, 1] x [-1, 1] anchored to the full unrolled chart
  vec2 mp = vec2(uv.x / max(p_width, 0.1), (0.5 * (topY + fullBot) - uv.y) / -0.71);
  // Tactical coordinate grid + neat inner border frame
  float gN = clamp(floor(p_grid + 0.5), 2.0, 7.0);
  vec2 gCell = abs(fract((mp * 0.5 + 0.5) * gN) - 0.5);
  float gLine = 1.0 - smoothstep(0.0, 0.045, min(gCell.x, gCell.y));
  float borderDist = abs(max(abs(mp.x), abs(mp.y)) - 0.88);
  float borderMask = 1.0 - smoothstep(0.01, 0.032, borderDist);
  float gridMask = max(gLine * 0.44, borderMask * 0.8) * step(max(abs(mp.x), abs(mp.y)), 0.92);

  // Exact distance to the 8-segment invented circuit loop (8 loop steps)
  float dTrack = 1e6;
  for (int i = 0; i < 8; i++) {
    vec2 a = TRACK[i];
    vec2 b = TRACK[(i + 1) % 8];
    dTrack = min(dTrack, sdSegment(mp, a, b));
  }
  float tw = 0.07 * clamp(p_track, 0.45, 1.8);
  float trackOuter = 1.0 - smoothstep(tw * 1.15, tw * 1.48, dTrack);
  float trackCore = 1.0 - smoothstep(tw * 0.45, tw * 0.82, dTrack);
  if (EDGE < 0.2) {
    trackOuter = step(dTrack, tw * 1.32);
    trackCore = step(dTrack, tw * 0.74);
  }

  // Checkered start/finish bar crossing the main bottom pit straight at mp = (-0.04, -0.44)
  vec2 sfP = mp - vec2(-0.04, -0.44);
  float dStart = sdBox(sfP, vec2(0.045, tw * 2.0));
  float checker = step(0.0, sin(sfP.x * 80.0) * sin(sfP.y * 55.0));
  float startMask = step(dStart, 0.0);

  // Four corner pinboard thumbtacks snapping into the corners once the sheet lands (p_pinned 0..1)
  vec2 tackQ = abs(mp) - vec2(0.84, 0.82);
  float tackR = 0.068 * clamp(p_pinned, 0.0, 1.0);
  float dTack = length(tackQ) - tackR;
  float tackRing = step(dTack, 0.025) * step(0.01, tackR);
  float tackHead = step(dTack, 0.0) * step(0.01, tackR);

  // Overhead rail cast shadow + curled bottom crease shadow + subtle briefing-lamp centre pool
  float topShadow = (1.0 - smoothstep(0.0, 0.16, sy)) * 0.48;
  float rollShadow = smoothstep(0.78, 0.98, sy) * clamp(p_curl, 0.0, 1.2) * 0.46;
  float lampPool = exp(-dot(mp * vec2(0.8, 0.9), mp * vec2(0.8, 0.9))) * 0.22;

  vec3 mapCol = mix(c0, c1, clamp(gridMask * 0.65 + topShadow + rollShadow, 0.0, 0.85));
  mapCol = mix(mapCol, c1, trackOuter * 0.84);
  mapCol = mix(mapCol, c2, clamp(trackCore * 0.95 + lampPool * (EDGE < 0.2 ? 0.0 : 0.65), 0.0, 1.0));
  // Paint checkered start/finish bar and corner brass tacks cleanly on top
  mapCol = mix(mapCol, mix(c1, c2, checker), startMask);
  mapCol = mix(mapCol, c1, tackRing * 0.9);
  mapCol = mix(mapCol, c2, tackHead * 0.95);
  mapCol = inked(mapCol, dSheet);

  // Rolled bottom lip cylinder shaded in c0/c1 with c2 crease accent
  float rYn = clamp((uv.y - (botY + rollR * 0.45)) / max(rollR, 0.01), -1.0, 1.0);
  vec3 rollCol = mix(c0, c1, (1.0 - smoothstep(-0.85, 0.25, rYn)) * 0.78);
  rollCol = mix(rollCol, c2, exp(-pow(abs((rYn - 0.35) * 2.5), 2.0)) * 0.55);
  rollCol = inked(rollCol, dRoll);

  vec3 solidRgb = mix(mapCol, rollCol, rollCov * step(dRoll, dSheet + 0.02));
  vec3 rgb = mix(c2, solidRgb, clamp(solidCov / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
