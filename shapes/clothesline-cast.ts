import { defineShape } from '../core/define.ts';

export const clotheslineCast = defineShape({
  name: 'clothesline-cast',
  about: 'A sunlit lawn patch with the swaying shadows of a row of hanging laundry, plus one upright garment silhouette per layer 3 draw.',
  params: {
    layer: 0, seed: 1, phase: 0, count: 4, span: 0.7, line: 0.58, length: 0.4, breadth: 0.42,
    sway: 0.5, flutter: 0.08, lean: 0.52, tilt: 0.3, shade: 0.8, tufts: 8, index: 0, tint: 0,
  },
  glsl: `const float QW = 1.9;
const float YTOP = 0.72;
const float YHEM = -0.72;
const float ROW = 0.64;
const float SAG = 0.05;

float sdSeg(vec2 q, vec2 a, vec2 b) {
  vec2 pa = q - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}

float rowInner() { return p_span * ROW; }
float slotX0(float i) { return -rowInner() + 2.0 * rowInner() * i / max(p_count - 1.0, 1.0); }
float slotX(float i) { return slotX0(i) - 0.1; }
float slotStep() { return 2.0 * rowInner() / max(p_count - 1.0, 1.0); }
float profileOf(float i) { return mod(floor(i + 0.5), 4.0); }
float slotWidthFactor(float prof) {
  if (prof > 0.5 && prof < 1.5) return 1.06;
  if (prof > 1.5 && prof < 2.5) return 0.94;
  return 1.0;
}
float slotHalfW(float i) { return min(p_breadth * slotStep(), 0.2) * slotWidthFactor(profileOf(i)); }
float slotLengthFactor(float prof) {
  if (prof > 0.5 && prof < 1.5) return 0.86;
  if (prof > 1.5 && prof < 2.5) return 1.04;
  if (prof > 2.5) return 0.98;
  return 1.0;
}
float slotLength(float i) { return clamp(p_length * slotLengthFactor(profileOf(i)), 0.04, max(p_line - 0.03, 0.05)); }
float slotXR(float i) { return slotX0(i) / max(p_span, 0.01); }
float slotTop(float i) { float xr = slotXR(i); return p_line - SAG * (1.0 - xr * xr); }
float slotZ(float i) { float xr = slotXR(i); return 0.07 * (1.0 - xr * xr); }
float slotPhase(float i) { return p_phase + 1.13 * floor(i + 0.5) + 0.37 * p_seed; }
float breeze(float ph) { return 0.68 * sin(2.0 * ph) + 0.24 * sin(3.0 * ph + 0.9) + 0.22 * sin(ph + 1.4); }
float swingWeight(float py) { float t = clamp(1.0 - py, 0.0, 1.0); return t * (0.45 + 0.55 * t); }
float swayDisp(float py, float i) { return p_sway * swingWeight(py) * breeze(slotPhase(i)); }

float hemWave(float x, float ph) {
  return p_flutter * (0.8 * sin(3.1 * x + ph) + 0.5 * sin(5.7 * x - ph + 0.7) + 0.25 * sin(8.6 * x + 2.0 * ph));
}

float clothSDF(vec2 c, float prof, float ph) {
  float x = c.x;
  float y = c.y;
  float wv = hemWave(x, ph);
  if (prof < 0.5) {
    float w = mix(0.78, 0.64, clamp((y - YHEM) / (YTOP - YHEM), 0.0, 1.0));
    float hem = YHEM + wv * 0.55;
    float body = max(abs(x) - w, max(hem - y, y - 0.70));
    float ax = abs(x);
    float slBot = 0.60 - 1.15 * (ax - 0.56);
    float sleeve = max(max(ax - 1.02, 0.56 - ax), max(slBot - y, y - 0.70));
    float d = min(body, sleeve);
    float neck = length(vec2(x * 0.8, y - 0.78)) - 0.16;
    return max(d, -neck);
  }
  if (prof < 1.5) {
    float w = 0.96 + 0.025 * sin(y * 4.0 + ph);
    float hem = YHEM + wv * 0.95;
    return max(abs(x) - w, max(hem - y, y - YTOP));
  }
  if (prof < 2.5) {
    float hem = YHEM + wv * 0.35;
    float waist = max(abs(x) - 0.78, max(0.40 - y, y - YTOP));
    float lx = abs(x) - 0.40;
    float legW = mix(0.27, 0.34, clamp((y - YHEM) / 1.14, 0.0, 1.0));
    float leg = max(abs(lx) - legW, max(hem - y, y - 0.50));
    return min(waist, leg);
  }
  float hem = YHEM + wv * 0.85;
  float w = y > 0.18 ? 0.44 + 0.02 * sin(y * 5.0 + ph) : mix(0.44, 0.98, clamp((0.18 - y) / (0.18 - YHEM), 0.0, 1.0));
  return max(abs(x) - w, max(hem - y, y - 0.70));
}

float groundShadow(vec2 q) {
  float dmin = 10.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < p_count - 0.5) {
      float Xi = slotX(fi);
      float prof = profileOf(fi);
      float top = slotTop(fi);
      float Dn = slotLength(fi);
      float hwn = slotHalfW(fi);
      float ph = slotPhase(fi);
      float zi = slotZ(fi);
      float hn = (-q.y - zi) / max(p_tilt, 0.02);
      float py = (hn - (top - Dn)) / max(Dn, 1e-3);
      float gx = (q.x - Xi - p_lean * hn) / max(hwn, 0.01);
      float gy = 1.44 * py - 0.72;
      float sw = swayDisp(clamp(py, 0.0, 1.0), fi);
      float d = clothSDF(vec2(gx - sw, gy), prof, ph);
      float gs = 0.5 * (hwn + 0.694 * p_tilt * Dn);
      dmin = min(dmin, d * gs);
    }
  }
  float topH = p_line + 0.05;
  float dp = min(
    sdSeg(q, vec2(-0.1 + p_span, 0.0), vec2(-0.1 + p_span + p_lean * topH, -p_tilt * topH)),
    sdSeg(q, vec2(-0.1 - p_span, 0.0), vec2(-0.1 - p_span + p_lean * topH, -p_tilt * topH))
  ) - 0.026;
  dmin = min(dmin, dp);
  float dr = 10.0;
  for (int j = 0; j < 5; j++) {
    float t0 = -1.0 + 2.0 * float(j) * 0.2;
    float t1 = t0 + 0.4;
    float h0 = p_line - SAG * (1.0 - t0 * t0);
    float h1 = p_line - SAG * (1.0 - t1 * t1);
    vec2 a = vec2(-0.1 + t0 * p_span + p_lean * h0, -0.07 * (1.0 - t0 * t0) - p_tilt * h0);
    vec2 b = vec2(-0.1 + t1 * p_span + p_lean * h1, -0.07 * (1.0 - t1 * t1) - p_tilt * h1);
    dr = min(dr, sdSeg(q, a, b));
  }
  dmin = min(dmin, dr - 0.011);
  return dmin;
}

float patchRim(vec2 q) {
  float rr = length(q / vec2(1.02, 0.92));
  float n = vnoise(q * 5.0 + p_seed * 1.3) - 0.5;
  float fine = vnoise(q * 19.0 + p_seed) - 0.5;
  return (rr - 0.88 + 0.05 * n + 0.018 * fine) * 0.9;
}

vec4 shape(vec2 uv) {
  if (p_layer < 2.5) {
    float rim = patchRim(uv);
    float mask = fillw(rim, 0.14);
    if (mask <= 0.0) return vec4(0.0);
    if (p_layer < 0.5) {
      float turf = vnoise(uv * 7.5 + p_seed);
      float rough = vnoise(uv * 30.0 + p_seed * 2.1);
      float stripes = 0.5 + 0.5 * sin((uv.x * 0.9 + uv.y * 0.35) * 8.0 + p_seed);
      float hollow = smoothstep(0.32, 0.72, vnoise(uv * 3.3 + p_seed * 1.7));
      vec3 grass = mix(c0, c2, 0.16 + 0.24 * turf + 0.08 * rough);
      grass = mix(grass, c1, 0.12 * stripes * (0.5 + 0.5 * turf) + p_tint * 0.5 * hollow);
      grass *= 0.88 + 0.16 * turf + 0.10 * rough - 0.10 * smoothstep(-0.16, 0.0, rim);
      return vec4(inked(grass, rim), mask);
    }
    if (p_layer < 1.5) {
      float d = groundShadow(uv);
      float cover = fillw(d, 0.22) * mask;
      if (cover <= 0.0) return vec4(0.0);
      float grain = vnoise(uv * 13.0 + p_seed);
      vec3 sh = mix(c0, c1, 0.15 + 0.07 * grain);
      sh = mix(sh, c2, 0.12 * smoothstep(-0.07, -0.015, d));
      sh *= (1.30 - 0.86 * p_shade) * (0.94 + 0.08 * grain);
      float a = cover * (EDGE > 0.2 ? clamp(p_shade, 0.25, 1.0) : 1.0);
      return vec4(sh, a);
    }
    float cover = 1.0 - fillw(groundShadow(uv), 0.22);
    vec2 g = uv * p_tufts;
    vec2 id = floor(g);
    vec2 f = fract(g);
    float r = hash21(id * 0.73 + p_seed * 1.7);
    float r2 = hash21(id * 1.37 + p_seed + 31.4);
    vec2 base = vec2(0.22 + 0.56 * r, 0.02 + 0.26 * r2);
    float windB = p_sway * 0.14 * breeze(p_phase + 0.7 + r * 0.6);
    float tuftD = 10.0;
    float tone = 0.0;
    for (int j = 0; j < 3; j++) {
      float fj = float(j);
      float sj = fract(r * (fj + 2.3) + r2 * 0.7 + fj * 0.37);
      float h = min(0.45 + 0.38 * fract(r2 * (fj + 1.7) + fj * 0.53), 0.96 - base.y);
      float w = 0.07 + 0.03 * sj;
      float lean = (sj - 0.5) * 0.40 + windB;
      vec2 b = f - base;
      float bx = b.x - lean * b.y;
      float hw = w * (1.0 - clamp(b.y / h, 0.0, 1.0));
      float d = max(abs(bx) - hw, max(-b.y, b.y - h));
      if (d < tuftD) { tuftD = d; tone = sj; }
    }
    float coverA = fillw(tuftD / p_tufts, 0.05) * mask;
    if (coverA <= 0.0) return vec4(0.0);
    vec3 lit = mix(c1, c2, 0.35);
    lit = mix(lit, c0, 0.30 + 0.2 * tone);
    lit *= 0.80 + 0.28 * clamp((f.y - base.y) / 0.9, 0.0, 1.0);
    vec3 dim = mix(c1, c2, 0.2) * (1.0 - 0.62 * p_shade);
    vec3 col = mix(lit, dim, cover);
    return vec4(col, coverA);
  }
  float prof = profileOf(p_index);
  float ph = slotPhase(p_index);
  float py = clamp((uv.y - YHEM) / (YTOP - YHEM), 0.0, 1.0);
  float px = uv.x * QW;
  vec2 c = vec2(px - swayDisp(py, p_index), uv.y);
  float d = clothSDF(c, prof, ph);
  float duv = d * 0.55;
  float cover = fill(duv);
  float pegX = prof < 0.5 ? 0.42 : prof < 1.5 ? 0.72 : prof < 2.5 ? 0.48 : 0.26;
  float pegD = max(abs(abs(px) - pegX) - 0.065, abs(uv.y - 0.76) - 0.105);
  float pegC = fillw(pegD * 0.55, 0.16);
  if (cover <= 0.0 && pegC <= 0.0) return vec4(0.0);
  float fold = 0.5 + 0.5 * sin(c.x * 6.5 + ph * 1.3 + sin(c.y * 2.4 + ph) * 1.7);
  float shadeMix = clamp(0.05 + 0.16 * (1.0 - fold) + p_tint * (0.20 + 0.30 * (1.0 - fold)), 0.0, 0.72);
  vec3 cloth = mix(c0, c1, shadeMix);
  cloth = mix(cloth, c2, 0.14 * smoothstep(0.7, 0.98, fold) * (0.35 + 0.65 * py));
  cloth *= 0.86 + 0.22 * py;
  float band = smoothstep(0.54, 0.58, uv.y);
  cloth = mix(cloth, mix(c0, c1, 0.55), band * 0.85);
  cloth = mix(cloth, c2, 0.5 * smoothstep(0.58, 0.61, uv.y) * (1.0 - smoothstep(0.64, 0.67, uv.y)));
  cloth = inked(cloth, duv);
  vec3 pegCol = inked(mix(c2, c1, 0.2), pegD * 0.55);
  vec3 col = mix(cloth, pegCol, pegC);
  return vec4(col, max(cover, pegC));
}`,
});
