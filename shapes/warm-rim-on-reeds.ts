import { defineShape } from '../core/define.ts';

// The reed clump. Local units are effect units: y = 0 is the waterline, up to 2 * p_hh; x runs -p_w..p_w.
// One distance field serves two passes: the backlit silhouette (pass 0) and the warm rim light (pass 1).
export const reedClump = defineShape({
  name: 'warm-rim-on-reeds-clump',
  about: 'A fan of tall reed stems with feathery seed plumes and narrow bent leaves.',
  params: { pass: 0, stalks: 6, w: 1.75, hh: 1.05, spread: 0.85, plume: 0.56, sway: 0.14, rim: 0.85, phase: 0 },
  glsl: `vec4 reedField(vec2 q) {
  float H = 2.0 * p_hh;
  float n = p_stalks;
  float dAll = 1e3;
  float dPl = 1e3;
  float litAll = 0.5;
  float litPl = 0.5;
  float seedA = PLAY * 29.0 + 1.7;
  float seedB = PLAY * 53.0 + 4.1;
  float gust = 0.55 * sin(6.2831853 * U) + 0.45 * sin(12.56637 * U + p_phase * 0.7 + 1.3);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < n - 0.5) {
      float u = fi / max(n - 1.0, 1.0);
      float h1 = hash21(vec2(fi * 1.73 + 1.0, seedA));
      float h2 = hash21(vec2(fi * 2.31 + 5.0, seedB));
      float h3 = hash21(vec2(fi * 3.17 + 9.0, seedA + 11.0));
      float root = (u * 2.0 - 1.0) * p_spread * 0.62 + (h1 - 0.5) * p_spread * 0.2;
      float topY = max(0.25, H * (0.66 + 0.14 * h2) - p_plume * 0.8);
      float lean = root * 0.34 + (h3 - 0.5) * p_spread * 0.22;
      float wave = p_sway * (0.72 * sin(6.2831853 * U + p_phase + fi * 1.83) + 0.28 * gust) * (0.8 + 0.4 * h1);
      // Stalk centreline: root + lean * t^1.7 + wave * t^2.
      float t = clamp(q.y / topY, 0.0, 1.0);
      float cx = root + lean * pow(t, 1.7) + wave * pow(t, 2.0);
      float halfW = mix(0.060, 0.024, t) * (0.85 + 0.3 * h2);
      float dStalk = max(abs(q.x - cx) - halfW, max(-q.y, q.y - topY) * 0.8);
      float litS = smoothstep(-1.0, 1.0, (q.x - cx) / max(halfW, 0.005));

      // Feathery seed plume that carries on from the tip of the stem.
      float slope = (lean * 1.7 + wave * 2.0) / topY;
      float pLen = max(0.1, p_plume * (0.86 + 0.3 * h1));
      float s = (q.y - topY) / pLen;
      float sc = clamp(s, 0.0, 1.0);
      float px = cx + slope * pLen * sc * 0.6 + wave * 0.3 * sc * sc;
      float spindle = pow(max(sin(3.141593 * pow(sc, 0.68)), 0.0), 0.75);
      float barb = 0.8 + 0.2 * sin(sc * 22.0 + fi * 2.1 + p_phase);
      float pwid = pLen * 0.105 * spindle * barb;
      float dPlume = max(abs(q.x - px) - pwid, max(-s, s - 1.0) * pLen * 0.5);
      float litP = smoothstep(-1.0, 1.0, (q.x - px) / max(pwid, 0.005));

      // One narrow sword leaf springing outward and up from a joint partway up each stem.
      float side = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
      float jy = topY * (0.14 + 0.22 * h1);
      float tJ = clamp(jy / topY, 0.0, 1.0);
      float jx = root + lean * pow(tJ, 1.7) + wave * pow(tJ, 2.0);
      float reach = (p_spread * 0.38 + 0.14) * (0.68 + 0.32 * h3);
      float span = max(0.06, reach * 0.92);
      float sy = clamp((q.y - jy) / span, 0.0, 1.0);
      float bx = jx + side * reach * (0.6 * sy + 0.4 * sy * sy) + wave * 0.35 * sy;
      float wl = 0.046 * pow(max(sin(3.141593 * pow(sy, 0.62)), 0.0), 0.75) * (0.8 + 0.35 * h2);
      float dLeaf = max(abs(q.x - bx) - wl, max(jy - q.y, q.y - jy - span) * 1.4);
      float litL = smoothstep(-1.0, 1.0, (q.x - bx) / max(wl, 0.005));

      float dNear = dStalk;
      float litNear = litS;
      if (dLeaf < dNear) { dNear = dLeaf; litNear = litL; }
      if (dPlume < dNear) { dNear = dPlume; litNear = litP; }
      if (dNear < dAll) { dAll = dNear; litAll = litNear; }
      if (dPlume < dPl) { dPl = dPlume; litPl = litP; }
    }
  }
  return vec4(dAll, dPl, litAll, litPl);
}

vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_w, (uv.y + 1.0) * p_hh);
  float H = 2.0 * p_hh;
  // Roots set a little inside the quad's bottom edge so the stems are never cut at the border.
  vec4 f = reedField(vec2(q.x, q.y - 0.04));
  float d = max(f.x, -q.y);
  float dPl = f.y;
  float lit = f.z;
  float litPl = f.w;
  float edgeFade = smoothstep(0.0, 0.1, min(min(p_w - abs(q.x), H - q.y), q.y));
  if (p_pass < 0.5) {
    if (d > 0.14) return vec4(0.0);
    float warm = smoothstep(-0.55, 1.0, lit);
    float across = smoothstep(-0.6, 1.0, q.x / max(p_w, 0.01));
    // Cool sky bounce on the shaded side, warm backlit body toward the sun.
    vec3 shade = mix(c0, c1, 0.04 + 0.16 * warm + 0.08 * across);
    float cool = (1.0 - smoothstep(-0.15, 0.45, lit));
    shade = mix(shade, c2, 0.68 * cool * (0.5 + 0.5 * (1.0 - across)));
    float inPlume = (1.0 - smoothstep(-0.015, 0.015, dPl));
    float plumeLit = smoothstep(-0.25, 1.0, litPl + 0.22 * sin(q.y * 26.0 + PLAY * 17.0));
    vec3 plumeCol = mix(c1, c0, 0.35 + 0.5 * plumeLit);
    vec3 col = mix(shade, plumeCol, inPlume * 0.9);
    col *= 0.84 + 0.16 * warm;
    return vec4(col, fillw(d, 0.22));
  }
  // Warm rim light: a golden band on the sunlit edge of every stem, leaf and plume, with a soft outer spill.
  float band = (0.022 + 0.038 * p_rim) * (0.55 + 0.7 * smoothstep(0.25, 0.95, lit));
  band = max(band, PIXEL * p_hh * 0.85);
  float strip = max(d, -(d + band));
  float gate = EDGE > 0.2 ? smoothstep(0.22, 0.82, lit) : step(0.5, lit);
  float aEdge = fillw(strip, 0.1) * gate;
  float aPl = fillw(dPl, 0.12);
  float aCore = max(aEdge, aPl);
  vec3 cEdge = mix(c0, c1, smoothstep(0.72, 0.99, lit) * 0.85);
  vec3 cPl = mix(c0, c1, clamp(0.08 + 0.42 * litPl + 0.1 * sin(q.y * 30.0 + PLAY * 13.0), 0.0, 1.0));
  vec3 rgb = (cEdge * aEdge + cPl * aPl) / max(aEdge + aPl, 1e-4);
  float spill = EDGE > 0.2
    ? halo(max(d, 0.0), 0.13 + 0.13 * p_rim) * smoothstep(-0.01, 0.04, d) * (0.22 + 0.5 * smoothstep(0.05, 0.9, lit)) * (0.4 + 0.55 * p_rim) * edgeFade
    : 0.0;
  vec3 base = mix(mix(c2, c0, 0.5), rgb, clamp(aCore, 0.0, 1.0));
  float ef = EDGE > 0.2 ? edgeFade : 1.0;
  float alpha = max(aCore * ef, spill);
  return vec4(base, clamp(alpha, 0.0, 1.0));
}`,
});

