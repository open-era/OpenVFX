// Custom shapes for nature.vegetation-front-advance: the 3/4 perspective plain slab split by an advancing
// knife-edge verdure seam (fully green tufted meadow behind, bare weathered flagstones ahead), curved knee-high
// grass shoots erupting along the diagonal frontier, and crisp sunlit dew glints twinkling on the blade tips.
// All geometry stays inside the quad borders so halos never clip, and flat themes draw crisp solid bands.
import { defineShape } from '../core/define.ts';

/**
 * 3/4-perspective tapered ground terrace split by a razor-bright advancing knife-edge seam: full lush meadow
 * verdure with subtle organic grass tuft blades behind the seam (left), dry weathered running-bond cracked
 * flagstones ahead (right). Ground tiles scroll smoothly leftward into the advancing line on an exact seamless loop.
 * Paint with color 'primary' (verdure turf), color2 'secondary' (bare cracked stone), color3 'accent' (knife-edge seam).
 */
export const verdurePlainSplit = defineShape({
  name: 'verdure-plain-split',
  about: 'A 3/4 perspective plain slab split by a bright advancing knife-edge seam between lush turf and bare stone.',
  params: { scale: 1, phase: 0, edgeW: 1, depth: 1, surge: 1, px: 0, base: 0 },
  glsl: `float slabHash(vec2 id) {
  vec2 q = fract(id * vec2(0.1031, 0.1030));
  q += dot(q, q.yx + 33.33);
  return fract((q.x + q.y) * q.x);
}

vec4 shape(vec2 uv) {
  float sc = clamp(p_scale, 0.0, 1.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  if (sc <= (cel > 0.5 ? 0.22 : 0.04)) return vec4(c0, 0.0);

  vec2 p = uv / max(sc, 0.1);
  if (abs(p.x) > 0.94 || abs(p.y) > 0.94) return vec4(c0, 0.0);

  // 3/4 perspective tapered ground terrace top face (wider at front y=-0.42, narrower at far back y=+0.44)
  // joined seamlessly to a vertical earth/bedrock front cliff cross-section skirt (y=-0.42..-0.62).
  float yNorm = clamp((p.y + 0.42) / 0.86, 0.0, 1.0);
  float halfW = mix(0.84, 0.66, yNorm);
  vec2 qTop = vec2(abs(p.x) - (halfW - 0.055), abs(p.y - 0.01) - 0.375);
  float sdTop = length(max(qTop, vec2(0.0))) + min(max(qTop.x, qTop.y), 0.0) - 0.055;

  vec2 qSkirt = vec2(abs(p.x) - (0.84 - 0.055), abs(p.y + 0.47) - 0.105);
  float sdSkirt = length(max(qSkirt, vec2(0.0))) + min(max(qSkirt.x, qSkirt.y), 0.0) - 0.055;
  float dSlab = min(sdTop, sdSkirt);

  float maskSlab = mix(fillw(dSlab, 0.24), step(dSlab, 0.0), hard);
  float maskTop = mix(fillw(sdTop, 0.24), step(sdTop, 0.0), hard);
  float edgeFade = (1.0 - smoothstep(0.80, 0.94, abs(p.x))) * (1.0 - smoothstep(0.80, 0.94, abs(p.y)));
  float haloAmt = (1.0 - p_base) * (1.0 - cel) * halo(max(dSlab, 0.0), 0.10) * 0.36 * edgeFade;
  float a = clamp(max(maskSlab, haloAmt), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);
  if (p_base > 0.5) {
    float sa = clamp(0.06 + 0.04 * p_surge, 0.06, 0.14);
    float frontBase = 0.05 - 0.14 * p.y + sa * sin(p_phase * 6.2831853) + 0.045 * sin(p.y * 6.0 - p_phase * 6.2831853);
    vec3 bedrock = mix(c1 * 0.42, c0 * 0.44, step(p.x, frontBase));
    return vec4(bedrock, maskSlab);
  }

  // Diagonal 3/4 advancing knife-edge seam with organic traveling wave (exact period over p_phase in [0, 1]).
  float tau = 6.2831853;
  float surgeA = clamp(0.06 + 0.04 * p_surge, 0.06, 0.14);
  float frontX = 0.05 - 0.14 * p.y + surgeA * sin(p_phase * tau) + 0.045 * sin(p.y * 6.0 - p_phase * tau);
  float dx = p.x - frontX;

  // Scrolling ground x moving leftward into the advancing front: p_phase * 0.5 wraps exact integers under *4.0!
  float scrollX = p.x + p_phase * 0.5;

  // Weathered running-bond stone flagstones ahead of the seam (dx > 0).
  float sRow = floor(p.y * 5.5 + 3.0);
  float sOdd = mod(sRow, 2.0);
  vec2 stoneUV = vec2(scrollX * 4.0 + 0.5 * sOdd, p.y * 5.5 + 3.0);
  vec2 stoneId = floor(stoneUV);
  float stoneRnd = slabHash(vec2(mod(stoneId.x, 8.0), stoneId.y));
  vec2 sf = fract(stoneUV) - 0.5;
  float mortar = max(step(0.435, abs(sf.x)), step(0.415, abs(sf.y)));
  float bevelHi = step(0.30, sf.y) * (1.0 - mortar);
  // Sparse weathered fissure on ~35% of slabs with varied angle so stone reads natural, not repetitive.
  float crackSlope = stoneRnd > 0.80 ? -0.75 : 0.9;
  float hasCrack = step(0.64, stoneRnd);
  float microCrack = hasCrack * step(abs(sf.x * crackSlope + sf.y - (stoneRnd - 0.78) * 0.6), 0.028) * step(abs(sf.x), 0.34);
  float stoneCrack = max(mortar, microCrack * 0.72);

  // Fully lush organic grass carpet behind the seam (dx < 0) with varied miniature grass-tuft chevrons & meadow bands.
  float gd = clamp(p_depth, 0.35, 1.8);
  float gRow = floor(p.y * 6.0 + 3.0);
  float gOdd = mod(gRow, 2.0);
  vec2 turfUV = vec2(scrollX * 4.0 + 0.5 * gOdd, p.y * 6.0 + 3.0);
  vec2 turfId = floor(turfUV);
  float turfRnd = slabHash(vec2(mod(turfId.x, 8.0), turfId.y));
  vec2 tf = fract(turfUV) - vec2(0.5 + (turfRnd - 0.5) * 0.16, 0.42);
  // 3-blade tiny grass-tuft crown silhouette (center + flanking angled sprigs)
  float sprigC = step(abs(tf.x), 0.055 * (1.0 - clamp(tf.y * 2.2, 0.0, 0.9))) * step(-0.14, tf.y) * step(tf.y, 0.24);
  float sprigL = step(abs(tf.x + 0.11 + tf.y * 0.45), 0.045) * step(-0.14, tf.y) * step(tf.y, 0.16);
  float sprigR = step(abs(tf.x - 0.11 - tf.y * 0.45), 0.045) * step(-0.14, tf.y) * step(tf.y, 0.16);
  float grassTuft = max(sprigC, max(sprigL, sprigR));
  // Gentle organic dappled meadow contour bands across the carpet (wraps seamlessly over scrollX * 4.0).
  float meadowBand = 0.5 + 0.5 * sin(scrollX * 4.0 * tau * 0.5 + sin(p.y * 9.0) * 1.1);
  float meadowStep = mix(meadowBand, step(0.42, meadowBand), cel);
  float depthGrad = (1.0 - smoothstep(-0.80, 0.0, dx));

  // Subtle elevated turf step shadow cast onto the bare stone just ahead of the seam.
  float lipShadow = smoothstep(0.0, 0.015, dx) * (1.0 - smoothstep(0.02, 0.10, dx));

  // Hard, bright knife-edge seam dividing greenery from bare stone (width scales with p_edgeW).
  float seamHW = mix(0.050, 0.135, clamp((p_edgeW - 0.45) / 1.45, 0.0, 1.0));
  if (hard > 0.5) seamHW = max(seamHW, PIXEL * 1.45);
  float sdSeam = abs(dx) - seamHW;
  float seamMask = mix(fillw(sdSeam, 0.26), step(sdSeam, 0.0), hard) * maskTop;
  float seamGlow = (1.0 - cel) * halo(max(sdSeam, 0.0), 0.12) * 0.74 * maskTop;
  float isGreen = mix(1.0 - smoothstep(-0.018, 0.018, dx), step(dx, 0.0), cel);

  // Bare stone in weathered c1 with per-slab tonal variation, recessed mortar, and subtle top bevels.
  float stoneShade = mix(0.74, 0.90, stoneRnd);
  vec3 stoneCol = mix(c1 * stoneShade, c1 * 0.44, stoneCrack * 0.84);
  stoneCol = mix(stoneCol, mix(c1, c2, 0.18), bevelHi * 0.28);
  stoneCol = mix(stoneCol, c1 * 0.36, lipShadow * 0.55);

  // Full-coverage lush verdure carpet in rich c0 with deep forest troughs and bright sunlit grass-tuft highlights.
  vec3 greenDeep = mix(c0 * 0.76, c0 * 0.48, clamp((gd - 0.35) / 1.45, 0.0, 1.0));
  vec3 greenMid = mix(c0 * 0.96, c0 * 0.80, clamp((gd - 0.35) / 1.45, 0.0, 1.0) * 0.55);
  vec3 greenTip = mix(c0, c2, clamp(0.58 + 0.22 * gd, 0.55, 0.88));
  vec3 greenCol = mix(greenDeep, greenMid, clamp(0.45 + 0.40 * meadowStep + 0.15 * (1.0 - depthGrad), 0.0, 1.0));
  greenCol = mix(greenCol, greenTip, clamp(grassTuft * (0.76 + 0.18 * gd), 0.0, 0.94));

  vec3 topCol = mix(stoneCol, greenCol, isGreen);
  topCol = mix(topCol, c2, clamp(seamGlow * 0.74, 0.0, 0.76));
  topCol = mix(topCol, c2, clamp(seamMask * 0.96, 0.0, 0.98));

  // Front cross-section cliff face: stratified stone ahead, root-laced verdant turf cap behind, crisp bright seam cut!
  float cliffStrata = step(0.0, sin((p.y + 0.5) * 44.0));
  vec3 stoneSkirt = mix(c1 * 0.50, c1 * 0.38, cliffStrata * 0.55);
  vec3 turfSkirt = mix(c0 * 0.64, c0 * 0.38, (1.0 - smoothstep(-0.56, -0.43, p.y)));
  float frontSeamX = 0.05 - 0.14 * (-0.42) + surgeA * sin(p_phase * tau) + 0.045 * sin(-0.42 * 6.0 - p_phase * tau);
  float frontCut = mix(fillw(abs(p.x - frontSeamX) - seamHW * 1.05, 0.28), step(abs(p.x - frontSeamX), seamHW * 1.05), hard);
  float frontGreen = mix(1.0 - smoothstep(-0.02, 0.02, p.x - frontSeamX), step(p.x, frontSeamX), cel);
  vec3 skirtCol = mix(stoneSkirt, turfSkirt, frontGreen);
  skirtCol = mix(skirtCol, c2, frontCut * 0.94);

  vec3 col = mix(skirtCol, topCol, maskTop);
  if (uStyle.z > 0.0 && maskSlab > 0.05) {
    col = inked(col, dSlab);
    if (maskTop > 0.5 && abs(sdTop) < 0.03) col = inked(col, sdTop);
  }
  return vec4(col, a);
}`,
});

