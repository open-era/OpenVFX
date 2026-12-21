// Shapes for ui.pressure-meter-flatten: an instrument bezel, a graticule with scale ticks,
// a segmented pressure bar and a pulsing warning lamp.
// Each shape draws in the middle of its quad and takes shut (1 open, 0 collapsed to nothing) so the
// display can shrink shut without ever cutting its stroke on the quad edge.
import { defineShape } from '../core/define.ts';

const SDF_HELPERS = `
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdRound(vec2 p, vec2 b, float r) {
  return sdBox(p, b - vec2(r)) - r;
}
`;

/** A rounded HUD meter bezel with corner brackets, an inner screen inset line and four rivets. */
export const pressureMeterFrame = defineShape({
  name: 'pressure-meter-frame',
  about: 'A rounded meter bezel with corner brackets, an inner screen line and four corner rivets.',
  params: { rounding: 0.16, shut: 1 },
  glsl: `${SDF_HELPERS}
vec4 shape(vec2 uv) {
  float halfW = SIZE.x / max(SIZE.y, 1e-4);
  float sc = clamp(p_shut, 0.0, 1.0);
  // The bezel occupies the middle 93% of its quad so the quad edge never cuts the stroke.
  vec2 q = vec2(uv.x * halfW, uv.y) / (0.93 * max(sc, 0.0005));
  // Outer bezel band.
  vec2 b = vec2(halfW - 0.05, 0.952);
  float dOuter = sdRound(q, b, p_rounding);
  float aBand = fillw((abs(dOuter) - 0.034) * sc, 0.12 * sc);
  // Corner brackets in c1 (primary).
  float bracket = step(halfW - 0.44, abs(q.x)) * step(0.72, abs(q.y));
  vec3 col = mix(c0, c1, bracket);
  float a = aBand;
  // Inner screen inset line.
  float dInner = sdRound(q, vec2(halfW - 0.14, 0.862), 0.10);
  float aIn = fillw((abs(dInner) - 0.015) * sc, 0.06 * sc);
  col = mix(col, mix(c0, c1, 0.5), aIn * (1.0 - aBand));
  a = max(a, aIn);
  // Four bezel rivets in c2 (accent).
  vec2 rp = abs(q) - vec2(halfW - 0.12, 0.845);
  float aRiv = fillw((length(rp) - 0.032) * sc, 0.18 * sc);
  col = mix(col, c2, aRiv);
  a = max(a, aRiv);
  return vec4(col, a * step(0.002, p_shut));
}`,
});

/** A graticule grid with a baseline and evenly spaced scale ticks across the meter display. */
export const pressureMeterScale = defineShape({
  name: 'pressure-meter-scale',
  about: 'A horizontal graticule grid with a brighter baseline and evenly spaced scale ticks along the display edges.',
  params: { ticks: 9, shut: 1 },
  glsl: `${SDF_HELPERS}
vec4 shape(vec2 uv) {
  float halfX = SIZE.x / max(SIZE.y, 1e-4);
  float sc = clamp(p_shut, 0.0, 1.0);
  // The graticule occupies the middle 90% of its quad so the quad edge never cuts a line.
  vec2 q = vec2(uv.x * halfX, uv.y) / (0.9 * max(sc, 0.0005));
  // Horizontal graticule lines at y = 0, +-0.34 and +-0.68.
  float dy = min(min(abs(q.y), abs(abs(q.y) - 0.34)), abs(abs(q.y) - 0.68));
  float inX = step(abs(q.x), halfX);
  float aMinor = fillw((dy - 0.026) * sc, 0.075 * sc) * step(abs(q.y), 0.70) * inX;
  float aBase = fillw((abs(q.y) - 0.042) * sc, 0.10 * sc) * inX;
  // Evenly spaced ticks along the top and bottom of the display.
  float margin = 0.12;
  float cell = max((2.0 * (halfX - margin)) / max(p_ticks, 1.0), 1e-4);
  float tx = (q.x + halfX - margin) / cell;
  float dx = abs(fract(tx + 0.5) - 0.5) * cell;
  float inTickX = step(margin - 0.002, q.x + halfX) * step(q.x + halfX, 2.0 * halfX - margin + 0.002);
  float inY = step(0.80, abs(q.y)) * step(abs(q.y), 0.94);
  float aTick = fillw((dx - 0.028) * sc, 0.075 * sc) * inTickX * inY;
  vec3 col = mix(c1, c0, 0.28);
  float a = aMinor;
  col = mix(col, c0, aBase);
  a = max(a, aBase);
  col = mix(col, c0, aTick);
  a = max(a, aTick);
  return vec4(col, a * step(0.002, p_shut));
}`,
});