// The low sun behind the clump: a hot disc, a wide soft halo and a fan of tapering rays.
export const reedBacklight = defineShape({
  name: 'warm-rim-on-reeds-sun',
  about: 'A low sun disc with a broad warm halo and a fan of tapering rays rising behind the reeds.',
  params: { rays: 7, open: 0.8, sway: 0.5, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.x, max(uv.y, 0.0005));
  float n = max(1.0, floor(p_rays + 0.5));
  float span = 1.15;
  float t = (ang / span + 1.0) * 0.5;
  float cell = floor(t * n);
  float f = fract(t * n) - 0.5;
  float h1 = hash21(vec2(cell + 2.0, PLAY * 19.0));
  float h2 = hash21(vec2(cell + 8.0, PLAY * 37.0 + 5.0));
  float bow = p_sway * 0.15 * sin(6.2831853 * U + p_phase + h1 * 6.2831853);
  float ff = f + bow * (r - 0.12);
  float hw = 0.30 + 0.15 * h1;
  float angMask = smoothstep(span, span - 0.16, abs(ang));
  float rc = max(r, 0.02);
  float dAng = (abs(ff) - hw) * span / n * rc;
  float r1 = min(0.88, (0.6 + 0.22 * h2) * (0.52 + 0.62 * p_open));
  float dRay = max(max(dAng, 0.2 - r), r - r1);
  dRay = max(dRay, (abs(ang) - span) * rc * 0.9);
  float dCore = r - 0.26;
  float soft = step(0.2, EDGE);
  float glowA = halo(max(r - 0.05, 0.0), 0.86);
  float coreA = halo(max(r - 0.06, 0.0), 0.34);
  float rayA = halo(max(dRay, 0.0), 0.2) * angMask * (0.55 + 0.45 * h2) * (1.0 - smoothstep(0.82, 0.97, r));
  vec3 sunCol = mix(c2, c0, clamp(glowA * 1.05, 0.0, 1.0));
  sunCol = mix(sunCol, c1, clamp(coreA * 0.9 + rayA * 0.3, 0.0, 1.0));
  float aSoft = clamp(max(max(glowA * 0.55, rayA * 0.7), coreA * 0.95), 0.0, 1.0);
  // Flat themes: a solid sun disc with an ink outline over clean solid rays.
  float rayF = fillw(dRay, 0.3);
  float discF = fillw(dCore, 0.5);
  float hotF = fillw(r - 0.17, 0.4);
  vec3 rayCol = mix(c0, c1, 0.22);
  vec3 discCol = inked(mix(c0, c1, step(r, 0.17)), dCore);
  vec3 flatCol = mix(rayCol, discCol, discF);
  flatCol = mix(flatCol, c1, hotF);
  float aFlat = max(rayF, discF);
  vec3 col = mix(flatCol, sunCol, soft);
  float a = mix(aFlat, aSoft, soft);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

// Warm broken reflections shimmering on the marsh water at the foot of the reeds.
export const reedWater = defineShape({
  name: 'warm-rim-on-reeds-water',
  about: 'A warm pool of broken, gently swaying sunlit streaks on the water below the reeds.',
  params: { rows: 5, drift: 0.8, pool: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float fall = clamp(1.0 - smoothstep(0.22, 0.95, abs(x)), 0.0, 1.0);
  float n = max(1.0, floor(p_rows + 0.5));
  float v = (y + 1.0) * 0.5;
  float row = floor(v * n);
  float f = fract(v * n) - 0.5;
  float h1 = hash21(vec2(row + 1.0, PLAY * 13.0));
  float h2 = hash21(vec2(row + 7.0, PLAY * 29.0 + 3.0));
  float cy = (row + 0.5) / n * 2.0 - 1.0;
  float swayX = 0.07 * sin(6.2831853 * U + row * 1.7 + p_drift * (x + 1.0) * 2.2 + h1 * 6.2831853);
  float xx = x - swayX;
  float len = (0.22 + 0.5 * h2) * fall * (0.55 + 0.45 * p_pool);
  float thick = 0.075 + 0.05 * h1;
  float dy = (f / n) * 2.0;
  float dLine = max(abs(dy) - thick, abs(xx) - max(len, 0.03));
  dLine = max(dLine, (abs(cy) - 0.66) * 2.0);
  float pr = length(vec2(x * 0.88, y * 1.55));
  float poolR = 0.5 + 0.12 * p_pool;
  float dPool = pr - poolR;
  float soft = step(0.2, EDGE);
  float poolA = pow(clamp(1.0 - pr / poolR, 0.0, 1.0), 1.6) * 0.48;
  float lineA = halo(max(dLine, 0.0), 0.085) * (0.62 + 0.38 * h2);
  float alt = step(0.62, h2);
  vec3 lineCol = mix(c0, c2, alt);
  vec3 softCol = mix(mix(c1, c2, 0.45), lineCol, clamp(lineA / max(poolA + lineA, 1e-4), 0.0, 1.0));
  float softA = clamp(max(poolA, lineA * 0.9), 0.0, 1.0);
  // Flat themes: a warm light patch on the water with clean solid streaks over it, no outline.
  vec3 flatCol = mix(c1, lineCol, step(0.0, -dLine));
  float aFlat = max(fillw(dLine, 0.25), fillw(dPool, 0.7));
  vec3 col = mix(flatCol, softCol, soft);
  float a = mix(aFlat, softA, soft);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

// The low backlit mist bank between the stems; the ordinary fallback of the ray-marched volume.
export const reedMist = defineShape({
  name: 'warm-rim-on-reeds-mist',
  about: 'A low bank of drifting mist, warm on the sunlit side, with a wispy lumpy crest.',
  params: { crest: 0.8, drift: 0.8, wisp: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float lump = 0.24 * sin(x * 3.1 + p_drift * 0.8 + 6.2831853 * U)
    + 0.13 * sin(x * 6.3 - 6.2831853 * U + 1.7)
    + 0.07 * sin(x * 10.1 + p_drift * 1.3);
  float crest = mix(-0.28, 0.3, p_crest);
  float top = crest + lump * p_crest + 0.16 * (1.0 - x * x);
  float bottom = -0.78 + 0.14 * sin(x * 4.2 + 2.0 + 3.141593 * U);
  float d = max(max(y - top, bottom - y), abs(x) - 0.9);
  float soft = step(0.2, EDGE);
  float v = clamp((y - bottom) / max(top - bottom, 0.08), 0.0, 1.0);
  float prof = smoothstep(0.0, 0.26, v) * (1.0 - smoothstep(0.58, 1.0, v));
  prof *= 0.7 + 0.3 * sin(x * 5.7 + y * 5.1 + p_drift * 2.0 + 6.2831853 * U) * p_wisp;
  prof *= 1.0 - smoothstep(0.5, 0.94, abs(x));
  float glow = prof * 0.62 * (0.55 + 0.45 * halo(max(d, 0.0), 0.34));
  float solid = fillw(d, 0.5);
  float a = mix(solid, clamp(glow, 0.0, 1.0), soft);
  float sunSide = smoothstep(-0.4, 0.85, x);
  // c0 is the hot highlight (core), c1 the accent, c2 the deep body (primary) for a radiance material.
  float heat = clamp(0.2 + 0.5 * sunSide + 0.2 * (1.0 - abs(y)), 0.0, 1.0);
  vec3 col = mix(c2, c0, mix(0.05 + 0.16 * sunSide, heat, soft));
  col = mix(col, c1, mix(0.26, 0.34, soft) * sunSide * smoothstep(0.1, 0.92, v));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

// Thin broken ring of warm light rippling on the water around the reed base; the flat fallback of the mesh ring.
export const reedRipple = defineShape({
  name: 'warm-rim-on-reeds-ripple',
  about: 'A thin broken ring of warm light rippling outward on the water around the reed base.',
  params: { radius: 0.86, width: 0.05, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * 2.17);
  float r = length(q);
  float ang = atan(uv.x, uv.y * 2.17 + 0.0001);
  float wob = 0.018 * sin(ang * 5.0 + p_phase + 6.2831853 * U);
  float d = abs(r - (p_radius + wob)) - p_width * 0.5;
  float arc = 0.55 + 0.45 * sin(ang * 3.0 + p_phase * 1.3 + 2.0);
  float soft = step(0.2, EDGE);
  float a = mix(fillw(d, 0.25) * step(0.35, arc), halo(max(d, 0.0), p_width * 2.4) * arc, soft);
  vec3 col = mix(c1, c0, smoothstep(p_radius - 0.05, p_radius + 0.05, r));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