/**
 * Curved knee-high grass blades and unfurling fern shoots rising cleanly along the exact diagonal advancing
 * knife-edge seam, swaying in sync with the traveling ground wave and leaning forward with advance speed.
 * Paint with color 'primary' (lush blades), color2 'accent' (sunlit upper blade tips), color3 'secondary' (root stems).
 */
export const verdureFrontSprouts = defineShape({
  name: 'verdure-front-sprouts',
  about: 'Curved knee-high grass blades and shoots erupting along the diagonal advancing verdure seam.',
  params: { scale: 1, phase: 0, height: 1, depth: 1, surge: 1, px: 0 },
  glsl: `float segD(vec2 p, vec2 a, vec2 b, out float h) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float sc = clamp(p_scale, 0.0, 1.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  if (sc <= (cel > 0.5 ? 0.22 : 0.04)) return vec4(c0, 0.0);

  vec2 p = uv / max(sc, 0.1);
  if (abs(p.x) > 0.92 || abs(p.y) > 0.92) return vec4(c0, 0.0);

  float tau = 6.2831853;
  float hScale = clamp(0.45 + 0.36 * p_height, 0.45, 1.08);
  float surgeA = clamp(0.06 + 0.04 * p_surge, 0.06, 0.14);
  float leanBoost = clamp(0.80 + 0.22 * p_surge, 0.80, 1.32);
  float minW = hard > 0.5 ? PIXEL * 1.25 : 0.0;

  float bestD = 9.0;
  float bestH = 0.0;

  // 8 curved botanical grass blades aligned to the exact diagonal slab seam (ySlab in [-0.38, +0.38], quad offset -0.22).
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float norm = (fi / 7.0) * 2.0 - 1.0;
    float ySlab = norm * 0.38;
    float baseY = ySlab - 0.22;
    float baseX = 0.05 - 0.14 * ySlab + surgeA * sin(p_phase * tau) + 0.045 * sin(ySlab * 6.0 - p_phase * tau);

    float alt = mod(fi, 2.0) * 2.0 - 1.0;
    float sway = 0.065 * sin(p_phase * tau + fi * 1.25);
    float bladeH = (0.34 + 0.10 * sin(fi * 2.3 + 0.4)) * hScale;
    float leanX = ((alt > 0.0 ? 0.18 : -0.09) + 0.05 * cos(fi * 1.8) + sway) * leanBoost;

    vec2 aPt = vec2(baseX, baseY);
    vec2 mPt = vec2(baseX + leanX * 0.36, baseY + bladeH * 0.58);
    vec2 bPt = vec2(baseX + leanX, baseY + bladeH);

    float h1;
    float d1 = segD(p, aPt, mPt, h1);
    float w1 = max(mix(0.056, 0.040, h1), minW);
    float sd1 = d1 - w1;
    if (sd1 < bestD) {
      bestD = sd1;
      bestH = h1 * 0.52;
    }

    float h2;
    float d2 = segD(p, mPt, bPt, h2);
    float w2 = max(mix(0.040, 0.014, h2), minW);
    float sd2 = d2 - w2;
    if (sd2 < bestD) {
      bestD = sd2;
      bestH = 0.52 + h2 * 0.48;
    }
  }

  float mask = mix(fillw(bestD, 0.26), step(bestD, 0.0), hard);
  float edgeFade = (1.0 - smoothstep(0.78, 0.92, abs(p.x))) * (1.0 - smoothstep(0.78, 0.92, abs(p.y)));
  float haloAmt = (1.0 - cel) * halo(max(bestD, 0.0), 0.10) * 0.44 * edgeFade;
  float a = clamp(max(mask, haloAmt), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);

  // Shaded root stem (c2) -> lush vibrant blade body (c0) -> sunlit dew-bright upper tips (c1).
  float gd = clamp(p_depth, 0.35, 1.8);
  vec3 col = mix(c2 * 0.68, c0, smoothstep(0.0, 0.22, bestH));
  col = mix(col, c1, clamp(smoothstep(0.28, 0.74, bestH) * (0.82 + 0.16 * gd), 0.0, 0.98));
  if (uStyle.z > 0.0 && mask > 0.05) {
    col = inked(col, bestD);
  }
  return vec4(col, a);
}`,
});

