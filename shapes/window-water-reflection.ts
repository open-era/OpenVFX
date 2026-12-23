// Shapes for flickering window lights reflected across rippling water.
import { defineShape } from '../core/define.ts';

/**
 * A row of glowing, flickering windows above the waterline. Supports flat rectangular panes
 * (`arch = 0`) through tall Gothic pointed castle arches (`arch = 1`), divided by crisp cross
 * mullions, with expressive per-window organic candlelight flicker that loops seamlessly over U.
 * c0 is the main pane glow, c1 the hot flickering candle heart, c2 the window mullions and frame trim.
 */
export const litWindowRow = defineShape({
  name: 'lit-window-row',
  about: 'A row of flickering lit window panes with mullions and optional pointed arches.',
  params: { count: 4, arch: 0.45, flicker: 0.65, calm: 0, mullion: 0.14, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float n = clamp(floor(p_count + 0.5), 2.0, 6.0);
  float tauU = 6.2831853 * U * (1.0 - p_calm);
  float spanX = 0.80;
  float slot = (2.0 * spanX) / n;
  float hw = min(slot * 0.31, 0.22) * p_open;
  float hh = 0.78 * p_open;

  float dAll = 10.0;
  float bestFlk = 0.7;
  float bestMull = 0.0;
  float bestHot = 0.0;
  float bestRim = 0.0;

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float on = step(fi, n - 0.5);
    float cx = -spanX + slot * (min(fi, n - 1.0) + 0.5);
    float hVar = 1.0 + (fract(PLAY * 5.17 + fi * 0.43) - 0.5) * 0.10;
    float hhI = hh * hVar;
    vec2 q = vec2(uv.x - cx, uv.y + (hh - hhI));

    // Continuous SDF morphing from flat rectangle (arch=0) to pointed Gothic castle arch (arch=1).
    float a = clamp(p_arch, 0.0, 1.0);
    float dBox = max(abs(q.x) - hw, abs(q.y) - hhI);
    float archR = max(hw * (1.0 + 0.68 * a), 0.001);
    float archOff = archR - hw;
    float archSpanY = sqrt(max(archR * archR - archOff * archOff, 0.0001));
    float yScale = archSpanY / max(hhI, 0.001);
    float dArchTop = length(vec2(abs(q.x) + archOff, max(q.y, 0.0) * yScale)) - archR;
    float dUpper = mix(dBox, max(dArchTop, -q.y - hhI), a);
    float dWin = mix(10.0, q.y > 0.0 ? dUpper : dBox, on);

    // Seamless per-window candlelight flicker (<= 1 Hz base harmonics, distinct phase per window).
    float ph1 = fract(PLAY * 3.71 + fi * 0.37) * 6.2831853;
    float ph2 = fract(PLAY * 7.13 + fi * 0.61) * 6.2831853;
    float wave = (sin(tauU + ph1) + 0.62 * sin(tauU * 2.0 + ph2) + 0.34 * sin(tauU * 3.0 - ph1 * 1.3)) / 1.96;
    float baseBias = 0.62 + 0.18 * sin(fi * 2.3 + PLAY * 6.2831853);
    float flk = clamp(baseBias + p_flicker * 0.56 * wave, 0.16, 1.22);

    if (dWin < dAll) {
      dAll = dWin;
      bestFlk = flk;
      float ny = q.y / max(hhI, 0.001);
      float nx = q.x / max(hw, 0.001);
      // Dancing candle flame core rising and dipping in the lower-middle of the pane.
      float flameY = -0.22 + 0.22 * p_flicker * sin(tauU * 2.0 + ph2);
      float flameX = 0.14 * p_flicker * cos(tauU + ph1);
      float rFlame = length(vec2((nx - flameX) * 0.92, (ny - flameY) * 0.72));
      float coreRad = 0.58 + 0.42 * flk;
      bestHot = clamp((1.0 - smoothstep(0.06, coreRad, rFlame)) * clamp(flk * 1.05, 0.18, 1.0), 0.0, 1.0);
      // Crisp cross mullions (vertical bar + horizontal transom) scaled for readability.
      float barW = max(hw * p_mullion, PIXEL * 0.55);
      float barH = max(hhI * p_mullion * 0.52, PIXEL * 0.55);
      float dVert = abs(q.x) - barW;
      float dHorz = abs(q.y + hhI * 0.08) - barH;
      float dBar = min(dVert, dHorz);
      bestMull = fillw(dBar, 0.12) * step(0.01, p_mullion);
      // Crisp sash border rim.
      bestRim = 1.0 - smoothstep(0.0, max(hw * 0.17, PIXEL * 1.0), -dWin);
    }
  }

  float bodyA = fillw(dAll, 0.28) * step(0.02, p_open);
  float glowA = halo(max(dAll, 0.0), 0.09) * EDGE * 0.44 * clamp(bestFlk, 0.2, 1.1) * step(0.02, p_open);
  float a = clamp(max(bodyA * clamp(0.48 + 0.58 * bestFlk, 0.42, 1.0), glowA), 0.0, 1.0);
  if (EDGE <= 0.2) a = bodyA;

  vec3 paneRgb = mix(c0, c1, bestHot * 0.88);
  // Dimming windows deepen cleanly toward c2 so per-window flicker reads in flat themes too.
  paneRgb = mix(c2, paneRgb, clamp(0.18 + 0.84 * bestFlk, 0.18, 1.0));
  paneRgb = mix(paneRgb, c2, clamp(bestMull * 0.92 + bestRim * 0.56, 0.0, 0.95));

  vec3 rgb = bodyA > 0.05 ? inked(paneRgb, dAll) : mix(c0, c2, 0.3);
  return vec4(rgb, a);
}`,
});

/**
 * Warm light spill surrounding the row of lit windows. Soft themes draw a lush glowing aura
 * around each window that breathes with its candle flicker; flat themes draw a sleek contoured
 * halo rim framing each arched window rather than bulky circular blobs.
 * c0 is the inner spill (accent), c1 the outer warmth (secondary), c2 the bright touch (primary).
 */
export const windowHalo = defineShape({
  name: 'window-halo',
  about: 'Warm flickering halo spill radiating around a row of lit windows.',
  params: { count: 4, flicker: 0.65, calm: 0, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float n = clamp(floor(p_count + 0.5), 2.0, 6.0);
  float tauU = 6.2831853 * U * (1.0 - p_calm);
  float spanX = 0.74;
  float slot = (2.0 * spanX) / n;
  float rx = min(slot * 0.42, 0.28) * p_open;
  float ry = 0.74 * p_open;

  float dMin = 10.0;
  float bestFlk = 0.7;
  float sumGlow = 0.0;

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float on = step(fi, n - 0.5);
    float cx = -spanX + slot * (min(fi, n - 1.0) + 0.5);
    float ph1 = fract(PLAY * 3.71 + fi * 0.37) * 6.2831853;
    float ph2 = fract(PLAY * 7.13 + fi * 0.61) * 6.2831853;
    float wave = (sin(tauU + ph1) + 0.62 * sin(tauU * 2.0 + ph2) + 0.34 * sin(tauU * 3.0 - ph1 * 1.3)) / 1.96;
    float baseBias = 0.62 + 0.18 * sin(fi * 2.3 + PLAY * 6.2831853);
    float flk = clamp(baseBias + p_flicker * 0.56 * wave, 0.18, 1.2);

    vec2 q = vec2((uv.x - cx) / max(rx, 0.001), uv.y / max(ry, 0.001));
    // Contoured tall window-spill capsule for flat themes (tighter & taller than a round disc).
    float spillW = 0.68 + 0.18 * flk;
    float spillH = 0.72 + 0.14 * flk;
    vec2 bp = abs(vec2(q.x, q.y + 0.04)) - vec2(spillW * 0.48, spillH * 0.50);
    float dCap = mix(10.0, (length(max(bp, vec2(0.0))) + min(max(bp.x, bp.y), 0.0) - 0.32) * min(rx, ry), on);
    if (dCap < dMin) {
      dMin = dCap;
      bestFlk = flk;
    }
    float g = exp(-dot(q * vec2(0.88, 0.96), q * vec2(0.88, 0.96)) * 1.65) * flk * on;
    sumGlow += g;
  }

  float softA = clamp(sumGlow * 0.62, 0.0, 0.88) * step(0.02, p_open);
  float flatA = fillw(dMin, 0.25) * step(0.02, p_open);
  float a = EDGE > 0.2 ? softA : flatA;
  float coreMix = clamp(sumGlow * 0.55, 0.0, 1.0);
  // In flat themes keep a crisp un-muddied step between c0 (accent) and c1 (secondary).
  vec3 softRgb = mix(mix(c1, c0, clamp(0.28 + 0.64 * bestFlk, 0.0, 1.0)), c2, coreMix * 0.32);
  vec3 flatRgb = bestFlk > 0.62 ? c0 : c1;
  vec3 rgb = EDGE > 0.2 ? softRgb : flatRgb;
  return vec4(rgb, a);
}`,
});

