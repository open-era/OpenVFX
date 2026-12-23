// Shapes for ambient.almond-sack-spill: plump woven jute grain sack with flared cloth ruffle & splitting seam,
// and courtyard flagstones with a growing conical heap of pale almonds.
import { defineShape } from '../core/define.ts';

/** Plump leaning woven burlap grain sack whose stitched side seam rips open and sags as almonds pour out. */
export const wovenJuteSack = defineShape({
  name: 'woven-jute-sack',
  about: 'A plump leaning woven jute sack with flared bunched neck, hemp rope tie, and a splitting side seam.',
  params: {
    open: 1,
    seamOpen: 0.8,
    seamW: 1,
    sag: 0,
    lightBg: 0,
  },
  glsl: `float sdSackBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  if (p_open < 0.14) return vec4(0.0);
  vec2 p = uv / max(p_open, 0.14);
  p.y += p_sag * 0.09 * (1.0 - clamp(p.y + 0.65, 0.0, 1.0));
  // Natural slumped lean toward the pouring seam on the right (+x).
  vec2 q = rot2(-0.16 - 0.10 * p_sag) * p;

  // Plump pear-shaped heavy grain sack body: wide settled base, rounded belly, tapered cinched neck.
  float ny = clamp((q.y + 0.65) / 1.25, 0.0, 1.0);
  float pear = mix(1.24, 0.56, pow(ny, 1.35)) + 0.12 * sin(ny * 3.14159);
  float sW = 0.46 * pear * (1.0 - 0.10 * p_sag);
  float sH = 0.50 * (1.0 - 0.08 * p_sag);
  float dBelly = sdSackBox(vec2(q.x, q.y + 0.14), vec2(sW, sH), min(sW * 0.55, 0.24));

  // Flared bunched burlap cloth fan / twin ruffled ears above the cinched rope tie (reads unmistakably as a cloth sack!).
  vec2 earP = q - vec2(0.0, 0.50 - 0.05 * p_sag);
  float fanFlare = 1.0 + 0.65 * clamp((earP.y + 0.06) / 0.22, 0.0, 1.0);
  float dLeftEar = sdSackBox(rot2(0.28) * (earP - vec2(-0.10, 0.04)), vec2(0.14 * fanFlare, 0.11), 0.06);
  float dRightEar = sdSackBox(rot2(-0.28) * (earP - vec2(0.10, 0.04)), vec2(0.14 * fanFlare, 0.11), 0.06);
  float dRuffle = min(dLeftEar, dRightEar);
  float dSack = min(dBelly, dRuffle);
  float sackCov = fillw(dSack, 0.30);

  // Cinched hemp rope tie + dangling knotted cord tails around the gathered neck (accent colour c2).
  vec2 ropeP = q - vec2(0.0, 0.36 - 0.04 * p_sag);
  float dRope = sdSackBox(ropeP, vec2(0.25, 0.055), 0.032);
  float dKnot = length(ropeP - vec2(-0.16, -0.04)) - 0.062;
  float dTail = sdSackBox(rot2(0.35) * (ropeP - vec2(-0.22, -0.14)), vec2(0.032, 0.11), 0.02);
  float dCord = min(dRope, min(dKnot, dTail));
  float cordCov = fillw(dCord, 0.18);

  // Woven burlap cross-hatch weave texture inside the sack body.
  float isPix = step(0.001, PIXEL);
  vec2 weaveUv = q * (EDGE > 0.2 ? 15.0 : 9.5);
  float warp = abs(fract(weaveUv.x) - 0.5);
  float weft = abs(fract(weaveUv.y) - 0.5);
  float weavePattern = (step(0.32, warp) + step(0.32, weft)) * 0.5 * (1.0 - 0.45 * isPix);

  // Soft cloth fold creases radiating down from the cinched neck.
  float fold = 0.5 + 0.5 * sin(q.x * 16.0 - q.y * 4.5);
  float roundShade = clamp(0.62 - q.x * 0.48 + q.y * 0.28 + 0.08 * fold, 0.38, 1.15);
  vec3 juteCol = c0 * (0.72 + 0.32 * roundShade);
  juteCol = mix(juteCol, mix(c0, c2, 0.42), weavePattern * 0.36);

  // Classic woven bazaar grain-sack shoulder stripe (gives accent c2 a natural, rich share across all themes).
  float stripeDist = abs(q.y - (0.12 - 0.04 * p_sag));
  float stripeMask = (1.0 - smoothstep(0.055, 0.075, stripeDist)) * sackCov;
  juteCol = mix(juteCol, mix(c2, c0, 0.16), stripeMask * 0.88);

  // Vertical stitched side seam along the right edge (+x) that splits open into a V-lip!
  float lipX = 0.48 * (1.0 - 0.08 * p_sag);
  float lipY = -0.12;
  float gapH = (0.16 + 0.11 * clamp(p_seamW, 0.4, 2.0)) * clamp(p_seamOpen, 0.0, 1.0);
  float gapW = (0.085 + 0.060 * clamp(p_seamW, 0.4, 2.0)) * clamp(p_seamOpen, 0.0, 1.0);
  vec2 seamP = q - vec2(lipX - gapW * 0.18, lipY);
  float dSeam = sdSackBox(seamP, vec2(max(gapW, 0.01), max(gapH, 0.01)), min(gapW, gapH) * 0.65);
  float seamCov = fillw(dSeam, 0.16) * step(0.04, p_seamOpen) * sackCov;

  // Frayed stitched lip collar & broken cross-stitches around the tear (accent c2).
  float lipRing = stroke(dSeam - 0.028, 0.026) * step(0.04, p_seamOpen) * sackCov;

  // Pale almond fill spilling out of the split seam (primary c1).
  vec3 almondFill = mix(c1, mix(c1, vec3(1.0), 0.35 * (1.0 - p_lightBg)), 0.48);
  vec3 col = juteCol;
  col = mix(col, almondFill, seamCov);
  col = mix(col, c2, clamp(max(cordCov, lipRing * 0.90), 0.0, 1.0));

  float solidCov = max(sackCov, cordCov);
  float dSolid = min(dSack, dCord);
  float inkD = dSolid * max(1.0, 0.14 / max(sW, 1e-4));
  vec3 finalCol = inked(col, inkD);

  if (EDGE > 0.2) {
    float edgeGuard = (1.0 - smoothstep(0.78, 1.0, length(uv)));
    float warmRim = EDGE * 0.28 * p_seamOpen * halo(max(dSeam, 0.0), 0.24) * edgeGuard;
    vec3 outCol = mix(c1, finalCol, clamp(solidCov, 0.0, 1.0));
    return vec4(outCol, clamp(max(solidCov, warmRim) * edgeGuard, 0.0, 1.0));
  }

  return vec4(finalCol, solidCov);
}`,
});

