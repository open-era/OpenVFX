import { defineShape } from '../core/index.ts';

// A poured grain heap with two passes over the same bed of kernels:
// pass 0 draws the mounded bed itself, and pass 1 draws a band of golden glints
// that travels across the kernels, lighting each one as it passes.
export const kernelMound = defineShape({
  name: 'kernel-mound',
  about: 'A rounded heap of settled kernels with a travelling band of golden glints across it.',
  params: {
    pass: 0,
    cells: 12,
    reach: 1,
    band: 0.22,
    sweeps: 2,
    offset: 0,
    calm: 0,
    power: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float hf = (uv.y + 1.0) * 0.5;
  // Rounded heap profile that reaches the ground at both edges and carries a slight lump.
  float ex = x / 0.94;
  float crown = max(0.0, 1.0 - ex * ex);
  float surf = 0.06364 + 0.81818 * pow(crown, 0.62)
    + crown * (0.022 * sin(x * 15.0 + PLAY * 6.2831) + 0.012 * sin(x * 33.0 - PLAY * 9.4));
  float dMound = max(max((hf - surf) * 2.0, abs(x) - 0.94), (0.06364 - hf) * 2.0);
  float region = fill(dMound);

  float cellUv = 2.0 / max(p_cells, 1.0);
  vec2 g = vec2((x + 1.0) * 0.5 * p_cells, hf * p_cells / max(ASPECT, 0.25));
  vec2 tile = floor(g);
  vec2 salt = vec2(13.7, 7.9) * PLAY;
  float best = 9.0;
  vec2 bestRel = vec2(0.0);
  vec2 bestKey = vec2(0.0);
  float bestR = 0.3;

  float travel = fract(U * p_sweeps + p_offset);
  float gImp = 0.0;
  float gStar = 0.0;
  float gHot = 0.0;
  float gHalo = 0.0;
  float gSheen = 0.0;
  float gSheenLit = 0.0;

  for (int i = 0; i < 4; ++i) {
    vec2 site = tile + vec2(float(i % 2), float(i / 2));
    vec2 key = site + salt;
    float a = hash21(key);
    float b = hash21(key + 5.17);
    float c = hash21(key - 3.41);
    float rowShift = (mod(site.y, 2.0) - 0.5) * 0.42;
    vec2 at = site + vec2(0.5 + rowShift, 0.5) + (vec2(a, b) - 0.5) * 0.36;
    vec2 rel = g - at;
    float r = 0.27 + 0.17 * c;
    vec2 q = rot2((a - 0.5) * 2.0) * rel / r;
    float roundD = length(q) - 1.0;
    float chunkD = max(abs(q.x), abs(q.y)) - 0.82;
    float shapeD = mix(roundD, chunkD, step(0.62, b));
    float dist = shapeD * r;
    if (dist < best) {
      best = dist;
      bestRel = rel;
      bestKey = key;
      bestR = r;
    }
    if (p_pass > 0.5) {
      // This kernel's place along the travelling glint band, and how strongly it catches the light.
      float kx = (at.x / max(p_cells, 1.0)) * 2.0 - 1.0;
      float ky = at.y * ASPECT / max(p_cells, 1.0);
      float place = fract(0.5 + 0.44 * kx + 0.24 * (ky - 0.3));
      float dd = abs(place - travel);
      dd = min(dd, 1.0 - dd);
      float flash = 1.0 - smoothstep(0.0, max(p_band, 0.02), dd);
      flash = flash * flash;
      float tw = 0.5 + 0.5 * sin(T * 2.4 + a * 6.2831);
      float steady = step(0.35, hash21(key + 6.77)) * (0.3 + 0.7 * tw) * 0.78;
      flash = mix(flash, steady, p_calm);
      float litF = clamp(flash * p_power, 0.0, 1.0);
      float show = EDGE > 0.2 ? smoothstep(0.0, 0.12, litF) : step(0.1, flash);
      float reach = r * (0.35 + 2.2 * p_reach * litF);
      vec2 sr = rot2(-0.32 + (a - 0.5) * 0.4) * rel / max(reach, 0.001);
      vec2 arm = abs(sr);
      float crossD = pow(min(arm.x, 2.0), 0.68) + pow(min(arm.y * 0.86, 2.0), 0.68);
      float starD = (crossD - 0.86) * reach * cellUv;
      float starA = fillw(starD, reach * 2.0 * cellUv) * show * region;
      float hot = (1.0 - smoothstep(0.06, 0.24, length(sr))) * show;
      float imp = starA * 1.2 + hot;
      if (imp > gImp) {
        gImp = imp;
        gStar = starA;
        gHot = hot;
      }
      float haloA = EDGE > 0.2 ? 0.32 * halo(length(sr), 1.05) * show * region : 0.0;
      gHalo = max(gHalo, haloA);
      float siteCover = fillw(dist * cellUv, r * 2.0 * cellUv);
      float sheenSite = siteCover * region * (EDGE > 0.2 ? 0.9 * litF * show : step(0.12, flash));
      if (sheenSite > gSheen) {
        gSheen = sheenSite;
        gSheenLit = litF;
      }
    }
  }

  if (p_pass < 0.5) {
    float cover = fillw(best * cellUv, bestR * 2.0 * cellUv);
    float tone = hash21(bestKey + 3.71);
    vec3 base = mix(c1, c2, step(0.74, tone));
    base = mix(c0, base, step(0.40, tone));
    vec2 dir = normalize(bestRel + vec2(1e-4, 1e-4));
    float lit = clamp(0.52 + 0.48 * dot(dir, vec2(-0.6, 0.8)), 0.0, 1.0);
    vec3 body = base * (0.5 + 0.46 * lit);
    float capD = length(bestRel - vec2(-0.13, 0.16) * bestR) / max(bestR, 0.001);
    float cap = (1.0 - smoothstep(0.1, 0.42, capD)) * (0.2 + 0.35 * hash21(bestKey + 1.9));
    body = mix(body, base * 1.25, 0.28 * cap);
    vec3 gap = mix(c1, c2, step(0.45, hash21(bestKey + 9.37))) * 0.55;
    return vec4(inked(mix(gap, body, cover), dMound), region);
  }

  // A soft band of light behind the stars, only in soft themes.
  float qfrag = fract(0.5 + 0.44 * x + 0.24 * (hf - 0.3));
  float ddf = abs(qfrag - travel);
  ddf = min(ddf, 1.0 - ddf);
  float swath = EDGE > 0.2 ? 0.26 * (1.0 - smoothstep(0.0, max(p_band, 0.02) * 1.5, ddf)) * region * clamp(p_power, 0.0, 1.0) * (1.0 - p_calm) : 0.0;
  vec3 starPaint = mix(c0, c1, clamp(gHot, 0.0, 1.0));
  vec3 sheenPaint = mix(c0, c1, 0.55 * gSheenLit);
  vec3 col = mix(sheenPaint, starPaint, clamp(gStar * 1.2 + gHot, 0.0, 1.0));
  return vec4(col, max(max(max(gStar, gSheen), gHalo), swath));
}`,
});
