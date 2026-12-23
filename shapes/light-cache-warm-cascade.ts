// Custom shapes for light.cache-warm-cascade:
// 1. cacheTieredWall: perspective-stepped rows of warm recessed tile squares and stone shelves lighting front-to-back.
// 2. cacheTallowCandles: tallow candle stubs and flickering flames flaring row-by-row along the tiered tile shelves.
import { defineShape } from '../core/define.ts';

/** Perspective-stepped tiered tile wall whose square niches light up front-to-back until the far shelf holds an amber line. */
export const cacheTieredWall = defineShape({
  name: 'cache-tiered-wall',
  about:
    'A perspective-receding tiered wall of square tile shelves that warms up row by row from nearest (bottom) to farthest (top), ' +
    'culminating in a luminous amber line along the farthest shelf before settling. c0 lit warm tiles, c1 stone shelf frames, c2 rim glow & far horizon line.',
  params: {
    /** Cascade wave progress from front row (0) to farthest row (1), 0..1.25. */
    wave: 0,
    /** Row-by-row settle/cool shrink at end of effect, 0..1. */
    settle: 0,
    /** Number of receding shelf tiers, 3..6. */
    rows: 4,
    /** Number of tile niches per shelf, 3..7. */
    cols: 5,
    /** Vertical gap and stone ledge spacing multiplier, 0.45..1.75. */
    rowGap: 1,
    /** Warmth bloom and lit-square fullness, 0.35..1.85. */
    warmth: 1,
    /** 1 for flat themes (toon/pixel), 0 for soft themes. */
    solid: 0,
    /** Chunky line scale for hard-edged styles. */
    line: 1,
  },
  thin: '',
  glsl: `
float sdBoxCache(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float settle = clamp(p_settle, 0.0, 1.0);
  if (settle >= 0.99) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  vec2 q = vec2(uv.x * ASPECT, uv.y);

  float rows = clamp(floor(p_rows + 0.5), 3.0, 6.0);
  float cols = clamp(floor(p_cols + 0.5), 3.0, 7.0);
  float gapScale = clamp(p_rowGap, 0.45, 1.75);
  float warmth = clamp(p_warmth, 0.35, 1.85);

  // Vertical wall span grows gently with rowGap while staying comfortably inside the quad.
  float ySpan = clamp(1.36 + 0.22 * (gapScale - 1.0), 1.16, 1.62);
  float yBot = -ySpan * 0.5;
  float yTop = ySpan * 0.5;
  if (q.y < yBot - 0.14 || q.y > yTop + 0.16) return vec4(0.0);

  // True 1-point perspective vertical mapping: nearest (bottom) rows are tallest and boldest,
  // receding smoothly into slimmer upper rows up to the sleek amber horizon line at the farthest shelf.
  float vRaw = clamp((q.y - yBot) / max(ySpan, 0.1), 0.0, 1.0);
  float vPersp = pow(vRaw, 1.282);
  float rowF = vPersp * rows;
  float iy = clamp(floor(rowF), 0.0, rows - 1.0);
  float rowDepth = iy / max(rows - 1.0, 1.0);

  // Recover exact vertical bounds of shelf tier iy in isotropic q.y units (exact inverse: 1 / 1.282 = 0.78).
  float y0 = yBot + pow(iy / rows, 0.78) * ySpan;
  float y1 = yBot + pow((iy + 1.0) / rows, 0.78) * ySpan;
  float tierH = max(0.08, y1 - y0);

  // Perspective horizontal taper: front shelf spans nearly full quad width, farthest shelf tapers cleanly inward.
  float maxHalfW = ASPECT * 0.86;
  float rowHalfW = maxHalfW * mix(1.0, 0.60, rowDepth);

  // Row-by-row ignition timing: row 0 lights first, then row 1, ..., up to the farthest shelf (rowDepth = 1).
  float wakeAt = rowDepth * 0.78;
  float lit = clamp((p_wave - wakeAt) / 0.24, 0.0, 1.0);
  if (lit <= 0.01) return vec4(0.0);

  // Brisk front-to-back settle wave at end of effect: each shelf shrinks smoothly into rest with zero ghosts.
  float settlePos = mix(-0.24, 1.26, settle);
  float rowSettle = clamp((settlePos - rowDepth) / 0.34, 0.0, 1.0);
  float shrink = clamp(1.0 - rowSettle, 0.0, 1.0);
  if (shrink <= (S > 0.5 ? 0.30 : 0.03)) return vec4(0.0);

  // Ignition pop overshoot right as the cascade hits this shelf.
  float flare = exp(-pow(abs((p_wave - wakeAt - 0.14) / 0.16), 2.0)) * (0.35 + 0.35 * warmth);
  float pop = lit < 0.5 ? mix(0.35, 1.08, lit * 2.0) : mix(1.08, 1.0, (lit - 0.5) * 2.0);
  float sc = pop * shrink;

  // Stone shelf ledge running horizontally beneath each tier (c1 secondary).
  // Keep shelf width steady as it settles vertically so tiles stay aligned over their ledge in pixel and toon.
  float ledgeH = clamp(tierH * (0.14 + 0.07 * gapScale), 0.022, 0.066) * sc;
  float ledgeY = y0 + ledgeH * 1.15;
  float curHalfW = rowHalfW * (0.98 + 0.04 * lit) * (0.65 + 0.35 * shrink);
  float dLedge = sdBoxCache(vec2(q.x, q.y - ledgeY), vec2(curHalfW, ledgeH), ledgeH * 0.45);

  // Recessed square tile alcoves seated directly above the shelf ledge.
  float colSpan = curHalfW * 1.92;
  float colW = colSpan / cols;
  float gx = (q.x + colSpan * 0.5) / colW;
  float ix = clamp(floor(gx), 0.0, cols - 1.0);
  float cellX = -colSpan * 0.5 + (ix + 0.5) * colW;
  float cellGap = clamp(0.09 + 0.07 * gapScale, 0.08, 0.22);

  // Farthest shelf holds a sleek continuous amber horizon line seated flush on its ledge; nearer rows hold bold square tiles.
  float isFar = step(rows - 1.5, iy);
  float tileTop = y1 - tierH * (0.06 + 0.07 * gapScale);
  float tileBot = ledgeY + ledgeH * 1.05;
  float availH = max(0.03, tileTop - tileBot);
  float tileHalfH = min(availH * 0.48, colW * 0.45) * mix(1.0, 0.55, isFar) * sc;
  float tileHalfW = (colW * (0.5 - cellGap)) * (0.55 + 0.45 * pop) * (0.45 + 0.55 * shrink);
  float tileCenterY = tileBot + tileHalfH + availH * 0.04;

  // Outer recessed tile frame (c1 secondary) and inner warm glowing tile square (c0 primary).
  vec2 lp = vec2(q.x - cellX, q.y - tileCenterY);
  float frameR = min(tileHalfH, tileHalfW) * 0.24;
  float dTileFrame = isFar > 0.5 ? 1.0 : sdBoxCache(lp, vec2(tileHalfW, tileHalfH), frameR);

  float rimPad = max(0.020 * p_line * mix(1.0, 0.65, rowDepth), PIXEL * 0.72);
  float warmInset = mix(0.86, 0.68, clamp(1.3 - warmth * 0.45, 0.0, 1.0));
  vec2 glowHalf = max(vec2(tileHalfW - rimPad, tileHalfH - rimPad) * warmInset, vec2(0.008));
  float dTileGlow = isFar > 0.5 ? 1.0 : sdBoxCache(lp, glowHalf, frameR * 0.65);

  // Luminous top-shelf amber horizon bar connecting the farthest row cleanly from side to side.
  float barH = max(0.034 * p_line * (0.75 + 0.30 * warmth) * sc, PIXEL * 0.95);
  float dFarBar = isFar > 0.5
    ? sdBoxCache(vec2(q.x, q.y - (ledgeY + ledgeH + barH * 1.05)), vec2(curHalfW * 0.96, barH), barH * 0.45)
    : 1.0;

  // Crisp glowing shelf sill rim line catching candle light along each shelf top edge (c2 accent).
  float sillH = max(0.015 * p_line * (0.75 + 0.25 * warmth) * sc, PIXEL * 0.72);
  float dSill = sdBoxCache(vec2(q.x, q.y - (ledgeY + ledgeH * 0.75)), vec2(curHalfW * 0.96, sillH), sillH * 0.4);

  float mLedge = fillw(dLedge, 0.09);
  float mFrame = fillw(dTileFrame, 0.11);
  float mTileGlow = fillw(dTileGlow, 0.10);
  float mSill = fillw(dSill, 0.065);
  float mFarBar = fillw(dFarBar, 0.075);

  // Subtle per-tile organic candle flicker using bounded hash coordinates.
  float tileRand = hash21(vec2(ix + 3.1, iy + 7.3 + floor(PLAY * 53.0)));
  float shimmer = 0.86 + 0.14 * sin(T * (5.5 + 3.0 * tileRand) + tileRand * 6.2831853);

  vec3 col = c1;
  float alpha = 0.0;

  // 1. Stone shelf ledges & recessed tile alcoves in c1 (secondary).
  if (mLedge > 0.001) {
    col = c1;
    alpha = max(alpha, mLedge);
  }
  if (mFrame > 0.001) {
    col = mix(col, c1, mFrame);
    alpha = max(alpha, mFrame);
  }

  // 2. Warm illuminated square tiles in c0 (primary), brightening toward c2 (accent) on flare peak and far depth.
  if (mTileGlow > 0.001) {
    float hotMix = clamp(0.18 + 0.42 * flare + 0.26 * rowDepth, 0.0, 0.82);
    vec3 tileCol = mix(c0, c2, hotMix * shimmer);
    col = mix(col, tileCol, mTileGlow);
    alpha = max(alpha, mTileGlow);
  }

  // 3. Shelf catch-light sill & farthest-shelf amber horizon bar in c2 (accent).
  if (mSill > 0.001) {
    vec3 sillCol = mix(c2, c0, 0.25 * (1.0 - flare));
    col = mix(col, sillCol, mSill);
    alpha = max(alpha, mSill);
  }
  if (mFarBar > 0.001) {
    vec3 barCol = mix(c2, c0, 0.22);
    col = mix(col, barCol, mFarBar);
    alpha = max(alpha, mFarBar);
  }

  // Soft-theme warm halo hugs ONLY the lit tile squares and farthest amber horizon line.
  float dWarm = min(dTileGlow, min(dFarBar, dSill));
  float haloR = (0.055 + 0.055 * warmth) * mix(1.1, 0.72, rowDepth);
  float warmHalo = (1.0 - S) * EDGE * clamp(0.30 * warmth * (0.7 + 0.5 * flare), 0.12, 0.65) * halo(max(dWarm, 0.0), haloR) * sc;
  if (warmHalo > alpha) {
    col = mix(c0, c2, 0.42 + 0.30 * rowDepth);
    alpha = warmHalo;
  }

  // Scale ink distance cleanly on thin shelves so distant rows stay coloured instead of turning pure ink.
  float dSolid = min(min(dLedge, dTileFrame), dFarBar);
  float inkScale = max(1.0, 0.075 / max(min(tileHalfH, ledgeH * 1.4), 0.012));
  col = inked(col, dSolid * inkScale);

  return vec4(col, clamp(alpha, 0.0, 1.0));
}
`,
});

