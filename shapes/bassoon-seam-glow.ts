import { defineShape } from '../core/define.ts';

export const bassoonSeams = defineShape({
  name: 'bassoon-seams',
  about: 'Glowing seam bands that wrap the folded wooden joints of a bassoon, with key rods and a lit reed bead.',
  params: { thick: 0.042, halo: 0.16, trace: 1, pulse: 0.35, flare: 1, soft: 1, wob: 0 },
  glsl: `vec4 overP(vec4 acc, vec4 e) {
  return vec4(e.rgb + acc.rgb * (1.0 - e.a), e.a + acc.a * (1.0 - e.a));
}
float ign(float ord, float lf) {
  return smoothstep(ord, ord + 0.085, lf);
}
// One glowing seam band at signed distance d from its centreline: a dark groove, a lit core band and its halo.
vec4 seamLight(float d, float s, float cool, float phase) {
  float ad = abs(d);
  float flash = s * (1.0 - s) * 4.0;
  float pxL = PIXEL * 2.10;
  float breathe = 1.0 - p_pulse * 0.36 * (0.5 + 0.5 * sin(T * 6.2 + phase + p_wob * 6.283));
  float lit = clamp(s * (1.0 - cool) * breathe, 0.0, 1.0);
  float hot = clamp(s * (0.62 + 0.34 * p_flare) + flash * (0.48 * p_flare), 0.0, 1.0) * (1.0 - cool);
  float wCore = max(p_thick, pxL * 0.85) * (1.0 - cool) * (0.70 + 0.30 * lit + 0.5 * flash * p_flare);
  float wOut = (max(p_thick * 1.7, pxL * 1.3) + p_halo * 0.30) * (1.0 - cool);
  float wG = max(p_thick * 0.40, pxL * 0.5) * (1.0 - cool) * (1.0 - smoothstep(0.03, 0.28, s));
  float g = wG > 0.0006 ? stroke(ad, wG) : 0.0;
  vec4 acc = vec4(c2 * 0.72 * g, g);
  vec3 cc = mix(c0, c1, hot);
  if (p_soft > 0.5) {
    float gh = halo(ad, max(p_halo, 0.02));
    float oa = clamp(gh * (0.45 + 0.9 * lit + 0.5 * flash) * (1.0 - cool), 0.0, 1.0);
    vec3 oc = mix(c2, c0, clamp(0.25 + 0.60 * lit, 0.0, 1.0));
    acc = overP(acc, vec4(oc * oa, oa));
    float ca = (wCore > 0.0006 ? stroke(ad, wCore) : 0.0) * clamp(0.10 + 1.25 * lit + flash, 0.0, 1.0) * (1.0 - cool);
    acc = overP(acc, vec4(cc * ca, ca));
  } else {
    float on = step(0.012, s);
    float oa = on * (wOut > 0.0006 ? stroke(ad, wOut) : 0.0);
    vec3 oc = mix(c2 * 0.85, c0, clamp(0.40 + 0.45 * lit, 0.0, 1.0));
    acc = overP(acc, vec4(oc * oa, oa));
    float ca = on * (wCore > 0.0006 ? stroke(ad, wCore) : 0.0);
    acc = overP(acc, vec4(cc * ca, ca));
  }
  return acc;
}
// A horizontal seam ring around an upright leg, seen a little from above as an ellipse; the back arc is hidden.
vec4 ringAt(vec2 q, vec2 c, vec2 rad, float ord, float lower, float lf, float cool, float phase) {
  vec2 e = (q - c) / rad;
  float rho = length(e);
  float d = (rho - 1.0) * rho / max(length(e / rad), 1e-4);
  float m = lower < 0.5 ? 1.0 : (p_soft > 0.5 ? 1.0 - smoothstep(-0.03, 0.03, q.y - c.y) : step(q.y, c.y + 0.006));
  return seamLight(d, ign(ord, lf), cool, phase) * m;
}
vec4 shape(vec2 uv) {
  float lf = clamp((U - (0.05 + 0.02 * sin(p_wob * 3.1))) / (0.56 / max(p_trace, 0.1)), 0.0, 1.0);
  float cool = smoothstep(0.80, 0.97, U);
  if (cool >= 0.999) return vec4(0.0);
  vec2 q = vec2(uv.x * 1.3, uv.y * 2.10 + 1.68);
  vec4 acc = vec4(0.0);
  float pxL = PIXEL * 2.10;
  float vis = p_soft > 0.5 ? 1.0 - cool : step(cool, 0.35);
  // Key rods and pads along the front of the two legs.
  float rodW = max(0.015, pxL * 0.6);
  float dW = length(vec2(q.x + 0.31, max(abs(q.y - 1.65) - 0.70, 0.0))) - rodW;
  float dL = length(vec2(q.x - 0.31, max(abs(q.y - 1.35) - 0.55, 0.0))) - rodW;
  float kRod = clamp((dW < 0.0 ? fillw(dW, 0.04) : 0.0) + (dL < 0.0 ? fillw(dL, 0.04) : 0.0), 0.0, 1.0) * vis;
  acc = overP(acc, vec4(c0 * 0.62 * kRod, kRod));
  float padR = max(0.042, pxL * 0.75);
  float dP = min(min(length(q - vec2(-0.31, 1.18)), length(q - vec2(-0.31, 1.62))),
                 min(length(q - vec2(0.31, 1.05)), length(q - vec2(0.31, 1.55)))) - padR;
  float kPad = (dP < 0.0 ? fillw(dP, 0.05) : 0.0) * vis;
  acc = overP(acc, vec4(mix(c0, c1, 0.55) * kPad, kPad));
  // Reed bead, then the seams in lighting order: down the wing leg, across the boot, up the long leg, round the bell rim.
  acc = overP(acc, seamLight(length(q - vec2(0.11, 3.15)), ign(0.0, lf), cool, 0.2));
  acc = overP(acc, ringAt(q, vec2(-0.36, 2.82), vec2(0.166, 0.083), 0.08, 1.0, lf, cool, 0.9));
  acc = overP(acc, ringAt(q, vec2(-0.36, 2.19), vec2(0.166, 0.083), 0.19, 1.0, lf, cool, 1.8));
  acc = overP(acc, ringAt(q, vec2(-0.36, 1.56), vec2(0.166, 0.083), 0.30, 1.0, lf, cool, 2.7));
  acc = overP(acc, ringAt(q, vec2(-0.36, 0.93), vec2(0.166, 0.083), 0.41, 1.0, lf, cool, 3.6));
  vec2 bq = q - vec2(0.0, 0.34);
  float dB = length(vec2(bq.x, max(abs(bq.y) - 0.22, 0.0)));
  acc = overP(acc, seamLight(dB, ign(0.52, lf), cool, 4.5));
  acc = overP(acc, ringAt(q, vec2(0.36, 0.93), vec2(0.166, 0.083), 0.63, 1.0, lf, cool, 5.4));
  acc = overP(acc, ringAt(q, vec2(0.36, 1.56), vec2(0.166, 0.083), 0.74, 1.0, lf, cool, 6.3));
  acc = overP(acc, ringAt(q, vec2(0.36, 2.30), vec2(0.198, 0.099), 0.85, 1.0, lf, cool, 7.2));
  acc = overP(acc, ringAt(q, vec2(0.36, 3.05), vec2(0.387, 0.1935), 0.95, 0.0, lf, cool, 8.1));
  return vec4(acc.a > 0.001 ? acc.rgb / acc.a : vec3(0.0), acc.a);
}`,
});
