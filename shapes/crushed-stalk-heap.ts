import { defineShape } from '../core/define.ts';

/**
 * The crushed stalk heap itself, a side view of a mound of broken plant stems lying in a tangle. c0 = lit stem
 * body, c1 = deep stalk shade, c2 = warm light showing between the stems from inside the heap.
 */
export const crushedStalkHeap = defineShape({
  name: 'crushed-stalk-heap',
  about: 'A lumpy heap of crushed, snapped plant stalks with warm inner light showing between the broken stems.',
  params: { crush: 0.62, stalks: 26, glow: 1, pulse: 0.5, phase: 0 },
  glsl: `float stalkDist(vec2 q, vec2 a, float w0, float w1) {
  float t = clamp(dot(q, a) / max(dot(a, a), 1e-4), 0.0, 1.0);
  return length(q - a * t) - mix(w0, w1, t);
}
float moundTop(float xr) {
  float ax = abs(clamp(xr, -1.0, 1.0));
  float prof = pow(max(0.0, 1.0 - ax * ax), 0.68);
  float lump = 0.05 * (sin(xr * 4.7 + PLAY * 19.0) - sin(PLAY * 19.0)) + 0.03 * (sin(xr * 8.9 - PLAY * 33.0 + 1.4) - sin(1.4 - PLAY * 33.0));
  float skew = 1.0 + (PLAY - 0.5) * 0.12 * xr;
  return -0.588 + 1.176 * (1.0 + lump) * prof * skew;
}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float baseY = -0.588;
  float halfW = 0.88;
  float xr = clamp(x / halfW, -1.0, 1.0);
  float topX = moundTop(xr);
  float crest = moundTop(0.0);
  float softMix = smoothstep(0.15, 0.35, EDGE);
  float cyc = 6.2831853 * U;
  float breathe = 1.0 + p_pulse * (0.30 * sin(cyc + p_phase) + 0.16 * sin(2.0 * cyc + p_phase * 1.7) + 0.08 * sin(3.0 * cyc + p_phase * 2.3));
  vec2 heart = vec2((PLAY - 0.5) * 0.08, mix(baseY, crest, 0.32));
  float dh = length((uv - heart) * vec2(0.95, 1.15));
  float warm = clamp(exp(-dh * dh / 0.17) * p_glow * breathe, 0.0, 1.6);
  float dTop = y - topX;
  float dSide = abs(x) - halfW;
  float baseWob = baseY - 0.014 * sin(x * 12.0 + PLAY * 21.0);
  float dBase = baseWob - y;
  float dBody = max(max(dTop, dSide), dBase);
  float grain = vnoise(uv * 10.0 + vec2(PLAY * 23.0, 5.0));
  float depth = clamp((y - baseY) / max(crest - baseY, 0.1), 0.0, 1.0);
  // The gaps between stalks show the body of the heap, warm where the inner light reaches them.
  vec3 body = mix(c1 * 0.86, c0 * 0.82, 0.18 + 0.34 * grain + 0.22 * depth);
  float litBody = clamp(warm * (0.66 + 0.50 * grain) + 0.10 * smoothstep(0.45, 1.0, depth) - 0.04, 0.0, 1.0);
  litBody = mix(litBody, floor(litBody * 4.0 + 0.5) * 0.25, 1.0 - softMix);
  body = mix(body, c2, litBody);
  float stepX = 1.72 / max(p_stalks, 6.0);
  float baseCell = floor(x / stepX);
  vec3 rgb = body;
  float alpha = fillw(dBody, 0.18);
  // Broken stalks laid in five overlapping rows from the crown down to the foot.
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float rowFrac = 0.88 - 0.185 * fi;
    float rowShade = 0.26 + 0.14 * fi;
    for (int d = 0; d < 3; d++) {
      float cell = baseCell + float(d) - 1.0;
      float h = hash21(vec2(cell + PLAY * 71.0 + fi * 13.0, fi + 2.0));
      float h2 = hash21(vec2(cell * 1.7 + PLAY * 37.0 + fi * 5.0, fi + 17.0));
      float rx = (cell + 0.5 + 0.34 * (h - 0.5)) * stepX;
      float nxr = clamp(rx / halfW, -0.97, 0.97);
      float inside = step(abs(rx), halfW * 0.95);
      float topR = moundTop(nxr);
      float ry = baseY + (topR - baseY) * rowFrac + (h2 - 0.5) * 0.05;
      float slope = (moundTop(nxr + 0.03) - moundTop(nxr - 0.03)) / (0.06 * halfW);
      float side = nxr >= 0.0 ? 1.0 : -1.0;
      float baseA = side > 0.0 ? atan(slope) : 3.1415927 + atan(slope);
      float broken = 1.0 - p_crush;
      float ang = baseA + (h - 0.5) * mix(1.30, 2.30, broken) + (h2 - 0.5) * 0.45;
      float len = stepX * mix(1.05, 2.25, broken) * (0.65 + 0.6 * h) * (0.55 + 0.45 * sqrt(max(0.0, 1.0 - nxr * nxr)));
      len = min(len, 0.38);
      vec2 sa = vec2(cos(ang), sin(ang)) * len;
      vec2 q = vec2(x - rx, y - ry);
      float w0 = 0.016 + 0.018 * h2;
      float w1 = w0 * mix(0.80, 0.34, p_crush);
      float sd = stalkDist(q, sa, w0, w1);
      float coat = fillw(sd, 0.06) * inside;
      // A short splintered fork beside the broken tip on the more crushed stems.
      vec2 tipP = sa * 0.76;
      vec2 fa = vec2(cos(ang + 0.44), sin(ang + 0.44)) * len * 0.34;
      float fork = stalkDist(q - tipP, fa, w0 * 0.55, w0 * 0.10);
      coat = max(coat, fillw(fork, 0.05) * inside * smoothstep(0.35, 0.75, p_crush));
      float stemLit = clamp(warm * (1.12 - 0.15 * fi) * (0.75 + 0.5 * h2), 0.0, 1.0);
      stemLit = mix(stemLit, floor(stemLit * 3.0 + 0.5) / 3.0, 1.0 - softMix);
      vec3 scol = mix(c1, c0, 0.30 + 0.42 * h + 0.10 * fi * rowShade);
      scol = mix(scol, c2, clamp(stemLit * 0.26 + 0.05 * h2, 0.0, 1.0));
      scol *= 0.84 + 0.20 * rowShade;
      scol *= mix(0.80, 1.05, smoothstep(-0.024, 0.006, sd));
      rgb = mix(rgb, scol, coat);
      alpha = max(alpha, coat);
    }
  }
  // Contact shade where the heap meets the ground.
  float contact = smoothstep(baseY + 0.10, baseY, y);
  rgb = mix(rgb, c1 * 0.68, contact * 0.32);
  return vec4(inked(rgb, dBody), alpha);
}`,
});

