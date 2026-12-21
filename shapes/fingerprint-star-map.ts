import { defineShape } from '../core/define.ts';

// A floor print that unfurls into a star chart: while p_print goes 1 -> 0 the oval ridges retreat into the centre
// and the chart rings, ticks and constellation grow outward from it. Geometry only, so no flat theme needs a fade.
export const fingerprintChart = defineShape({
  name: 'fingerprint-chart',
  about: 'A fingerprint print on the floor that unrolls into a ringed star chart with ticks, constellation lines and twinkling stars.',
  params: { rim: 0.9, weight: 1, stars: 14, ticks: 24, ridges: 7, print: 0 },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.000001), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 seatStar(float idx, float n, float rim, float seed) {
  float k = mod(idx + n * 4.0, n);
  float h1 = hash21(vec2(k + 1.37, seed));
  float h2 = hash21(vec2(k + 5.71, seed + 2.3));
  float h3 = hash21(vec2(k + 9.13, seed + 6.7));
  float ang = (k + 0.5 + 0.36 * (h1 - 0.5)) * 6.2831853 / n - 3.14159265;
  float band = floor(h2 * 3.0);
  float rad = rim * (0.34 + 0.25 * band + 0.06 * (fract(h2 * 3.0) - 0.5));
  return vec4(rad * cos(ang), rad * sin(ang), h3, band);
}

vec2 seatMark(vec2 uv, vec4 s, float rim, float t, float px) {
  vec2 q = uv - s.xy;
  float r = length(q);
  float a = atan(q.y, q.x + 0.00001);
  float pulse = 0.70 + 0.30 * sin(6.2831853 * (t * (1.0 + floor(s.z * 3.0)) + s.z));
  float size = max(rim * mix(0.048, 0.082, fract(s.z * 5.3)) * pulse, px * 1.7);
  float lobe = 0.42 + 0.58 * pow(abs(cos(2.0 * a)), 2.2);
  return vec2(r - size * lobe, pulse);
}

vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.00001);
  float w = p_weight;
  float rim = p_rim;
  float px = PIXEL;
  float seed = PLAY * 57.0;
  float grow = clamp(1.0 - p_print, 0.0, 1.0);

  // Fingerprint ridges: nested oval loops that pull inward as the chart grows.
  float oval = length(vec2(uv.x / 0.68, uv.y / 0.86));
  float wave = 1.0 + 0.05 * sin(ang * 3.0 + seed) + 0.028 * sin(ang * 5.0 - seed * 0.7);
  float q = oval * wave;
  float nR = max(3.0, floor(p_ridges + 0.5));
  float cell = 0.92 / (nR + 0.6);
  float ph = (q - 0.10) / cell;
  float dRidge = (abs(fract(ph) - 0.5) - 0.22) * cell * 0.64;
  float dEdge = (q - 0.95 * clamp(p_print, 0.0, 1.0)) * 0.66;
  float dPrint = max(dRidge, dEdge);
  float aPrint = fillw(dPrint, 0.05);

  // Star chart: outer rims, inner rings, radial ticks and a linked constellation, revealed outward from the centre.
  float reveal = r - rim * grow;
  float live = clamp(1.0 - reveal / 0.08, 0.0, 1.0);
  float dRim = abs(r - rim);
  float dThin = min(abs(r - rim * 0.925), abs(r - rim * 0.60));
  float aRim = stroke(max(dRim, reveal), max(0.022 * w, px * 0.62));
  float aThin = stroke(max(dThin, reveal), max(0.011 * w, px * 0.55));

  float tk = max(4.0, floor(p_ticks + 0.5));
  float ti = floor((ang + 3.14159265) * tk / 6.2831853);
  float tc = (ti + 0.5) * 6.2831853 / tk - 3.14159265;
  float da = mod(ang - tc + 3.14159265, 6.2831853) - 3.14159265;
  float major = 1.0 - step(0.5, mod(ti, 4.0));
  float rIn = mix(rim * 0.87, rim * 0.79, major);
  vec2 tp = vec2(r * cos(da), r * sin(da));
  float dTick = segDist(tp, vec2(rIn, 0.0), vec2(rim * 0.975, 0.0));
  float aTick = stroke(max(dTick, reveal), max(0.017 * w, px * 0.55));

  float n = max(3.0, floor(p_stars + 0.5));
  float sec = (ang + 3.14159265) * n / 6.2831853;
  float ci = floor(sec);
  vec4 s0 = seatStar(ci, n, rim, seed);
  vec4 s1 = seatStar(ci + 1.0, n, rim, seed);
  vec4 sM = seatStar(ci - 1.0, n, rim, seed);
  float hN = hash21(vec2(mod(ci + n, n) + 0.5, seed + 17.0));
  float hP = hash21(vec2(mod(ci - 1.0 + n, n) + 0.5, seed + 17.0));
  float linkN = step(0.30, hN) * step(abs(s0.w - s1.w), 1.2);
  float linkP = step(0.30, hP) * step(abs(sM.w - s0.w), 1.2);
  float dSegN = max(segDist(uv, s0.xy, s1.xy), reveal);
  float dSegP = max(segDist(uv, sM.xy, s0.xy), reveal);
  float aConN = stroke(dSegN, max(0.015 * w, px * 0.5)) * linkN;
  float aConP = stroke(dSegP, max(0.015 * w, px * 0.5)) * linkP;

  vec2 m0 = seatMark(uv, s0, rim, U, px);
  vec2 m1 = seatMark(uv, s1, rim, U, px);
  vec2 m2 = seatMark(uv, sM, rim, U, px);
  vec2 best = m0;
  if (m1.x < best.x) best = m1;
  if (m2.x < best.x) best = m2;
  float dStar = max(best.x, reveal);
  float aStar = fillw(dStar, 0.07);

  vec3 cPrint = mix(c0, c2, 0.42);
  vec3 cRim = mix(c1, c0, 0.46);
  vec3 cThin = mix(c1, c2, 0.30);
  vec3 cTick = mix(c0, c1, 0.50);
  vec3 cCon = mix(c2, c1, 0.22);
  vec3 cStar = mix(c1, c2, 0.25 + 0.65 * best.y);

  float aBase = aPrint + aRim + aThin + aTick + aConN + aConP + aStar;
  vec3 cBase = (cPrint * aPrint + cRim * (aRim + aThin) + cTick * aTick
    + cCon * (aConN + aConP) + cStar * aStar) / max(aBase, 0.0001);
  float aBaseC = clamp(aBase, 0.0, 1.0);

  float gPrint = EDGE * 0.55 * halo(max(dPrint, 0.0), 0.06);
  float gRim = EDGE * 0.35 * halo(max(dRim, 0.0), 0.05) * live;
  float gCon = EDGE * 0.20 * halo(max(min(dSegN, dSegP), 0.0), 0.045) * max(linkN, linkP) * live;
  float gStar = EDGE * 0.85 * halo(max(dStar, 0.0), 0.10) * live * (0.35 + 0.65 * best.y);
  float gSum = gPrint + gRim + gCon + gStar;
  vec3 cGlow = (cPrint * gPrint + cRim * gRim + cCon * gCon + cStar * gStar) / max(gSum, 0.0001);
  float aG = clamp(gSum, 0.0, 1.0);
  float outA = aBaseC + aG * (1.0 - aBaseC);
  vec3 outC = (cBase * aBaseC + cGlow * aG * (1.0 - aBaseC)) / max(outA, 0.0001);
  return vec4(outC, outA);
}`,
});

// The core of the print and later the pole star of the chart: a compass star with a thin whorl ring around it.
export const whorlStar = defineShape({
  name: 'whorl-star',
  about: 'A bright compass star with a thin circle around it, the whorl core of a fingerprint.',
  params: { rays: 4, inner: 0.24, sharp: 2.2, ring: 0.60, weight: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float lobes = pow(abs(cos(a * p_rays * 0.5)), p_sharp);
  float edge = mix(p_inner, 0.66, lobes);
  float d = r - edge;
  float aStar = fill(d);
  vec3 cStar = inked(mix(c1, c0, smoothstep(0.0, 0.55, r)), d);
  float w = max(0.016 * p_weight, PIXEL * 0.55);
  float dRing = abs(r - p_ring);
  float aRing = stroke(dRing, w);
  vec3 cRing = mix(c2, c1, 0.55);
  float dAll = min(d, dRing);
  float aGlow = EDGE * 0.85 * halo(max(dAll, 0.0), 0.20);
  vec3 cGlow = mix(c1, c0, 0.55);
  float aBase = clamp(aStar + aRing, 0.0, 1.0);
  vec3 cBase = (cStar * aStar + cRing * aRing) / max(aStar + aRing, 0.0001);
  float outA = aBase + aGlow * (1.0 - aBase);
  vec3 outC = (cBase * aBase + cGlow * aGlow * (1.0 - aBase)) / max(outA, 0.0001);
  return vec4(outC, outA);
}`,
});
