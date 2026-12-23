// Full-screen transition shapes for transition.dream-fog-memory-island:
// 1. dreamFogCurtain: layered horizontal drifting dream-fog banks that sweep in left-to-right to 100% cover and lift out left-to-right.
// 2. dreamFogBay: grey bay water swells and a half-remembered island ridge sharing the exact fog curtain mask.
// 3. dreamFogWake: thin luminous trail of lantern light across the water that pales and drops out behind the hull.
// 4. dreamFogLanterns: sleek ferry silhouette with overhanging bow lantern(s) swinging out over the bay.
import { defineShape } from '../core/define.ts';

/**
 * Shared rolling fog-bank coverage helper (used by both fog curtain and bay water so water never sticks out past the mist).
 * `dir` is -1 while rolling in (sweeps left -> right) and +1 while clearing out (lifts left -> right behind the ferry).
 * Guaranteed strictly 0.0 when cover <= 0.002 and strictly 1.0 everywhere when cover >= 0.995.
 */
const FOG_MASK = `float fogField(vec2 uv, float drift, float density, float horizon, float phase, float dir, out float mistOut) {
  float ph = fract(phase) * 10.0 + 12.0;
  vec2 s1 = vec2(uv.x * 0.88 * ASPECT - drift * 0.44 + ph, (uv.y - horizon) * 2.5 + 2.1);
  vec2 s2 = vec2(uv.x * 1.8 * ASPECT - drift * 0.8 + ph * 1.3, (uv.y - horizon) * 4.3 + 6.3);
  float mist = mix(fbm(s1), fbm(s2), 0.35);
  mistOut = mist;
  float dens = clamp(density, 0.3, 1.2);
  // Sweeps left-to-right on entry (dir=-1: left side higher field -> fills first)
  // and lifts left-to-right on exit (dir=+1: right side higher field -> lingers longest behind the departing ferry).
  float raw = 0.52 + (mist - 0.5) * 0.56 * dens + dir * uv.x * 0.24 - abs(uv.y - horizon) * 0.1;
  return clamp(raw, 0.08, 0.92);
}

float fogCover(float cover, float field, float cel, float calm) {
  if (cover <= 0.002) return 0.0;
  if (cover >= 0.995) return 1.0;
  if (calm > 0.5) return cover;
  float thresh = 1.0 - cover;
  float endRamp = min(1.0, min(cover, 1.0 - cover) * 7.0);
  float softEdge = max(mix(0.22, 0.04, cel) * endRamp, 0.005);
  return smoothstep(thresh - softEdge, thresh + softEdge, field);
}
`;

/**
 * Rolling dream-fog curtain covering the full screen.
 * Paint with color 'primary', color2 'secondary', color3 'accent'.
 * Guaranteed 0 at cover <= 0.002 and 100% opaque coverage across the whole screen at cover >= 0.995.
 */
