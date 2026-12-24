import { defineShape } from '../core/index.ts';

/** Shared SDF helpers for the hanging coat: shoulders at y 0.50, hem at hcHem(length). */
const HELPERS = `
float hcRound(vec2 v, vec2 h, float r) {
  vec2 q = abs(v) - h + r;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float hcSeg(vec2 v, vec2 a, vec2 b) {
  vec2 e = b - a;
  return length(v - a - e * clamp(dot(v - a, e) / max(dot(e, e), 1e-6), 0.0, 1.0));
}
float hcSegW(vec2 v, vec2 a, vec2 b, float wa, float wb) {
  vec2 e = b - a;
  float h = clamp(dot(v - a, e) / max(dot(e, e), 1e-6), 0.0, 1.0);
  return length(v - a - e * h) - mix(wa, wb, h);
}
float hcHem(float len) { return -0.12 - 0.50 * len; }
vec2 hcRot(vec2 uv, vec2 pivot, float angle) {
  vec2 q = uv - pivot;
  float c = cos(angle), s = sin(angle);
  return vec2(q.x * c + q.y * s, -q.x * s + q.y * c) + pivot;
}
vec2 hcLocal(vec2 uv, float top, float angle, float bow, float flutter, float phase) {
  vec2 v = hcRot(uv, vec2(0.0, top), angle);
  float f = clamp((top - v.y) / 1.12, 0.0, 1.0);
  v.x -= flutter * 0.050 * f * f * sin(phase + v.y * 8.0) + bow * 0.14 * sin(3.14159265 * f);
  return v;
}
float hcBody(vec2 p, float spread, float len) {
  float hem = hcHem(len);
  float t = clamp((0.50 - p.y) / max(0.50 - hem, 0.001), 0.0, 1.0);
  float hw = spread * (0.272 + 0.105 * pow(t, 0.88) + 0.012 * sin(3.14159265 * t));
  float cy = 0.5 * (0.50 + hem);
  float hh = 0.5 * (0.50 - hem);
  float k = hw / 0.34;
  vec2 q = vec2(p.x / max(k, 0.001), p.y - cy);
  return hcRound(q, vec2(0.34, hh), 0.055) * k;
}
`;