/**
 * The inner light leaking out through the gaps between the crushed stalks: a
 * hot heart at the base of the heap and shafts fanning up and out between the stems. Used as the ordinary
 * fallback of the radiance volume inside the heap, and animated from U so it loops seamlessly.
 * c0 = hot heart, c1 = shafts of light, c2 = outer spill.
 */
export const stalkSeep = defineShape({
  name: 'stalk-seep',
  about: 'Warm light seeping out through the gaps of a crushed stalk heap, fanning from a breathing heart.',
  params: { glow: 1, pulse: 0.5, phase: 0, reach: 1 },
  glsl: `float heapTop(float xr) {
  float ax = abs(clamp(xr, -1.0, 1.0));
  float prof = pow(max(0.0, 1.0 - ax * ax), 0.68);
  float lump = 0.05 * (sin(xr * 4.7 + PLAY * 19.0) - sin(PLAY * 19.0)) + 0.03 * (sin(xr * 8.9 - PLAY * 33.0 + 1.4) - sin(1.4 - PLAY * 33.0));
  float skew = 1.0 + (PLAY - 0.5) * 0.12 * xr;
  return -0.588 + 1.176 * (1.0 + lump) * prof * skew;
}
vec4 shape(vec2 uv) {
  float baseY = -0.588;
  float halfW = 0.88;
  float crest = heapTop(0.0);
  float cyc = 6.2831853 * U;
  float breathe = 1.0 + p_pulse * (0.30 * sin(cyc + p_phase) + 0.16 * sin(2.0 * cyc + p_phase * 1.7) + 0.08 * sin(3.0 * cyc + p_phase * 2.3));
  vec2 heart = vec2((PLAY - 0.5) * 0.08, mix(baseY, crest, 0.32));
  vec2 q = uv - heart;
  float r = length(q);
  float ang = atan(q.y, q.x);
  float glow = p_glow * breathe;
  float softMix = smoothstep(0.15, 0.35, EDGE);
  // Seeping shafts leaking through the gaps between the broken stems.
  float shafts = 0.0;
  float flatShafts = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float h = hash21(vec2(fi + 3.0, PLAY * 61.0 + 5.0));
    float h2 = hash21(vec2(fi * 1.7 + 9.0, PLAY * 29.0 + 11.0));
    float dirA = mix(-0.55, 3.65, (fi + 0.25 + 0.5 * h) / 7.0);
    float da = abs(mod(ang - dirA + 3.1415927, 6.2831853) - 3.1415927);
    float perp = da * r;
    float w = (0.014 + 0.045 * r) * (0.72 + 0.55 * h2) * p_reach;
    float reach = (0.34 + 0.22 * h) * p_reach;
    float lenFade = 1.0 - smoothstep(reach * 0.5, reach, r);
    float inFade = smoothstep(0.02, 0.08, r);
    float gap = 0.26 + 0.74 * vnoise(vec2(ang * 6.0 + fi * 2.3, r * 5.0 - PLAY * 17.0));
    shafts = max(shafts, (1.0 - smoothstep(w * 0.35, w, perp)) * lenFade * inFade * gap);
    flatShafts = max(flatShafts, (1.0 - step(w * 0.62, perp)) * lenFade * inFade * step(0.42, gap));
  }
  float core = exp(-(r * r) / (0.016 + 0.008 * p_reach));
  // Soft fade above the crown and around the foot of the heap.
  float xr = clamp(uv.x / halfW, -0.98, 0.98);
  float topP = heapTop(xr);
  float inSoft = (1.0 - smoothstep(topP - 0.02, topP + 0.10, uv.y)) * (1.0 - smoothstep(baseY - 0.02, baseY - 0.12, uv.y)) * (1.0 - smoothstep(halfW * 0.98, halfW * 1.12, abs(uv.x)));
  // Flat themes keep crisp solid shapes for the heart and the shafts.
  float xrF = clamp(uv.x / halfW, -0.99, 0.99);
  float topF = heapTop(xrF);
  float inFlat = step(uv.y, topF + 0.06) * step(baseY - 0.06, uv.y) * step(abs(uv.x), halfW * 1.02);
  float strength = clamp(glow, 0.0, 1.8);
  float softA = clamp((core * 0.80 + shafts * 0.60 * (0.55 + 0.45 * strength)) * inSoft, 0.0, 1.0);
  float coreFlat = fillw(r - (0.048 + 0.018 * p_reach), 0.25);
  float flatA = max(coreFlat, flatShafts * 0.95) * inFlat;
  float a = mix(flatA, softA, softMix);
  float t = clamp(shafts * 0.9 + core * 0.6, 0.0, 1.0);
  vec3 softCol = mix(c2, c1, smoothstep(0.12, 0.52, t));
  softCol = mix(softCol, c0, smoothstep(0.55, 0.95, t));
  vec3 flatCol = mix(c2, c1, smoothstep(0.35, 0.5, t));
  flatCol = mix(flatCol, c0, smoothstep(0.72, 0.92, t));
  vec3 col = mix(flatCol, softCol, softMix);
  return vec4(col, a);
}`,
});