export const dreamFogCurtain = defineShape({
  name: 'dream-fog-curtain',
  about: 'Layered horizontal dream-fog banks that sweep across a grey bay to 100% screen coverage and lift cleanly.',
  params: { cover: 0, drift: 0, density: 0.72, horizon: -0.14, ferryX: 0, phase: 0, whole: 0, px: 0, calm: 0, dir: -1 },
  glsl: `${FOG_MASK}
vec4 shape(vec2 uv) {
  if (p_cover <= 0.002) return vec4(0.0);
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  float dr = p_calm > 0.5 ? 0.0 : p_drift;
  float mist = 0.5;
  float field = fogField(uv, dr, p_density, p_horizon, p_phase, p_dir, mist);
  float cov = fogCover(p_cover, field, cel, p_calm);
  if (cov <= 0.002) return vec4(0.0);

  // Three stratified mist tones so primary (c0), secondary (c1) and accent (c2) each own a real share:
  // 1) deep upper mist sky (c1), 2) mid drifting fog bands (c0), 3) horizon mist veil & ferry lantern scatter (c2).
  float dens = clamp(p_density, 0.3, 1.2);
  float yRel = uv.y - p_horizon;
  float upperSky = clamp((yRel + 0.1) * 0.82, 0.0, 1.0);
  float wisp = clamp(mist * 1.15 - 0.1 + (dens - 0.72) * 0.2, 0.0, 1.0);
  float strata = mix(smoothstep(0.28, 0.74, wisp), step(0.48, wisp) * 0.6 + step(0.7, wisp) * 0.4, cel);
  float midShare = clamp(mix(strata, 1.0 - upperSky * 0.65, 0.42), 0.0, 1.0);

  float horizVeil = exp(-pow(abs((yRel - 0.09) / 0.3), 2.0));
  float nearFerry = exp(-pow(abs((uv.x - p_ferryX) * 0.9), 2.0)) * 0.42 + 0.58;
  float lowBank = exp(-pow(abs((yRel - 0.38) / 0.24), 2.0)) * smoothstep(0.45, 0.85, mist) * 0.5;
  float glowRaw = clamp(horizVeil * nearFerry * 0.84 + lowBank, 0.0, 1.0);
  float glowShare = mix(glowRaw, step(0.36, glowRaw) * 0.65 + step(0.68, glowRaw) * 0.35, cel);

  // Default theme look: cool atmospheric grey-bay dream fog, low-mid luminance for flash safety in reduced motion.
  float l0 = dot(c0, VFX_LUMA);
  float l1 = dot(c1, VFX_LUMA);
  float l2 = dot(c2, VFX_LUMA);
  vec3 coolTint = mix(vec3(l2), c2, 0.38);
  vec3 greySky = mix(INK, vec3(l1 * 0.28 + 0.08) * 0.75 + coolTint * 0.25, 0.52);
  vec3 greyMid = mix(INK, vec3(l0 * 0.32 + 0.14) * 0.7 + mix(c0, c2, 0.45) * 0.3, 0.66);
  vec3 greyVeil = mix(greyMid, mix(vec3(l2 * 0.36 + 0.18), c2 * 0.52 + vec3(0.1), 0.52), 0.65);

  vec3 col = mix(greySky, greyMid, midShare);
  col = mix(col, greyVeil, glowShare * 0.72);

  if (p_whole > 0.5) {
    // Recoloured by game: pure c0 (primary), c1 (secondary), c2 (accent), zero INK left behind.
    vec3 rc = mix(c1 * 0.84, c0, midShare);
    col = mix(rc, c2, glowShare * 0.78);
  }
  return vec4(col, cov);
}`,
});

/**
 * Grey bay water plane and distant memory-island silhouette, masked by the exact same fog curtain sweep
 * so water never lingers outside the fog bank.
 * Paint with color 'secondary', color2 'primary', color3 'accent'.
 */