/** Stylized tallow candles and flickering teardrop flames flaring row-by-row along the tiered shelves. */
export const cacheTallowCandles = defineShape({
  name: 'cache-tallow-candles',
  about:
    'Small tallow candle stubs with upright teardrop flames seated in each square tile niche along the front and mid shelves, ' +
    'flaring briskly as the warm-up cascade passes. c0 flame body, c1 wax stub & outer aura, c2 hot inner wick core.',
  params: {
    /** Cascade wave progress 0..1.25 matching cacheTieredWall. */
    wave: 0,
    /** End-of-effect settle wave 0..1 matching cacheTieredWall. */
    settle: 0,
    /** Number of shelf tiers, 3..6. */
    rows: 4,
    /** Number of candles per shelf, 3..7. */
    cols: 5,
    /** Vertical gap scale matching cacheTieredWall, 0.45..1.75. */
    rowGap: 1,
    /** Flame height and brightness from tileWarmth, 0.35..1.85. */
    warmth: 1,
    /** 1 for flat themes, 0 for soft themes. */
    solid: 0,
    /** Line/chunk scale. */
    line: 1,
  },
  thin: '',
  glsl: `
float sdBoxCandle(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdFlameDrop(vec2 p, float w, float h) {
  // Upright teardrop flame centred around y=0..h: plump round base tapering to a crisp flame tip.
  float ny = clamp(p.y / max(h, 0.01), -0.45, 1.0);
  float taper = clamp(1.0 - max(ny, 0.0) * 0.88, 0.14, 1.0);
  vec2 q = vec2(p.x / (w * taper), (p.y - h * 0.32) / (h * 0.68));
  return (length(q) - 1.0) * min(w * taper, h * 0.68);
}
vec4 shape(vec2 uv) {
  float settle = clamp(p_settle, 0.0, 1.0);
  if (settle >= 0.99) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  vec2 q = vec2(uv.x * ASPECT, uv.y);

  float rows = clamp(floor(p_rows + 0.5), 3.0, 6.0);
  float cols = clamp(floor(p_cols + 0.5), 3.0, 7.0);
  float gapScale = clamp(p_rowGap, 0.45, 1.75);
  float warmth = clamp(p_warmth, 0.35, 1.85);

  float ySpan = clamp(1.36 + 0.22 * (gapScale - 1.0), 1.16, 1.62);
  float yBot = -ySpan * 0.5;
  float yTop = ySpan * 0.5;
  if (q.y < yBot - 0.12 || q.y > yTop + 0.14) return vec4(0.0);

  float vRaw = clamp((q.y - yBot) / max(ySpan, 0.1), 0.0, 1.0);
  float vPersp = pow(vRaw, 1.282);
  float rowF = vPersp * rows;
  float iy = clamp(floor(rowF), 0.0, rows - 1.0);
  float rowDepth = iy / max(rows - 1.0, 1.0);

  // Farthest shelf holds the sleek amber horizon line rather than tall individual candle flames.
  if (iy >= rows - 1.5) return vec4(0.0);

  float y0 = yBot + pow(iy / rows, 0.78) * ySpan;
  float y1 = yBot + pow((iy + 1.0) / rows, 0.78) * ySpan;
  float tierH = max(0.08, y1 - y0);

  float maxHalfW = ASPECT * 0.86;
  float rowHalfW = maxHalfW * mix(1.0, 0.60, rowDepth);

  float wakeAt = rowDepth * 0.78;
  float lit = clamp((p_wave - wakeAt) / 0.22, 0.0, 1.0);
  if (lit <= 0.02) return vec4(0.0);

  // Candles dim down a beat ahead of their stone tile niches so zero orphan flames float after a shelf retires.
  float settlePos = mix(-0.14, 1.34, settle);
  float rowSettle = clamp((settlePos - rowDepth) / 0.30, 0.0, 1.0);
  float shrink = clamp(1.0 - rowSettle, 0.0, 1.0);
  if (shrink <= (S > 0.5 ? 0.34 : 0.03)) return vec4(0.0);

  float flare = exp(-pow(abs((p_wave - wakeAt - 0.13) / 0.15), 2.0));
  float sc = clamp(lit * 1.15, 0.0, 1.0) * shrink;

  float curHalfW = rowHalfW * (0.98 + 0.04 * lit) * (0.65 + 0.35 * shrink);
  float colSpan = curHalfW * 1.92;
  float colW = colSpan / cols;
  float gx = (q.x + colSpan * 0.5) / colW;
  float ix = clamp(floor(gx), 0.0, cols - 1.0);
  float cellX = -colSpan * 0.5 + (ix + 0.5) * colW;

  float hSeed = hash21(vec2(ix + 11.7, iy + 5.3 + floor(PLAY * 41.0)));
  float sway = sin(T * (6.5 + 4.0 * hSeed) + hSeed * 6.2831853) * 0.016 * (1.0 - rowDepth * 0.5);

  float ledgeH = clamp(tierH * (0.14 + 0.07 * gapScale), 0.022, 0.068) * sc;
  float baseY = y0 + ledgeH * 2.1;

  // Squat tallow candle wax stub standing inside each tile square.
  float waxW = min(colW * 0.14, 0.062 * mix(1.0, 0.62, rowDepth)) * sc;
  float waxH = clamp(tierH * 0.22, 0.026, 0.078) * (0.85 + 0.25 * hSeed) * sc;
  float dWax = sdBoxCandle(vec2(q.x - cellX, q.y - (baseY + waxH)), vec2(waxW, waxH), min(waxW, waxH) * 0.35);

  // Upright teardrop candle flame flaring cleanly above the wax stub.
  float flameH = clamp(tierH * (0.28 + 0.16 * warmth + 0.16 * flare), 0.04, 0.18) * sc;
  float flameW = max(waxW * (1.08 + 0.28 * flare), PIXEL * 0.95);
  vec2 fp = vec2(q.x - cellX - sway * clamp((q.y - (baseY + waxH * 2.0)) / max(flameH, 0.02), 0.0, 1.0), q.y - (baseY + waxH * 2.05));
  float dFlame = sdFlameDrop(fp, flameW, flameH);

  // Bright hot inner teardrop core.
  float dCore = sdFlameDrop(fp - vec2(0.0, flameH * 0.04), flameW * 0.52, flameH * 0.58);

  float mWax = fillw(dWax, 0.08);
  float mFlame = fillw(dFlame, 0.085);
  float mCore = fillw(dCore, 0.065);

  vec3 col = c1;
  float alpha = 0.0;

  if (mWax > 0.001) {
    col = c1;
    alpha = max(alpha, mWax);
  }
  if (mFlame > 0.001) {
    col = mix(col, c0, mFlame);
    alpha = max(alpha, mFlame);
  }
  if (mCore > 0.001) {
    col = mix(col, c2, mCore);
    alpha = max(alpha, mCore);
  }

  // Soft-theme warm candle aura around each flame.
  float auraR = (0.075 + 0.065 * warmth) * (1.0 + 0.45 * flare) * mix(1.0, 0.65, rowDepth);
  float aura = (1.0 - S) * EDGE * clamp(0.42 * warmth, 0.18, 0.78) * halo(max(dFlame, 0.0), auraR) * sc;
  if (aura > alpha) {
    col = mix(c0, c1, 0.35);
    alpha = aura;
  }

  float dAll = min(dWax, dFlame);
  float inkScale = max(1.0, 0.07 / max(flameW, 0.012));
  col = inked(col, dAll * inkScale);

  return vec4(col, clamp(alpha, 0.0, 1.0));
}
`,
});
