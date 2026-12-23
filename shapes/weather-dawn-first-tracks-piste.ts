// Shapes for weather.dawn-first-tracks-piste: an organic faceted alpine mountain massif & wide curved piste snow bowl
// where rose alpenglow slides down the flanks into blue-hour snow, plus a rising dawn sun crest behind the high col.
import { defineShape } from '../core/define.ts';

/**
 * Faceted snowy alpine range and sweeping foreground piste snow bowl.
 * No vertical box walls: outer flanks taper organically to meet the rounded snowfield bowl at |x| ~= 0.87.
 * `peaks` (2..5) controls the jagged alpine summit count (loop of 5 <= 8 max).
 * `blush` slides from +0.58 (highest peak tips) down to -0.74 (bottom of snow bowl): snow above the blush line glows
 * with rose-warm alpenglow (`c0` shifted toward `c2` by `warmth`), while snow below waits in cool blue-hour `c1`.
 * Fits strictly inside [-0.88, 0.88] x [-0.74, 0.72] so halo never clips quad borders.
 * Paint with color 'primary', color2 'secondary', color3 'accent'.
 */
export const alpenglowRidge = defineShape({
  name: 'weather-alpenglow-ridge',
  about: 'A sculpted snowy alpine massif and sweeping piste bowl where warm dawn alpenglow descends the flanks.',
  params: { blush: 0.2, spread: 0.34, warmth: 0.55, peaks: 3, steep: 1, shrink: 1, px: 0 },
  thin: 'shrink',
  glsl: `vec3 ridgeProfile(float x, float peaks, float steep) {
  float h = -0.32;
  float slopeSign = 1.0;
  float areteD = 1.0;
  float cnt = clamp(floor(peaks + 0.5), 2.0, 5.0);
  float st = clamp(steep, 0.65, 1.45);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, cnt);
    float u = cnt > 1.5 ? fi / (cnt - 1.0) : 0.5;
    // Asymmetric alpine spacing leaving a scenic dawn saddle/col right of the main summit.
    float baseX = mix(-0.54, 0.56, u);
    float colBias = (u > 0.34 && u < 0.72) ? -0.10 : 0.0;
    float jitter = (hash21(vec2(fi * 5.31, fract(PLAY * 7.3) + 0.17)) - 0.5) * 0.06;
    float cx = baseX + colBias + jitter;
    // Varied alpine summit heights: hero summit left-of-centre, lower shoulders, crisp right horn.
    float hero = 0.76 + 0.44 * exp(-pow(abs((cx + 0.24) * 2.2), 2.0)) + 0.24 * exp(-pow(abs((cx - 0.46) * 2.7), 2.0));
    float varH = 0.90 + 0.18 * sin(fi * 2.3 + 0.8);
    float pkH = -0.16 + (0.46 * hero * varH) * st;
    float dx = x - cx;
    // Broad natural mountain shoulders even at 5 peaks so the skyline reads as alpine peaks, not fence spikes.
    float wL = mix(0.54, 0.39, (cnt - 2.0) / 3.0);
    float wR = wL * 0.80;
    float w = dx < 0.0 ? wL : wR;
    float ad = abs(dx) / max(w, 0.18);
    float py = pkH - (ad * 0.54 + ad * ad * 0.07);
    if (on > 0.5 && py > h) {
      h = py;
      slopeSign = dx >= 0.0 ? 1.0 : -1.0;
      areteD = abs(dx);
    }
  }
  // Taper outer massif shoulders smoothly down to meet the curved snow-bowl rim.
  float edgeTaper = smoothstep(0.58, 0.87, abs(x));
  h = mix(h, -0.30, edgeTaper * edgeTaper);
  return vec3(clamp(h, -0.32, 0.68), slopeSign, areteD);
}

vec4 shape(vec2 uv) {
  if (p_shrink <= 0.04) return vec4(c0, 0.0);
  float sc = 1.0 / max(p_shrink, 0.15);
  vec2 p = uv * sc;
  float hard = step(0.5, p_px);
  float soft = smoothstep(0.15, 0.4, EDGE);

  vec3 prof = ridgeProfile(p.x, p_peaks, p_steep);
  float rH = prof.x;
  float slopeSign = prof.y;
  float areteD = prof.z;

  // Sweeping curved foreground snow-bowl floor that rises smoothly to meet the outer shoulders at |x| = 0.87.
  float xNorm = p.x / 0.87;
  float bowlBot = -0.72 + 0.42 * xNorm * xNorm;
  float dTop = p.y - rH;
  float dBot = bowlBot - p.y;
  float dSide = abs(p.x) - 0.87;
  float dMtn = max(max(dTop, dBot), dSide) / sc;
  float fMtn = mix(fillw(dMtn, 0.11), step(dMtn, 0.0), hard);

  // Foreground piste bowl apron below the steep faceted upper peaks.
  float bowlCrest = -0.06 + 0.16 * xNorm * xNorm + 0.04 * sin(p.x * 3.4 - 0.5);
  float inBowl = smoothstep(bowlCrest + 0.05, bowlCrest - 0.06, p.y);
  float dBowlLine = abs(p.y - bowlCrest) - 0.012;
  float fBowlLine = mix(fillw(dBowlLine / sc, 0.1), step(dBowlLine, 0.0), hard) * fMtn;

  // Gentle secondary snow-drift contour curve across the open bowl.
  float driftY = -0.36 + 0.22 * xNorm * xNorm - 0.03 * cos(p.x * 3.8);
  float dDrift = abs(p.y - driftY) - 0.009;
  float fDrift = mix(fillw(dDrift / sc, 0.12), step(dDrift, 0.0), hard) * fMtn * inBowl;

  // Crisp summit arête spine descending from each peak tip down to the bowl apron (strictly above bowl).
  float dArete = (areteD - 0.015) / sc;
  float fArete = mix(fillw(dArete, 0.12), step(dArete, 0.0), hard) * fMtn * (1.0 - inBowl);

  // Alpenglow light level sliding steadily down from the highest peaks into the untouched bowl.
  // Sunlit east-facing peak flanks catch the rose glow first; the foreground bowl receives a smooth unbroken wave.
  float spread = max(0.08, p_spread * 0.62);
  float bowlSlope = 0.06 * p.x;
  float peakBias = -0.10 * slopeSign * (1.0 - inBowl);
  float lightLine = p_blush + peakBias - bowlSlope * inBowl;
  float litSmooth = smoothstep(lightLine - spread, lightLine + spread, p.y);
  // On flat themes, show a crisp 2-step cel blush band whose width follows blushSpread.
  float litCel = 0.5 * step(lightLine - spread * 0.55, p.y) + 0.5 * step(lightLine + spread * 0.55, p.y);
  float lit = mix(litCel, litSmooth, soft);

  // Crisp glowing alpenglow crest line right along the sunlit mountain ridge rim.
  float ridgeDist = abs(p.y - rH);
  float dRim = (ridgeDist - 0.034) / sc;
  float fRim = mix(fillw(dRim, 0.1), step(dRim, 0.0), hard) * fMtn * smoothstep(0.15, 0.65, lit);

  // Faceted sunlit vs shadowed upper peaks; silky uninterrupted curved shading across the foreground snow bowl.
  float peakFacet = slopeSign > 0.0 ? 1.08 : 0.78;
  float bowlShade = 1.0 + 0.06 * p.x - 0.05 * (1.0 - smoothstep(-0.7, -0.2, p.y));
  float facet = mix(peakFacet, bowlShade, inBowl);
  vec3 coolSnow = mix(c1 * 0.85, c1 * 1.08, inBowl) * facet;
  float warmMix = clamp(p_warmth, 0.0, 1.0) * (0.48 + 0.44 * (1.0 - inBowl));
  vec3 warmSnow = mix(c0, c2, warmMix) * facet;
  vec3 mtnCol = mix(coolSnow, warmSnow, lit);
  mtnCol = mix(mtnCol, mix(c1, c2, 0.55 * lit), fArete * 0.42);
  mtnCol = mix(mtnCol, mix(c1 * 0.92, c0, 0.45 * lit), fBowlLine * 0.52);
  mtnCol = mix(mtnCol, mix(c1 * 1.14, c2, 0.4 * lit), fDrift * 0.35);
  mtnCol = mix(mtnCol, c2, fRim * 0.9);

  vec3 col = inked(mtnCol, dMtn);
  float edgeGuard = (1.0 - smoothstep(0.78, 0.96, max(abs(uv.x), abs(uv.y))));
  float glowA = soft * EDGE * 0.38 * p_shrink * edgeGuard * halo(max(dMtn, 0.0), 0.1);
  vec3 outCol = mix(mix(c0, c2, 0.55), col, fMtn);
  return vec4(outCol, max(fMtn, glowA));
}`,
});