/**
 * Shimmering vertical columns of window light reflected down across rippling water.
 * Each column aligns with its window above, flickers in exact sync, sways horizontally with
 * travelling water waves, and breaks into luminous horizontal wavelet bars as it stretches downward.
 * c0 is primary light, c1 shimmering crest accent, c2 deeper water-edge reflection.
 */
export const waterReflection = defineShape({
  name: 'water-reflection',
  about: 'Rippling vertical columns of flickering window light broken into horizontal water bars.',
  params: { count: 4, flicker: 0.65, waveFreq: 5, waveAmp: 0.55, calm: 0, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float n = clamp(floor(p_count + 0.5), 2.0, 6.0);
  float tauU = 6.2831853 * U * (1.0 - p_calm);
  float spanX = 0.79;
  float slot = (2.0 * spanX) / n;
  float baseHalfW = min(slot * 0.35, 0.24);

  // Depth runs 0 at top waterline (uv.y = 0.94) down to 1 at bottom foreground (uv.y = -0.94).
  float depth = clamp((0.94 - uv.y) / 1.88, 0.0, 1.0);
  float topEdge = (1.0 - smoothstep(0.87, 0.98, uv.y));
  float botEdge = smoothstep(-0.97, -0.58, uv.y);
  float envY = topEdge * botEdge;

  // Perspective-foreshortened horizontal water wavelets travelling smoothly over U.
  float py = pow(depth + 0.04, 0.78) * p_waveFreq * 6.2831853;
  float waveA = sin(py - tauU * 2.0 + sin(uv.x * 4.5 + tauU) * 0.45);
  float waveB = sin(py * 1.85 + tauU * 1.0 - uv.x * 3.0);
  float crest = 0.5 + 0.5 * (waveA * 0.68 + waveB * 0.32);

  float dAll = 10.0;
  float bestFlk = 0.7;
  float bestCrest = crest;
  float bestCenter = 0.0;

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float on = step(fi, n - 0.5);
    float cx = -spanX + slot * (min(fi, n - 1.0) + 0.5);
    float ph1 = fract(PLAY * 3.71 + fi * 0.37) * 6.2831853;
    float ph2 = fract(PLAY * 7.13 + fi * 0.61) * 6.2831853;
    float flkWave = (sin(tauU + ph1) + 0.62 * sin(tauU * 2.0 + ph2) + 0.34 * sin(tauU * 3.0 - ph1 * 1.3)) / 1.96;
    float baseBias = 0.62 + 0.18 * sin(fi * 2.3 + PLAY * 6.2831853);
    float flk = clamp(baseBias + p_flicker * 0.56 * flkWave, 0.18, 1.22);

    // Horizontal ripple sway increases with depth and waveAmp.
    float colPhase = fi * 1.37 + PLAY * 6.2831853;
    float sway = (sin(py * 0.90 - tauU * 2.0 + colPhase) * 0.62
                + sin(py * 1.65 + tauU + colPhase * 0.7) * 0.38)
                * (0.014 + 0.105 * p_waveAmp) * (0.16 + 0.90 * depth);

    // Column-local wavelet breakup: upper water stays cohesive, lower water splits into crisp horizontal bars.
    float localWave = 0.5 + 0.5 * sin(py * 1.08 - tauU * 2.0 + fi * 0.85 + sin(depth * 6.5 + tauU) * 0.45);
    float crestVal = localWave * 0.68 + crest * 0.32;
    float splitStrength = clamp(p_waveAmp * (0.65 + 0.55 * depth), 0.0, 1.0);
    float troughCut = smoothstep(0.28 + 0.16 * depth, 0.80, crestVal);
    float barMod = mix(0.95, 1.34 * troughCut, splitStrength);

    // Brighter flickering windows cast slightly longer, wider reflections on the water.
    float colLen = clamp(0.56 + 0.44 * flk, 0.38, 1.0) * p_open;
    float lenFade = 1.0 - smoothstep(colLen * 0.52, colLen, depth);
    float colW = baseHalfW * (0.90 + 0.56 * depth * (0.35 + 0.65 * p_waveAmp))
               * (0.52 + 0.54 * flk) * barMod * envY * lenFade * p_open;

    float dx = abs(uv.x - (cx + sway)) - colW;
    float dy = max(uv.y - 0.92, (0.94 - colLen * 1.86) - uv.y);
    float dCol = mix(10.0, max(dx, dy), on);

    if (dCol < dAll) {
      dAll = dCol;
      bestFlk = flk;
      bestCrest = crestVal;
      bestCenter = clamp(1.0 - abs(uv.x - (cx + sway)) / max(colW, 0.002), 0.0, 1.0);
    }
  }

  float bodyA = fillw(dAll, 0.18) * step(0.02, p_open);
  float softGlow = halo(max(dAll, 0.0), 0.095) * EDGE * 0.48 * bestCrest * envY * step(0.02, p_open);
  float a = EDGE > 0.2 ? clamp(max(bodyA * (0.64 + 0.36 * bestCrest) * clamp(0.56 + 0.48 * bestFlk, 0.4, 1.0), softGlow), 0.0, 1.0) : bodyA;

  // Clean saturated colour bands so complementary roles never muddy to grey-olive in flat themes.
  vec3 softCore = mix(c0, c1, smoothstep(0.45, 0.92, bestCrest) * 0.72);
  vec3 softEdge = mix(c0, c2, clamp(0.32 + 0.56 * depth, 0.0, 1.0));
  vec3 softRgb = mix(softEdge, softCore, clamp(bestCenter * (0.52 + 0.48 * bestFlk), 0.0, 1.0));

  vec3 flatRgb = c0;
  if (bestCrest > 0.74 && bestCenter > 0.32) {
    flatRgb = c1;
  } else if (depth > 0.52 && bestCenter < 0.52) {
    flatRgb = c2;
  }
  vec3 rgb = EDGE > 0.2 ? softRgb : flatRgb;
  return vec4(rgb, a);
}`,
});

/**
 * Sleek horizontal water-surface ripple streaks and broken shoreline shimmer framing the reflection.
 * Provides an unmistakable water surface read in both soft and flat themes.
 * c0 is secondary water tone, c1 accent crest glint, c2 primary reflected touch.
 */
export const waterRipples = defineShape({
  name: 'water-ripples',
  about: 'Horizontal shimmering water surface wavelets and broken shoreline glints.',
  params: { waveFreq: 5, waveAmp: 0.55, calm: 0, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float tauU = 6.2831853 * U * (1.0 - p_calm);
  float depth = clamp((0.96 - uv.y) / 1.92, 0.0, 1.0);
  float envX = (1.0 - smoothstep(0.45, 0.98, abs(uv.x)));
  float envY = (1.0 - smoothstep(0.82, 0.98, uv.y)) * smoothstep(-0.98, -0.58, uv.y);

  // Horizontal ripple bands (perspective-compressed near waterline).
  float freq = max(p_waveFreq * 0.95, 2.2);
  float rowCoord = pow(depth + 0.05, 0.78) * freq;
  float rowId = floor(rowCoord);
  float rowF = fract(rowCoord) - 0.5;

  // Break each horizontal ripple into sleek, elongated gliding dashes along X.
  float dir = mod(rowId, 2.0) < 0.5 ? 1.0 : -1.0;
  float rowSeed = fract(PLAY * 4.31 + rowId * 0.317);
  float dashPhase = uv.x * (1.7 + 1.4 * rowSeed) + dir * U * (1.0 - p_calm) + rowSeed * 6.2831853;
  float dashWave = sin(dashPhase * 3.14159265 + sin(tauU + rowId) * 0.42 * p_waveAmp);

  // Keep strokes slender and graceful across all depths (no chubby ovals near the bottom).
  float baseThick = (0.042 + 0.046 * p_waveAmp) * (0.72 + 0.18 * (1.0 - depth));
  float minPixThick = PIXEL * freq * 0.42;
  float halfThick = max(baseThick, minPixThick) * smoothstep(0.18, 0.82, dashWave) * envX * envY * p_open;
  float dLine = (abs(rowF) - halfThick) / max(freq * 0.85, 1.0);

  // Broken organic shoreline ripple dashes near uv.y = 0.89.
  float shoreBreak = smoothstep(-0.10, 0.68, sin(uv.x * 7.5 - tauU + PLAY * 6.2831853));
  float shoreW = max(0.014 + 0.010 * shoreBreak, PIXEL * 0.5) * shoreBreak * envX * p_open;
  float dShore = abs(uv.y - 0.89) - shoreW;
  float d = min(dLine, dShore);

  float a = fillw(d, 0.08) * step(0.02, p_open);
  float softBoost = EDGE > 0.2 ? (0.45 + 0.45 * smoothstep(0.20, 0.92, dashWave)) : 1.0;
  float isShore = step(dShore, dLine);
  vec3 softRgb = mix(c0, c1, clamp(0.30 + 0.58 * smoothstep(0.20, 0.92, dashWave), 0.0, 1.0));
  softRgb = mix(softRgb, c2, isShore * 0.55);
  vec3 flatRgb = isShore > 0.5 ? c2 : (dashWave > 0.72 ? c1 : c0);
  vec3 rgb = EDGE > 0.2 ? softRgb : flatRgb;
  return vec4(rgb, a * softBoost);
}`,
});