export const coatBody = defineShape({
  name: 'hanging-coat-body',
  about: 'The body of a long coat hanging from its shoulders, as a back lining or a tailored front panel with lapels, pockets and a hem band.',
  params: { part: 1, swing: 0, bow: 0, flutter: 0.4, phase: 0, spread: 1, len: 1 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float hem = hcHem(p_len);
  vec2 v = hcLocal(uv, 0.50, p_swing, p_bow, p_flutter, p_phase);
  float f = clamp((0.50 - v.y) / max(0.50 - hem, 0.001), 0.0, 1.0);
  v.y += p_flutter * 0.020 * f * f * sin(p_phase + v.x * 15.0);
  float d = hcBody(v, p_spread, p_len);
  float t = clamp((0.50 - v.y) / max(0.50 - hem, 0.001), 0.0, 1.0);
  float hw = p_spread * (0.272 + 0.105 * pow(t, 0.88) + 0.012 * sin(3.14159265 * t));
  float inside = fillw(d, 0.10);
  vec3 col = c0;
  if (p_part > 0.5) {
    float fold = 0.5 + 0.5 * sin(v.x * 17.0 + 2.1 * sin(v.y * 4.6 + p_phase) + 2.0 * p_phase);
    col = mix(c0, c1, 0.14 + 0.20 * t + 0.16 * fold + 0.20 * smoothstep(0.0, 0.11, abs(v.x) - hw + 0.11));
    float seam = abs(v.x - 0.026 * sin(v.y * 5.0 + p_phase) * t);
    col = mix(col, c1, 0.58 * fillw(seam - 0.007, 0.06));
    float lapL = hcSegW(v, vec2(-0.165, 0.46), vec2(-0.028, 0.055), 0.042, 0.012);
    float lapR = hcSegW(v, vec2(0.165, 0.46), vec2(0.028, 0.055), 0.042, 0.012);
    float lap = min(lapL, lapR);
    col = mix(col, c2, 0.92 * fillw(lap, 0.065) * inside);
    col = mix(col, c1, 0.50 * fillw(abs(lap) - 0.013, 0.045) * inside);
    float sy = -0.04 - 0.16 * (p_len - 1.0);
    float pockL = hcSeg(v, vec2(-0.30, sy - 0.02), vec2(-0.14, sy)) - 0.013;
    float pockR = hcSeg(v, vec2(0.14, sy), vec2(0.30, sy - 0.02)) - 0.013;
    col = mix(col, c2, 0.86 * fillw(min(pockL, pockR), 0.05) * inside);
    float band = fillw(abs(v.y - (hem + 0.050)) - 0.034, 0.055) * inside;
    col = mix(col, c2, 0.84 * band);
    col = mix(col, c1, 0.45 * fillw(abs(abs(v.y - (hem + 0.050)) - 0.034) - 0.008, 0.04) * inside);
  } else {
    float fold = 0.5 + 0.5 * sin(v.x * 14.0 + 1.7 * sin(v.y * 4.0 + p_phase) + p_phase);
    col = mix(c0, c1, 0.16 + 0.14 * fold + 0.22 * t);
    col = mix(col, c1, 0.34 * smoothstep(0.0, 0.10, abs(v.x) - hw + 0.10));
  }
  return vec4(inked(col, d * 1.25), fillw(d, 0.11));
}`,
});

export const coatSleeve = defineShape({
  name: 'hanging-coat-sleeve',
  about: 'One loose coat sleeve hanging from the shoulder and curving out to a banded cuff.',
  params: { side: 1, swing: 0, bow: 0, flutter: 0.4, phase: 0, out: 0.3, slen: 1 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float cuffY = 0.42 - 0.62 * p_slen;
  vec2 r = hcRot(uv, vec2(0.255 * p_side, 0.435), p_swing);
  vec2 v = vec2(r.x * p_side, r.y);
  float f = clamp((0.435 - v.y) / max(0.435 - cuffY, 0.01), 0.0, 1.0);
  v.x -= p_flutter * 0.048 * f * f * sin(p_phase + v.y * 9.0) + p_bow * 0.10 * sin(3.14159265 * f);
  float shX = 0.255, shY = 0.435;
  float elX = 0.340 + 0.045 * p_out, elY = mix(shY, cuffY, 0.48);
  float cuX = 0.400 + 0.090 * p_out, cuY = cuffY;
  float cuffW = 0.098;
  float d = min(hcSegW(v, vec2(shX, shY), vec2(elX, elY), 0.102, 0.088), hcSegW(v, vec2(elX, elY), vec2(cuX, cuY), 0.088, cuffW));
  d = min(d, length(v - vec2(cuX, cuY)) - cuffW);
  d = min(d, length(v - vec2(shX, shY)) - 0.102);
  float along = clamp((v.y - cuffY) / max(0.42 - cuffY, 0.001), 0.0, 1.0);
  vec3 col = mix(c0, c1, 0.22 + 0.26 * (1.0 - along) + 0.10 * sin(v.y * 16.0 + p_phase + v.x * 5.0));
  col = mix(col, c1, 0.30 * smoothstep(0.0, 0.10, -v.x + (shX + 0.07)) * smoothstep(shY - 0.22, shY, v.y));
  float band = fillw(abs(v.y - (cuY + 0.062)) - 0.045, 0.055) * fillw(d, 0.10);
  col = mix(col, c2, 0.88 * band);
  col = mix(col, c1, 0.45 * fillw(abs(abs(v.y - (cuY + 0.062)) - 0.045) - 0.010, 0.04) * fillw(d, 0.10));
  return vec4(inked(col, d * 1.25), fillw(d, 0.09));
}`,
});

