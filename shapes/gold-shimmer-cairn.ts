// Shapes for light.gold-shimmer-cairn: a balanced stack of rounded river stones (the cairn prop), a
// golden shimmer crest that spills from the top stone down to the base with hanging liquid beads, star
// glints riding the crest, and the warm pool of light gathered on the ground around the base.
import { defineShape } from '../core/define.ts';

/**
 * A cairn of up to seven stacked river stones, tapering to the top, painted by the passing cascade light.
 * c0: shaded stone face, c1: lit stone face, c2: cascade light caught on the stone faces and rims.
 */
export const cairnStones = defineShape({
  name: 'cairn-stones',
  about: 'A stack of rounded river stones that catches a travelling highlight as a shimmer passes down it.',
  params: {
    stones: 5,
    round: 0.55,
    sweep: 0,
    band: 0.34,
    trail: 0.55,
    pulse: 0.25,
    lit: 1,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float n = clamp(floor(p_stones + 0.5), 3.0, 7.0);
  float seed = floor(PLAY * 97.0);
  float yBot = -0.80;
  float yTop = 0.80;
  float front = p_sweep;
  float env = (1.0 - smoothstep(1.04, 1.34, front)) * smoothstep(-1.34, -1.04, front) * clamp(p_lit, 0.0, 1.4);
  float band = max(p_band, 0.06);
  float trailLen = band * (0.55 + 2.4 * p_trail);
  float nSt = max(1.0, n - 1.0);
  float sumW = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi + 0.5 < n) {
      float t = fi / nSt;
      sumW += 1.0 - 0.34 * t;
    }
  }
  vec3 col = c0;
  float cov = 0.0;
  float minD = 10.0;
  float cum = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi + 0.5 < n) {
      float t = fi / nSt;
      float wgt = 1.0 - 0.34 * t;
      float hi = (yTop - yBot) * wgt / sumW;
      float yc = yBot + cum + hi * 0.5;
      cum += hi;
      float h1 = hash21(vec2(fi * 3.1 + 1.7, seed + 0.5));
      float h2 = hash21(vec2(fi * 5.7 + 2.3, seed + 7.5));
      float h3 = hash21(vec2(fi * 4.9 + 6.1, seed + 4.5));
      float halfW = (0.74 - 0.26 * t) * (0.86 + 0.28 * h1);
      float cx = (h2 - 0.5) * 0.14 * (1.0 - 0.2 * t);
      float tilt = (h3 - 0.5) * 0.55 * (1.0 - 0.45 * t);
      float radY = hi * 0.54;
      vec2 d = uv - vec2(cx, yc);
      vec2 q = rot2(tilt) * vec2(d.x / max(halfW, 0.05), d.y / max(radY, 0.04));
      if (q.y < 0.0) q.y *= 1.10;
      float ang = atan(q.y, q.x + 1e-5);
      float angul = 1.0 - clamp(p_round, 0.0, 1.0);
      float phase = h1 * 6.2831853;
      float rr = 1.0 + angul * (0.10 * cos(3.0 * ang + phase) + 0.06 * cos(5.0 * ang - phase * 1.3) + 0.03 * cos(2.0 * ang + 1.1));
      float sd = (length(q) - rr) * min(halfW, radY);
      minD = min(minD, sd);
      float stoneCov = fillw(sd, 0.30);
      if (stoneCov > 0.001) {
        float ridge = q.y * 0.85 + q.x * 0.42 + 0.10 * sin(q.x * 3.0 + phase);
        vec3 stoneCol;
        if (EDGE <= 0.2) {
          float top = step(0.02, ridge);
          stoneCol = mix(c0, c1, top);
        } else {
          float topBevel = smoothstep(-0.55, 0.35, ridge);
          stoneCol = mix(c0 * 0.62, c0, smoothstep(-0.95, -0.30, ridge));
          stoneCol = mix(stoneCol, c1, topBevel * 0.92);
        }
        float above = uv.y - front;
        float e = above / max(band * 0.45, 0.02);
        float crest = exp(-e * e);
        float washT = above > 0.0 ? exp(-above / max(trailLen, 0.05)) : 0.0;
        float wash = clamp((crest * 1.05 + washT * 0.62) * env, 0.0, 1.0);
        float rim = smoothstep(-0.11, -0.015, sd) * smoothstep(-0.10, 0.55, q.y * 0.80 + q.x * 0.35 + 0.20);
        float baseWash = exp(-(uv.y - yBot) / 0.30) * (0.14 + 0.50 * clamp(p_pulse, 0.0, 1.0));
        float hit = clamp(wash * (0.40 + 0.72 * rim) + baseWash * (0.26 + 0.42 * rim), 0.0, 1.0);
        stoneCol = mix(stoneCol, c2, hit * 0.95);
        stoneCol = inked(stoneCol, sd);
        col = mix(col, stoneCol, stoneCov);
        cov = max(cov, stoneCov);
      }
    }
  }
  float edgeFade = (1.0 - smoothstep(0.86, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.99, abs(uv.y)));
  float eG = (uv.y - front) / max(band * 0.45, 0.02);
  float crestG = exp(-eG * eG);
  float aboveG = uv.y - front;
  float washG = clamp(crestG * env + (aboveG > 0.0 ? exp(-aboveG / max(trailLen, 0.05)) * env * 0.5 : 0.0), 0.0, 1.0);
  float haloA = EDGE > 0.2 ? EDGE * clamp(p_bloom, 0.0, 2.0) * 0.30 * halo(max(minD, 0.0), 0.13) * edgeFade * (0.30 + 0.70 * washG) : 0.0;
  float cover = max(cov, haloA);
  vec3 rgb = mix(c2, col, clamp(cov / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * The travelling golden shimmer: a scalloped liquid crest spilling from the top stone to the base, with
 * rounded beads of light hanging from its leading edge and rivulet trails above it.
 * c0: bright shimmer body, c1: trailing wash / accent stripes, c2: hot front core.
 */
export const cairnCascade = defineShape({
  name: 'cairn-cascade',
  about: 'A golden cascade crest with hanging liquid beads and rivulet trails that spills down the cairn.',
  params: {
    sweep: 0,
    band: 0.34,
    trail: 0.55,
    width: 1,
    lit: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float front = p_sweep;
  float band = max(p_band, 0.06);
  float env = (1.0 - smoothstep(1.04, 1.34, front)) * smoothstep(-1.34, -1.04, front) * clamp(p_lit, 0.0, 1.4);
  if (env < 0.004) return vec4(c0, 0.0);
  float pw = max(p_width, 0.3);
  float ny = clamp((uv.y + 0.80) / 1.60, 0.0, 1.0);
  float prof = mix(0.64, 0.33, ny) * pw;
  float wob = 0.032 * sin(uv.y * 11.0 + PLAY * 6.0) + 0.018 * sin(uv.y * 23.0 - PLAY * 4.0);
  float scallop = 0.050 * sin(uv.x * 13.0 + PLAY * 7.0) + 0.030 * sin(uv.x * 24.0 - PLAY * 3.0) + 0.015 * sin(uv.x * 41.0 + PLAY * 11.0);
  float yC = front + scallop;
  float above = uv.y - yC;
  float finger = 0.72 + 0.28 * sin(uv.x * 17.0 + PLAY * 9.0) + 0.14 * sin(uv.x * 29.0 - PLAY * 5.0);
  float finger2 = 0.55 + 0.45 * sin(uv.x * 21.0 - PLAY * 8.0 + 1.3);
  float trailLen = band * (0.18 + 0.75 * p_trail) * max(finger, 0.22) * env;
  float hb = band * env;
  float xedge = abs(uv.x) + wob;
  float dProf = xedge - prof;
  float dY = max(-0.86 - uv.y, uv.y - 0.86);
  float ywinF = step(-0.85, uv.y) * step(uv.y, 0.85);
  float ywinS = smoothstep(-0.86, -0.78, uv.y) * (1.0 - smoothstep(0.78, 0.86, uv.y));
  float frontProf = mix(0.64, 0.33, clamp((front + 0.80) / 1.60, 0.0, 1.0)) * pw;
  float dripA = 0.0;
  float dripCore = 0.0;
  for (int j = 0; j < 5; j++) {
    float fj = float(j);
    float hj = hash21(vec2(fj * 4.3 + 2.1, floor(PLAY * 61.0) + 0.5));
    float hj2 = hash21(vec2(fj * 7.1 + 1.7, floor(PLAY * 43.0) + 3.5));
    float xj = ((fj + 0.5) / 5.0 * 2.0 - 1.0) * frontProf * 0.86 + (hj - 0.5) * 0.08;
    float scJ = 0.050 * sin(xj * 13.0 + PLAY * 7.0) + 0.030 * sin(xj * 24.0 - PLAY * 3.0) + 0.015 * sin(xj * 41.0 + PLAY * 11.0);
    float rj = band * env * (0.14 + 0.12 * hj2) * (0.70 + 0.40 * finger2);
    vec2 cj = vec2(xj, front + scJ - hb * 0.50 - rj * 0.55);
    float dd = length(uv - cj) - rj;
    dripA = max(dripA, fillw(dd, 0.16));
    dripCore = max(dripCore, fillw(dd + rj * 0.70, 0.12));
  }
  if (EDGE <= 0.2) {
    float dProf2 = xedge - prof;
    float aTrail = fillw(max(max(max(above - hb * 0.35 - trailLen, hb * 0.25 - above), dProf2), dY), 0.14);
    float aTip = fillw(max(max(max(above - hb * 0.35 - trailLen, hb * 0.35 + trailLen - 0.05 - above), dProf2), dY), 0.12);
    float aBand = fillw(max(max(abs(above - hb * 0.05) - hb * 0.62, dProf2), dY), 0.14);
    float aRim = fillw(max(max(max(above - hb * 0.55, hb * 0.18 - above), dProf2), dY), 0.12);
    float aCore = fillw(max(max(max(above + hb * 0.20, -hb * 0.52 - above), dProf2 + 0.015), dY), 0.10);
    float dA = dripA * ywinF;
    float dC = dripCore * ywinF;
    vec3 rgb = c0;
    rgb = mix(rgb, c1, aTip);
    rgb = mix(rgb, c0, max(aBand, dA));
    rgb = mix(rgb, c1, aRim);
    rgb = mix(rgb, c2, max(aCore, dC * 0.9));
    float a = max(max(max(aTrail, aBand), max(max(aRim, aTip), aCore)), dA) * ywinF;
    return vec4(rgb, a);
  }
  float e = above / max(band * 0.42, 0.02);
  float crest = exp(-e * e);
  float trailW = above > 0.0 ? exp(-above / max(trailLen, 0.04)) : 0.0;
  float belowW = above < 0.0 ? exp(above / max(band * 0.5, 0.02)) : 0.0;
  float streaks = 0.74 + 0.26 * sin(uv.x * 26.0 + above * 11.0 + PLAY * 12.0) * sin(uv.x * 12.0 - above * 17.0 + PLAY * 4.0);
  float mask = (1.0 - smoothstep(prof - 0.06, prof + 0.03, xedge)) * ywinS * env;
  float glowA = (crest * 1.05 + trailW * 0.50 * streaks + belowW * 0.26) * mask;
  float a = clamp(glowA + dripA * 0.85 * ywinS * env, 0.0, 1.0);
  vec3 rgb = mix(c1, c0, clamp(crest * 1.15 + trailW * 0.85 * streaks + belowW * 0.55, 0.0, 1.0));
  float rel = above / max(band, 0.05);
  float rimW = smoothstep(0.05, 0.30, rel) * (1.0 - smoothstep(0.45, 0.85, rel));
  rgb = mix(rgb, mix(c0, c2, 0.55), dripA * 0.8 + dripCore * 0.3);
  rgb = mix(rgb, c1, rimW * 0.65);
  rgb = mix(rgb, c2, smoothstep(0.84, 1.0, crest));
  return vec4(rgb, a);
}`,
});

/**
 * Four-point star glints that twinkle around the passing shimmer front. c0: star rays, c1: hot star
 * core, c2: soft halo.
 */
export const cairnGlints = defineShape({
  name: 'cairn-glints',
  about: 'Twinkling four-point star glints scattered around a travelling shimmer front.',
  params: {
    sweep: 0,
    count: 5,
    spread: 0.42,
    size: 0.95,
    lit: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float front = p_sweep;
  float env = (1.0 - smoothstep(1.02, 1.32, front)) * smoothstep(-1.32, -1.02, front) * clamp(p_lit, 0.0, 1.4);
  if (env < 0.01) return vec4(c0, 0.0);
  float n = clamp(floor(p_count + 0.5), 2.0, 8.0);
  float seed = floor(PLAY * 79.0);
  vec3 col = c1;
  float cov = 0.0;
  float glow = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi + 0.5 < n) {
      float h1 = hash21(vec2(fi * 2.3 + 4.1, seed + 0.5));
      float h2 = hash21(vec2(fi * 5.9 + 1.3, seed + 3.5));
      float h3 = hash21(vec2(fi * 7.7 + 2.9, seed + 9.5));
      float cy = clamp(front + (h2 - 0.5) * p_spread, -0.79, 0.81);
      float gy = clamp((cy + 0.80) / 1.60, 0.0, 1.0);
      float prof = mix(0.64, 0.33, gy) * 0.90;
      float cx = (h1 - 0.5) * 2.0 * prof;
      float tw = 0.5 + 0.5 * sin(front * 11.0 + U * 6.2831853 + fi * 2.4 + h3 * 6.2831853);
      float rad = (0.030 + 0.040 * h3) * p_size * (0.45 + 0.55 * tw) * env;
      rad = max(rad, 1.5 * PIXEL);
      vec2 d = uv - vec2(cx, cy);
      float ang = atan(d.y, d.x + 1e-5) + h1 * 1.5;
      float r = length(d);
      float spike = 0.18 + 0.82 * pow(abs(cos(2.0 * ang)), 2.8);
      float sd = r - rad * spike;
      float sc = fillw(sd, 0.16);
      if (sc > 0.001) {
        float coreC = fillw(r - rad * 0.30, 0.12);
        vec3 gc = mix(c0, c1, coreC);
        col = mix(col, gc, sc);
        cov = max(cov, sc);
      }
      if (EDGE > 0.2) {
        glow = max(glow, halo(max(sd, 0.0), max(rad * 1.8, 0.045)) * (0.35 + 0.50 * tw) * env);
      }
    }
  }
  float a = max(cov, glow * 0.9);
  vec3 rgb = mix(c2, col, clamp(cov / max(a, 0.0001), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * The warm pool of light gathered on the ground around the cairn base, swelling as the cascade reaches it.
 * c0: outer wash, c1: middle ring, c2: hot centre.
 */
export const cairnPool = defineShape({
  name: 'cairn-pool',
  about: 'An elliptical ground pool of warm light in nested rings that swells as a cascade arrives.',
  params: {
    pulse: 0.3,
    radius: 0.7,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float outer = clamp(p_radius, 0.2, 0.96);
  if (EDGE <= 0.2) {
    float inner = outer * mix(0.62, 0.84, pulse);
    float mid = outer * mix(0.30, 0.46, pulse);
    float aOut = fillw(r - outer, 0.35);
    float aMid = fillw(r - inner, 0.35);
    float aCore = fillw(r - mid, 0.35);
    vec3 rgb = mix(c0, c1, aMid);
    rgb = mix(rgb, c2, aCore);
    return vec4(rgb, aOut);
  }
  float inner = outer * mix(0.50, 0.78, pulse);
  float aOut = halo(r, outer) * (0.40 + 0.30 * pulse);
  float aMid = halo(r, inner) * (0.32 + 0.34 * pulse);
  float aCore = halo(r, inner * 0.44) * (0.34 + 0.34 * pulse);
  vec3 rgb = mix(c0, c1, aMid);
  rgb = mix(rgb, c2, aCore);
  float a = clamp((aOut + aMid * 0.55 + aCore * 0.45) * p_bloom, 0.0, 1.0);
  return vec4(rgb, a);
}`,
});
