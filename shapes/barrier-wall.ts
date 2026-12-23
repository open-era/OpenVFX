import { defineShape } from '../core/define.ts';

/**
 * The glowing floor emitter seam running along x across the barrier's width.
 * Draws out horizontally on start, holds with a gentle harmonic pulse, and narrows/shrinks shut on stop.
 */
export const floorSeam = defineShape({
  name: 'floor-seam',
  about: 'A glowing floor emitter line running along x, expanding across the doorway width and shrinking cleanly on stop.',
  params: {
    span: 0.84,
    thick: 0.16,
    aspect: 6,
    solid: 0,
    pulse: 1,
  },
  glsl: `float sdRect(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float span = max(0.02, p_span);
  float w = p_thick;
  float alive = step(mix(0.004, 0.022, S), w) * step(0.04, span);
  float pxW = PIXEL > 0.0 ? max(w, PIXEL * 0.65 * alive) : w;
  float ax = clamp(abs(uv.x) / span, 0.0, 1.0);
  // Slight rounded cap taper at the two ends of the floor rail.
  float endCap = mix(1.0, 0.55, pow(ax, 4.0));
  float hw = pxW * endCap;
  float d = sdRect(vec2(uv.x * p_aspect, uv.y), vec2(span * p_aspect, hw));
  float breath = 1.0 - 0.14 * p_pulse * (0.5 + 0.5 * cos(TURN * U)) * (1.0 - S);
  float inside = fillw(d, max(0.06, hw * 1.8)) * alive;
  float glowR = min(0.28, 0.08 + hw * 1.8);
  float g = (1.0 - S) * EDGE * 0.72 * halo(max(d, 0.0), glowR) * alive * breath;
  float a = max(inside, g);
  float spine = clamp(1.0 - abs(uv.y) / max(hw, 0.012), 0.0, 1.0);
  vec3 fillCol = mix(c0, c1, spine * spine * (0.7 + 0.3 * breath));
  vec3 body = mix(fillCol, inked(fillCol, d), smoothstep(0.05, 0.12, hw));
  vec3 col = mix(mix(c2, c0, 0.5), body, inside);
  return vec4(col, a);
}`,
});

/**
 * A flat upright energy wall panel rising from the floor seam (y = -SPAN_Y) to full height (y = +SPAN_Y).
 * Features a bright top edge, bright floor seam, faint upward-travelling scan lines, a soft tech grid,
 * and a localized hit-brightening hotspot when the game supplies a hit position.
 */