/**
 * Pool of inner light spilled across the ground around the foot of the heap (space: 'ground').
 * c0 = warm main light, c1 = hot core close to the heap, c2 = deeper spill at the rim.
 */
export const stalkPool = defineShape({
  name: 'stalk-pool',
  about: 'A pool of warm light spilled on the ground around the foot of the crushed heap, with faint seepage lobes.',
  params: { glow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 c = vec2(uv.x, uv.y * 1.08);
  float ang = atan(c.y, c.x);
  float wob = 0.04 * sin(ang * 3.0 + PLAY * 6.2831853) + 0.025 * cos(ang * 5.0 - PLAY * 3.3) + 0.015 * sin(ang * 8.0 + PLAY * 11.0);
  float r = length(c) + wob;
  float g = clamp(p_glow, 0.2, 2.2);
  float softMix = smoothstep(0.15, 0.35, EDGE);
  float fall = clamp(1.0 - r / 0.93, 0.0, 1.0);
  float streak = 0.82 + 0.18 * sin(ang * 7.0 + PLAY * 9.0);
  float softA = pow(fall, 1.3) * (0.40 + 0.32 * g) * streak;
  vec3 softCol = mix(c2, c0, smoothstep(0.18, 0.58, fall));
  softCol = mix(softCol, c1, smoothstep(0.52, 0.86, fall));
  float r1 = (0.24 + 0.05 * g) + wob * 1.4;
  float r2 = (0.58 + 0.06 * g) + wob * 1.8;
  float b1 = fillw(r - r1, 0.55);
  float b2 = fillw(r - r2, 0.55);
  vec3 flatCol = mix(c0, c1, b1);
  flatCol = mix(flatCol, c2, b2 * (1.0 - b1) * 0.65);
  vec3 col = mix(flatCol, softCol, softMix);
  float a = mix(b2, softA, softMix);
  return vec4(col, a);
}`,
});
