import { defineShape } from '../core/define.ts';

// A rotating star chart drawn on the ground: an astrolabe border, concentric rings, radial ticks, a zigzag
// constellation of seeded stars and their twinkling four-point marks. The whole pattern is laid out with PLAY so
// every play gets its own sky, and the twinkle keeps whole cycles per layer period so a loop closes seamlessly.
export const starmapChart = defineShape({
  name: 'starmap-chart',
  about: 'A star chart disc with a ringed border, radial ticks, constellation lines and twinkling stars.',
  params: { rim: 0.90, weight: 1, stars: 14, ticks: 24 },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 chartStar(float idx, float n, float rim, float seed) {
  float a = mod(idx + n * 4.0, n);
  float h1 = hash21(vec2(a + 1.7, seed));
  float h2 = hash21(vec2(a + 5.3, seed + 3.0));
  float h3 = hash21(vec2(a + 9.1, seed + 7.0));
  float ang = (a + 0.5 + 0.34 * (h1 - 0.5)) * 6.2831853 / n - 3.14159265;
  float band = floor(h2 * 3.0);
  float rad = rim * (0.40 + 0.185 * band + 0.05 * (fract(h2 * 3.0) - 0.5));
  return vec4(rad * cos(ang), rad * sin(ang), h3, band);
}

vec2 chartStarMark(vec2 uv, vec4 s, float rim, float w, float t, float px) {
  vec2 q = uv - s.xy;
  float r = length(q);
  float a = atan(q.y, q.x + 0.00001);
  float tw = 0.66 + 0.34 * sin(6.2831853 * (t * (1.0 + floor(s.z * 3.0)) + s.z));
  float size = max(rim * mix(0.046, 0.076, fract(s.z * 7.13)) * (0.65 + 0.35 * w), px * 1.6);
  float lobe = 0.40 + 0.60 * pow(abs(cos(2.0 * a)), 2.3);
  float rad = size * (0.70 + 0.34 * tw) * lobe;
  return vec2(r - rad, tw);
}

vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.00001);
  float w = p_weight;
  float n = max(3.0, floor(p_stars + 0.5));
  float seed = PLAY * 61.0;
  float sector = (ang + 3.14159265) * n / 6.2831853;
  float cell = floor(sector);
  vec4 s0 = chartStar(cell, n, p_rim, seed);
  vec4 s1 = chartStar(cell + 1.0, n, p_rim, seed);
  vec4 sM = chartStar(cell - 1.0, n, p_rim, seed);
  float dCon = 9.0;
  float hNext = hash21(vec2(mod(cell + n, n) + 0.5, seed + 23.0));
  float hPrev = hash21(vec2(mod(cell - 1.0 + n, n) + 0.5, seed + 23.0));
  if (hNext > 0.22 && abs(s0.w - s1.w) < 0.5) dCon = min(dCon, segDist(uv, s0.xy, s1.xy));
  if (hPrev > 0.22 && abs(sM.w - s0.w) < 0.5) dCon = min(dCon, segDist(uv, sM.xy, s0.xy));
  vec2 m0 = chartStarMark(uv, s0, p_rim, w, U, PIXEL);
  vec2 m1 = chartStarMark(uv, s1, p_rim, w, U, PIXEL);
  vec2 m2 = chartStarMark(uv, sM, p_rim, w, U, PIXEL);
  vec2 best = m0;
  if (m1.x < best.x) best = m1;
  if (m2.x < best.x) best = m2;

  float aRim = stroke(abs(r - p_rim), max(0.024 * w, PIXEL * 0.6));
  float dRings = min(min(abs(r - p_rim * 0.905), abs(r - p_rim * 0.38)), abs(r - p_rim * 0.60));
  float aRings = stroke(dRings, 0.013 * w);

  float tk = max(4.0, floor(p_ticks + 0.5));
  float ti = floor((ang + 3.14159265) * tk / 6.2831853);
  float tc = (ti + 0.5) * 6.2831853 / tk - 3.14159265;
  float da = mod(ang - tc + 3.14159265, 6.2831853) - 3.14159265;
  float rIn = p_rim * 0.895;
  if (mod(ti, 4.0) < 0.5) rIn = p_rim * 0.845;
  float dTick = segDist(vec2(r * sin(da), r * cos(da)), vec2(0.0, rIn), vec2(0.0, p_rim * 0.965));
  float aTick = stroke(dTick, 0.015 * w);
  float aCon = stroke(dCon, 0.013 * w);
  float aStar = fillw(best.x, 0.06);

  float glowStar = EDGE * 0.8 * halo(max(best.x, 0.0), 0.095) * (0.35 + 0.65 * best.y);
  float glowRim = EDGE * 0.4 * halo(max(abs(r - p_rim), 0.0), 0.05);
  float glowCon = EDGE * 0.22 * halo(max(dCon, 0.0), 0.05);

  vec3 cRim = mix(c1, c0, 0.35);
  vec3 cRings = mix(c1, c0, 0.60);
  vec3 cTick = mix(c0, c1, 0.55);
  vec3 cCon = mix(c2, c1, 0.15);
  vec3 cStar = mix(c1, c2, 0.35 + 0.65 * best.y);

  float aBase = aRim + aRings + aTick + aCon + aStar;
  vec3 cBase = (cRim * aRim + cRings * aRings + cTick * aTick + cCon * aCon + cStar * aStar) / max(aBase, 1e-4);
  float gSum = glowRim + glowStar + glowCon;
  vec3 cGlow = (cRim * glowRim + cStar * glowStar + cCon * glowCon) / max(gSum, 1e-4);
  float aB = clamp(aBase, 0.0, 1.0);
  float aG = clamp(gSum, 0.0, 1.0);
  float outA = aB + aG * (1.0 - aB);
  vec3 outC = (cBase * aB + cGlow * aG * (1.0 - aB)) / max(outA, 1e-4);
  return vec4(outC, outA);
}`,
});

// The pointer itself: a tapered needle with a split tail and a round counterweight, capped by a four-point
// compass star at its tip. It points along +x; the effect turns it about the chart hub with the layer rotation.
export const starmapNeedle = defineShape({
  name: 'starmap-needle',
  about: 'A tapered astrolabe pointer with a counterweighted tail and a four-point compass star at the tip.',
  params: { reach: 0.74, weight: 1, star: 0.095, counter: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float w = p_weight;
  float head = p_reach;
  float t = clamp((x - 0.05) / max(head - 0.05, 0.02), 0.0, 1.0);
  float hw = max(w * mix(0.042, 0.012, t), PIXEL * 0.55);
  float blade = max(abs(y) - hw, max(0.05 - x, x - head));

  float tailLen = 0.17 * p_counter;
  float cx = -(0.075 + tailLen);
  float hwT = max(w * 0.026, PIXEL * 0.5);
  float arm = max(abs(y) - hwT, max(cx - x, x + 0.045));
  float cw = length(vec2(x - cx, y)) - max(w * 0.052, PIXEL * 0.8);
  float body = min(blade, min(arm, cw));

  vec2 q = uv - vec2(head, 0.0);
  float rr = length(q);
  float sa = atan(q.y, q.x + 0.00001);
  float sx = max(p_star, PIXEL * 2.4);
  float starR = sx * (0.38 + 0.62 * pow(abs(cos(2.0 * sa)), 2.2));
  float starD = rr - starR;
  float coreD = rr - sx * 0.30;

  float aB = fillw(body, 0.03);
  float aS = fillw(starD, 0.05);
  float aC = fillw(coreD, 0.04);

  vec3 cBody = mix(c1, c0, smoothstep(hw * 0.12, hw, abs(y)));
  vec3 cWedge = mix(c0, c1, 0.25);
  vec3 cBase = mix(cWedge, cBody, smoothstep(0.045, 0.13, x));
  vec3 cStar = mix(c1, c2, 1.0 - clamp(rr / max(sx, 1e-3), 0.0, 1.0));

  float a1 = aB;
  float a2 = aS * (1.0 - a1);
  vec3 col2 = (cBase * a1 + cStar * aS * (1.0 - a1)) / max(a1 + a2, 1e-4);
  float a12 = a1 + a2;
  float a3 = aC * (1.0 - a12);
  vec3 col3 = (col2 * a12 + c2 * aC * (1.0 - a12)) / max(a12 + a3, 1e-4);
  float a123 = a12 + a3;

  float glow = EDGE * (0.62 * halo(max(starD, 0.0), sx * 1.25) + 0.2 * halo(max(blade, 0.0), 0.08) * smoothstep(0.05, 0.35, x));
  float aG = clamp(glow, 0.0, 1.0);
  float outA = clamp(a123 + aG * (1.0 - a123), 0.0, 1.0);
  vec3 outC = (col3 * a123 + c2 * aG * (1.0 - a123)) / max(a123 + aG * (1.0 - a123), 1e-4);
  return vec4(outC, outA);
}`,
});