export const dreamFogBay = defineShape({
  name: 'dream-fog-bay',
  about: 'The grey bay water surface with drifting swells and a memory-island ridge surfacing softly inside the mist.',
  params: { cover: 0, drift: 0, density: 0.72, horizon: -0.14, island: 0.75, phase: 0, whole: 0, px: 0, calm: 0, dir: -1 },
  glsl: `${FOG_MASK}
vec4 shape(vec2 uv) {
  if (p_cover <= 0.002) return vec4(0.0);
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  float dr = p_calm > 0.5 ? 0.0 : p_drift;
  float mist = 0.5;
  float field = fogField(uv, dr, p_density, p_horizon, p_phase, p_dir, mist);
  // Bay is clipped smoothly to the established interior of the fog curtain (never sticks out on a bare scene).
  float curtain = fogCover(p_cover, field, cel, p_calm);
  float env = curtain * smoothstep(0.16, 0.78, p_cover);
  if (env <= 0.002) return vec4(0.0);

  float ph = fract(p_phase) * 6.2831853;
  float hy = p_horizon;

  // ---- 1. Half-remembered memory island ridge surfacing near full cover ----
  float ix = uv.x * ASPECT - 0.16;
  float h1 = 0.21 * exp(-pow(abs((ix - 0.14) * 1.65), 2.0));
  float h2 = 0.14 * exp(-pow(abs((ix + 0.38) * 2.2), 2.0));
  float h3 = 0.095 * exp(-pow(abs((ix - 0.62) * 2.8), 2.0));
  float crag = 0.014 * sin(ix * 8.0 + ph) + 0.008 * cos(ix * 15.0 - ph * 0.8);
  float tower = 0.052 * exp(-pow(abs((ix - 0.2) * 32.0), 2.0));
  float ridgeH = max(0.0, h1 + h2 + h3 + crag + tower);
  float aboveH = uv.y - hy;
  float dIsland = aboveH - ridgeH;
  float islandMask = 0.0;
  float islandRim = 0.0;
  float islAppear = smoothstep(0.52, 0.96, p_cover) * clamp(p_island, 0.15, 1.0);
  if (aboveH > -0.02 && ridgeH > 0.015 && islAppear > 0.005) {
    float edgeSoft = mix(0.036, 0.006, cel);
    float topMask = 1.0 - smoothstep(-edgeSoft, edgeSoft, dIsland);
    float baseMask = smoothstep(-0.01, 0.016, aboveH);
    float baseMist = smoothstep(0.0, 0.12, aboveH) * 0.55 + 0.45;
    islandMask = topMask * baseMask * islAppear * curtain * 0.82 * baseMist;
    float rimW = mix(0.024, 0.011, cel);
    islandRim = exp(-pow(abs(dIsland / rimW), 2.0)) * baseMask * islAppear * curtain;
  }

  // ---- 2. Grey bay water plane below the horizon ----
  float depth = hy - uv.y;
  float waterEdge = mix(0.022, 0.005, cel);
  float waterMask = smoothstep(-waterEdge, waterEdge, depth) * env;
  float dNorm = clamp(depth / max(1.0 + hy, 0.25), 0.0, 1.0);
  float persp = 1.0 / (dNorm + 0.22);
  float swell = sin(persp * 2.3 - dr * 1.9 + uv.x * 0.9 + ph) * 0.5 + 0.5;
  float rip = vnoise(vec2(uv.x * 1.8 * ASPECT - dr * 0.35 + 14.0 + ph, persp * 1.25));
  float wave = mix(swell, rip, 0.38);
  float waveBand = mix(smoothstep(0.46, 0.84, wave), step(0.62, wave), cel);
  float horizSheen = exp(-dNorm * 6.0);

  float l0 = dot(c0, VFX_LUMA);
  float l1 = dot(c1, VFX_LUMA);
  float l2 = dot(c2, VFX_LUMA);
  vec3 waterDeep = mix(INK, vec3(l0 * 0.18 + 0.05) * 0.7 + c2 * 0.14, 0.48);
  vec3 waterCrest = mix(waterDeep, vec3(l1 * 0.28 + 0.1) * 0.65 + mix(c1, c2, 0.55) * 0.28, 0.62);
  vec3 waterRim = mix(waterCrest, mix(vec3(l2 * 0.34 + 0.14), c2 * 0.48 + vec3(0.08), 0.5), 0.62);
  vec3 islBody = mix(INK, vec3(l0 * 0.16 + 0.04) + c2 * 0.08, 0.38);
  vec3 islMist = mix(islBody, waterCrest * 1.08, 0.45);
  vec3 islRimCol = mix(islMist, c2 * 0.56 + vec3(0.1), 0.7);

  if (p_whole > 0.5) {
    waterDeep = c0 * 0.58;
    waterCrest = mix(c0 * 0.68, c1, 0.74);
    waterRim = mix(c1, c2, 0.72);
    islBody = c0 * 0.4;
    islMist = mix(c0 * 0.48, c1 * 0.78, 0.45);
    islRimCol = c2;
  }

  vec3 wCol = mix(waterDeep, waterCrest, waveBand * (0.42 + 0.36 * (1.0 - dNorm)));
  wCol = mix(wCol, waterRim, horizSheen * 0.62);
  vec3 iCol = mix(islBody, islMist, smoothstep(0.0, 0.2, max(0.0, ridgeH - aboveH)));
  iCol = mix(iCol, islRimCol, clamp(islandRim * 0.88, 0.0, 1.0));

  float a = max(waterMask * 0.94, islandMask);
  vec3 col = waterMask >= islandMask ? wCol : iCol;
  if (waterMask > 0.01 && islandMask > 0.01) col = mix(iCol, wCol, waterMask);
  return vec4(col, a);
}`,
});

/**
 * Thin shimmering trail of lantern light laid across the bay water behind the crossing ferry hull
 * that visibly pales and drops out into broken horizontal water-glints behind the boat.
 * Paint with color 'accent', color2 'primary', color3 'core'.
 */