/**
 * Sunlit four-point dew glints twinkling rhythmically right along the curved advancing blade tips.
 * Paint with color 'accent' (bright glint core), color2 'primary' (rays), color3 'secondary' (outer sheen).
 */
export const verdureDewSparks = defineShape({
  name: 'verdure-dew-sparks',
  about: 'Sunlit dew glints twinkling rhythmically along the advancing knee-high verdure blade tips.',
  params: { scale: 1, phase: 0, height: 1, surge: 1, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sc = clamp(p_scale, 0.0, 1.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  if (sc <= (cel > 0.5 ? 0.20 : 0.04)) return vec4(c0, 0.0);

  vec2 p = uv / max(sc, 0.1);
  if (abs(p.x) > 0.92 || abs(p.y) > 0.92) return vec4(c0, 0.0);

  float tau = 6.2831853;
  float hScale = clamp(0.45 + 0.36 * p_height, 0.45, 1.08);
  float surgeA = clamp(0.06 + 0.04 * p_surge, 0.06, 0.14);
  float bestMask = 0.0;
  float bestGlow = 0.0;

  // 5 jewel-like dew-drop diamond glints riding right on the alternating blade tips along the diagonal seam.
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float norm = (fi / 4.0) * 2.0 - 1.0;
    float ySlab = norm * 0.34;
    float baseX = 0.05 - 0.14 * ySlab + surgeA * sin(p_phase * tau) + 0.045 * sin(ySlab * 6.0 - p_phase * tau);
    float cx = baseX + 0.13 + 0.05 * sin(p_phase * tau + fi * 1.5);
    float cy = (ySlab - 0.22) + (0.34 + 0.08 * sin(fi * 2.1)) * hScale * 0.88;
    float pulse = 0.36 + 0.64 * (0.5 + 0.5 * sin((p_phase + fi * 0.2) * tau));
    vec2 q = p - vec2(cx, cy);
    float r = length(q);
    float armL = 0.065 + 0.105 * pulse;
    float armW = mix(0.020, 0.036, pulse);
    if (hard > 0.5) armW = max(armW, PIXEL * 1.15);
    float dStar = min(
      max(abs(q.x) - armW * max(0.24, 1.0 - abs(q.y) / armL), abs(q.y) - armL),
      max(abs(q.y) - armW * max(0.24, 1.0 - abs(q.x) / armL), abs(q.x) - armL)
    );
    float dDot = r - (0.032 + 0.028 * pulse);
    float d = min(dStar, dDot);
    float mi = mix(fillw(d, 0.28), step(d, 0.0), hard);
    float gi = (1.0 - cel) * halo(max(d, 0.0), 0.09) * 0.58 * pulse;
    bestMask = max(bestMask, mi);
    bestGlow = max(bestGlow, gi);
  }

  float edgeFade = (1.0 - smoothstep(0.76, 0.92, abs(p.x))) * (1.0 - smoothstep(0.76, 0.92, abs(p.y)));
  float a = clamp(max(bestMask, bestGlow * edgeFade), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);

  vec3 col = mix(c2, c1, clamp(bestGlow * 1.2, 0.0, 1.0));
  col = mix(col, c0, clamp(bestMask * 0.95, 0.0, 0.98));
  return vec4(col, a);
}`,
});
