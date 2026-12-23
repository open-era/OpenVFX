import { defineShape } from '../core/index.ts';

// One scatter layout shared by three passes: the glass shards lying on the ground, a warm
// lamplight sheen travelling across their facets, and four-point glints where the light lands.
// Positions come from PLAY, never SEED, so the scatter holds still across every loop.
export const glassScatter = defineShape({
  name: 'glass-scatter',
  about: 'Scattered angular glass shards on the ground, a warm travelling sheen across their facets, and four-point glints.',
  params: { pass: 0, cols: 9, depth: 0.7, size: 0.72, sweeps: 1, band: 0.34, rays: 1, phase: 0, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float cols = max(p_cols, 4.0);
  vec2 q = vec2(uv.x, uv.y * p_depth);
  vec2 g = q * (cols * 0.5);
  vec2 k = floor(g + 0.5);
  vec2 sgn = sign(g - k);
  vec2 salt = vec2(17.3, 9.1) * PLAY + vec2(2.4, 13.7);
  float cellUv = 2.0 / cols;
  float rimUv = length(uv);
  float edgeCut = smoothstep(0.78, 0.90, rimUv) * 1.6;

  // Warm lamplight band, swaying diagonally across the patch. Calm (reduced motion) holds it wide and still.
  float ldir = 0.68 + (PLAY - 0.5) * 0.22;
  float sCoord = dot(q, vec2(cos(ldir), sin(ldir)));
  float sw = mix(1.04 * sin(6.2831853 * (U * p_sweeps + p_phase)), 0.06, p_calm);
  float bw = mix(max(p_band, 0.08), 1.7, p_calm);
  float band = exp(-pow(abs((sCoord - sw) / bw), 2.0));

  float bestD = 4.0;
  float bestDUv = 4.0;
  float bestR = 1.0;
  float bestShapeD = 0.0;
  float bestFacet = 0.0;
  float bestH1 = 0.0;
  float bestH2 = 0.0;
  float bestLive = 0.0;
  vec2 bestP = vec2(0.0);
  float starW = 0.0;
  vec3 starPaint = c0;

  for (int i = 0; i < 4; ++i) {
    float ox = (i == 1 || i == 3) ? sgn.x : 0.0;
    float oy = (i == 2 || i == 3) ? sgn.y : 0.0;
    vec2 site = k + vec2(ox, oy);
    vec2 key = site + salt;
    float h1 = hash21(key);
    float h2 = hash21(key + vec2(4.37, 1.91));
    float h3 = hash21(key + vec2(7.13, 6.29));
    float h4 = hash21(key + vec2(11.71, 3.53));
    vec2 at = site + (vec2(h1, h2) - 0.5) * 0.62;
    vec2 uvAt = vec2(at.x * 2.0 / cols, at.y * 2.0 / (cols * p_depth));
    float live = 1.0 - smoothstep(0.76, 0.85, length(uvAt) + (h4 - 0.5) * 0.05);
    vec2 rel = g - at;
    float r = (0.16 + 0.40 * pow(h3, 1.2)) * (p_size / 0.70);
    float rSafe = max(r, 0.05);
    float ang = h4 * 6.2831853;
    vec2 p = rot2(-ang) * rel / rSafe;
    float tri = max(-p.x * 0.5 - 0.5, p.x * 0.5 + abs(p.y) * 0.866 - 0.5);
    vec2 p2 = vec2(p.x * 1.25, p.y * 1.70);
    float spl = max(-p2.x * 0.5 - 0.5, p2.x * 0.5 + abs(p2.y) * 0.866 - 0.5);
    vec2 ps = vec2(p.x + p.y * 0.36, p.y * 1.06);
    float quad = max(abs(ps.x) * 0.92, abs(ps.y) * 0.86 + ps.x * 0.14) - 0.70;
    float baseD = h1 < 0.40 ? tri : (h1 < 0.66 ? spl : quad);
    float shapeD = baseD * r;
    float dUv = shapeD * cellUv + edgeCut + (1.0 - live) * 1.6;

    if (live > 0.02 && shapeD < bestD) {
      bestD = shapeD;
      bestDUv = dUv;
      bestR = r;
      bestShapeD = shapeD;
      bestLive = live;
      bestH1 = h1;
      bestH2 = h2;
      bestP = p;
      float fa = step(0.0, p.x + 0.55 * p.y - 0.08 + (h2 - 0.5) * 0.36);
      float fb = step(0.0, p.y - 0.34 * p.x + 0.12 + (h3 - 0.5) * 0.30);
      bestFacet = fa + fb;
    }

    if (p_pass > 1.5 && live > 0.02) {
      float tw = 0.5 + 0.5 * sin(6.2831853 * (U * p_sweeps + h4));
      float pulse = mix(max(band * (0.52 + 0.48 * h2), pow(tw, 3.0) * 0.72), 0.55 + 0.25 * h2, p_calm);
      pulse *= live;
      vec2 spot = at + rot2(ang) * vec2(0.32, 0.14) * r;
      float starR = max(r * (0.72 + 0.95 * pulse * p_rays), 0.06);
      vec2 z = rot2(-(0.30 + ang * 0.28)) * (g - spot) / starR;
      vec2 arm = abs(z);
      float crossD = sqrt(arm.x) + sqrt(arm.y * 0.88);
      float tip = 1.0 - smoothstep(0.66, 0.86, crossD);
      float hot = 1.0 - smoothstep(0.10, 0.25, length(z));
      float core = 1.0 - smoothstep(0.03, 0.08, length(z));
      float rimOK = EDGE < 0.2 ? step(rimUv, 0.89) : (1.0 - smoothstep(0.78, 0.90, rimUv));
      float w = max(tip, hot) * smoothstep(0.04, 0.42, pulse) * rimOK;
      if (w > starW) {
        starW = w;
        float hotMix = clamp(hot * 0.82 + core, 0.0, 1.0);
        starPaint = mix(mix(c2, c1, clamp(tip, 0.0, 1.0)), c0, hotMix);
      }
    }
  }

  if (p_pass > 1.5) {
    float w = starW;
    if (EDGE < 0.2) w = step(0.32, w);
    return vec4(starPaint, clamp(w, 0.0, 1.0));
  }

  float cov = fillw(bestDUv, max(0.035, bestR * cellUv));
  float rat = bestShapeD / max(bestR, 0.05);
  float inner = 1.0 - smoothstep(-0.62, 0.0, rat);
  float edge = 1.0 - inner;

  if (p_pass > 0.5) {
    float faceLit = bestFacet < 0.5 ? 0.24 : (bestFacet < 1.5 ? 0.92 : 0.52);
    float sweep = 0.55 + 0.45 * clamp(bestP.x * 0.72 - bestP.y * 0.62 + 0.5, 0.0, 1.0);
    float lit = band * sweep * (0.12 + 0.88 * faceLit) * (0.35 + 0.65 * inner) + 0.62 * band * edge;
    lit = clamp(lit, 0.0, 1.0);
    vec3 col = mix(c2, c0, clamp(0.35 + 0.65 * lit, 0.0, 1.0));
    col = mix(col, c1, clamp(0.16 + 0.70 * lit * (0.42 + 0.58 * inner), 0.0, 0.88));
    col = mix(col, c1, clamp(edge * band * 1.15, 0.0, 0.9));
    float a = lit * cov;
    if (EDGE < 0.2) a = step(0.30, lit) * cov;
    return vec4(col, clamp(a, 0.0, 1.0));
  }

  vec3 faceted = bestFacet < 0.5 ? c0 : (bestFacet < 1.5 ? c1 : c2);
  float tone = 0.78 + 0.20 * bestH1;
  vec3 col = faceted * (tone + 0.14 * edge);
  col = mix(col, mix(c0, c2, 0.55), 0.42 * edge * (0.4 + 0.6 * bestH2));
  col = inked(col, bestDUv * 1.9);
  return vec4(col, cov);
}`,
});