export const dreamFogWake = defineShape({
  name: 'dream-fog-wake',
  about: 'A thin trail of reflected lantern light laid across the bay water that pales and drops out behind the hull.',
  params: { ferryX: 0, wakeLen: 0.55, sway: 1, horizon: -0.14, lanterns: 2, phase: 0, whole: 0, px: 0, calm: 0, vis: 0 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_vis <= 0.002) return vec4(0.0);
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  float ph = fract(p_phase) * 6.2831853;
  float hy = p_horizon + ANCHOR.y;
  float fx = p_ferryX + ANCHOR.x;
  float dy = hy - uv.y;
  if (dy <= -0.004 || dy > 0.56) return vec4(0.0);

  // Lead bow lantern hangs out ahead of the hull; trail extends cleanly behind it (+dx to the left).
  float bowLead = (0.16 + 0.03 * clamp(p_lanterns, 1.0, 5.0)) / max(ASPECT, 0.5);
  float dx = (fx + bowLead * 0.6) - uv.x;
  float len = max(0.32, p_wakeLen * 1.9);
  float t = dx / len;
  if (t < -0.06 || t > 1.04) return vec4(0.0);

  float tc = clamp(t, 0.0, 1.0);
  float bowFade = smoothstep(-0.045, 0.025, t);
  float tailFade = 1.0 - smoothstep(0.45, 1.0, tc);
  float swayT = p_calm > 0.5 ? 0.0 : T;
  float swing = sin(swayT * (2.4 + 0.45 * p_sway) + ph) * 0.24 * p_sway;

  // 1) Signature thin luminous lantern-light trail laid across the water behind the bow lantern
  float lineY = 0.022 + 0.012 * tc + 0.005 * sin(uv.x * 16.0 - swayT * 2.8 + ph);
  float lineW = mix(0.024, 0.009, tc) * (1.0 + 0.1 * clamp(p_lanterns - 1.0, 0.0, 4.0) + 0.12 * swing);
  float thinLine = exp(-pow(abs(dy - lineY) / max(lineW, 0.006), 1.55));

  // Secondary pale reflection ribbon just below the main trail, breaking into horizontal shimmer ticks
  float line2Y = 0.056 + 0.028 * tc;
  float line2 = exp(-pow(abs(dy - line2Y) / mix(0.018, 0.007, tc), 1.7)) * (1.0 - smoothstep(0.25, 0.9, tc)) * 0.68;

  // Water ripple striations & drop-out mask: unbroken near the lantern, paling & dropping out behind the hull!
  float nX = uv.x * 15.0 * ASPECT + 24.0 + ph;
  float nVal = vnoise(vec2(nX, dy * 52.0 - swayT * 0.75));
  float ripBar = 0.5 + 0.5 * sin(dy * 110.0 - swayT * 3.6 + uv.x * 11.0 + ph);
  float dropThresh = mix(0.06, 0.7, smoothstep(0.22, 0.94, tc));
  float dropMask = smoothstep(dropThresh - 0.14, dropThresh + 0.16, nVal * 0.7 + ripBar * 0.38);

  float trail = max(thinLine * 1.05, line2) * bowFade * tailFade * dropMask;
  trail = mix(trail, step(0.24, trail) * (0.72 + 0.28 * step(0.56, trail)), cel);

  // 2) Delicate diverging hull V-wake lines fanning gently downward behind the stern
  float vA = exp(-pow(abs((dy - (0.014 + 0.115 * tc)) / mix(0.01, 0.007, cel)), 2.0));
  float vB = exp(-pow(abs((dy - (0.01 + 0.044 * tc)) / mix(0.0085, 0.006, cel)), 2.0));
  float vDrop = smoothstep(0.18 + 0.5 * tc, 0.74, nVal + 0.26);
  float vWake = max(vA, vB * 0.78) * bowFade * (1.0 - smoothstep(0.35, 0.98, tc)) * vDrop * 0.6;
  vWake = mix(vWake, step(0.26, vWake) * 0.74, cel);

  // 3) Subtle vertical water reflection beneath the swinging bow lantern (kept slender so the horizontal trail is hero!)
  float underX = abs(uv.x - (fx + bowLead * 0.5));
  float under = exp(-pow(underX / 0.065, 2.0)) * exp(-dy * 8.2) * (0.55 + 0.45 * ripBar) * 0.55;
  under = mix(under, step(0.28, under) * 0.72, cel);

  float waterCut = smoothstep(0.0, 0.01, dy);
  float alpha = clamp(max(max(trail, vWake), under) * waterCut * p_vis, 0.0, 1.0);
  if (alpha <= 0.002) return vec4(0.0);

  // Paling colour gradient along the trail: bright lantern core+accent near the bow -> pale primary mist in tail!
  float nearHot = clamp((1.0 - smoothstep(0.0, 0.34, tc)) * trail + under * 0.45, 0.0, 1.0);
  vec3 litBulb = mix(c2, max(c2, c0), 0.35);
  vec3 hotCol = mix(c0, litBulb, 0.52 * nearHot);
  vec3 paleTail = mix(c0, c1, smoothstep(0.14, 0.68, tc));
  vec3 col = mix(paleTail, hotCol, clamp(nearHot * 0.9, 0.0, 1.0));
  if (vWake > trail * 0.85) col = mix(col, c1, 0.72);

  return vec4(col, alpha);
}`,
});

/**
 * Sleek ferry hull silhouette and swinging hanging lanterns with delicate mist-scatter light pools.
 * Paint with color 'accent', color2 'core', color3 'primary'.
 */
export const dreamFogLanterns = defineShape({
  name: 'dream-fog-lanterns',
  about: 'A ferry silhouette crossing the grey bay with a hero bow lantern and deck lanterns swinging over the water.',
  params: { ferryX: 0, lanterns: 2, sway: 1, horizon: -0.14, phase: 0, whole: 0, px: 0, calm: 0, vis: 0, intensity: 1 },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  if (p_vis <= 0.002) return vec4(0.0);
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  float ph = fract(p_phase) * 6.2831853;
  float fx = p_ferryX + ANCHOR.x;
  float hy = p_horizon + ANCHOR.y;
  float swayT = p_calm > 0.5 ? 0.0 : T;
  float bob = p_calm > 0.5 ? 0.0 : 0.008 * sin(swayT * 2.2 + ph);
  vec2 q = vec2((uv.x - fx) * ASPECT, uv.y - (hy + bob));

  float count = clamp(floor(p_lanterns + 0.5), 1.0, 5.0);
  float hullW = 0.14 + 0.032 * count;
  float soft = mix(0.01, 0.003, cel);

  // ---- 1. Sleek ferry hull, low deckhouse and overhanging bow lantern pole ----
  float xNorm = q.x / hullW;
  float gunwale = 0.044 + 0.022 * xNorm * xNorm + 0.018 * max(0.0, xNorm);
  float edgeHalf = hullW * (0.86 + 0.16 * clamp(q.y / 0.065, 0.0, 1.0));
  float inX = 1.0 - smoothstep(edgeHalf - soft * 1.4, edgeHalf + soft * 1.4, abs(q.x));
  float hull = inX * smoothstep(-soft, soft, q.y) * (1.0 - smoothstep(-soft, soft, q.y - gunwale));

  vec2 cabC = vec2(-hullW * 0.24, 0.076);
  vec2 cabHalf = vec2(hullW * 0.21, 0.034);
  vec2 dc = abs(q - cabC) - cabHalf;
  float dCab = length(max(dc, 0.0)) + min(max(dc.x, dc.y), 0.0);
  float cabin = 1.0 - smoothstep(-soft, soft, dCab);

  float poleTopY = 0.155;
  float bowTipX = hullW + 0.092;
  float sternX = -hullW * 0.62;
  float dBowPost = sdSeg(q, vec2(hullW * 0.58, 0.045), vec2(hullW * 0.74, poleTopY));
  float dBowArm = sdSeg(q, vec2(hullW * 0.74, poleTopY), vec2(bowTipX, poleTopY + 0.015));
  float dRig = count > 1.5 ? sdSeg(q, vec2(sternX, 0.118), vec2(hullW * 0.74, poleTopY)) : 1.0;
  float dStern = count > 1.5 ? sdSeg(q, vec2(sternX, 0.045), vec2(sternX, 0.118)) : 1.0;
  float wireW = max(mix(0.0055, 0.008, cel), PIXEL * 0.6);
  float rigging = 1.0 - smoothstep(wireW * 0.45, wireW * 1.25, min(min(dBowPost, dBowArm), min(dRig, dStern)));

  float boatMask = clamp(max(max(hull, cabin), rigging), 0.0, 1.0);
  float gunwaleRim = inX * exp(-pow(abs((q.y - gunwale) / 0.01), 2.0));

  // ---- 2. Swinging lanterns: hero bow lantern + smaller deck lanterns along the rigging ----
  float glowFog = 0.0;
  float glowWarm = 0.0;
  float bulbMask = 0.0;
  float cordMask = 0.0;
  float reflMask = 0.0;
  float swayAmt = clamp(p_sway, 0.15, 2.4);
  float inten = sqrt(clamp(p_intensity, 0.35, 3.0));

  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < count - 0.1) {
      float frac = count > 1.5 ? fi / (count - 1.0) : 0.0;
      float isHero = fi < 0.5 ? 1.0 : 0.0;
      vec2 pivot = isHero > 0.5
        ? vec2(bowTipX, poleTopY + 0.015)
        : vec2(mix(hullW * 0.35, sternX + 0.04, (fi - 1.0) / max(count - 2.0, 1.0)), mix(0.138, 0.118, frac));
      float rope = isHero > 0.5 ? 0.058 : 0.032;
      float scaleL = isHero > 0.5 ? 1.0 : 0.72;
      float phaseI = ph + fi * 1.25;
      float ang = p_calm > 0.5 ? 0.0 : sin(swayT * (2.4 + 0.48 * swayAmt) + phaseI) * 0.4 * swayAmt;
      vec2 lamp = pivot + vec2(sin(ang), -cos(ang)) * rope;

      float dCord = sdSeg(q, pivot, lamp);
      cordMask = max(cordMask, 1.0 - smoothstep(wireW * 0.35, wireW * 1.05, dCord));

      vec2 lq = q - lamp;
      float d = length(lq);
      float fogR = (isHero > 0.5 ? 0.35 : 0.18) * inten;
      float hFog = halo(d, fogR) * (isHero > 0.5 ? 0.62 : 0.36);
      float dDia = (abs(lq.x) * 1.15 + abs(lq.y) * 0.85);
      float hFogCel = step(d, fogR * 0.33) * 0.4 + step(dDia, 0.066 * scaleL * inten) * 0.36;
      glowFog = max(glowFog, mix(hFog, hFogCel, cel));

      float auraR = (0.11 * scaleL) * inten;
      float hWarm = halo(d, auraR) * 0.92;
      float hWarmCel = step(d, auraR * 0.55) * 0.88;
      glowWarm = max(glowWarm, mix(hWarm, hWarmCel, cel));

      float dBulb = length(vec2(lq.x * 1.35, lq.y * 0.88)) - (0.02 * scaleL);
      bulbMask = max(bulbMask, 1.0 - smoothstep(-soft, soft, dBulb));

      float below = -(uv.y - hy);
      if (below > 0.0) {
        float rx = abs(q.x - lamp.x);
        float spread = (0.015 + below * 0.095) * scaleL;
        float wRip = 0.6 + 0.4 * sin(below * 92.0 - swayT * 4.5 + fi * 2.1);
        float rf = exp(-pow(rx / max(spread, 0.008), 2.0)) * exp(-below * 6.2) * wRip * (isHero > 0.5 ? 0.64 : 0.35);
        reflMask = max(reflMask, mix(rf, step(0.24, rf) * 0.72, cel));
      }
    }
  }

  // Boat silhouette: deep dark hull with warm lantern rim highlight along the gunwale
  vec3 hullCol = p_whole > 0.5 ? c2 * 0.22 : mix(INK, c2 * 0.26, 0.18);
  hullCol = mix(hullCol, c0 * 0.92, gunwaleRim * 0.75);

  // Keep the lantern bulb brightly lit even when a light-backdrop theme darkens core (e.g. neon on light)
  vec3 bulbCol = mix(c1, max(c1, max(c0, c2)) * 1.1, 0.42);
  vec3 lightCol = mix(c2, c0, clamp(glowWarm * 0.92 + reflMask * 0.52, 0.0, 1.0));
  lightCol = mix(lightCol, bulbCol, clamp(bulbMask * 0.96, 0.0, 1.0));

  float lightA = clamp(max(max(glowFog, glowWarm), max(bulbMask, reflMask)), 0.0, 1.0);
  float silA = clamp(max(boatMask, cordMask), 0.0, 1.0);

  vec3 col = mix(lightCol, hullCol, silA * (1.0 - clamp(bulbMask + glowWarm * 0.38, 0.0, 1.0)));
  col = mix(col, mix(c0, bulbCol, bulbMask), clamp(bulbMask + glowWarm * 0.32, 0.0, 1.0));
  float a = clamp(max(lightA, silA) * p_vis, 0.0, 1.0);
  return vec4(col, a);
}`,
});