/** Courtyard flagstones spanning under the sack and spill, with a growing conical mound of pale almonds. */
export const flagstoneNutHeap = defineShape({
  name: 'flagstone-nut-heap',
  about: 'Courtyard flagstone blocks with a raised sack ledge and a growing mound of pale spilled almonds.',
  params: {
    open: 1,
    fill: 0.7,
    heapH: 1,
    heapOffX: 0.45,
    lightBg: 0,
  },
  glsl: `float sdHeapBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  if (p_open < 0.14) return vec4(0.0);
  float ratio = SIZE.x / max(SIZE.y, 1e-4);
  vec2 q = vec2(uv.x * ratio, uv.y);

  // Extended courtyard flagstones spanning both under the leaning sack (left) and under the almond spill (right).
  float stoneW = 0.88 * ratio * (0.35 + 0.65 * p_open);
  float stoneH = 0.17 * p_open;
  float stoneY = -0.40;
  float dStones = sdHeapBox(q - vec2(0.0, stoneY), vec2(stoneW, stoneH), stoneH * 0.35);

  // Subtle low stone plinth/step on the left supporting the leaning jute sack so it sits grounded!
  float stepW = 0.34 * ratio * (0.35 + 0.65 * p_open);
  float stepH = 0.15 * p_open;
  float dStep = sdHeapBox(q - vec2(-0.48 * ratio, stoneY + stoneH * 0.95), vec2(stepW, stepH), stepH * 0.32);
  float dBase = min(dStones, dStep);
  float stoneCov = fillw(dBase, 0.22);

  // Mortar joints between courtyard flagstones.
  float j1 = stroke(q.x + stoneW * 0.42, max(0.018, PIXEL * 0.55));
  float j2 = stroke(q.x, max(0.018, PIXEL * 0.55));
  float j3 = stroke(q.x - stoneW * 0.42, max(0.018, PIXEL * 0.55));
  float joints = max(j1, max(j2, j3)) * stoneCov;
  vec3 stoneCol = mix(c1 * (0.68 + 0.18 * p_lightBg), c1 * 0.38, joints * 0.78);

  // Growing conical mound of pale almonds piling atop the right flagstones (primary c0 + accent c2 crest & speckles).
  float grow = clamp(p_fill, 0.0, 1.0) * p_open;
  float heapCov = 0.0;
  float dHeap = 9.0;
  vec3 heapCol = c0;

  if (grow > 0.04) {
    float hw = (0.24 + 0.34 * grow) * ratio * 0.82;
    float hh = (0.14 + 0.36 * grow * clamp(p_heapH, 0.4, 1.8));
    float baseLine = stoneY + stoneH * 0.72;
    vec2 hp = q - vec2(p_heapOffX * ratio, baseLine);
    float nx = clamp(hp.x / max(hw, 0.05), -1.0, 1.0);
    float moundTop = hh * pow(max(0.0, cos(nx * 1.5707963)), 1.35);
    float bumpiness = 0.028 * sin(hp.x * 24.0 + PLAY * 6.2831) * step(abs(nx), 0.92);
    float dTop = hp.y - (moundTop + bumpiness);
    float dBot = -hp.y - 0.04;
    float dSides = abs(hp.x) - hw;
    dHeap = max(max(dTop, dBot), dSides);
    heapCov = fillw(dHeap, 0.22);

    float isPix = step(0.001, PIXEL);
    vec2 nutGrid = vec2(hp.x * 9.5, hp.y * 14.0);
    vec2 nutCell = floor(nutGrid);
    vec2 nutF = fract(nutGrid) - 0.5;
    float rnd = hash21(mod(nutCell, 31.0) + vec2(PLAY * 17.0, 3.1));
    float nutDot = 1.0 - smoothstep(0.18, 0.42, length(nutF * vec2(0.85, 1.35)));
    float sunlitTop = smoothstep(0.15 * hh, 0.85 * hh, hp.y);

    vec3 paleNut = mix(c0, vec3(1.0), 0.24 * (1.0 - p_lightBg) * sunlitTop);
    heapCol = mix(mix(c0, c1, 0.28), paleNut, clamp(sunlitTop * 0.8 + 0.25, 0.0, 1.0));
    heapCol = mix(heapCol, c2, nutDot * (0.55 + 0.35 * step(0.38, rnd)) * (1.0 - 0.30 * isPix));
    float crestMask = stroke(dTop + 0.025, 0.036) * heapCov;
    heapCol = mix(heapCol, c2, crestMask * 0.82);
  }

  vec3 col = mix(stoneCol, heapCol, clamp(heapCov, 0.0, 1.0));
  float solidCov = max(stoneCov, heapCov);
  float dSolid = min(dBase, dHeap);
  float inkD = dSolid * max(1.0, 0.14 / max(stoneH, 1e-4));
  vec3 finalCol = inked(col, inkD);

  if (EDGE > 0.2) {
    float edgeGuard = (1.0 - smoothstep(0.78, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.76, 1.0, abs(uv.y)));
    float softGlow = EDGE * 0.32 * grow * halo(max(dHeap, 0.0), 0.24) * edgeGuard;
    vec3 outCol = mix(mix(c0, c2, 0.35), finalCol, clamp(solidCov, 0.0, 1.0));
    return vec4(outCol, clamp(max(solidCov, softGlow) * edgeGuard, 0.0, 1.0));
  }

  return vec4(finalCol, solidCov);
}`,
});
