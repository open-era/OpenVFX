// Shapes for smoke.bird-rise: a rising bird silhouette sculpted from billowing smoke, and a soft rising light/mist veil.
import { defineShape } from '../core/define.ts';

/**
 * A soaring ascending bird silhouette sculpted from swirling rising grey smoke.
 * Seen in a graceful 3/4 climbing angle: arched gull-wings sweep wide with fanned smoky pinion feathers,
 * a curved neck and distinct head with pointed beak reach upward-right, and a flared feathered smoke tail
 * trails into the rising plume below. Animated upward-scrolling fbm billows fray the wing and tail edges
 * and dissolve the bird organically into wisps before ending, with zero ghosting in flat themes.
 * c0 is dense smoke core, c1 is billowing mid-plume, c2 is pale rising crest and vapour highlights.
 */
export const risingSmokeBird = defineShape({
  name: 'rising-smoke-bird',
  about: 'A soaring ascending bird silhouette sculpted from billowing smoke with wide arched wings, clear head and beak, and flared smoke tail.',
  params: { form: 1, flap: 0, spread: 1, billow: 0.7, phase: 0, desat: 0 },
  thin: '',
  glsl: `float sbSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float sbSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sbWing(vec2 p, vec2 sh, vec2 wr, vec2 tp, float w0, float w1, float w2, float px) {
  vec2 pa1 = p - sh;
  vec2 ba1 = wr - sh;
  float h1 = clamp(dot(pa1, ba1) / max(dot(ba1, ba1), 1e-5), 0.0, 1.0);
  // Broad cambered inner wing with fuller trailing plumage.
  float dIn = length(pa1 - ba1 * h1) - max(mix(w0, w1, h1) + 0.032 * sin(h1 * 3.14159), px);

  vec2 pa2 = p - wr;
  vec2 ba2 = tp - wr;
  float h2 = clamp(dot(pa2, ba2) / max(dot(ba2, ba2), 1e-5), 0.0, 1.0);
  float dOut = length(pa2 - ba2 * h2) - max(mix(w1, w2, h2), px);

  return sbSmin(dIn, dOut, 0.11);
}

vec4 shape(vec2 uv) {
  float fm = clamp(p_form, 0.0, 1.0);
  if (fm <= 0.02) return vec4(0.0);

  // Generous quad margin so max wingspan, billowing wisps and soft halo never clip the quad border.
  float sc = 0.67;
  vec2 p = uv / sc;
  float px = max(PIXEL / sc, 0.008);
  float sp = clamp(p_spread, 0.55, 1.45);
  float fl = clamp(p_flap, -1.0, 1.0);
  float bl = clamp(p_billow, 0.1, 1.4);

  // Graceful 3/4 ascending torso tilted slightly toward +x/+y so silhouette reads immediately as a living bird.
  vec2 tailRoot = vec2(-0.10, -0.26);
  vec2 chest = vec2(0.06, 0.14);
  vec2 paB = p - tailRoot;
  vec2 baB = chest - tailRoot;
  float hB = clamp(dot(paB, baB) / max(dot(baB, baB), 1e-5), 0.0, 1.0);
  float dTorso = length(paB - baB * hB) - max(mix(0.085, 0.155, sin(hB * 2.55)), px);

  // Arched slender neck, distinct head, and clear forward-upward beak in crisp profile.
  vec2 neckTop = vec2(0.15, 0.34);
  float dNeck = sbSeg(p, chest, neckTop) - max(0.070, px);
  vec2 headPos = vec2(0.20, 0.42);
  float dHead = length(p - headPos) - max(0.095, px);

  vec2 bkA = vec2(0.27, 0.44);
  vec2 bkB = vec2(0.49, 0.49);
  vec2 paK = p - bkA;
  vec2 baK = bkB - bkA;
  float hK = clamp(dot(paK, baK) / max(dot(baK, baK), 1e-5), 0.0, 1.0);
  float dBeak = length(paK - baK * hK) - max(mix(0.048, 0.011, hK), px * 0.9);

  // Sweeping fanned feathered tail streaming down-left into the rising smoke column.
  vec2 tMid = vec2(-0.24, -0.82);
  vec2 tL = vec2(-0.50, -0.68);
  vec2 tR = vec2(0.02, -0.76);
  float tU = clamp((-p.y - 0.22) / 0.62, 0.0, 1.0);
  float dTM = sbSeg(p, tailRoot, tMid) - max(mix(0.086, 0.026, tU), px);
  float dTL = sbSeg(p, tailRoot, tL) - max(mix(0.068, 0.022, tU), px);
  float dTR = sbSeg(p, tailRoot, tR) - max(mix(0.066, 0.022, tU), px);
  float dTail = sbSmin(dTM, min(dTL, dTR), 0.075);

  float dBody = sbSmin(dTorso, dNeck, 0.055);
  dBody = sbSmin(dBody, dHead, 0.045);
  dBody = sbSmin(dBody, dBeak, 0.02);
  dBody = sbSmin(dBody, dTail, 0.07);

  // Broad sweeping left (near) gull-wing: arches high and wide with 4 fanned smoky pinion feathers.
  vec2 lSh = vec2(-0.04, 0.08);
  vec2 lWr = vec2((-0.44 - 0.04 * fl) * sp, 0.28 + 0.16 * fl);
  vec2 lTp = vec2((-0.94 + 0.08 * abs(fl)) * sp, 0.14 + 0.42 * fl);
  float dLeft = sbWing(p, lSh, lWr, lTp, 0.175, 0.145, 0.048, px);

  // Soft curved trailing plumage belly under the inner left wing so the wing feels full and organic.
  float dLTrail = sbSeg(p, vec2(-0.14, -0.06), lWr + vec2(0.04, -0.14)) - max(0.115, px);
  dLeft = sbSmin(dLeft, dLTrail, 0.09);

  vec2 lDir = normalize(lTp - lWr);
  vec2 lNrm = vec2(-lDir.y, lDir.x);
  float dLPin = 10.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec2 fRoot = mix(lWr, lTp, 0.42 + 0.18 * fi);
    vec2 fTip = fRoot + lDir * (0.26 - 0.025 * fi) * sp + lNrm * ((1.5 - fi) * 0.075 - 0.08) * sp;
    vec2 paF = p - fRoot;
    vec2 baF = fTip - fRoot;
    float hF = clamp(dot(paF, baF) / max(dot(baF, baF), 1e-5), 0.0, 1.0);
    float dF = length(paF - baF * hF) - max(mix(0.042, 0.014, hF), px * 0.95);
    dLPin = min(dLPin, dF);
  }
  dLeft = sbSmin(dLeft, dLPin, 0.038);

  // Broad sweeping right (far) gull-wing: lifted gracefully in 3/4 perspective to form an unmistakable soaring V/M.
  float flR = clamp(fl * 0.85 + 0.22, -0.85, 1.0);
  vec2 rSh = vec2(0.10, 0.12);
  vec2 rWr = vec2((0.40 + 0.03 * flR) * sp, 0.34 + 0.16 * flR);
  vec2 rTp = vec2((0.84 - 0.07 * abs(flR)) * sp, 0.28 + 0.38 * flR);
  float dRight = sbWing(p, rSh, rWr, rTp, 0.155, 0.128, 0.042, px);

  float dRTrail = sbSeg(p, vec2(0.14, 0.0), rWr + vec2(-0.04, -0.12)) - max(0.098, px);
  dRight = sbSmin(dRight, dRTrail, 0.08);

  vec2 rDir = normalize(rTp - rWr);
  vec2 rNrm = vec2(rDir.y, -rDir.x);
  float dRPin = 10.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec2 fRoot = mix(rWr, rTp, 0.42 + 0.18 * fi);
    vec2 fTip = fRoot + rDir * (0.24 - 0.025 * fi) * sp + rNrm * ((1.5 - fi) * 0.072 - 0.08) * sp;
    vec2 paF = p - fRoot;
    vec2 baF = fTip - fRoot;
    float hF = clamp(dot(paF, baF) / max(dot(baF, baF), 1e-5), 0.0, 1.0);
    float dF = length(paF - baF * hF) - max(mix(0.038, 0.014, hF), px * 0.95);
    dRPin = min(dRPin, dF);
  }
  dRight = sbSmin(dRight, dRPin, 0.038);

  float dFront = sbSmin(dBody, dLeft, 0.06);
  float dBase = sbSmin(dFront, dRight, 0.045);

  // Upward-scrolling fbm turbulence sculpts the soaring silhouette into billowing rising smoke.
  vec2 seedOff = vec2(fract(PLAY * 13.37) * 9.0, fract(SEED * 7.91) * 9.0);
  vec2 flowUv = mod(vec2(p.x * 2.3, p.y * 1.9 - p_phase * 2.4) + seedOff, 32.0);
  float n1 = fbm(flowUv);
  float n2 = fbm(mod(flowUv * 1.9 + vec2(3.1, -1.7), 32.0));

  // Keep head & beak razor-clear while billowing the wings and trailing tail feathers into soft curling smoke.
  float headCalm = smoothstep(0.20, 0.48, length(p - vec2(0.24, 0.44)));
  float trailWeight = mix(0.42, 1.35, (1.0 - smoothstep(-0.52, 0.36, p.y)));
  float billowDisp = (n1 - 0.48) * 0.16 * bl * headCalm * trailWeight;

  // Organic wispy erosion when forming (0->1) and dissolving (1->0) so flat themes shrink cleanly to zero.
  float erode = (1.0 - fm) * (0.26 + 0.24 * n2);
  float d = dBase + billowDisp + erode;

  float softMix = smoothstep(0.18, 0.45, EDGE);
  float edgeFade = 1.0 - smoothstep(0.84, 0.97, max(abs(uv.x), abs(uv.y)));

  float bodyCov = fill(d);
  float vapourHalo = softMix * halo(max(d, 0.0), 0.18 + 0.09 * bl) * (0.38 + 0.34 * n1) * fm;
  float alpha = max(bodyCov, vapourHalo * edgeFade) * edgeFade;
  if (alpha <= 0.002) return vec4(0.0);

  // Rich three-role smoky volume shading across c0 (core/body), c1 (mid-wing billows), c2 (pale upper ridges/rim).
  float isFront = (1.0 - smoothstep(-0.03, 0.03, dFront - dRight));
  float ridge = smoothstep(-0.16, 0.0, dBase);
  float upLift = smoothstep(-0.68, 0.52, p.y);
  float wingSpan = smoothstep(0.14, 0.78, abs(p.x));
  float swirl = clamp(0.16 + 0.56 * n1 + 0.26 * wingSpan - 0.14 * (1.0 - isFront), 0.0, 1.0);

  vec3 midRgb = mix(c0, c1, smoothstep(0.20, 0.74, swirl));
  float crestMask = clamp(0.46 * ridge * (0.35 + 0.65 * upLift) + 0.38 * n2 * smoothstep(0.24, 0.82, wingSpan + upLift * 0.45), 0.0, 0.92);
  vec3 smokeRgb = mix(midRgb, c2, crestMask);

  // Subtle desaturation only in default un-recoloured look so smoke reads as authentic cool grey.
  float luma = smokeRgb.r * 0.299 + smokeRgb.g * 0.587 + smokeRgb.b * 0.114;
  smokeRgb = mix(smokeRgb, vec3(luma), clamp(p_desat, 0.0, 0.80));

  vec3 inkedRgb = inked(smokeRgb, d);
  vec3 haloRgb = mix(c1, c2, 0.52);
  float haloLuma = haloRgb.r * 0.299 + haloRgb.g * 0.587 + haloRgb.b * 0.114;
  haloRgb = mix(haloRgb, vec3(haloLuma), clamp(p_desat, 0.0, 0.80));

  float solidShare = clamp(bodyCov / max(alpha, 0.0001), 0.0, 1.0);
  vec3 outRgb = mix(haloRgb, inkedRgb, solidShare);
  return vec4(outRgb, alpha);
}`,
});

