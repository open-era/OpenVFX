// Shapes for tech.spectrum-analyser-peaks: a lab-bench instrument graticule frame with dB reference lines,
// and a reactive bank of segmented frequency-band ladder bars with floating peak-hold caps.
import { defineShape } from '../core/define.ts';

/**
 * Lab-bench spectrum analyser graticule: outer instrument bezel, baseline floor rail, horizontal dB scale
 * lines, vertical octave dividers, and corner calibration ticks that frame the climbing bars cleanly.
 * c0: frame & grid lines (secondary), c1: reference threshold line & corner ticks (accent), c2: active baseline rail (primary).
 */
export const analyserGraticule = defineShape({
  name: 'analyser-graticule',
  about: 'A technical instrument bezel and graticule grid with dB reference lines and calibration ticks.',
  params: {
    rows: 4,
    cols: 6,
    drive: 1,
    lineW: 0.026,
    aspect: 1.6,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float asp = max(p_aspect, 0.5);
  // Frame spans [-0.90, 0.90] in x and [-0.86, 0.86] in y so outer glow stays safely inside the quad.
  vec2 boxHalf = vec2(0.90, 0.86);
  vec2 dBoxV = abs(uv) - boxHalf;
  float sdBox = length(max(dBoxV, 0.0)) + min(max(dBoxV.x, dBoxV.y), 0.0);
  float inFrame = step(sdBox, 0.02);

  float wY = max(p_lineW, PIXEL * 0.95);
  float wX = max(p_lineW / asp, PIXEL * 0.95);

  // Outer instrument bezel border (uniform visual thickness using aspect compensation).
  float dEdgeX = abs(abs(uv.x) - boxHalf.x) * asp;
  float dEdgeY = abs(abs(uv.y) - boxHalf.y);
  float dBorder = min(max(dEdgeX - wY * 1.15, abs(uv.y) - boxHalf.y - wY), max(dEdgeY - wY * 1.15, (abs(uv.x) - boxHalf.x) * asp - wY));

  // Strong baseline floor rail where the bars sit flat when idle.
  float dBase = max(abs(uv.y + boxHalf.y - 0.04) - wY * 1.1, abs(uv.x) - boxHalf.x);

  // Horizontal dB reference lines inside the frame.
  float rows = max(2.0, floor(p_rows + 0.5));
  float y01 = clamp((uv.y + boxHalf.y) / (2.0 * boxHalf.y), 0.0, 1.0);
  float rowF = abs(fract(y01 * rows) - 0.5) * (2.0 * boxHalf.y / rows);
  float dHoriz = max(rowF - wY * 0.42, sdBox + 0.02);

  // Vertical octave grid lines (omitted on chunky pixel art so bars stay unobstructed).
  float dGrid = dHoriz;
  if (PIXEL <= 0.0) {
    float cols = max(2.0, floor(p_cols + 0.5));
    float x01 = clamp((uv.x + boxHalf.x) / (2.0 * boxHalf.x), 0.0, 1.0);
    float colF = abs(fract(x01 * cols) - 0.5) * (2.0 * boxHalf.x * asp / cols);
    float dVert = max(colF - wY * 0.32, sdBox + 0.02);
    dGrid = min(dGrid, dVert);
  }

  // Highlighted top overload reference threshold line at 78% height.
  float threshY = -boxHalf.y + 2.0 * boxHalf.y * 0.78;
  float dThresh = max(abs(uv.y - threshY) - wY * 0.62, abs(uv.x) - boxHalf.x + 0.03);

  // Corner L-bracket calibration accents.
  float nearCornerX = smoothstep(0.68, 0.76, abs(uv.x));
  float nearCornerY = smoothstep(0.62, 0.70, abs(uv.y));
  float cornerMask = max(nearCornerX * step(0.80, abs(uv.y)), nearCornerY * step(0.84, abs(uv.x)));

  float dAll = min(min(dBorder, dBase), min(dGrid, dThresh));
  float solidBorder = fillw(min(dBorder, dBase), 0.20);
  float gridLine = fillw(dGrid, 0.08) * (EDGE > 0.2 ? 0.52 : 0.88);
  float threshLine = fillw(dThresh, 0.10) * (EDGE > 0.2 ? 0.85 : 1.0);

  // Subtle recessed dark phosphor glass backing on soft themes only (never semi-transparent smudge on flat themes).
  float glassWash = EDGE > 0.2 ? (1.0 - step(0.0, sdBox)) * (0.14 + 0.08 * p_drive) : 0.0;
  float edgeGlow = EDGE > 0.2
    ? EDGE * 0.34 * halo(max(min(dBorder, dBase), 0.0), 0.08) * (1.0 - smoothstep(0.90, 1.0, max(abs(uv.x), abs(uv.y))))
    : 0.0;

  float cover = clamp(max(max(solidBorder, max(gridLine, threshLine)), max(glassWash, edgeGlow)), 0.0, 1.0) * inFrame;

  vec3 col = c0;
  col = mix(col, c1, clamp(threshLine * 0.9 + cornerMask * solidBorder * 0.85, 0.0, 1.0));
  col = mix(col, c2, clamp(fillw(dBase, 0.22) * (0.45 + 0.45 * p_drive), 0.0, 0.85));

  float inkD = dAll * max(1.0, 0.14 / max(wY, 0.006));
  vec3 finalRgb = EDGE > 0.2 ? col : inked(col, inkD);
  return vec4(finalRgb, cover);
}`,
});

/**
 * Reactive bank of segmented spectrum analyser ladder bars with glowing upper bands and floating peak-hold caps.
 * Uses pure periodic harmonic waves in U so looping/reactive cycles close seamlessly with zero jump.
 * c0: lower/mid bar ladder (primary), c1: upper active band & hot rim (accent), c2: floating peak-hold caps (core).
 */
export const spectrumBarBank = defineShape({
  name: 'spectrum-bar-bank',
  about: 'A row of narrow segmented spectrum analyser bars climbing to band heights with floating peak-hold caps.',
  params: {
    bars: 24,
    gap: 0.28,
    drive: 1,
    cycles: 2,
    peakHold: 1,
    bandFocus: 0.5,
    calm: 0,
  },
  thin: '',
  glsl: `float bandHeight(float f, float col, float cycles, float playSeed, float focus, float calmMode) {
  float ph = playSeed * 6.2831853;
  // Whole-cycle periodic sweep across the frequency bins so U = 0 and U = 1 match seamlessly.
  float sweepU = U * cycles * 6.2831853;
  float move = mix(1.0, 0.28, calmMode);
  // Sweeping resonant mid-band tone centred around focus (live game input).
  float c1Pos = clamp(focus + 0.28 * move * sin(sweepU + ph), 0.12, 0.88);
  float c2Pos = clamp(0.20 + 0.16 * move * cos(sweepU * 2.0 - ph * 1.3), 0.06, 0.45);
  float c3Pos = clamp(0.76 + 0.14 * move * sin(sweepU * 2.0 + ph * 0.7), 0.55, 0.94);

  float bass = exp(-pow(abs((f - c2Pos) / 0.15), 2.0)) * (0.72 + 0.22 * sin(sweepU + ph * 0.5));
  float mid = exp(-pow(abs((f - c1Pos) / 0.18), 2.0)) * (0.86 + 0.14 * cos(sweepU * 2.0));
  float high = exp(-pow(abs((f - c3Pos) / 0.14), 2.0)) * (0.58 + 0.24 * sin(sweepU + ph * 2.1));
  float jitter = 0.82 + 0.30 * hash21(vec2(col * 0.37 + 1.1, floor(playSeed * 37.0) * 0.13 + 0.5));
  float shimmer = 0.90 + 0.10 * sin(sweepU * 2.0 + col * 1.7 + ph);
  return clamp((bass * 0.65 + mid * 0.82 + high * 0.55) * jitter * shimmer, 0.08, 0.95);
}

vec4 shape(vec2 uv) {
  // Active bar bank sits neatly inside the graticule bezel.
  vec2 innerMin = vec2(-0.86, -0.80);
  vec2 innerMax = vec2(0.86, 0.80);
  if (uv.x < innerMin.x || uv.x > innerMax.x || uv.y < innerMin.y || uv.y > innerMax.y) {
    return vec4(0.0);
  }

  float x01 = (uv.x - innerMin.x) / (innerMax.x - innerMin.x);
  float y01 = (uv.y - innerMin.y) / (innerMax.y - innerMin.y);

  // Cap bar count cleanly on pixel art so every column keeps at least a full art pixel + gap.
  float reqBars = max(6.0, floor(p_bars + 0.5));
  float effBars = PIXEL > 0.0 ? min(reqBars, 14.0) : reqBars;
  float col = floor(x01 * effBars);
  float colF = fract(x01 * effBars);
  float f = (col + 0.5) / effBars;

  float gapHalf = clamp(p_gap, 0.08, 0.58) * 0.5;
  float dColX = abs(colF - 0.5) - (0.5 - gapHalf);
  // Convert horizontal column SDF into quad uv units so fillw / inked stay proportional.
  float colScale = (innerMax.x - innerMin.x) / effBars;
  float dx = dColX * colScale;

  float cycles = max(1.0, floor(p_cycles + 0.5));
  float hRaw = bandHeight(f, col, cycles, PLAY, p_bandFocus, p_calm);
  // Subtle baseline floor even at low drive, collapsing smoothly to 0 when drive goes to 0 on close.
  float barH = clamp(hRaw * p_drive, 0.0, 0.90);

  // Segmented LED ladder rungs along y.
  float segs = PIXEL > 0.0 ? 8.0 : 14.0;
  float segF = fract(y01 * segs);
  float segGap = PIXEL > 0.0 ? 0.16 : 0.22;
  float dSegY = abs(segF - 0.5) - (0.5 - segGap * 0.5);
  float segScale = (innerMax.y - innerMin.y) / segs;

  // Main climbing bar body (with ladder rung cuts).
  float dyBar = max(y01 - barH, -y01) * (innerMax.y - innerMin.y);
  float dBar = max(max(dx, dyBar), dSegY * segScale);

  // Hanging peak-hold cap floating visibly above each bar, dropping slowly behind the band peak.
  float peakOffset = (0.062 + 0.065 * p_peakHold) * clamp(p_drive * 1.4, 0.0, 1.0);
  float peakH = clamp(barH + peakOffset, 0.02, 0.96);
  float capThick = PIXEL > 0.0 ? max(0.042, PIXEL * 0.95) : 0.042;
  float dyCap = abs((y01 - peakH) * (innerMax.y - innerMin.y)) - capThick * 0.5;
  float dCap = max(dx, dyCap);
  float capAlive = step(0.05, p_drive);

  float barCov = fillw(dBar, 0.18) * step(0.015, barH);
  float capCov = fillw(dCap, 0.18) * capAlive;
  float body = max(barCov, capCov);

  // Soft phosphor bloom on glowing themes only.
  float dAll = min(dBar, dCap);
  float bloom = EDGE > 0.2
    ? EDGE * 0.48 * halo(max(dAll, 0.0), 0.068) * step(0.02, p_drive)
    : 0.0;
  float cover = clamp(max(body, bloom), 0.0, 1.0);

  // Band colouring: lower rungs primary (c0), upper active rungs accent (c1), peak caps hot core (c2).
  float hiBand = smoothstep(0.30, 0.74, y01);
  float tipHeat = smoothstep(max(barH - 0.16, 0.0), max(barH, 0.05), y01);
  vec3 barCol = mix(c0, c1, clamp(hiBand * 0.88 + tipHeat * 0.35, 0.0, 1.0));
  vec3 finalCol = mix(barCol, c2, clamp(capCov + tipHeat * 0.25 * (1.0 - capCov), 0.0, 1.0));

  float inkD = dAll * max(1.0, 0.24 / max(colScale * (1.0 - p_gap), 0.01));
  vec3 outRgb = EDGE > 0.2 ? finalCol : inked(finalCol, inkD);
  vec3 rgb = mix(mix(c0, c1, hiBand), outRgb, clamp(body / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
