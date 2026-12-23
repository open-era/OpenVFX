// Custom shapes for screen.photo-finish-strip-camera: an optical photo-finish strip camera viewfinder frame with
// millisecond column timing ticks, and a sliding vertical slit-exposure band that brightens one column at a time.
import { defineShape } from '../core/define.ts';

/**
 * The optical photo-finish strip camera viewfinder frame & timing scale.
 * Draws a precision outer aperture bezel (`c0`), recessed matte viewfinder border & race-lane guide lines (`c1`),
 * and top/bottom column timing ruler ticks (`c2`) whose active index mark tracks `p_scan` across the frame.
 */
export const stripCameraFrame = defineShape({
  name: 'strip-camera-frame',
  about: 'An optical photo-finish strip camera viewfinder bezel with corner brackets, lane guides and a timing tick ruler.',
  params: {
    scan: 0,
    ticks: 16,
    scale: 1,
    glowAmt: 0.8,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float s = max(p_scale, 0.001);
  vec2 q = uv / s;

  // Outer viewfinder frame comfortably inside [-0.84, 0.84] x [-0.74, 0.74]
  vec2 outerH = vec2(0.82, 0.72);
  vec2 innerH = vec2(0.72, 0.54);
  vec2 bo = abs(q) - (outerH - vec2(0.04));
  float dOuter = (length(max(bo, vec2(0.0))) + min(max(bo.x, bo.y), 0.0) - 0.04) * s;
  vec2 bi = abs(q) - (innerH - vec2(0.02));
  float dInner = (length(max(bi, vec2(0.0))) + min(max(bi.x, bi.y), 0.0) - 0.02) * s;
  // Hollow viewfinder bezel border
  float dBezel = max(dOuter, -dInner);

  // Subtle horizontal race-track lane dividers inside the aperture window (y = -0.22, 0, +0.22)
  float laneY = abs(mod(q.y + 0.11, 0.22) - 0.11);
  float dLanes = max(laneY - 0.013, max(abs(q.x) - 0.70, abs(q.y) - 0.44)) * s;

  // Top & bottom column timing ruler ticks along y = ±0.63
  float tCount = max(p_ticks, 6.0);
  float span = 1.40;
  float pitch = span / tCount;
  float tIdx = clamp(floor((q.x + 0.70) / pitch), 0.0, tCount - 1.0);
  float tx = -0.70 + (tIdx + 0.5) * pitch;
  float major = step(0.5, 1.0 - step(0.5, mod(tIdx, 4.0)));
  float tickH = mix(0.036, 0.062, major);
  float dTick = max(abs(q.x - tx) - 0.015, abs(abs(q.y) - 0.63) - tickH) * s;

  // Active timing tick highlight tracking the moving hairwire coordinate
  float wireX = -0.70 + p_scan * 1.40;
  float nearWire = exp(-pow(abs((tx - wireX) / max(pitch * 1.25, 0.08)), 2.0));

  float vis = step(0.12, p_scale);
  float cBezel = fill(dBezel) * vis;
  float cLanes = fillw(dLanes, 0.042 * s) * vis * (1.0 - flatMode * 0.35);
  float cTick = fillw(dTick, 0.052 * s) * vis;

  // Soft translucent exposure chamber backdrop on soft themes only (zero grey fill in flat themes)
  float chamberSoft = (1.0 - flatMode) * fill(dInner) * 0.22 * vis;
  float bloom = (1.0 - flatMode) * EDGE * (0.30 + 0.20 * p_glowAmt) * vis
    * halo(max(dBezel, 0.0), 0.085)
    * (1.0 - smoothstep(0.86, 0.97, max(abs(uv.x), abs(uv.y))));

  float solid = max(max(cBezel, cTick), cLanes * 0.52);
  float cover = max(solid, max(chamberSoft, bloom));

  // Colour: bezel frame (c1 main rails + c0 corner brackets), lane guides (c1), timing ruler ticks (c2)
  float cornerMask = step(0.56, abs(q.x)) * step(0.42, abs(q.y));
  vec3 bezelCol = mix(c1, c0, 0.25 + 0.75 * cornerMask);
  vec3 tickCol = mix(c2, mix(c2, c0, 0.35), nearWire);

  vec3 inkedBezel = inked(bezelCol, dBezel * 1.2);
  vec3 rgb = mix(c1, inkedBezel, clamp(cBezel, 0.0, 1.0));
  rgb = mix(rgb, c1, clamp(cLanes * (1.0 - cBezel), 0.0, 1.0));
  rgb = mix(rgb, inked(tickCol, dTick * 1.6), clamp(cTick, 0.0, 1.0));

  return vec4(rgb, clamp(cover, 0.0, 1.0));
}`,
});

/**
 * The sliding vertical slit-exposure column band inside the photo-finish strip camera.
 * Divides the track window into `p_columns` discrete vertical slit columns; as `p_scan` (0..1) sweeps across,
 * each column brightens sharply (`c0` -> blazing `c1` core) as the hairwire crosses it, trails an accented edge glow
 * (`c2`) scaled by `p_edgeGlow` and `p_colWidth`, and goes dark again once the wire has moved on.
 */
export const slitExposureBand = defineShape({
  name: 'slit-exposure-band',
  about: 'Vertical slit-camera columns that brighten one by one as the metal hairwire sweeps across and dim behind it.',
  params: {
    scan: 0,
    columns: 16,
    colWidth: 1,
    edgeGlow: 0.8,
    scale: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float s = max(p_scale, 0.001);
  vec2 q = uv / s;

  // Exposure aperture window strictly inside [-0.71, 0.71] x [-0.52, 0.52]
  vec2 winH = vec2(0.71, 0.52);
  vec2 bw = abs(q) - winH;
  float dWin = (length(max(bw, vec2(0.0))) + min(max(bw.x, bw.y), 0.0)) * s;
  float inWin = fillw(dWin, 0.06 * s) * step(0.12, p_scale);

  // Discrete slit column indexing across [-0.71, +0.71]
  float cols = max(p_columns, 6.0);
  float span = 1.42;
  float pitch = span / cols;
  float colIdx = clamp(floor((q.x + 0.71) / pitch), 0.0, cols - 1.0);
  float colCenter = -0.71 + (colIdx + 0.5) * pitch;
  float normCol = (colIdx + 0.5) / cols;

  // Signed horizontal distance from the sliding hairwire position (wrapped seamlessly for sustained loop)
  float wireX = -0.71 + p_scan * span;
  float diff = fract(p_scan - normCol + 1.0);
  // Active exposure window width controlled by p_colWidth
  float decay = mix(10.5, 3.0, clamp((p_colWidth - 0.45) / 1.45, 0.0, 1.0));
  float trail = exp(-diff * decay) * (1.0 - smoothstep(0.90, 1.0, diff));
  float direct = exp(-pow(abs(min(diff, 1.0 - diff) / (0.048 * p_colWidth)), 2.0));
  float exposure = clamp(max(trail, direct), 0.0, 1.0);

  // Crisp column separation gap so individual exposed slit columns read clearly
  float colHalfW = pitch * 0.42;
  float dCol = (abs(q.x - colCenter) - colHalfW) * s;
  float colMask = fillw(dCol, max(colHalfW * 1.8 * s, 0.04));

  // Subtle horizontal finish-line streak modulation inside the exposed column (racer lane silhouettes passing the slit)
  float laneStreak = 0.68 + 0.32 * sin(q.y * 14.0 + colIdx * 1.3);

  // Flat themes: crisp binary column bars that light up and step off cleanly (no low-alpha grey ghosting!)
  float flatActive = step(0.22, exposure);
  float colAlpha = mix(exposure * (0.52 + 0.48 * laneStreak), flatActive, flatMode);

  // Edge glow fringe right beside the active hairwire slit
  float slitDist = abs(q.x - wireX);
  float edgeFringe = exp(-pow(abs(slitDist / (0.06 * p_colWidth + 0.035 * p_edgeGlow)), 2.0));
  float softHalo = (1.0 - flatMode) * EDGE * (0.38 + 0.48 * p_edgeGlow) * edgeFringe * inWin;

  float cover = max(inWin * colMask * colAlpha, softHalo);

  // Colour: trailing exposed columns glow accent (c2) -> primary (c0) -> blazing core (c1) right at the hairwire
  vec3 trailCol = mix(c2, c0, smoothstep(0.32, 0.78, exposure));
  vec3 litCol = mix(trailCol, c1, smoothstep(0.70, 0.98, exposure));
  // Boost accent rim sheen on edge glow
  litCol = mix(litCol, c2, clamp((1.0 - exposure) * 0.65 * p_edgeGlow, 0.0, 0.72));

  float inkD = dCol * max(1.0, 0.12 / max(colHalfW * s, 0.015));
  vec3 inkedCol = inked(litCol, inkD);
  vec3 rgb = mix(c2, inkedCol, clamp(colMask * flatMode + (1.0 - flatMode) * 0.85, 0.0, 1.0));

  return vec4(rgb, clamp(cover, 0.0, 1.0));
}`,
});
