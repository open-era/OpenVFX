// Whole-screen rain-on-lens shapes for fx.post: edge haze, still beads, wavering running streaks, and glass refraction warp.
// WGSL-safe: fixed small loops (<= 3 steps), no break/continue, no literal vec3 colours (c0/c1/c2 only).
// All loop motion uses periodic functions of U (with fixed PLAY, never SEED) so the 3 s loop closes seamlessly.
import { defineShape } from '../core/define.ts';

/** Faint condensation mist clinging to the edges of the camera lens. */
export const lensHaze = defineShape({
  name: 'lens-haze',
  about: 'Faint condensation haze around the screen perimeter, gently breathing over the loop.',
  params: { haze: 0.65, spread: 0.58, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float hAmt = clamp(p_haze, 0.0, 2.0);
  float phase = PLAY * 13.0;
  float breath = 0.88 + 0.12 * sin(U * 6.2831853 + phase);
  vec2 p = uv * vec2(0.96, 1.04);
  float rad = length(p);
  vec2 np = uv * 2.5 + vec2(phase, 0.24 * sin(U * 6.2831853));
  float mist = vnoise(np) * 0.62 + vnoise(np * 2.1 + vec2(4.7, 2.3)) * 0.38;
  float edgeMask = smoothstep(1.14 - p_spread * 0.66, 1.44, rad + (mist - 0.45) * 0.32);
  float rimMask = smoothstep(0.92, 1.42, rad + mist * 0.2);
  float hard = step(0.5, p_px);
  float m = mix(edgeMask, floor(edgeMask * 3.0 + 0.35) / 3.0, hard);
  vec3 col = mix(c1, c0, clamp(rimMask * 0.72 + (1.0 - mist) * 0.28, 0.0, 1.0));
  col = mix(col, c2, smoothstep(0.55, 0.9, mist) * 0.36 * m);
  float alpha = clamp(m * 0.24 * hAmt * breath, 0.0, 0.45);
  return vec4(col, alpha);
}`,
});

/** Small round raindrops landing at scattered spots on the glass, each with a bulge and specular highlight. */
export const lensBeads = defineShape({
  name: 'lens-beads',
  about: 'Scattered round water beads on the lens with translucent glass bulge, refracted crescent and specular highlight.',
  params: { rate: 1, size: 1, refract: 1, runoff: 1, px: 0, grav: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float closeT = clamp(1.0 - p_runoff, 0.0, 1.0);
  float sd = floor(PLAY * 41.0) * 0.37;
  float hard = step(0.5, p_px);
  float ref = clamp(p_refract, 0.0, 2.0);
  float rateGate = clamp(0.10 + p_rate * 0.26, 0.08, 0.82);
  float gravDir = clamp(p_grav, -1.5, 1.5);
  vec2 q = uv * vec2(ASPECT, 1.0);

  float alphaMax = 0.0;
  float specMax = 0.0;
  float crescMax = 0.0;
  float rimMax = 0.0;

  // Two staggered bead scales: hero resting drops and sparser fine mist beads.
  for (int layer = 0; layer < 2; layer++) {
    float fl = float(layer);
    float scale = mix(2.7, 4.6, fl);
    vec2 gPos = q * scale + vec2(fl * 1.73 + sd, fl * 2.41 - sd * 0.7);
    vec2 cid = floor(gPos);
    vec2 gv = fract(gPos) - 0.5;

    vec2 hKey = mod(cid, 29.0) + vec2(fl * 7.1 + sd, fl * 11.3 + sd * 1.3);
    float h0 = hash21(hKey);
    float h1 = hash21(hKey + vec2(3.7, 8.1));
    float h2 = hash21(hKey + vec2(12.4, 5.2));
    float h3 = hash21(hKey + vec2(6.9, 14.8));

    float present = step(h3, rateGate * mix(1.0, 0.72, fl));
    float t = fract(U + h0);

    // Pop onto the glass, sit glistening, then fade; on stop, suppress fresh landings and let existing drops slide off.
    float popIn = smoothstep(0.0, 0.06, t);
    float bulgePop = 1.0 + 0.14 * sin(clamp(t / 0.1, 0.0, 1.0) * 3.14159);
    float fadeEnd = 1.0 - smoothstep(0.84, 1.0, t);
    float suppressNew = mix(1.0, smoothstep(0.14, 0.34, t), smoothstep(0.0, 0.12, closeT));
    // Staggered run-off clear: drops thin and shrink away across closeT 0.20..0.76 so release clears cleanly.
    float clearAt = 0.44 + 0.30 * h0;
    float closeFade = 1.0 - smoothstep(clearAt - 0.22, clearAt, closeT);
    float life = popIn * fadeEnd * suppressNew * closeFade * present;

    vec2 center = vec2((h1 - 0.5) * 0.48, (h2 - 0.5) * 0.44);
    center.y -= closeT * closeT * (0.42 + 0.30 * h1) * gravDir;

    float rad = (0.115 + 0.095 * h2) * p_size * mix(1.0, 0.64, fl) * bulgePop * mix(0.35, 1.0, life);
    vec2 dp = gv - center;
    dp.y /= 1.0 + 0.35 * closeT * abs(gravDir);
    float r = length(dp) / max(rad, 0.0001);
    float d = (r - 1.0) * rad;

    float edgeW = mix(0.011, 0.022, EDGE);
    float mask = mix(1.0 - smoothstep(-edgeW, edgeW, d), step(d, 0.0), hard) * step(0.02, life);

    // Glass droplet optics: translucent belly, crisp outer meniscus rim, lower refracted crescent (c1), bright specular dot (c2).
    vec2 n = dp / max(rad, 0.0001);
    float rim = smoothstep(0.56, 0.94, r) * mask;
    float crescent = smoothstep(0.28, 0.88, r) * smoothstep(-0.12, 0.78, dot(n, vec2(0.42, -0.90))) * mask;
    float specD = length(n - vec2(-0.34, 0.36));
    float spec = mix(1.0 - smoothstep(0.14, 0.32, specD), step(specD, 0.28), hard) * mask;
    float topRim = smoothstep(0.58, 0.92, r) * smoothstep(0.20, 0.85, dot(n, vec2(-0.5, 0.86))) * mask;

    float refBoost = 0.55 + 0.45 * ref;
    // Translucent interior keeps glass drops readable as water (never flat solid paint dots) in every theme.
    float a = mask * (0.18 + 0.34 * rim + 0.30 * crescent * refBoost + 0.48 * spec * refBoost) * life;
    a = mix(a, mask * (0.28 + 0.48 * rim + 0.32 * crescent + 0.52 * spec) * life, step(EDGE, 0.15));

    float pick = step(alphaMax, a);
    alphaMax = max(alphaMax, a);
    crescMax = mix(crescMax, crescent * refBoost, pick);
    specMax = mix(specMax, clamp(spec + topRim * 0.5, 0.0, 1.0) * refBoost, pick);
    rimMax = mix(rimMax, rim, pick);
  }

  vec3 col = mix(c0, c1, clamp(0.26 + crescMax * 0.76, 0.0, 1.0));
  col = mix(col, c2, clamp(specMax * 0.96 + rimMax * 0.16, 0.0, 1.0));
  return vec4(col, clamp(alphaMax, 0.0, 0.92));
}`,
});