/**
 * A faint rising vertical column of pale light and drifting mist.
 * Soft themes draw silky upward-drifting light beams; flat themes draw gentle undulating vertical light wisps
 * with rounded caps that shrink smoothly to zero, avoiding spiky spears or translucent boxes.
 */
export const risingLightVeil = defineShape({
  name: 'rising-light-veil',
  about: 'A delicate rising column of faint vertical light shafts and drifting vapour shimmer.',
  params: { open: 1, strength: 0.7, phase: 0, desat: 0 },
  thin: '',
  glsl: `float rlCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.02) return vec4(0.0);

  float st = clamp(p_strength, 0.2, 1.8);
  float softMix = smoothstep(0.18, 0.45, EDGE);
  float px = max(PIXEL, 0.008);

  float ySpan = clamp((uv.y + 0.86) / 1.72, 0.0, 1.0);
  float vertEnv = sin(ySpan * 3.14159265);
  float vertFade = pow(max(vertEnv, 0.0), 1.65) * smoothstep(0.0, 0.24, ySpan) * (1.0 - smoothstep(0.74, 1.0, ySpan));

  vec2 nUv = mod(vec2(uv.x * 1.9 + fract(PLAY * 11.7) * 8.0, uv.y * 1.5 - p_phase * 2.4 + fract(SEED * 5.3) * 8.0), 32.0);
  float drift = fbm(nUv);
  float drift2 = fbm(mod(nUv * 1.7 + vec2(4.2, -2.1), 32.0));

  float edgeFade = 1.0 - smoothstep(0.80, 0.97, max(abs(uv.x), abs(uv.y)));

  // Soft-theme silky rising glow veil: three organic, uneven shimmering vertical light shafts (never regular bars).
  float spreadK = 1.0 / max(0.55, 0.55 + 0.36 * st);
  float wx = uv.x + (drift - 0.5) * 0.16;
  float beamC = exp(-wx * wx * (5.2 * spreadK));
  float beamL = exp(-(wx + 0.26) * (wx + 0.26) * (10.5 * spreadK)) * 0.58;
  float beamR = exp(-(wx - 0.24) * (wx - 0.24) * (11.5 * spreadK)) * 0.54;
  float shafts = clamp(beamC + beamL + beamR, 0.0, 1.15);
  float shimmer = 0.52 + 0.48 * (0.6 * drift + 0.4 * drift2);
  float softAlpha = shafts * vertFade * shimmer * clamp(0.24 + 0.30 * st, 0.0, 0.78) * op * edgeFade;

  // Flat-theme gentle undulating vertical light wisps (soft rounded capsules, never sharp spikes).
  float sway = 0.065 * sin(uv.y * 3.1 - p_phase * 3.0);
  vec2 q = vec2(uv.x - sway, uv.y);
  float halfH = 0.48 * op * clamp(0.62 + 0.28 * st, 0.62, 1.12);
  float rMid = max((0.048 + 0.046 * st) * op * (0.52 + 0.48 * vertEnv), 0.0);
  float rSide = max((0.028 + 0.028 * st) * op * (0.48 + 0.52 * vertEnv), 0.0);
  float dMid = rlCapsule(q, vec2(0.0, -halfH), vec2(0.0, halfH * 0.74), rMid);
  float dLeft = rlCapsule(q, vec2(-0.32, -halfH * 0.84), vec2(-0.26, halfH * 0.46), rSide);
  float dRight = rlCapsule(q, vec2(0.32, -halfH * 0.68), vec2(0.26, halfH * 0.54), rSide);
  float dFlat = min(dMid, min(dLeft, dRight));

  float flatCov = fillw(dFlat, max(0.08, px * 2.0)) * step(0.020, rMid) * edgeFade;

  float alpha = mix(flatCov, max(softAlpha, flatCov * 0.12), softMix);
  if (alpha <= 0.002) return vec4(0.0);

  // Balanced three-role vertical & radial gradient: c0 outer/lower veil, c1 mid-shafts, c2 bright rising centre.
  float coreMask = clamp(exp(-uv.x * uv.x * 7.5) * (0.50 + 0.50 * ySpan), 0.0, 1.0);
  vec3 col = mix(c0, c1, clamp(0.24 + 0.52 * drift + 0.24 * ySpan, 0.0, 1.0));
  col = mix(col, c2, clamp(coreMask * 0.76, 0.0, 0.86));

  float luma = col.r * 0.299 + col.g * 0.587 + col.b * 0.114;
  col = mix(col, vec3(luma), clamp(p_desat, 0.0, 0.84));

  vec3 outRgb = mix(inked(col, dFlat), col, softMix);
  return vec4(outRgb, alpha);
}`,
});
