// Shapes for debuff.fever-heat-shimmer-hex: widening the shimmer kind lead across heat-haze, mirage, lens-bulge, ripple-wave and droplet-lens modes.
import { defineShape } from '../core/define.ts';

/**
 * Multi-mode refraction veil shape:
 * - region 0.0: twin rising heat-shimmer veil bands curling upward along a silhouette
 * - region 0.5: convex refractive lens bulge with curved specular caustic crescents
 * - region 1.0: cluster of glossy refractive droplet lenses
 * Plus concentric expanding ripple-wave rings (ring), role-based chromatic dispersion (chroma) and optical defocus (blur).
 */
export const shimmerVeil = defineShape({
  name: 'shimmer-veil',
  about: 'Multi-mode refraction shimmer veil supporting rising curtains, lens bulge, droplet cluster, ripple rings, chromatic split and blur.',
  params: {
    warp: 0.14,
    rate: 2,
    tint: 0.72,
    bandW: 0.15,
    bloom: 1,
    rise: 1,
    region: 0,
    ring: 0,
    chroma: 0,
    blur: 0.35,
  },
  thin: 'bandW',
  glsl: `vec2 veilField(vec2 q, vec2 aspectScale, float phase, float rCycles, float amp, float halfWBase, float riseMix, float wCurtain, float wLens, float wDrop, float ringW) {
  float dAll = 9.0;
  float accentMask = 0.0;
  vec2 rq = q * aspectScale;

  if (wCurtain > 0.02) {
    float t = clamp((q.y + 0.78) / 1.56, 0.0, 1.0);
    float sideSign = q.x >= 0.0 ? 1.0 : -1.0;
    float shoulderX = mix(0.56, 0.3, smoothstep(0.0, 1.0, t));
    float w1Rise = sin(t * 9.42478 - phase + sideSign * 0.85);
    float w1Still = sin(t * 9.42478 + sideSign * 0.85) * cos(phase);
    float w2Rise = sin(t * 18.84956 - phase * 2.0 - sideSign * 1.1);
    float w2Still = sin(t * 18.84956 - sideSign * 1.1) * cos(phase * 2.0);
    float targetX = shoulderX + amp * mix(w1Still, w1Rise, riseMix) + amp * 0.42 * mix(w2Still, w2Rise, riseMix);

    float envY = smoothstep(0.0, 0.16, t) * (1.0 - smoothstep(0.68, 0.98, t));
    float halfW = max(halfWBase * envY * wCurtain, 0.001);
    float dx = abs(abs(q.x) - targetX);
    float dy = max(-0.78 - q.y, q.y - 0.78);
    float dRibbon = (dy > 0.0 ? length(vec2(dx, dy)) : dx) - halfW;

    float iRise = sin(t * 12.56637 - phase + 1.4);
    float iStill = sin(t * 12.56637 + 1.4) * cos(phase);
    float innerX = shoulderX * 0.68 + amp * 0.5 * mix(iStill, iRise, riseMix);
    float innerHalfW = max(halfW * 0.54, 0.001);
    float dInner = (dy > 0.0 ? length(vec2(abs(abs(q.x) - innerX), dy)) : abs(abs(q.x) - innerX)) - innerHalfW;

    float dC = envY < 0.02 ? 9.0 : min(dRibbon, dInner);
    if (dC < dAll) {
      dAll = dC;
      accentMask = smoothstep(0.015, -0.015, dInner - dRibbon);
    }
  }

  if (wLens > 0.02) {
    float r = length(rq);
    float a = atan(rq.y, rq.x);
    float wob = amp * 0.13 * sin(a * 3.0 - phase) + amp * 0.08 * cos(a * 2.0 + phase);
    float rad = 0.58 + wob;
    float lw = max(halfWBase * 0.84 * wLens, 0.001);
    float dRim = abs(r - rad) - lw;

    vec2 cq = rq - vec2(-0.14, 0.13);
    float cr = length(cq);
    float ca = atan(cq.y, cq.x);
    float arcMask = abs(mod(ca - 2.25 + 3.14159265, 6.2831853) - 3.14159265) - 0.96;
    float dArc = max(abs(cr - 0.31) - lw * 0.62, arcMask * 0.22);

    vec2 cq2 = rq - vec2(0.15, -0.14);
    float cr2 = length(cq2);
    float ca2 = atan(cq2.y, cq2.x);
    float arcMask2 = abs(mod(ca2 + 0.92 + 3.14159265, 6.2831853) - 3.14159265) - 0.68;
    float dArc2 = max(abs(cr2 - 0.29) - lw * 0.44, arcMask2 * 0.22);

    float dCaustic = min(dArc, dArc2);
    float dL = min(dRim, dCaustic);
    if (dL < dAll) {
      float isCaustic = smoothstep(0.015, -0.015, dCaustic - dRim);
      dAll = dL;
      accentMask = max(accentMask * 0.2, isCaustic);
    }
  }

  if (wDrop > 0.02) {
    float dw = max(halfWBase * 0.68 * wDrop, 0.001);
    float j = (PLAY - 0.5) * 0.07;
    float bob = amp * 0.11 * sin(phase);
    float bob2 = amp * 0.11 * cos(phase);

    vec2 c0p = vec2(-0.08 + j, 0.06 + bob);
    vec2 c1p = vec2(0.38 - j, 0.28 - bob2);
    vec2 c2p = vec2(-0.36 + j * 0.6, -0.34 + bob2);
    vec2 c3p = vec2(0.32 + j * 0.5, -0.28 - bob);

    float dD = 9.0;
    float dSpec = 9.0;

    float r0 = length(rq - c0p);
    float a0 = atan(rq.y - c0p.y, rq.x - c0p.x);
    dD = min(dD, abs(r0 - (0.28 + amp * 0.05 * sin(a0 * 2.0 - phase))) - dw);
    dSpec = min(dSpec, length(rq - (c0p + vec2(-0.09, 0.09))) - 0.076 * wDrop);

    dD = min(dD, abs(length(rq - c1p) - 0.18) - dw * 0.82);
    dSpec = min(dSpec, length(rq - (c1p + vec2(-0.056, 0.056))) - 0.052 * wDrop);

    dD = min(dD, abs(length(rq - c2p) - 0.19) - dw * 0.85);
    dSpec = min(dSpec, length(rq - (c2p + vec2(-0.058, 0.058))) - 0.054 * wDrop);

    dD = min(dD, abs(length(rq - c3p) - 0.15) - dw * 0.78);
    dSpec = min(dSpec, length(rq - (c3p + vec2(-0.046, 0.046))) - 0.045 * wDrop);

    float dDropAll = min(dD, dSpec);
    if (dDropAll < dAll) {
      float isSpec = smoothstep(0.015, -0.015, dSpec - dD);
      dAll = dDropAll;
      accentMask = max(accentMask * 0.2, isSpec);
    }
  }

  if (ringW > 0.02) {
    float r = length(rq);
    float a = atan(rq.y, rq.x);
    float wob = amp * 0.12 * sin(a * 4.0 - phase);
    float rr = max(r + wob * 0.45, 0.0);
    float envR = smoothstep(0.02, 0.11, r) * (1.0 - smoothstep(0.56, 0.78, r));
    float rw = max(halfWBase * 0.62 * envR * ringW, 0.001);
    float tri = abs(fract(rr * 2.35 - U * rCycles) - 0.5) / 2.35;
    float dRip = envR < 0.03 ? 9.0 : (tri - rw);
    if (dRip < dAll) {
      float ringBand = 0.5 + 0.5 * sin(rr * 14.765 - phase);
      dAll = dRip;
      accentMask = mix(accentMask, ringBand, 0.85);
    }
  }

  return vec2(dAll, accentMask);
}

vec4 shape(vec2 uv) {
  float t = clamp((uv.y + 0.78) / 1.56, 0.0, 1.0);
  float rCycles = max(floor(p_rate + 0.5), 1.0);
  float phase = U * 6.2831853 * rCycles;
  float amp = clamp(p_warp, 0.02, 0.3);
  float riseMix = clamp(p_rise, 0.0, 1.0);
  float reg = clamp(p_region, 0.0, 1.0);
  float ringW = clamp(p_ring, 0.0, 1.0);
  float chroma = clamp(p_chroma, 0.0, 1.0);
  float bNorm = clamp(p_blur, 0.0, 1.0);

  float minDim = max(min(SIZE.x, SIZE.y), 0.001);
  vec2 aspectScale = SIZE / minDim;

  float widthScale = 0.84 + 0.46 * bNorm;
  float softScale = 0.45 + 1.57 * bNorm;
  float haloScale = 0.44 + 1.08 * bNorm;
  float halfWBase = max(p_bandW * 0.5 * widthScale * (0.58 + 0.52 * clamp(p_tint, 0.2, 1.3)), 0.001);

  float wCurtain = (1.0 - smoothstep(0.08, 0.46, reg)) * (1.0 - 0.55 * ringW);
  float wLens = smoothstep(0.02, 0.36, reg) * (1.0 - smoothstep(0.56, 0.94, reg)) * (1.0 - 0.45 * ringW);
  float wDrop = smoothstep(0.52, 0.88, reg) * (1.0 - 0.35 * ringW);

  vec2 mainF = veilField(uv, aspectScale, phase, rCycles, amp, halfWBase, riseMix, wCurtain, wLens, wDrop, ringW);
  float dAll = mainF.x;
  float isInner = mainF.y;

  float dMinus = 9.0;
  float dPlus = 9.0;
  if (chroma > 0.01) {
    vec2 shift = vec2(chroma * 0.068, chroma * 0.02);
    dMinus = veilField(uv - shift, aspectScale, phase, rCycles, amp, halfWBase * 0.72, riseMix, wCurtain, wLens, wDrop, ringW).x;
    dPlus = veilField(uv + shift, aspectScale, phase, rCycles, amp, halfWBase * 0.72, riseMix, wCurtain, wLens, wDrop, ringW).x;
  }

  float dUnion = min(dAll, min(dMinus, dPlus));
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = step(0.6 * px, halfWBase);
  float softW = max(p_bandW * 0.75 * softScale, 0.022);
  float boxFade = 1.0 - smoothstep(0.76, 0.96, max(abs(uv.x), abs(uv.y)));
  float radialFade = 1.0 - smoothstep(0.64, 0.95, length(uv));
  float borderFade = boxFade * radialFade;

  float solidMain = fillw(dAll, softW) * boxFade;
  float solidMinus = chroma > 0.01 ? fillw(dMinus, softW) * boxFade : 0.0;
  float solidPlus = chroma > 0.01 ? fillw(dPlus, softW) * boxFade : 0.0;
  float solid = max(solidMain, max(solidMinus, solidPlus));

  float haloGlow = EDGE * p_bloom * clamp(p_tint, 0.2, 1.35) * (0.48 + 1.05 * bNorm) * 0.56 * halo(max(dUnion, 0.0), (p_bandW * 1.35 + 0.035) * haloScale) * borderFade;
  float roundR = length(uv * aspectScale);
  float insideMask = mix(1.0 - smoothstep(0.42, 0.68, abs(uv.x)), 1.0 - smoothstep(0.28, 0.66, roundR), max(smoothstep(0.1, 0.5, reg), ringW));
  float envBody = mix(smoothstep(0.0, 0.16, t) * (1.0 - smoothstep(0.68, 0.98, t)), 1.0, max(smoothstep(0.1, 0.5, reg), ringW));
  float thermalBand = EDGE * p_bloom * clamp(p_tint, 0.2, 1.35) * (0.5 + 1.1 * bNorm) * 0.16 * insideMask * envBody * borderFade * (0.5 + 0.5 * sin(t * 25.13274 - phase * 2.0));
  float cover = max(solid, max(haloGlow, thermalBand)) * keep;

  float crest = 0.5 + 0.5 * sin(t * 12.56637 - phase);
  float outerFill = mix(step(0.45, 1.0 - abs(dAll) / max(halfWBase * 1.6, 0.02)), clamp(1.0 - abs(dAll) / max(halfWBase * 1.8, 0.02), 0.0, 1.0), EDGE);
  vec3 col = mix(c1, c0, outerFill);
  float accentAmt = mix(isInner, clamp(max(isInner * 0.92, crest * 0.45 * clamp(p_tint, 0.3, 1.3)), 0.0, 1.0), EDGE);
  col = mix(col, c2, accentAmt);

  if (chroma > 0.01) {
    float onlyMinus = clamp(solidMinus - solidMain * 0.75, 0.0, 1.0);
    float onlyPlus = clamp(solidPlus - solidMain * 0.75, 0.0, 1.0);
    col = mix(col, c1, onlyMinus * (0.78 + 0.22 * chroma));
    col = mix(col, c2, onlyPlus * (0.78 + 0.22 * chroma));
  }

  float inkD = dUnion * max(1.0, 0.12 / max(halfWBase, 0.001));
  vec3 outRgb = mix(c0, inked(col, inkD), clamp(solid / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});

/**
 * Wobbling scorched heat-mirage halo hovering above a hexed figure's crown with shimmering rune ticks.
 * Supports ripple ring modulation, role-based chromatic split and optical blur softness.
 */
export const feverCrown = defineShape({
  name: 'fever-crown',
  about: 'A wobbling scorched mirage halo hovering above a hexed figure with rising shimmer waves.',
  params: {
    radius: 0.62,
    width: 0.12,
    warp: 0.14,
    rate: 2,
    bloom: 1,
    ring: 0,
    chroma: 0,
    blur: 0.35,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * 2.15);
  float r = length(q);
  float a = atan(q.y, q.x);
  float phase = U * 6.2831853 * max(floor(p_rate + 0.5), 1.0);
  float bNorm = clamp(p_blur, 0.0, 1.0);
  float chroma = clamp(p_chroma, 0.0, 1.0);
  float ringW = clamp(p_ring, 0.0, 1.0);

  float wob = clamp(p_warp, 0.02, 0.3) * 0.28 * sin(a * 3.0 - phase) + clamp(p_warp, 0.02, 0.3) * 0.14 * cos(a * 5.0 + phase);
  float targetR = clamp(p_radius, 0.3, 0.72) + wob + ringW * 0.05 * sin(phase);
  float w = max(p_width * 0.5 * (0.86 + 0.4 * bNorm), 0.001);
  float dRing = abs(r - targetR) - w;
  float dEcho = ringW > 0.02 ? (abs(r - max(targetR * 0.68, 0.14)) - w * 0.55 * ringW) : 9.0;

  float segA = mod(a + 3.14159265, 1.04719755) - 0.52359878;
  float dPip = length(vec2(segA * max(targetR, 0.2), r - (targetR + w * 1.15))) - w * 0.78;
  float dAll = min(min(dRing, dEcho), dPip);

  float dMinus = 9.0;
  float dPlus = 9.0;
  if (chroma > 0.01) {
    float sh = chroma * 0.062;
    dMinus = abs(length(vec2(uv.x - sh, uv.y * 2.15)) - targetR) - w * 0.68;
    dPlus = abs(length(vec2(uv.x + sh, uv.y * 2.15)) - targetR) - w * 0.68;
  }
  float dUnion = min(dAll, min(dMinus, dPlus));

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = step(0.65 * px, w);
  float softW = max(p_width * 0.8 * (0.48 + 1.48 * bNorm), 0.022);
  float boxFade = 1.0 - smoothstep(0.76, 0.95, max(abs(uv.x), abs(uv.y)));
  float ovalFade = 1.0 - smoothstep(0.64, 0.94, length(uv));
  float borderFade = boxFade * ovalFade;
  float solidMain = fillw(dAll, softW) * boxFade;
  float solidMinus = chroma > 0.01 ? fillw(dMinus, softW) * boxFade : 0.0;
  float solidPlus = chroma > 0.01 ? fillw(dPlus, softW) * boxFade : 0.0;
  float solid = max(solidMain, max(solidMinus, solidPlus));

  float haloGlow = EDGE * p_bloom * (0.5 + 0.92 * bNorm) * 0.58 * halo(max(dUnion, 0.0), (p_width * 1.35 + 0.025) * (0.48 + 0.95 * bNorm)) * borderFade;
  float cover = max(solid, haloGlow) * keep;

  float crest = 0.5 + 0.5 * sin(a * 3.0 - phase);
  float mixAmt = mix(step(0.62, crest), crest * 0.65, EDGE);
  vec3 col = mix(c0, c1, mixAmt);
  float isPip = smoothstep(0.015, -0.015, min(dPip, dEcho) - dRing);
  col = mix(col, c2, clamp(isPip * (0.48 + 0.32 * EDGE), 0.0, 1.0));
  if (chroma > 0.01) {
    col = mix(col, c1, clamp(solidMinus - solidMain * 0.75, 0.0, 1.0) * 0.85);
    col = mix(col, c2, clamp(solidPlus - solidMain * 0.75, 0.0, 1.0) * 0.85);
  }

  float inkD = dUnion * max(1.0, 0.11 / max(w, 0.001));
  vec3 outRgb = mix(c0, inked(col, inkD), clamp(solid / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});

/**
 * Ground-plane fever hex brand ring glowing under the afflicted figure's feet with radiating thermal chevrons.
 * Supports ripple ring modulation, role-based chromatic split and optical blur softness.
 */
export const hexSigil = defineShape({
  name: 'hex-sigil',
  about: 'A ground-plane fever hex ring with pulsing thermal chevrons under a cursed figure.',
  params: {
    radius: 0.68,
    width: 0.11,
    rate: 2,
    tint: 0.72,
    bloom: 1,
    ring: 0,
    chroma: 0,
    blur: 0.35,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * 2.25);
  float r = length(q);
  float a = atan(q.y, q.x);
  float rCycles = max(floor(p_rate + 0.5), 1.0);
  float phase = U * 6.2831853 * rCycles;
  float bNorm = clamp(p_blur, 0.0, 1.0);
  float chroma = clamp(p_chroma, 0.0, 1.0);
  float ringW = clamp(p_ring, 0.0, 1.0);

  float rad = clamp(p_radius, 0.35, 0.74);
  float w = max(p_width * 0.5 * (0.86 + 0.4 * bNorm), 0.001);
  float dOuter = abs(r - rad) - w;
  float innerR = rad * (0.68 - 0.12 * ringW * sin(phase));
  float dInner = abs(r - innerR) - w * 0.65;

  float rotA = a - U * 1.04719755;
  float spokeA = mod(rotA + 3.14159265, 1.04719755) - 0.52359878;
  float inBand = max(innerR - r, r - rad);
  float dSpoke = length(vec2(spokeA * max(r, 0.2), max(inBand, 0.0))) - w * 0.55;

  float dAll = min(min(dOuter, dInner), dSpoke);
  float dMinus = 9.0;
  float dPlus = 9.0;
  if (chroma > 0.01) {
    float sh = chroma * 0.058;
    dMinus = abs(length(vec2(uv.x - sh, uv.y * 2.25)) - rad) - w * 0.62;
    dPlus = abs(length(vec2(uv.x + sh, uv.y * 2.25)) - rad) - w * 0.62;
  }
  float dUnion = min(dAll, min(dMinus, dPlus));

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = step(0.65 * px, w);
  float softW = max(p_width * 0.85 * (0.48 + 1.48 * bNorm), 0.022);
  float boxFade = 1.0 - smoothstep(0.76, 0.95, max(abs(uv.x), abs(uv.y)));
  float ovalFade = 1.0 - smoothstep(0.64, 0.94, length(uv));
  float borderFade = boxFade * ovalFade;
  float solidMain = fillw(dAll, softW) * boxFade;
  float solidMinus = chroma > 0.01 ? fillw(dMinus, softW) * boxFade : 0.0;
  float solidPlus = chroma > 0.01 ? fillw(dPlus, softW) * boxFade : 0.0;
  float solid = max(solidMain, max(solidMinus, solidPlus));

  float pulse = 0.75 + 0.25 * sin(phase);
  float haloGlow = EDGE * p_bloom * clamp(p_tint, 0.25, 1.35) * pulse * (0.5 + 0.92 * bNorm) * 0.5 * halo(max(dUnion, 0.0), (p_width * 1.35 + 0.025) * (0.48 + 0.95 * bNorm)) * borderFade;
  float cover = max(solid, haloGlow) * keep;

  float isInner = smoothstep(0.015, -0.015, dInner - dOuter);
  float isSpoke = smoothstep(0.015, -0.015, dSpoke - min(dOuter, dInner));
  vec3 col = mix(c0, c1, isInner);
  col = mix(col, c2, isSpoke * 0.9);
  if (chroma > 0.01) {
    col = mix(col, c1, clamp(solidMinus - solidMain * 0.75, 0.0, 1.0) * 0.85);
    col = mix(col, c2, clamp(solidPlus - solidMain * 0.75, 0.0, 1.0) * 0.85);
  }

  float inkD = dUnion * max(1.0, 0.11 / max(w, 0.001));
  vec3 outRgb = mix(c1, inked(col, inkD), clamp(solid / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});
