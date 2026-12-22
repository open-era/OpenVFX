import { defineShape } from '../core/define.ts';

/**
 * A small perched bird asleep with its head tucked into the shoulder feathers, and (mode 1) the
 * same contour projected onto the ground as its cast shadow. Both modes share one contour so the
 * shadow always matches the pose, breath, tuck and tail of the bird above it.
 */
export const tuckedBird = defineShape({
  name: 'sleeping-bird',
  about: 'A plump sleeping bird with a tucked head, folded wing and trailing tail, plus its long cast shadow on the floor.',
  params: {
    mode: 0, breath: 1, tuck: 0.72, tail: 1, wing: 0.5, tone: 1, rim: 1, R: 0.62,
    B: 0.5, A: 0.36, half: 1.02, by: 0.72, bw: 0.05, bow: 0.14, fringe: 0.05,
  },
  glsl: `vec2 turnBird(vec2 v, float a) {
  float c = cos(a), s = sin(a);
  return vec2(c * v.x + s * v.y, -s * v.x + c * v.y);
}
float ovalBird(vec2 p, vec2 c, vec2 r) {
  return (length((p - c) / r) - 1.0) * min(r.x, r.y);
}
float limbBird(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 v = b - a;
  float t = clamp(dot(p - a, v) / max(dot(v, v), 1e-5), 0.0, 1.0);
  return length(p - a - v * t) - mix(ra, rb, t);
}
float joinBird(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
// Contour in silhouette units: facing left, toes at q.y = -0.62, crown near +0.5.
float birdSDF(vec2 q, out float dWing, out float dHead, out float dTail, out float dBeak, out float dLeg, out vec2 hc, out float dBody) {
  float b = p_breath;
  float tk = p_tuck;
  float tl = p_tail;
  float wg = p_wing;
  vec2 bc = vec2(0.0, -0.04 + 0.018 * b);
  float body = ovalBird(turnBird(q - bc, 0.16), vec2(0.0), vec2(0.325 + 0.045 * b, 0.420 + 0.060 * b));
  float chest = ovalBird(turnBird(q - vec2(-0.110, -0.095 + 0.012 * b), 0.22), vec2(0.0), vec2(0.240 + 0.040 * b, 0.290 + 0.045 * b));
  dBody = joinBird(body, chest, 0.09);
  hc = vec2(-0.300 + 0.02 * tk, 0.255 - 0.135 * tk + 0.02 * b);
  float hr = 0.190 - 0.012 * tk;
  float neck = limbBird(q, vec2(-0.085, 0.065), hc, 0.170, hr * 0.90);
  dHead = joinBird(ovalBird(q - hc, vec2(0.0), vec2(hr)), neck, 0.050);
  vec2 bb = hc + vec2(-0.115, -0.055);
  vec2 btFull = hc + vec2(-0.170, -0.190);
  vec2 bt = bb + (btFull - bb) * (1.0 - 0.50 * tk);
  dBeak = limbBird(q, bb, bt, 0.052, 0.012);
  vec2 wc = vec2(0.072 + 0.012 * wg, -0.035 + 0.012 * wg);
  float wingOval = ovalBird(turnBird(q - wc, 0.40), vec2(0.0), vec2(0.205 + 0.014 * wg, 0.300 - 0.020 * wg));
  vec2 wt = wc + vec2(0.235 + 0.015 * wg, -0.365);
  float wingTip = limbBird(q, wc + vec2(0.110, -0.160), wt, 0.068, 0.018);
  dWing = joinBird(wingOval, wingTip, 0.035);
  vec2 tb = vec2(0.235, -0.185);
  vec2 tt = vec2(0.545 + 0.015 * tl, -0.455 + 0.090 * tl);
  float tail1 = limbBird(q, tb, tt, 0.086, 0.056);
  float tail2 = limbBird(q, tb + vec2(0.020, 0.050), tt + vec2(0.040, 0.070), 0.068, 0.040);
  dTail = min(tail1, tail2);
  float leg1 = limbBird(q, vec2(-0.075, -0.375), vec2(-0.085, -0.592), 0.030, 0.020);
  float toe1 = limbBird(q, vec2(-0.085, -0.594), vec2(-0.168, -0.618), 0.020, 0.013);
  float toe1b = limbBird(q, vec2(-0.085, -0.594), vec2(-0.008, -0.612), 0.020, 0.013);
  float leg2 = limbBird(q, vec2(0.085, -0.365), vec2(0.075, -0.590), 0.028, 0.019);
  float toe2 = limbBird(q, vec2(0.075, -0.592), vec2(-0.008, -0.616), 0.019, 0.013);
  float toe2b = limbBird(q, vec2(0.075, -0.592), vec2(0.158, -0.610), 0.019, 0.013);
  dLeg = min(min(leg1, leg2), min(min(toe1, toe1b), min(toe2, toe2b)));
  float u = joinBird(dBody, dHead, 0.035);
  u = joinBird(u, dWing, 0.03);
  u = joinBird(u, dTail, 0.03);
  u = joinBird(u, dBeak, 0.018);
  return min(u, dLeg);
}
vec4 shape(vec2 uv) {
  if (p_mode < 0.5) {
    vec2 q = uv;
    float dW, dH, dT, dB, dL, dBd; vec2 hc;
    float d = birdSDF(q, dW, dH, dT, dB, dL, hc, dBd);
    float inWing = fillw(dW, 0.16);
    float inHead = fillw(dH, 0.16);
    float inTail = fillw(dT, 0.12);
    float inBeak = fillw(dB, 0.055);
    float inLeg = fillw(dL, 0.05);
    vec2 sunDir = normalize(vec2(-0.62, 0.78));
    float sun = dot(normalize(q - vec2(0.02, -0.02)), sunDir);
    // Warm light from the upper left over a deeper underside.
    vec3 col = mix(c1 * 0.82, c0, smoothstep(-0.80, 0.85, sun));
    col = mix(col, mix(c0, c2, 0.55), smoothstep(0.05, 0.90, sun) * 0.85);
    // Folded wing sits a tone deeper with two feather seams.
    col = mix(col, mix(c1, c0, 0.18) * 0.78, inWing * 0.80);
    vec2 wc = vec2(0.072 + 0.012 * p_wing, -0.035 + 0.012 * p_wing);
    vec2 wq = turnBird(q - wc, 0.40);
    float seam1 = ovalBird(wq - vec2(0.062, 0.035), vec2(0.0), vec2(0.150, 0.235));
    float seam2 = ovalBird(wq - vec2(-0.010, -0.010), vec2(0.0), vec2(0.085, 0.200));
    float seams = max(stroke(seam1, 0.006), stroke(seam2, 0.006));
    col = mix(col, mix(c1, c0, 0.15) * 0.55, seams * inWing * 0.85);
    // Tail fan with its centre quill.
    vec2 tb = vec2(0.235, -0.185);
    vec2 tt = vec2(0.545 + 0.015 * p_tail, -0.455 + 0.090 * p_tail);
    float tline = limbBird(q, tb + vec2(0.030, -0.020), tt + vec2(0.025, -0.015), 0.0, 0.0);
    col = mix(col, mix(c1, c0, 0.28) * 0.86, inTail * 0.62);
    col = mix(col, mix(c1, c0, 0.12) * 0.50, stroke(tline, 0.006) * inTail * 0.80);
    // Head, tucked beak and gripping feet.
    col = mix(col, mix(c0, c2, 0.50), inHead * 0.48);
    col = mix(col, mix(c0, c1, 0.35) * 0.52, inBeak);
    col = mix(col, mix(c1, c0, 0.18) * 0.55, inLeg);
    // Closed eye: a calm downward lid seam.
    vec2 ec = hc + vec2(-0.062, 0.028);
    float lid = stroke(length(q - ec - vec2(0.0, 0.082)) - 0.092, 0.0095);
    float lidOn = lid * fillw(abs(q.x - ec.x) - 0.050, 0.04);
    col = mix(col, mix(c1, c0, 0.10) * 0.22, lidOn * 0.95);
    // Sunlit rim along the crown and back.
    float rimBand = smoothstep(0.28, 0.92, sun) * smoothstep(-0.095, -0.040, d) * step(d, 0.0) * p_rim;
    col = mix(col, mix(c2, c0, 0.08) * 1.08, rimBand * 0.90);
    col *= p_tone;
    return vec4(inked(col, d), fillw(d, 0.55));
  }
  // Mode 1: the cast shadow on the floor, projected from the same contour.
  // Quad centre sits at floor (0.31, -0.67) with half-size (1.34, 0.78); SIZE is the scaled half-size.
  vec2 f = uv * SIZE + SIZE * vec2(0.231343, -0.858974);
  float A = max(p_A, 0.06);
  float wy = -f.y / A;
  float wx = f.x + p_B * f.y / A;
  float cy = p_by + p_bw + 0.62 * p_R;
  vec2 q = vec2(wx, wy - cy) / max(p_R, 0.05);
  float dW, dH, dT, dB, dL, dBd; vec2 hc;
  float db = birdSDF(q, dW, dH, dT, dB, dL, hc, dBd) * p_R;
  // The branch's own shadow: a tapering band shifted by the same light.
  float xb = f.x - p_B * p_by;
  float tc = clamp(xb / max(p_half, 0.05), -1.0, 1.0);
  float ss = 0.5 + 0.5 * tc;
  float tp = 0.35 + 0.65 * pow(max(sin(3.141593 * ss), 0.0), 0.6);
  float wline = -A * p_by - p_bow * tc;
  float dw = f.y - wline;
  vec2 bd = vec2(abs(dw) - p_bw * tp, abs(xb) - p_half);
  float dbr = length(max(bd, 0.0)) + min(max(bd.x, bd.y), 0.0) - 0.03;
  float onPerch = step(0.006, p_half);
  float d = mix(db, min(db, dbr), onPerch);
  float Sx = max(0.5 * (SIZE.x + SIZE.y), 0.01);
  float suv = d / Sx;
  float cov = fillw(suv, clamp(0.25 + p_fringe * 8.0, 0.25, 1.1));
  float pen = halo(max(d, 0.0), max(p_fringe * 2.2, 0.02)) * step(0.2, EDGE) * 0.60;
  float a = max(cov, pen);
  float edgeMix = smoothstep(-0.14, 0.0, d);
  vec3 col = mix(c0, c1, 0.22 + 0.58 * edgeMix);
  col *= mix(0.80, 1.0, smoothstep(-0.02, 0.05, d));
  col = mix(col, c2, 0.34 * smoothstep(-0.02, 0.10, d));
  float isBranch = smoothstep(0.0, 0.05, db - dbr) * onPerch;
  col = mix(col, mix(c2, c1, 0.25) * 0.92, 0.80 * isBranch);
  col *= p_tone;
  return vec4(col, a);
}`,
});
