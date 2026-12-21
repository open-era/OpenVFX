import { defineShape } from '../core/index.ts';

// One ground-laid shape with five passes sharing the same mat coordinates and wear fields:
// 0 the matte rubber mat, 1 the scuffed wear marks, 2 the warm sweeping band of light,
// 3 the raking glints along scuffs, 4 the little rubber crumbs (flat fallback for the 3D chunks).
export const wornRubber = defineShape({
  name: 'worn-rubber-sheen',
  about: 'A worn matte rubber mat with scuffed wear, tread grooves, crumbs and a warm band of light sweeping across.',
  params: {
    pass: 0, seed: 0, depth: 0.72, wear: 0.62, grooves: 9,
    band: 0.3, trail: 0.38, slant: 0.18, front: -1.3, crumbs: 8,
  },
  glsl: `float wrMat(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.93, 0.93 - 0.1 * p_depth) + 0.13;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.13;
}
float wrGrain(vec2 p) {
  return 0.55 * vnoise(p * 54.0 + vec2(3.1, 7.7) + PLAY * 19.0)
       + 0.30 * vnoise(p * 23.0 + vec2(11.0, 2.0) + PLAY * 7.0)
       + 0.15 * vnoise(p * 9.0 + PLAY * 4.0);
}
float wrPatch(vec2 p) {
  return smoothstep(0.38, 0.72, fbm(p * 2.2 + vec2(1.7, 9.2) + PLAY * 5.0));
}
float wrScuff(vec2 p) {
  vec2 a = rot2(0.38) * p;
  vec2 b = rot2(-0.82) * p;
  float s1 = smoothstep(0.58, 0.86, vnoise(vec2(a.x * 2.4, a.y * 16.0) + PLAY * 11.0));
  float s2 = smoothstep(0.62, 0.90, vnoise(vec2(b.x * 3.0, b.y * 13.0) + PLAY * 5.0 + 13.0));
  return max(s1, s2);
}
float wrScratch(vec2 p) {
  vec2 a = rot2(0.22) * p;
  vec2 b = rot2(-0.66) * p;
  float s1 = smoothstep(0.88, 0.97, vnoise(vec2(a.x * 3.2, a.y * 44.0) + 2.4 + PLAY * 9.0));
  float s2 = smoothstep(0.90, 0.98, vnoise(vec2(b.x * 2.8, b.y * 38.0) + 17.0 + PLAY * 3.0));
  return max(s1, s2);
}
float wrBehind(vec2 uv) {
  return p_front - (uv.x - p_slant * uv.y);
}
float wrLead(vec2 uv) {
  float t = wrBehind(uv) / max(p_band, 0.03);
  return exp(-t * t);
}
float wrWake(vec2 uv) {
  float b = wrBehind(uv);
  return b > 0.0 ? exp(-b / max(p_trail, 0.05)) : 0.0;
}
vec4 shape(vec2 uv) {
  float dMat = wrMat(uv);
  float skin = fillw(dMat, 0.12);
  if (skin < 0.003) return vec4(0.0);
  vec2 p = vec2(uv.x, uv.y * p_depth);
  float grain = wrGrain(p);
  float wornField = wrPatch(p);
  float scuff = wrScuff(p);
  float scratch = wrScratch(p);
  float lead = wrLead(uv);
  float lit = clamp(max(lead, 0.85 * wrWake(uv)) * (0.6 + 0.5 * grain), 0.0, 1.0);

  float gg = (uv.x * 0.5 + 0.5) * p_grooves;
  float cell = fract(gg);
  float groove = 1.0 - smoothstep(0.02, 0.13, abs(cell - 0.5));
  float keep = 1.0 - 0.65 * p_wear * smoothstep(0.3, 0.75, vnoise(vec2(floor(gg) * 1.7 + p_seed * 9.0, uv.y * 2.6 + PLAY * 2.0)));
  float grooveW = groove * keep;
  float lug = 1.0 - grooveW;
  float lip = smoothstep(-0.10, -0.055, dMat) * (1.0 - smoothstep(-0.025, -0.005, dMat));

  if (p_pass < 0.5) {
    vec3 body = c0 * 0.72;
    body = mix(body, c1 * 0.65, 0.10 + 0.18 * wornField + 0.10 * grain);
    body = mix(body, c2 * 0.85, 0.38 * wornField + 0.22 * lip);
    body = mix(body, c1 * 0.80, 0.10 * lug);
    body = mix(body, c0 * 0.42, 0.58 * grooveW);
    body *= 0.86 + 0.22 * grain;
    return vec4(inked(body, dMat), skin);
  }
  if (p_pass < 1.5) {
    float edgeWear = smoothstep(-0.11, -0.015, dMat) * (0.4 + 0.6 * scuff);
    float maskRaw = max(max(scuff * (0.45 + 0.5 * wornField), scratch * 0.85), edgeWear * 0.85);
    maskRaw *= (0.6 + 0.4 * p_wear) * (0.65 + 0.35 * lit);
    float cov = EDGE < 0.2 ? fillw(0.36 - maskRaw, 0.16) : smoothstep(0.20, 0.72, maskRaw);
    vec3 col = mix(c0, c1, 0.70 + 0.25 * wornField);
    col = mix(col, c2, 0.20 + 0.55 * lit);
    col *= 0.82 + 0.30 * grain;
    return vec4(col, skin * cov);
  }
  if (p_pass < 2.5) {
    float b = wrBehind(uv);
    float raw = max(lead, 0.88 * wrWake(uv));
    float tex = 0.58 + 0.28 * grain + 0.20 * wornField * p_wear + 0.12 * scuff * p_wear;
    float glow = clamp(raw * tex, 0.0, 1.0);
    float hot = smoothstep(0.5, 0.95, lead);
    float wing = smoothstep(0.12, 0.74, abs(b) / max(p_band, 0.03));
    vec3 col = mix(c0, c2, clamp(0.20 + 0.55 * hot, 0.0, 1.0));
    col = mix(col, c1, 0.94 * max(wing, 0.62 * (1.0 - hot)));
    col *= 0.72 + 0.38 * grain;
    col *= 1.0 - 0.42 * grooveW;
    float cov = EDGE < 0.2 ? fillw(abs(b) - p_band * 0.92, 0.12) : glow;
    return vec4(col, skin * cov);
  }
  if (p_pass < 3.5) {
    vec2 r1 = rot2(0.42) * p;
    float ridge = smoothstep(0.66, 0.86, vnoise(vec2(r1.x * 9.0, r1.y * 46.0) + PLAY * 17.0));
    float chip = smoothstep(0.74, 0.88, vnoise(p * vec2(40.0, 54.0) + 9.0 + PLAY * 6.0));
    float edgeG = smoothstep(-0.15, -0.03, dMat) * chip;
    float raw = max(ridge * (0.4 + 0.6 * wornField), max(chip * 0.8, edgeG)) * (0.35 + 0.65 * lit) * (0.35 + 0.65 * p_wear);
    float cov = EDGE < 0.2 ? fillw(0.40 - raw, 0.14) : smoothstep(0.30, 0.72, raw);
    vec3 col = mix(c1, c0, 0.50 + 0.42 * lit);
    col = mix(col, c2, 0.30 * (1.0 - lit));
    col *= 0.86 + 0.34 * grain;
    return vec4(col, skin * cov);
  }
  vec2 cellUv = uv * vec2(7.0, 5.5) + vec2(p_seed * 3.7, p_seed * 7.1);
  vec2 id = floor(cellUv);
  vec2 f = fract(cellUv) - 0.5;
  float h1 = hash21(id + 3.1);
  float h2 = hash21(id + 8.4);
  float h3 = hash21(id + 15.2);
  float on = step(h1, clamp(p_crumbs / 26.0, 0.0, 1.0));
  vec2 off = (vec2(h2, h3) - 0.5) * 0.56;
  float rad = 0.09 + 0.07 * hash21(id + 21.7);
  float dd = length(f - off) - rad;
  float peb = fillw(dd, 0.10);
  vec3 col = mix(c0 * 0.80, c1, 0.15 + 0.30 * h2);
  col = mix(col, c2, 0.10 + 0.50 * lit);
  col *= 0.72 + 0.26 * grain;
  return vec4(col, skin * on * peb);
}`,
});
