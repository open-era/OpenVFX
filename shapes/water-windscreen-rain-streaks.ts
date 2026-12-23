// Shapes for water.windscreen-rain-streaks: curved aircraft cockpit windscreen canopy frame
// and racing, jerking, pairwise-merging raindrop beads with thin wet trails.
import { defineShape } from '../core/define.ts';

/**
 * Curved trapezoidal aircraft cockpit windscreen / canopy arch with metallic struts,
 * subtle rain-washed glass tint, top brow condensation rim, and diagonal canopy reflection.
 * c0: cockpit canopy struts & frame (secondary), c1: rain-tinted glass & upper brow sheen (primary),
 * c2: diagonal glass glare & wet brow highlight (core).
 */
export const canopyGlassPane = defineShape({
  name: 'canopy-glass-pane',
  about:
    'A curved aircraft cockpit windscreen frame with angled side mullions, arched top bow and tinted rain glass. ' +
    'c0 is the canopy frame, c1 the wet glass sheen, c2 the glossy glare highlight.',
  params: {
    aspect: 1.42,
    tint: 0.55,
    solid: 0,
    chunk: 1,
    wetness: 1,
  },
  thin: '',
  glsl: `
// Signed distance to the curved cockpit windscreen glass silhouette (negative inside).
float canopySdf(vec2 p) {
  // Arched top canopy bow curving gently downward at left/right sides.
  float topY = 0.66 - 0.14 * p.x * p.x;
  // Slightly curved lower instrument cowl lip.
  float botY = -0.60 - 0.05 * p.x * p.x;
  // Angled cockpit side mullions narrowing slightly toward the top bow.
  float yNorm = clamp((p.y - botY) / max(topY - botY, 0.1), 0.0, 1.0);
  float halfW = mix(1.18, 0.90, yNorm);
  float dSide = abs(p.x) - halfW;
  float dTop = p.y - topY;
  float dBot = botY - p.y;
  // Rounded interior corners where mullions meet the canopy bow.
  vec2 v = vec2(max(dSide, 0.0), max(max(dTop, dBot), 0.0));
  return length(v) + min(max(dSide, max(dTop, dBot)), 0.0) - 0.06;
}
vec4 paneOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 p = vec2(uv.x * ASPECT, uv.y);

  float dGlass = canopySdf(p);
  float frameW = max(0.088 * p_chunk, 1.4 * px);
  float dOuter = dGlass - frameW;
  // Thin central cockpit divider strut (subtle aerodynamic canopy spine at x = 0).
  float dSpine = max(abs(p.x) - max(0.024 * p_chunk, 0.75 * px), dGlass);

  float outerMask = fillw(dOuter, 0.45);
  float glassMask = fillw(dGlass, 0.4);
  float frameMask = clamp(outerMask * (1.0 - glassMask * 0.92), 0.0, 1.0);
  float spineMask = fillw(dSpine, 0.3) * 0.55;

  // Canopy struts & lower instrument brow in vivid c0 (secondary) with bevel glint c2.
  float frameShade = clamp(0.45 + 0.45 * (p.y + 0.6) / 1.3, 0.0, 1.0);
  vec3 frameCol = mix(c0 * mix(0.68, 0.84, S), mix(c0, c1, 0.35), frameShade);
  float innerBevel = stroke(dGlass, max(0.02 * p_chunk, 0.8 * px));
  frameCol = mix(frameCol, c2, innerBevel * 0.65);

  // Subtle wet rain-washed glass interior (kept sheer so racing beads and trails pop sharply!).
  float wet = clamp(p_wetness, 0.3, 1.8);
  // Diagonal soft windscreen reflection band (accent c2) tucked in the upper-right glass corner.
  float diag = exp(-pow(abs((p.x * 0.65 - p.y * 0.85 - 0.16) / 0.24), 2.0)) * smoothstep(-0.28, 0.42, p.x);
  float browPool = smoothstep(0.32, 0.64, p.y + 0.14 * p.x * p.x) * glassMask;
  float softGlassA = glassMask * clamp((0.14 + 0.18 * diag + 0.22 * browPool) * clamp(p_tint, 0.25, 1.2) * wet, 0.0, 0.48);
  vec3 glassCol = mix(c0 * 0.55, c1, 0.58 + 0.22 * browPool);
  glassCol = mix(glassCol, c2, clamp(diag * 0.78 + browPool * 0.45, 0.0, 0.9));

  // Flat themes (toon / pixel): crisp opaque frame arch + upper-right accent glass reflection slash + wet top brow.
  float dGlare1 = abs(p.x * 0.68 - p.y * 0.82 - 0.20) - max(0.052 * p_chunk, 1.2 * px);
  float glareCorner = smoothstep(0.10, 0.24, p.x) * smoothstep(-0.04, 0.14, p.y);
  float glareBand = fillw(dGlare1, 0.3) * glassMask * glareCorner;
  float flatTintA = glassMask * 0.0;
  float flatBrow = fillw(abs(p.y - (0.62 - 0.14 * p.x * p.x)) - max(0.038 * p_chunk, 1.0 * px), 0.3) * glassMask;

  vec4 outCol = vec4(glassCol, mix(softGlassA, flatTintA, S));
  outCol = paneOver(vec4(c2, glareBand * S * 0.95), outCol);
  outCol = paneOver(vec4(mix(c1, c2, 0.75), flatBrow * S), outCol);
  outCol = paneOver(vec4(mix(c0 * 0.74, c1, 0.32), spineMask * mix(0.55, 0.75, S)), outCol);
  outCol = paneOver(vec4(inked(frameCol, dOuter), frameMask), outCol);

  // Soft outer rim glow on soft themes: warm upper brow reflection shifts toward accent c2.
  float haloA = (1.0 - S) * EDGE * halo(max(dOuter, 0.0), 0.15) * 0.38;
  vec3 haloCol = mix(c1, c2, clamp(0.28 + 0.52 * smoothstep(-0.25, 0.55, p.y), 0.0, 0.85));
  outCol = paneOver(outCol, vec4(haloCol, haloA));

  return outCol;
}`,
});