export const barrierPanel = defineShape({
  name: 'barrier-panel',
  about: 'An upright translucent energy wall panel with bright top/bottom rails, upward scan lines, a soft grid and hit flash.',
  params: {
    rise: 1,
    aspect: 1.6,
    cellsX: 8,
    cellsY: 5,
    grid: 1,
    scans: 2,
    edgeW: 0.055,
    solid: 0,
    hitX: 0,
    hitY: 0.5,
    hitGlow: 0,
  },
  glsl: `float sdRect(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
vec4 panelOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  const float SX = 0.86;
  const float SY = 0.84;
  float S = clamp(p_solid, 0.0, 1.0);
  float rise = clamp(p_rise, 0.0, 1.0);
  float alive = step(mix(0.015, 0.04, S), rise);
  float y0 = -SY;
  float y1 = mix(-SY, SY, rise);
  float ym = 0.5 * (y0 + y1);
  float hy = max(0.008, 0.5 * (y1 - y0));

  // Signed distance to the active rising wall rectangle, scaled by aspect so left/right edges match top/bottom weight.
  float dBox = sdRect(vec2(uv.x * p_aspect, uv.y - ym), vec2(SX * p_aspect, hy));
  float inBox = fillw(dBox, 0.06) * alive;

  // Normalised wall coordinates: wx in 0..1 across width, wy in 0..1 from floor to full height (stationary pattern as panel rises/drains!).
  float wx = (uv.x + SX) / (2.0 * SX);
  float wy = (uv.y + SY) / (2.0 * SY);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Soft circular hit brightening spot on the grid when the game supplies a strike position (hitX in -1..1, hitY in 0..1).
  vec2 hitDelta = vec2((uv.x / SX - p_hitX) * 0.5 * p_aspect, wy - p_hitY);
  float hitR = length(hitDelta);
  float hitBoost = clamp(p_hitGlow, 0.0, 1.5) * exp(-hitR * hitR * 14.0);
  float hitRing = clamp(p_hitGlow, 0.0, 1.5) * stroke(abs(hitR - 0.16), max(0.02, 0.85 * px)) * inBox;

  // Subtle translucent energy film on soft themes (secondary body tint, brightening toward primary at top/bottom rails).
  float vEdge = (1.0 - smoothstep(0.0, 0.55, abs(uv.y - y1))) * 0.55 + (1.0 - smoothstep(0.0, 0.45, abs(uv.y - y0))) * 0.55;
  float hEdge = (1.0 - smoothstep(0.0, 0.32, SX - abs(uv.x))) * 0.45;
  float breath = 0.9 + 0.1 * cos(TURN * U);
  float filmA = (1.0 - S) * inBox * clamp(0.16 + 0.22 * max(vEdge, hEdge) + 0.28 * hitBoost, 0.0, 0.78) * breath;
  vec4 col = vec4(mix(c2, c0, 0.32 * vEdge), filmA);

  // Soft rectilinear tech grid anchored to world wall coordinates (does not stretch while rising or draining).
  // Painted in c2 (secondary) so multi-colour palettes cleanly separate the interior grid from the primary rails.
  float scanTurns = floor(p_scans + 0.5);
  float sweepDist = abs(fract(wy - U * max(1.0, floor(scanTurns * 0.5 + 0.5)) + 0.5) - 0.5);
  float sweep = scanTurns > 0.5 ? (1.0 - smoothstep(0.0, 0.14, sweepDist)) : 0.0;
  float cx = max(2.0, floor(p_cellsX + 0.5));
  float cy = max(2.0, floor(p_cellsY + 0.5));
  vec2 gUv = vec2(wx * cx, wy * cy);
  vec2 gDist = abs(fract(gUv + 0.5) - 0.5);
  // Distance to nearest vertical or horizontal grid line, in uv.y units.
  float dGx = gDist.x * (2.0 * SX * p_aspect / cx);
  float dGy = gDist.y * (2.0 * SY / cy);
  float dGrid = min(dGx, dGy);
  float gStr = clamp(p_grid, 0.0, 2.0);
  float lw = (0.011 + 0.006 * gStr) * (1.0 + 0.35 * hitBoost);
  // Attenuate dense-grid sweep brightness slightly so fine meshes stay crisp and translucent instead of blowing out.
  float denseDamp = 1.0 / (1.0 + 0.045 * max(0.0, cx - 8.0));
  float gridSoft = max(stroke(dGrid, lw), EDGE * 0.65 * halo(dGrid, lw * 2.0)) * gStr * (0.34 + 0.22 * sweep * denseDamp + 0.85 * hitBoost);
  // Keep flat-theme interior grid finer than the bold top and floor rails so the frame hierarchy reads clearly.
  float wS = max(0.011 * gStr * (1.0 + 0.55 * hitBoost), max(0.55 * px, 0.65 * PIXEL));
  float aaS = 0.5 * fwidth(dGrid) + 1e-5;
  float gridFlat = (PIXEL > 0.0 ? stroke(dGrid, wS) : 1.0 - smoothstep(wS - aaS, wS + aaS, abs(dGrid))) * step(0.15, gStr);
  float gridA = inBox * mix(clamp(gridSoft, 0.0, 0.92), gridFlat, S);
  vec3 gridCol = mix(c2, c1, clamp((0.12 + 0.34 * sweep * denseDamp) * (1.0 - S) + 0.78 * hitBoost, 0.0, 1.0));
  col = panelOver(vec4(gridCol, gridA), col);

  // Subtle crisp hit impact ripple on the panel face when the game triggers a strike.
  col = panelOver(vec4(c1, hitRing * 0.85), col);

  // Bold bright top edge (riding up as the panel rises and draining down on stop) and bold bright floor seam.
  float ew = max(0.02, p_edgeW);
  float railW = max(ew * mix(1.0, 1.45, S), PIXEL * 1.15 * S);
  float dTop = sdRect(vec2(uv.x * p_aspect, uv.y - y1), vec2(SX * p_aspect, railW * 0.5));
  float dBot = sdRect(vec2(uv.x * p_aspect, uv.y - y0), vec2(SX * p_aspect, railW * 0.55));
  float dRails = min(dTop, dBot);
  float railsIn = fillw(dRails, max(0.05, railW * 1.4)) * alive;
  float railsHalo = (1.0 - S) * EDGE * 0.76 * halo(max(dRails, 0.0), min(0.13, railW * 1.9)) * alive;
  float railsA = max(railsIn, railsHalo);
  float railCore = clamp(1.0 - min(abs(uv.y - y1), abs(uv.y - y0)) / max(railW * 0.5, 0.01), 0.0, 1.0);
  vec3 railCol = mix(c0, c1, 0.42 + 0.58 * railCore);
  vec3 railBody = mix(railCol, inked(railCol, dRails), smoothstep(0.06, 0.14, railW) * S);
  col = panelOver(vec4(mix(c0, railBody, railsIn), railsA), col);

  return col;
}`,
});