/** Larger raindrops sliding down the lens in wavering streaks, leaving fading wet trails and clinging micro-beads. */
export const lensStreaks = defineShape({
  name: 'lens-streaks',
  about: 'Wavering raindrops sliding down the glass with fading wet trails, gathered mass and specular glints.',
  params: { rate: 1, run: 1, size: 1, trail: 1, waver: 1, refract: 1, runoff: 1, px: 0, grav: 1, wind: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float closeT = clamp(1.0 - p_runoff, 0.0, 1.0);
  float sd = floor(PLAY * 53.0) * 0.43;
  float hard = step(0.5, p_px);
  float ref = clamp(p_refract, 0.0, 2.0);
  float rateGate = clamp(0.18 + p_rate * 0.38, 0.14, 0.94);
  float gravVal = clamp(p_grav, -1.5, 1.5);
  float windTilt = clamp(p_wind * 0.025, -0.22, 0.22);

  // Columns sized with generous horizontal room so big wavering drops never clip column edges; 3-row search avoids vertical seams.
  vec2 grid = vec2(2.4 * ASPECT, 1.25);
  vec2 st = uv * grid + vec2(sd * 0.7, -sd * 0.4);
  vec2 baseCell = floor(st);
  float colAspect = grid.y / max(grid.x, 0.1);

  float bestAlpha = 0.0;
  float bestCresc = 0.0;
  float bestSpec = 0.0;
  float bestRim = 0.0;

  for (int dy = -1; dy <= 1; dy++) {
    vec2 cid = baseCell + vec2(0.0, float(dy));
    vec2 gv = st - cid - 0.5;

    vec2 hKey = mod(cid, 23.0) + vec2(sd + 2.3, sd * 1.7 + 5.1);
    float h0 = hash21(hKey);
    float h1 = hash21(hKey + vec2(4.1, 9.7));
    float h2 = hash21(hKey + vec2(11.3, 3.5));
    float h3 = hash21(hKey + vec2(7.8, 13.2));

    float present = step(h3, rateGate);
    float t = fract(U + h0);

    // Phase: brief landing bulge (0..0.10), stick-slip hesitation, then wavering run down the glass.
    float landPop = smoothstep(0.0, 0.06, t);
    float runNorm = clamp((t - 0.09) / mix(0.84, 0.58, clamp((p_run - 0.4) / 1.8, 0.0, 1.0)), 0.0, 1.0);
    float slip = runNorm * runNorm * (1.28 - 0.28 * runNorm) + 0.024 * sin(runNorm * 18.84955 + h1 * 6.28318);
    float slideDist = (0.44 + 0.56 * p_run) * gravVal;
    float yStart = 0.44 + (h2 - 0.5) * 0.22;
    // On stop, drops accelerate downward off the glass and clear staggered across closeT 0.30..0.84.
    float closeRun = closeT * (0.45 + 0.65 * closeT) * (0.55 + 0.45 * p_run) * gravVal;
    float headY = yStart - slip * slideDist - closeRun;

    float suppressNew = mix(1.0, smoothstep(0.14, 0.34, t), smoothstep(0.0, 0.12, closeT));
    float tailFade = 1.0 - smoothstep(0.84, 1.0, t);
    float clearAt = 0.46 + 0.28 * h0;
    float closeFade = 1.0 - smoothstep(clearAt - 0.22, clearAt, closeT);
    float life = landPop * tailFade * suppressNew * closeFade * present;

    // Distinct wavering S-curve path kept safely inside column bounds at max dropSize and max waver.
    float wAmp = 0.068 * clamp(p_waver, 0.0, 2.0) * (0.55 + 0.45 * h1);
    float wFreq = 6.2 + 3.6 * h2;
    float xBase = (h1 - 0.5) * 0.22;
    float headX = clamp(xBase + wAmp * (sin(headY * wFreq + h0 * 6.28) + 0.35 * sin(headY * wFreq * 2.1 + h2 * 6.28)) + windTilt * (yStart - headY), -0.22, 0.22);
    float pixX = clamp(xBase + wAmp * (sin(gv.y * wFreq + h0 * 6.28) + 0.35 * sin(gv.y * wFreq * 2.1 + h2 * 6.28)) + windTilt * (yStart - gv.y), -0.22, 0.22);

    // Sleek plump teardrop head swells as it gathers smaller drops on the way down.
    float gather = 1.0 + 0.24 * runNorm;
    float rad = (0.052 + 0.026 * h2) * p_size * gather * mix(0.45, 1.0, life);
    vec2 dp = vec2((gv.x - headX) * colAspect, gv.y - headY);
    vec2 headQ = vec2(dp.x, dp.y / (1.28 + 0.22 * clamp(p_run * abs(gravVal), 0.0, 1.5)));
    float hr = length(headQ) / max(rad, 0.0001);
    float hd = (hr - 1.0) * rad;
    float edgeW = mix(0.007, 0.016, EDGE);
    float headMask = mix(1.0 - smoothstep(-edgeW, edgeW, hd), step(hd, 0.0), hard) * step(0.02, life);

    vec2 hn = headQ / max(rad, 0.0001);
    float hRim = smoothstep(0.50, 0.94, hr) * headMask;
    float hCresc = smoothstep(0.24, 0.90, hr) * smoothstep(-0.15, 0.78, dot(hn, vec2(0.40, -0.91))) * headMask;
    float hSpecD = length(hn - vec2(-0.32, 0.36));
    float hSpec = mix(1.0 - smoothstep(0.14, 0.32, hSpecD), step(hSpecD, 0.28), hard) * headMask;

    // Fading wet trail behind the sliding drop, plus tiny clinging residual beads along the wet track.
    float dirSign = gravVal >= 0.0 ? 1.0 : -1.0;
    float behind = (gv.y - headY) * dirSign;
    float trailLen = max(0.001, (0.38 + 0.46 * runNorm) * p_trail * abs(gravVal));
    float along = clamp(behind / trailLen, 0.0, 1.0);
    float inTrail = step(0.0, behind) * step(behind, trailLen) * step(0.02, p_trail) * step(0.02, life);
    float dxTrack = abs(gv.x - pixX) * colAspect;
    float trackW = rad * (0.42 - 0.28 * along);
    float trackMask = mix(1.0 - smoothstep(trackW * 0.5, trackW * 1.15, dxTrack), step(dxTrack, trackW), hard) * inTrail;
    float trackFade = pow(1.0 - along, 1.4) * smoothstep(0.0, 0.07, along);

    // Clinging micro-droplets left along the wet track.
    float beadStep = fract(gv.y * 8.0 + h0 * 3.0) - 0.5;
    vec2 microQ = vec2((gv.x - pixX) * colAspect, beadStep / 8.0);
    float microR = rad * (0.34 - 0.16 * along);
    float mr = length(microQ) / max(microR, 0.0001);
    float microMask = mix(1.0 - smoothstep(0.75, 1.05, mr), step(mr, 1.0), hard) * inTrail * pow(1.0 - along, 0.9);
    float microSpec = (1.0 - smoothstep(0.16, 0.62, length(microQ / max(microR, 0.0001) - vec2(-0.28, 0.3)))) * microMask;

    float refBoost = 0.55 + 0.45 * ref;
    float headA = headMask * (0.22 + 0.34 * hRim + 0.32 * hCresc * refBoost + 0.50 * hSpec * refBoost) * life;
    headA = mix(headA, headMask * (0.32 + 0.48 * hRim + 0.34 * hCresc + 0.54 * hSpec) * life, step(EDGE, 0.15));
    float trailA = trackMask * trackFade * (0.26 + 0.18 * refBoost) * life;
    trailA = mix(trailA, trackMask * trackFade * 0.42 * life, step(EDGE, 0.15));
    float microA = microMask * (0.28 + 0.42 * microSpec * refBoost) * life;
    microA = mix(microA, microMask * (0.36 + 0.46 * microSpec) * life, step(EDGE, 0.15));

    float totalA = max(headA, max(trailA, microA));
    float pick = step(bestAlpha, totalA);
    bestAlpha = max(bestAlpha, totalA);
    bestCresc = mix(bestCresc, max(hCresc * refBoost, trackMask * trackFade * 0.42), pick);
    bestSpec = mix(bestSpec, max(hSpec * refBoost, microSpec * 0.96), pick);
    bestRim = mix(bestRim, max(hRim, microMask * 0.45), pick);
  }

  vec3 col = mix(c0, c1, clamp(0.24 + bestCresc * 0.76, 0.0, 1.0));
  col = mix(col, c2, clamp(bestSpec * 0.96 + bestRim * 0.18, 0.0, 1.0));
  return vec4(col, clamp(bestAlpha, 0.0, 0.94));
}`,
});

/** Glass lens refraction warp behind raindrops (hosts with sceneImage bend the picture inside each drop and wet trail). */
export const lensWarp = defineShape({
  name: 'lens-warp',
  about: 'Bends the scene behind raindrops on the camera lens like tiny convex water lenses.',
  params: { rate: 1, run: 1, size: 1, trail: 1, waver: 1, refract: 1, runoff: 1, grav: 1, wind: 0 },
  warp: true,
  glsl: `vec2 warp(vec2 uv) {
  float closeT = clamp(1.0 - p_runoff, 0.0, 1.0);
  float sd = floor(PLAY * 53.0) * 0.43;
  float rateGate = clamp(0.18 + p_rate * 0.38, 0.14, 0.94);
  float gravVal = clamp(p_grav, -1.5, 1.5);
  float windTilt = clamp(p_wind * 0.025, -0.22, 0.22);

  vec2 grid = vec2(2.4 * ASPECT, 1.25);
  vec2 st = uv * grid + vec2(sd * 0.7, -sd * 0.4);
  vec2 baseCell = floor(st);
  float colAspect = grid.y / max(grid.x, 0.1);
  vec2 disp = vec2(0.0);

  for (int dy = -1; dy <= 1; dy++) {
    vec2 cid = baseCell + vec2(0.0, float(dy));
    vec2 gv = st - cid - 0.5;

    vec2 hKey = mod(cid, 23.0) + vec2(sd + 2.3, sd * 1.7 + 5.1);
    float h0 = hash21(hKey);
    float h1 = hash21(hKey + vec2(4.1, 9.7));
    float h2 = hash21(hKey + vec2(11.3, 3.5));
    float h3 = hash21(hKey + vec2(7.8, 13.2));

    float present = step(h3, rateGate);
    float t = fract(U + h0);
    float landPop = smoothstep(0.0, 0.06, t);
    float runNorm = clamp((t - 0.09) / mix(0.84, 0.58, clamp((p_run - 0.4) / 1.8, 0.0, 1.0)), 0.0, 1.0);
    float slip = runNorm * runNorm * (1.28 - 0.28 * runNorm) + 0.024 * sin(runNorm * 18.84955 + h1 * 6.28318);
    float slideDist = (0.44 + 0.56 * p_run) * gravVal;
    float yStart = 0.44 + (h2 - 0.5) * 0.22;
    float closeRun = closeT * (0.45 + 0.65 * closeT) * (0.55 + 0.45 * p_run) * gravVal;
    float headY = yStart - slip * slideDist - closeRun;

    float suppressNew = mix(1.0, smoothstep(0.14, 0.34, t), smoothstep(0.0, 0.12, closeT));
    float tailFade = 1.0 - smoothstep(0.84, 1.0, t);
    float clearAt = 0.46 + 0.28 * h0;
    float closeFade = 1.0 - smoothstep(clearAt - 0.22, clearAt, closeT);
    float life = landPop * tailFade * suppressNew * closeFade * present;

    float wAmp = 0.068 * clamp(p_waver, 0.0, 2.0) * (0.55 + 0.45 * h1);
    float wFreq = 6.2 + 3.6 * h2;
    float xBase = (h1 - 0.5) * 0.22;
    float headX = clamp(xBase + wAmp * (sin(headY * wFreq + h0 * 6.28) + 0.35 * sin(headY * wFreq * 2.1 + h2 * 6.28)) + windTilt * (yStart - headY), -0.22, 0.22);
    float pixX = clamp(xBase + wAmp * (sin(gv.y * wFreq + h0 * 6.28) + 0.35 * sin(gv.y * wFreq * 2.1 + h2 * 6.28)) + windTilt * (yStart - gv.y), -0.22, 0.22);

    float gather = 1.0 + 0.24 * runNorm;
    float rad = (0.052 + 0.026 * h2) * p_size * gather * mix(0.45, 1.0, life);
    vec2 dp = vec2((gv.x - headX) * colAspect, gv.y - headY);
    vec2 headQ = vec2(dp.x, dp.y / (1.28 + 0.22 * clamp(p_run * abs(gravVal), 0.0, 1.5)));
    vec2 hn = headQ / max(rad, 0.0001);
    float hr = length(hn);
    float dome = max(0.0, 1.0 - hr * hr) * life;
    disp += hn * dome * 0.042 * p_refract;

    // Subtle refraction along the wet trail behind the drop.
    float dirSign = gravVal >= 0.0 ? 1.0 : -1.0;
    float behind = (gv.y - headY) * dirSign;
    float trailLen = max(0.001, (0.38 + 0.46 * runNorm) * p_trail * abs(gravVal));
    float along = clamp(behind / trailLen, 0.0, 1.0);
    float inTrail = step(0.0, behind) * step(behind, trailLen) * step(0.02, p_trail) * step(0.02, life);
    float dxRaw = (gv.x - pixX) * colAspect;
    float trackW = max(rad * (0.48 - 0.28 * along), 0.001);
    float tx = clamp(dxRaw / trackW, -1.0, 1.0);
    float tDome = max(0.0, 1.0 - tx * tx) * inTrail * (1.0 - along) * life;
    disp += vec2(tx, 0.15 * dirSign) * tDome * 0.018 * p_refract;
  }

  // Also refract inside the scattered resting beads so every drop on the lens bends the scene.
  float sdB = floor(PLAY * 41.0) * 0.37;
  float rateGateB = clamp(0.10 + p_rate * 0.26, 0.08, 0.82);
  vec2 q = uv * vec2(ASPECT, 1.0);
  for (int layer = 0; layer < 2; layer++) {
    float fl = float(layer);
    float scale = mix(2.7, 4.6, fl);
    vec2 gPos = q * scale + vec2(fl * 1.73 + sdB, fl * 2.41 - sdB * 0.7);
    vec2 cid = floor(gPos);
    vec2 gv = fract(gPos) - 0.5;

    vec2 hKey = mod(cid, 29.0) + vec2(fl * 7.1 + sdB, fl * 11.3 + sdB * 1.3);
    float h0 = hash21(hKey);
    float h1 = hash21(hKey + vec2(3.7, 8.1));
    float h2 = hash21(hKey + vec2(12.4, 5.2));
    float h3 = hash21(hKey + vec2(6.9, 14.8));

    float present = step(h3, rateGateB * mix(1.0, 0.72, fl));
    float t = fract(U + h0);
    float popIn = smoothstep(0.0, 0.06, t);
    float fadeEnd = 1.0 - smoothstep(0.84, 1.0, t);
    float suppressNew = mix(1.0, smoothstep(0.14, 0.34, t), smoothstep(0.0, 0.12, closeT));
    float clearAt = 0.44 + 0.30 * h0;
    float closeFade = 1.0 - smoothstep(clearAt - 0.22, clearAt, closeT);
    float life = popIn * fadeEnd * suppressNew * closeFade * present;

    vec2 center = vec2((h1 - 0.5) * 0.48, (h2 - 0.5) * 0.44);
    center.y -= closeT * closeT * (0.42 + 0.30 * h1) * gravVal;
    float rad = (0.115 + 0.095 * h2) * p_size * mix(1.0, 0.64, fl) * mix(0.35, 1.0, life);
    vec2 dp = gv - center;
    vec2 bn = dp / max(rad, 0.0001);
    float br = length(bn);
    float bDome = max(0.0, 1.0 - br * br) * life;
    disp += bn * bDome * 0.036 * p_refract;
  }

  return disp;
}`,
});