/**
 * Gathering, jerking, pairwise-merging raindrop beads and their thin wet trails sliding down the canopy.
 * Up to 5 merging pairs (10 beads) in 5 loop iterations; wraps seamlessly over U in 0..1.
 * c0: wet trails & beads (primary), c1: refracted rim & merged trail edge (accent), c2: specular bead core (core).
 */
export const canopyBeadStreaks = defineShape({
  name: 'canopy-bead-streaks',
  about:
    'Raindrops gathering at the top canopy brow, sliding down in short jerks with thin wet trails, merging pairwise and accelerating. ' +
    'c0 is the wet trail, c1 the refracted accent rim, c2 the bright bead highlight.',
  params: {
    beads: 6,
    speed: 1,
    trailW: 1,
    beadSize: 1,
    jerk: 1,
    solid: 0,
    chunk: 1,
    phase: 0,
  },
  thin: '',
  glsl: `
float canopyGlassMask(vec2 p) {
  float topY = 0.64 - 0.14 * p.x * p.x;
  float botY = -0.58 - 0.05 * p.x * p.x;
  float yNorm = clamp((p.y - botY) / max(topY - botY, 0.1), 0.0, 1.0);
  float halfW = mix(1.14, 0.86, yNorm);
  float d = max(abs(p.x) - halfW, max(p.y - topY, botY - p.y));
  return fillw(d, 0.3);
}
// Jerky stick-slip vertical progression: pauses briefly then surges forward.
float jerkProgress(float t, float jAmt, float off) {
  float j = clamp(jAmt, 0.1, 2.0) * 0.042;
  return clamp(t + j * sin(t * 18.849556 + off), 0.0, 1.0);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float inside = canopyGlassMask(p);
  if (inside < 0.002) return vec4(0.0);

  float count = clamp(p_beads, 2.0, 10.0);
  float tw = max(0.024 * clamp(p_trailW, 0.45, 2.0) * mix(1.0, 1.25 * p_chunk, S), 0.9 * px);
  float br = max(0.056 * clamp(p_beadSize, 0.5, 1.85) * mix(1.0, 1.12, S), 1.2 * px);
  float sp = clamp(p_speed, 0.4, 2.3);
  // Trail reach stretches further down the glass at higher slideSpeed while wrapping seamlessly on U.
  float reach = clamp(0.68 + 0.24 * sp, 0.66, 1.15);

  float trailAccum = 0.0;
  float mergeAccum = 0.0;
  float beadAccum = 0.0;
  float specAccum = 0.0;
  float glowAccum = 0.0;

  // 5 pairwise racing lanes (up to 10 beads). Each pair gathers at the top bow, jerks downward,
  // merges at yMerge into one larger accelerated drop, and leaves a gleaming wet streak.
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float pairStart = fi * 2.0;
    float onA = step(pairStart + 0.5, count);
    float onB = step(pairStart + 1.5, count);
    if (onA > 0.5) {
      float h0 = fract(p_phase * 1.7 + fi * 0.371 + 0.13);
      float h1 = fract(p_phase * 2.3 + fi * 0.619 + 0.41);
      // Evenly distributed horizontal base across the canopy (-0.74 .. +0.74) with subtle jitter.
      float xBase = mix(-0.74, 0.74, (fi + 0.5) / 5.0) + (h0 - 0.5) * 0.10;
      float sep = 0.13 + 0.06 * h1;
      float xA0 = xBase - sep;
      float xB0 = xBase + sep;
      float xMerge = xBase + (h1 - 0.5) * 0.04;

      // Seamless 0..1 cycle time for this pair.
      float cyc = fract(U + h0);
      // Top bow height at xBase.
      float yTop = 0.60 - 0.14 * xBase * xBase;
      float yMerge = mix(0.08, -0.08, h1);
      float yBot = -0.58 - 0.05 * xBase * xBase;

      // Phase 1 (cyc 0..0.52): beads A & B gather at the top bow and jerk down converging toward xMerge.
      float tPre = clamp(cyc / 0.52, 0.0, 1.0);
      float jA = jerkProgress(tPre, p_jerk, fi * 2.1);
      float jB = jerkProgress(clamp((cyc - 0.04) / 0.48, 0.0, 1.0), p_jerk, fi * 2.1 + 1.8);
      float yA = mix(yTop, yMerge, jA);
      float yB = mix(yTop, yMerge, jB);
      float xA = mix(xA0, xMerge, jA * jA);
      float xB = mix(xB0, xMerge, jB * jB);

      // Phase 2 (cyc 0.52..0.96): merged drop accelerates rapidly down to the lower cowl sill.
      float tPost = clamp((cyc - 0.52) / 0.44, 0.0, 1.0);
      float accel = pow(tPost, 1.45) * min(1.0, reach);
      float yM = mix(yMerge, yBot, accel);
      float xM = xMerge + 0.025 * sin(tPost * 6.2831853 + fi);

      // Smooth fade at very start (gathering) and very end (draining into lower cowl).
      float lifeEnv = smoothstep(0.0, 0.07, cyc) * (1.0 - smoothstep(0.90, 0.99, cyc));
      float preOn = step(cyc, 0.54) * lifeEnv;
      float postOn = step(0.50, cyc) * lifeEnv;

      // Thin wet trails behind bead A and bead B above their current positions.
      float sA = clamp((yTop - p.y) / max(yTop - yMerge, 0.08), 0.0, 1.0);
      float xTrA = mix(xA0, xMerge, sA * sA);
      float inTrA = step(yA, p.y) * step(p.y, yTop) * smoothstep(yTop + 0.01, yTop - 0.08, p.y);
      float dTrA = abs(p.x - xTrA) - tw * (0.48 + 0.48 * sA);
      float trFadeA = mix(0.36, 1.0, clamp(1.0 - (p.y - yA) / 0.62, 0.0, 1.0));
      trailAccum = max(trailAccum, fillw(dTrA, 0.22) * inTrA * trFadeA * (1.0 - smoothstep(0.72, 0.96, cyc)) * onA);

      if (onB > 0.5) {
        float xTrB = mix(xB0, xMerge, sA * sA);
        float inTrB = step(yB, p.y) * step(p.y, yTop) * smoothstep(yTop + 0.01, yTop - 0.08, p.y);
        float dTrB = abs(p.x - xTrB) - tw * (0.48 + 0.48 * sA);
        float trFadeB = mix(0.36, 1.0, clamp(1.0 - (p.y - yB) / 0.62, 0.0, 1.0));
        trailAccum = max(trailAccum, fillw(dTrB, 0.22) * inTrB * trFadeB * (1.0 - smoothstep(0.72, 0.96, cyc)));
      }

      // Thicker accelerated merged wet trail tapering seamlessly from yMerge down to yM.
      float sM = clamp((yMerge - p.y) / max(yMerge - yBot, 0.08), 0.0, 1.0);
      float xTrM = xMerge + 0.025 * sin(sM * 6.2831853 + fi);
      float joinTaper = smoothstep(yMerge + 0.04, yMerge - 0.10, p.y);
      float inTrM = step(yM, p.y) * step(p.y, yMerge + 0.03) * postOn;
      float dTrM = abs(p.x - xTrM) - tw * mix(0.85, 1.48, joinTaper);
      float trFadeM = mix(0.42, 1.0, clamp(1.0 - (p.y - yM) / 0.58, 0.0, 1.0)) * (0.45 + 0.55 * joinTaper);
      mergeAccum = max(mergeAccum, fillw(dTrM, 0.22) * inTrM * trFadeM);
      glowAccum = max(glowAccum, (1.0 - S) * EDGE * halo(max(dTrM, 0.0), tw * 1.8) * inTrM * trFadeM * 0.36);

      // Crisp glossy teardrop beads (sleek glass meniscus, tight refraction halo).
      float dBeadA = length((p - vec2(xA, yA)) * vec2(1.22, 0.78)) - br * 0.80;
      float bA = fillw(dBeadA, 0.14) * preOn * onA;
      float sGlintA = fillw(length(p - vec2(xA + br * 0.22, yA + br * 0.24)) - br * 0.32, 0.12) * preOn * onA;
      beadAccum = max(beadAccum, bA);
      specAccum = max(specAccum, sGlintA);
      glowAccum = max(glowAccum, (1.0 - S) * EDGE * halo(max(dBeadA, 0.0), br * 0.85) * preOn * onA * 0.45);

      if (onB > 0.5) {
        float dBeadB = length((p - vec2(xB, yB)) * vec2(1.22, 0.78)) - br * 0.76;
        float bB = fillw(dBeadB, 0.14) * preOn;
        float sGlintB = fillw(length(p - vec2(xB + br * 0.20, yB + br * 0.22)) - br * 0.30, 0.12) * preOn;
        beadAccum = max(beadAccum, bB);
        specAccum = max(specAccum, sGlintB);
        glowAccum = max(glowAccum, (1.0 - S) * EDGE * halo(max(dBeadB, 0.0), br * 0.80) * preOn * 0.42);
      }

      // Larger, sleeker merged teardrop bead + brief crisp coalescence shimmer at merge junction.
      float mergeFlash = exp(-pow(abs((cyc - 0.52) / 0.06), 2.0));
      float mergePop = 1.0 + 0.26 * mergeFlash;
      float dBeadM = length((p - vec2(xM, yM)) * vec2(1.30, 0.62)) - br * 1.18 * mergePop;
      float bM = fillw(dBeadM, 0.15) * postOn;
      float sGlintM = fillw(length(p - vec2(xM + br * 0.26, yM + br * 0.32)) - br * 0.42, 0.14) * postOn;
      beadAccum = max(beadAccum, bM);
      specAccum = max(specAccum, sGlintM);
      glowAccum = max(glowAccum, (1.0 - S) * EDGE * halo(max(dBeadM, 0.0), br * 1.15) * postOn * (0.48 + 0.45 * mergeFlash));
    }
  }

  // Composite trails (c0), merged channels & beads (c1 accent), and bead specular cores (c2 core).
  float a = clamp(max(max(max(trailAccum * 0.85, mergeAccum * 0.96), beadAccum), glowAccum), 0.0, 1.0) * inside;
  vec3 col = mix(c0, c1, clamp(mergeAccum * 0.88 + beadAccum * 0.82 + glowAccum * 0.75, 0.0, 0.96));
  col = mix(col, c2, clamp(specAccum * 0.95 + beadAccum * 0.18, 0.0, 0.95));

  return vec4(col, a);
}`,
});