/**
 * Rising dawn sun crest breaking over the high alpine saddle: a warm rising sun disc, graceful upper dawn rays,
 * and a slender horizontal col glint. Strictly inside 0.85 of the quad so halo never clips borders.
 * Paint with color 'accent', color2 'core' (or 'accent' when own-recoloured), color3 'primary'.
 */
export const dawnSunCrest = defineShape({
  name: 'weather-dawn-sun-crest',
  about: 'A rising dawn sun crest with warm alpine sky rays and a slender col glint.',
  params: { rise: 0.5, glint: 1, shrink: 1, px: 0 },
  thin: 'shrink',
  glsl: `vec4 shape(vec2 uv) {
  if (p_shrink <= 0.04) return vec4(c0, 0.0);
  float sc = 1.0 / max(p_shrink, 0.15);
  vec2 p = uv * sc;
  float hard = step(0.5, p_px);
  float soft = smoothstep(0.15, 0.4, EDGE);

  // Rising sun disc lifting cleanly out of the alpine col behind the ridge.
  vec2 sunPos = vec2(0.0, mix(-0.26, 0.06, clamp(p_rise, 0.0, 1.0)));
  vec2 sp = p - sunPos;
  float r = length(sp);
  float dDisc = (r - 0.24) / sc;
  float fDisc = mix(fillw(dDisc, 0.14), step(dDisc, 0.0), hard);

  // Slender horizontal sun-edge glint line stretching across the alpine col.
  float glintLen = 0.68 * clamp(p_glint, 0.2, 1.15);
  float t = clamp(abs(sp.x) / max(glintLen, 1e-4), 0.0, 1.0);
  float glintW = 0.036 * (1.0 - t) * (1.0 - 0.35 * t);
  float dGlint = max(abs(sp.x) - glintLen, abs(sp.y) - glintW) / sc;
  float fGlint = mix(fillw(dGlint, 0.12), step(dGlint, 0.0), hard);

  // Graceful tapered upper dawn sunbeams fanning evenly across the sky above the mountain saddle.
  float ang = atan(sp.y, sp.x + 1e-5);
  float upperMask = smoothstep(-0.18, 0.08, sp.y);
  float spoke = pow(max(0.0, cos(ang * 8.0)), 3.0);
  float rayLen = 0.78 * (0.65 + 0.35 * clamp(p_glint, 0.2, 1.1));
  float rayTaper = smoothstep(rayLen, 0.22, r) * smoothstep(0.18, 0.28, r);
  float fBeamsFlat = step(0.32, spoke * rayTaper * upperMask);
  float fBeamsSoft = spoke * rayTaper * upperMask * 0.68;
  float fBeams = mix(fBeamsFlat, fBeamsSoft, soft);

  float edgeGuard = (1.0 - smoothstep(0.74, 0.96, max(abs(uv.x), abs(uv.y))));
  float skyGlow = soft * EDGE * 0.44 * p_shrink * edgeGuard * (0.62 + 0.38 * spoke) * halo(max(dDisc, 0.0), 0.22);

  // Bright sun disc: core-lit center fading cleanly into warm accent rim (never dark-core when recoloured).
  vec3 discInner = mix(c1, c0, 0.35 + 0.65 * smoothstep(0.0, 0.24, r));
  vec3 discCol = inked(discInner, dDisc);
  vec3 rayCol = mix(c0, c2, smoothstep(0.22, 0.72, r) * 0.65);

  vec3 col = rayCol;
  float a = fBeams * (soft > 0.5 ? 0.72 : 0.88);
  col = mix(col, discCol, fDisc);
  a = max(a, fDisc);
  col = mix(col, mix(c0, c1, 0.65), fGlint * 0.92);
  a = max(a, fGlint);

  vec3 outCol = mix(mix(c0, c2, 0.45), col, clamp(a, 0.0, 1.0));
  return vec4(outCol, max(clamp(a, 0.0, 1.0), skyGlow));
}`,
});