export const coatCollar = defineShape({
  name: 'hanging-coat-collar',
  about: 'The turned collar and lapels around a coat hook, with the hanging loop and front buttons.',
  params: { swing: 0, flutter: 0.2, phase: 0, len: 1 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float hem = hcHem(p_len);
  vec2 v = hcLocal(uv, 0.47, p_swing, 0.0, p_flutter * 0.25, p_phase);
  float cL = hcSegW(v, vec2(-0.248, 0.455), vec2(-0.030, 0.075), 0.046, 0.030);
  float cR = hcSegW(v, vec2(0.248, 0.455), vec2(0.030, 0.075), 0.046, 0.030);
  float d = min(cL, cR);
  float topBand = hcRound(vec2(v.x, v.y - 0.468), vec2(0.245, 0.056), 0.052);
  d = min(d, topBand);
  vec3 col = mix(c0, c2, 0.20 + 0.28 * smoothstep(0.48, 0.08, v.y));
  float edge = fillw(abs(d) - 0.012, 0.05);
  col = mix(col, c2, 0.50 * edge);
  float loopD = abs(length(v - vec2(0.0, 0.512)) - 0.036) - 0.012;
  d = min(d, loopD);
  col = mix(col, c1, 0.92 * fillw(loopD, 0.05));
  float by0 = 0.015 - 0.15 * (p_len - 1.0);
  float bw = 0.026;
  float btn = length(v - vec2(0.055, by0)) - bw;
  btn = min(btn, length(v - vec2(0.055, by0 - 0.155)) - bw);
  btn = min(btn, length(v - vec2(0.055, by0 - 0.310)) - bw);
  btn = min(btn, length(v - vec2(0.055, by0 - 0.465)) - bw);
  btn = max(btn, (hem + 0.10) - v.y);
  d = min(d, btn);
  col = mix(col, c1, 0.96 * fillw(btn, 0.05));
  col = mix(col, c2, 0.50 * fillw(abs(btn) - 0.006, 0.04));
  return vec4(inked(col, d * 1.25), fillw(d, 0.085));
}`,
});

export const coatShadow = defineShape({
  name: 'hanging-coat-shadow',
  about: 'The soft silhouette of the hanging coat and its sleeves thrown onto the wall behind it.',
  params: { swing: 0, bow: 0, flutter: 0, phase: 0, spread: 1, len: 1, blur: 0.08, strength: 0.7 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float hem = hcHem(p_len);
  vec2 v = hcLocal(uv, 0.50, p_swing, p_bow, p_flutter, p_phase);
  float f = clamp((0.50 - v.y) / max(0.50 - hem, 0.001), 0.0, 1.0);
  v.y += p_flutter * 0.016 * f * f * sin(p_phase + v.x * 13.0);
  float d = hcBody(v, p_spread * 1.09, p_len);
  float sL = hcSegW(v, vec2(-0.26, 0.42), vec2(-0.43, -0.22), 0.105, 0.096);
  float sR = hcSegW(v, vec2(0.26, 0.42), vec2(0.43, -0.22), 0.105, 0.096);
  d = min(d, min(sL, sR));
  vec3 col = mix(c1 * 0.30, c0 * 0.55, 0.30 + 0.60 * p_strength);
  float a;
  if (EDGE < 0.2) {
    a = fillw(d, 0.15);
  } else {
    a = (1.0 - smoothstep(-p_blur, p_blur, d)) * (0.45 + 0.55 * p_strength);
  }
  return vec4(col, a);
}`,
});

export const hookFace = defineShape({
  name: 'hanging-coat-hook-face',
  about: 'A turned round wall plate with the knob of a coat peg in front, its flat fallback.',
  params: { rim: 0.12 },
  glsl: `
vec4 shape(vec2 uv) {
  float r = length(uv);
  float plate = r - 0.62;
  float ring = abs(r - 0.50) - 0.055;
  float knob = r - 0.30;
  float glint = length(uv - vec2(-0.14, 0.16)) - 0.10;
  vec3 col = mix(c1, c0, 0.25 + 0.45 * smoothstep(0.32, 0.62, r));
  col = mix(col, c0, 0.55 * fillw(ring, 0.10));
  col = mix(col, c1, 0.85 * fillw(knob, 0.08));
  col = mix(col, c2, 0.80 * fillw(glint, 0.05) * fillw(knob - 0.02, 0.08));
  float d = min(plate, ring * 0.3);
  return vec4(inked(col, min(plate, knob * 0.6)), fillw(plate, 0.18));
}`,
});