/**
 * The accent emitter jambs and upward-travelling holographic scan lines drawn across the barrier wall.
 * Separate from barrierPanel so the accent colour role and scan/post layer can be styled or toggled independently.
 */
export const barrierScan = defineShape({
  name: 'barrier-scan',
  about: 'Vertical side emitter posts and upward-travelling holographic scan lines framing the barrier wall.',
  params: {
    rise: 1,
    aspect: 1.6,
    cellsX: 8,
    grid: 1,
    scans: 2,
    edgeW: 0.055,
    solid: 0,
    hitX: 0,
    hitY: 0.5,
    hitGlow: 0,
  },
  glsl: `float sdRect(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
vec4 scanOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  const float SX = 0.86;
  const float SY = 0.84;
  float S = clamp(p_solid, 0.0, 1.0);
  float rise = clamp(p_rise, 0.0, 1.0);
  float alive = step(mix(0.015, 0.04, S), rise);
  float y0 = -SY;
  float y1 = mix(-SY, SY, rise);
  float ym = 0.5 * (y0 + y1);
  float hy = max(0.008, 0.5 * (y1 - y0));

  float dBox = sdRect(vec2(uv.x * p_aspect, uv.y - ym), vec2(SX * p_aspect, hy));
  float inBox = fillw(dBox, 0.06) * alive;

  float wx = (uv.x + SX) / (2.0 * SX);
  float wy = (uv.y + SY) / (2.0 * SY);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  vec2 hitDelta = vec2((uv.x / SX - p_hitX) * 0.5 * p_aspect, wy - p_hitY);
  float hitR = length(hitDelta);
  float hitBoost = clamp(p_hitGlow, 0.0, 1.5) * exp(-hitR * hitR * 14.0);

  // Upward-travelling scan lines: repeats an exact whole number of cycles per period U so loops are seamless.
  float scanTurns = floor(p_scans + 0.5);
  float scanPhase = wy * 7.0 - U * scanTurns;
  float scanWave = pow(0.5 + 0.5 * cos(TURN * scanPhase), 5.0);
  float sweepDist = abs(fract(wy - U * max(1.0, floor(scanTurns * 0.5 + 0.5)) + 0.5) - 0.5);
  float sweep = scanTurns > 0.5 ? (1.0 - smoothstep(0.0, 0.14, sweepDist)) : 0.0;
  float scanSoft = (0.14 * scanWave + 0.24 * sweep);
  // Crisp thin upward scan bar on flat themes (toon/pixel): dashed over a grid, solid when grid is off.
  float dScanFlat = sweepDist * (2.0 * SY);
  float wScanFlat = max(0.014, max(0.65 * px, 0.85 * PIXEL));
  float aaScan = 0.5 * fwidth(dScanFlat) + 1e-5;
  float scanLineFlat = (PIXEL > 0.0 ? stroke(dScanFlat, wScanFlat) : 1.0 - smoothstep(wScanFlat - aaScan, wScanFlat + aaScan, dScanFlat));
  float scanDash = mix(1.0, step(0.20, fract(wx * max(3.0, floor(p_cellsX + 0.5)))), step(0.15, clamp(p_grid, 0.0, 2.0)));
  float scanFlat = scanLineFlat * scanDash * step(0.25, rise);
  float scanA = inBox * mix(scanSoft, scanFlat, S) * step(0.5, scanTurns);
  vec4 col = vec4(mix(c0, c1, (0.28 + 0.28 * sweep) * (1.0 - S)), scanA);

  // Crisp vertical side emitter posts framing the left and right doorway jambs (painted in c0 = accent).
  float ew = max(0.02, p_edgeW);
  float postW = max(ew * mix(0.72, 1.05, S), PIXEL * 1.05 * S);
  float dSide = sdRect(vec2((abs(uv.x) - SX) * p_aspect, uv.y - ym), vec2(postW * 0.5, hy));
  float sideIn = fillw(dSide, max(0.04, postW)) * alive;
  float sideHalo = (1.0 - S) * EDGE * 0.55 * halo(max(dSide, 0.0), min(0.09, postW * 1.6)) * alive;
  float sideA = max(sideIn, sideHalo);
  vec3 postCol = mix(c0, c1, clamp((0.25 + 0.45 * sweep) * (1.0 - S) + 0.4 * hitBoost, 0.0, 1.0));
  vec3 postBody = mix(postCol, inked(postCol, dSide), smoothstep(0.06, 0.14, postW) * S);
  col = scanOver(vec4(mix(c0, postBody, sideIn), sideA * mix(0.92, 1.0, S)), col);

  return col;
}`,
});