/** A vertical column of stacked cells filling up to level, draining as pressure falls. */
export const pressureMeterBar = defineShape({
  name: 'pressure-meter-bar',
  about: 'A vertical segmented pressure bar: lit cells from the bottom to level, with a hot top cell and outlined empty cells.',
  params: { level: 0.8, cells: 7, shut: 1 },
  glsl: `${SDF_HELPERS}
vec4 shape(vec2 uv) {
  float halfX = SIZE.x / max(SIZE.y, 1e-4);
  float sc = clamp(p_shut, 0.0, 1.0);
  vec2 q = vec2(uv.x * halfX, uv.y) / max(sc, 0.0005);
  float dTrack = sdRound(q, vec2(0.228, 0.945), 0.07);
  float aTrack = fillw((abs(dTrack) - 0.018) * sc, 0.07 * sc);
  float innerH = 1.76;
  float cells = max(floor(p_cells + 0.5), 1.0);
  float slot = innerH / cells;
  float sy = (q.y + innerH * 0.5) / slot;
  float idx = floor(sy);
  float ly = (fract(sy) - 0.5) * slot;
  float cellHalfY = slot * 0.40;
  float dCell = sdRound(vec2(q.x, ly), vec2(0.145, cellHalfY), 0.025);
  float inCells = step(0.0, sy) * step(sy, cells);
  float litCells = clamp(p_level, 0.0, 1.0) * cells;
  float lit = step(idx + 0.45, litCells);
  float topIdx = ceil(litCells) - 1.0;
  float isTop = step(abs(idx - topIdx), 0.4);
  float aFill = fillw(dCell * sc, 0.12 * sc) * lit * inCells;
  float aOut = fillw((abs(dCell) - 0.013) * sc, 0.06 * sc) * (1.0 - lit) * inCells;
  vec3 fillCol = mix(c0, c2, isTop);
  vec3 col = mix(c1, fillCol, aFill);
  float a = max(max(aTrack, aOut), aFill);
  return vec4(col, a * step(0.002, p_shut));
}`,
});

/** A diamond warning lamp with an expanding halo ring as pressure oscillates. */
export const pressureMeterLamp = defineShape({
  name: 'pressure-meter-lamp',
  about: 'A diamond warning lamp with a hot core and an expanding halo ring driven by pulse.',
  params: { pulse: 1, shut: 1 },
  glsl: `${SDF_HELPERS}
vec4 shape(vec2 uv) {
  float sc = clamp(p_shut, 0.0, 1.0);
  vec2 q = uv / max(sc, 0.0005);
  float r = abs(q.x) + abs(q.y);
  float dLamp = r - 0.50;
  float aLamp = fillw(dLamp * sc, 0.42 * sc);
  float p = clamp(p_pulse, 0.0, 1.0);
  float ringR = 0.66 + 0.18 * p;
  float aRing = stroke((r - ringR) * sc, (0.05 + 0.05 * p) * sc) * step(0.02, p);
  vec3 lampCol = mix(c1, c0, smoothstep(-0.44, 0.0, dLamp));
  vec3 col = mix(lampCol, c2, aRing);
  float a = max(aLamp, aRing);
  return vec4(col, a * step(0.002, p_shut));
}`,
});
