// Shapes for light.bouncing-flash-echoes: optical diamond flash star, multi-echo afterimage trail
// and angled crystalline mirror-reflection glint plane (with built-in delayed echo).
import { defineShape } from '../core/define.ts';

/**
 * Optical 4/8-point diamond lens-flash star for each leading bounce flash.
 * Edge fade smoothly reaches zero before the quad border so the halo never clips.
 */
export const flashStar = defineShape({
  name: 'flash-star',
  about: 'An optical 4/8-point diamond flash star for a crisp bouncing light flash.',
  params: { radius: 0.74, width: 0.24, diag: 0.56, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (p_radius <= 0.01 || p_width <= 0.005) {
    return vec4(0.0);
  }
  float L = p_radius;
  float W = max(p_width * L, 0.008);

  // Exact Euclidean distance to horizontal and vertical slender diamonds.
  vec2 ap = abs(uv);
  float invL = 1.0 / L;
  float invW = 1.0 / W;
  float invPrimary = (L * W) / length(vec2(L, W));
  float d4 = min(ap.x * invL + ap.y * invW, ap.y * invL + ap.x * invW) * invPrimary - invPrimary;

  // Secondary 45-degree diagonal spikes for an optical lens starburst.
  vec2 aq = abs(vec2(uv.x + uv.y, uv.y - uv.x)) * 0.70710678;
  float Ld = max(L * max(p_diag, 0.12), 0.02);
  float Wd = max(W * 0.68, 0.008);
  float invLd = 1.0 / Ld;
  float invWd = 1.0 / Wd;
  float invDiag = (Ld * Wd) / length(vec2(Ld, Wd));
  float dDiag = min(aq.x * invLd + aq.y * invWd, aq.y * invLd + aq.x * invWd) * invDiag - invDiag;

  float dStar = p_diag > 0.05 ? min(d4, dDiag) : d4;
  float rLen = length(uv);
  float d = min(dStar, rLen - L * 0.24);

  float visible = p_flat > 0.5 ? step(0.75 * px, W) : 1.0;

  float rn = clamp(rLen * invL, 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.12, 0.38, rn));
  col = mix(col, c1, smoothstep(0.52, 0.92, rn));

  float inkD = d * max(1.0, 0.1 * invW);
  float body = fill(d) * visible;
  // Soft fade to zero well before the quad border so the halo never clips.
  float edgeFade = 1.0 - smoothstep(0.74, 0.96, max(ap.x, ap.y));
  float softHalo = (1.0 - p_flat) * EDGE * 0.65 * halo(max(d, 0.0), 0.14) * edgeFade;
  float a = max(body, softHalo * visible);
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * Staggered echo afterimage cascade for a single bounce point: draws an expanding reflection echo ring
 * plus 1..5 delayed hollow optical star echoes stepping along local +x in one draw call.
 * Only branches on uniform time/count conditions (no break/continue) so derivatives stay valid everywhere.
 */
export const echoTrail = defineShape({
  name: 'echo-trail',
  about: 'Staggered hollow optical star afterimages and echo ring cascading from a single bounce point.',
  params: {
    count: 3,
    delay: 0.09,
    dur: 0.23,
    step: 0.12,
    originX: -0.18,
    starR: 0.52,
    twist: 0.14,
    flat: 0,
    calm: 0,
  },
  glsl: `float starSdf(vec2 p, float invL, float invW, float normP, float invLd, float invWd, float normD) {
  vec2 ap = abs(p);
  float d4 = min(ap.x * invL + ap.y * invW, ap.y * invL + ap.x * invW) * normP - normP;
  vec2 aq = abs(vec2(p.x + p.y, p.y - p.x)) * 0.70710678;
  float dD = min(aq.x * invLd + aq.y * invWd, aq.y * invLd + aq.x * invWd) * normD - normD;
  return min(d4, dD);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float pixBoost = step(0.0001, PIXEL);
  float edgeFade = 1.0 - smoothstep(0.76, 0.96, max(abs(uv.x), abs(uv.y)));

  vec3 outCol = vec3(0.0);
  float outA = 0.0;

  // 1. Expanding reflection echo ring centred at the bounce point (p_originX, 0). Uniform time gate.
  float invDur = 1.0 / max(p_dur, 0.05);
  float rT = (T - p_delay * 0.45) * invDur;
  if (rT > 0.0001 && rT < 0.9999) {
    float re = 1.0 - pow(1.0 - rT, 3.0);
    float ringR = p_starR * mix(0.24, 0.92, re);
    float ringW = p_starR * mix(0.14, p_flat > 0.5 ? 0.0 : 0.025, rT);
    float halfW = ringW * 0.5;
    if (p_flat < 0.5 || halfW >= 0.75 * px) {
      float rDist = length(uv - vec2(p_originX, 0.0)) - ringR;
      float safeHW = max(halfW, 0.001);
      float dRing = abs(rDist) - safeHW;
      float rBody = p_flat > 0.5 ? stroke(rDist, max(safeHW, 0.75 * PIXEL)) : fill(dRing);
      float rHalo = (1.0 - p_flat) * EDGE * 0.5 * halo(max(dRing, 0.0), safeHW * 1.4 + 0.02) * edgeFade;
      float rFade = p_flat > 0.5 ? 1.0 : clamp(1.0 - max(0.0, (rT - 0.22) / 0.78), 0.0, 1.0);
      outA = max(rBody, rHalo) * rFade;
      float inkDR = dRing * max(1.0, 0.11 / max(safeHW, 0.005));
      outCol = inked(mix(c1, c0, step(0.0, rDist)), inkDR);
    }
  }

  // 2. Staggered hollow optical star afterimages (1..5) stepping outward along +x. Uniform time/count gate.
  for (int i = 1; i <= 5; i++) {
    float fi = float(i);
    float eu = (T - fi * p_delay) * invDur;
    if (fi <= p_count + 0.5 && eu > 0.0001 && eu < 0.9999) {
      float decay = 1.0 - ((fi - 1.0) / max(p_count, 1.0)) * 0.34;
      float flatScale = eu < 0.22
        ? mix(0.55, 1.0, eu / 0.22)
        : (eu < 0.72
          ? mix(1.0, 0.78, (eu - 0.22) / 0.5)
          : (eu < 0.9 ? mix(0.78, 0.0, (eu - 0.72) / 0.18) : 0.0));
      float softScale = mix(0.48, 1.02, 1.0 - pow(1.0 - eu, 3.0));
      float L = p_starR * 0.94 * decay * (p_flat > 0.5 ? flatScale : softScale);
      if (L > 0.015) {
        float wFrac = pixBoost > 0.5
          ? (eu < 0.64 ? mix(0.36, 0.32, eu / 0.64) : mix(0.32, 0.18, (eu - 0.64) / 0.36))
          : (p_flat > 0.5 ? mix(0.32, 0.14, eu) : mix(0.25, 0.12, eu));
        float W = max(L * wFrac, 0.008);
        float band = mix(max(W * 0.56, PIXEL * 1.15), max(W * 0.78, PIXEL * 1.7), pixBoost);
        float vis = p_flat > 0.5 ? step(0.75 * px, band * 0.5) : 1.0;

        vec2 center = vec2(p_originX + fi * p_step, 0.0);
        float ang = fi * p_twist * (1.0 - p_calm);
        vec2 lp = rot2(ang) * (uv - center);

        float invL = 1.0 / L;
        float invW = 1.0 / W;
        float normP = (L * W) / length(vec2(L, W));
        float Ld = max(L * 0.48, 0.015);
        float Wd = max(W * 0.68, 0.006);
        float normD = (Ld * Wd) / length(vec2(Ld, Wd));

        float dS = starSdf(lp, invL, invW, normP, 1.0 / Ld, 1.0 / Wd, normD);
        float dH = abs(dS + band * 0.34) - band * 0.5;

        float body = fill(dH);
        float softHalo = (1.0 - p_flat) * EDGE * 0.46 * halo(max(dH, 0.0), 0.11) * edgeFade;
        float fadeA = p_flat > 0.5
          ? 1.0
          : (eu < 0.3 ? mix(0.92, 0.86, eu / 0.3) : mix(0.86, 0.0, (eu - 0.3) / 0.7)) * decay * (p_calm > 0.5 ? 0.78 : 1.0);
        float eA = max(body, softHalo) * fadeA * vis;

        float rn = clamp(length(lp) * invL, 0.0, 1.0);
        float edgeMix = smoothstep(-band * 0.45, band * 0.45, dS + band * 0.34);
        float firstMask = step(fi, 1.5);
        vec3 ca = mix(c1, c0, firstMask);
        vec3 cb = mix(c0, c2, firstMask);
        vec3 cc = mix(c2, c1, firstMask);
        vec3 eCol = mix(cc, ca, edgeMix);
        eCol = mix(eCol, cb, smoothstep(0.35, 0.9, rn));
        float inkD = dH * max(1.0, 0.11 / max(band * 0.5, 0.008));
        eCol = inked(eCol, inkD);

        float inv = 1.0 - eA;
        float combA = eA + outA * inv;
        outCol = combA > 1e-4 ? (eCol * eA + outCol * outA * inv) / combA : outCol;
        outA = combA;
      }
    }
  }

  return vec4(outCol, outA);
}`,
});

/**
 * Angled crystalline mirror-reflection glint plane placed along each bounce surface,
 * with a built-in delayed mirror echo shifted along local +x (the inward bounce normal).
 * Uses uniform time gating (no break/continue) for fast rendering and safe GPU derivatives.
 */
export const mirrorGlint = defineShape({
  name: 'mirror-glint',
  about: 'An angled faceted mirror-reflection glint plane with a built-in delayed echo that squeezes cleanly shut.',
  params: { length: 0.78, width: 0.16, dur: 0.24, echoDelay: 0.09, echoShift: 0.12, flat: 0, calm: 0 },
  glsl: `float squeezeCurve(float u) {
  float inPart = mix(0.4, 1.0, 1.0 - pow(1.0 - clamp(u / 0.14, 0.0, 1.0), 3.0));
  float k = clamp((u - 0.66) / 0.26, 0.0, 1.0);
  float outPart = 1.0 - k * k;
  float v = u < 0.14 ? inPart : (u < 0.66 ? 1.0 : outPart);
  return v * step(0.0001, u) * step(u, 0.92);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float edgeFade = 1.0 - smoothstep(0.78, 0.96, max(abs(uv.x), abs(uv.y)));

  vec3 outCol = vec3(0.0);
  float outA = 0.0;

  // Primary mirror plane at x = 0, then delayed mirror echo shifted along +x (inward normal).
  for (int m = 0; m < 2; m++) {
    float isEcho = float(m);
    float mu = (T - isEcho * p_echoDelay) / max(p_dur * mix(1.0, 0.86, isEcho), 0.05);
    if (mu > 0.0001 && mu < 0.92) {
      float sq = squeezeCurve(mu);
      float L = max(p_length * mix(1.0, 0.84, isEcho), 0.02);
      float W = p_width * mix(1.0, 0.86, isEcho) * sq;
      if (W > 0.004 && (p_flat < 0.5 || W >= 0.75 * px)) {
        vec2 lp = uv - vec2(isEcho * p_echoShift, 0.0);
        float normN = (W * L) / length(vec2(W, L));
        float d = (abs(lp.x) / W + abs(lp.y) / L - 1.0) * normN;
        float glintPos = p_calm > 0.5 ? mix(0.05, -0.05, isEcho) : mix(-1.15, 1.15, mu) * mix(1.0, -1.0, isEcho);
        float glintBand = exp(-pow(abs((lp.y / L - glintPos) * 3.1), 2.0));
        float spine = 1.0 - smoothstep(0.0, W * 0.42, abs(lp.x));
        float facet = step(0.0, lp.x);

        vec3 ca = mix(c0, c1, isEcho);
        vec3 cb = mix(c1, c2, isEcho);
        vec3 cc = mix(c2, c0, isEcho);
        vec3 baseCol = mix(cb, ca, 0.35 + 0.65 * facet);
        vec3 col = mix(baseCol, cc, clamp(glintBand * 0.78 + spine * 0.38, 0.0, 1.0));

        float inkD = d * max(1.0, 0.1 / max(W, 0.01));
        float body = fill(d);
        float softHalo = (1.0 - p_flat) * EDGE * mix(0.5, 0.38, isEcho) * halo(max(d, 0.0), 0.12) * edgeFade;
        float alphaMul = p_flat > 0.5 ? 1.0 : mix(1.0, 0.84, isEcho);
        float a = max(body, softHalo) * alphaMul;

        col = inked(col, inkD);
        float inv = 1.0 - a;
        float combA = a + outA * inv;
        outCol = combA > 1e-4 ? (col * a + outCol * outA * inv) / combA : outCol;
        outA = combA;
      }
    }
  }

  return vec4(outCol, outA);
}`,
});
