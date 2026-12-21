import { defineShape } from '../core/define.ts';

/** A crow seen from below in flight, with splayed primaries and a wedge tail, folding into a perched profile. */
export const crow = defineShape({
  name: 'crow',
  about: 'A crow with broad flapping wings, splayed wingtip feathers and a wedge tail that folds to a perched bird.',
  params: { beat: 0, bank: 0, fold: 0, fan: 0.35, head: 0, face: 1 },
  glsl: `float plume(vec2 v, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b - a;
  float h = clamp(dot(v - a, ab) / max(dot(ab, ab), 0.0001), 0.0, 1.0);
  return length(v - a - h * ab) - mix(ra, rb, h);
}
vec2 turnv(vec2 d, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * d.x - s * d.y, s * d.x + c * d.y);
}
vec2 shoulder(float s) { return vec2(s * 0.075, 0.085); }
vec2 wristOf(float s, vec2 d) { return shoulder(s) + d * 0.31; }
float wingArm(vec2 v, float s, vec2 d) {
  return plume(v, shoulder(s), wristOf(s, d), 0.14, 0.105);
}
float wingSheet(vec2 v, float s, vec2 d) {
  vec2 w = wristOf(s, d);
  return plume(v, w, w + d * 0.20, 0.105, 0.07);
}
float wingFingers(vec2 v, float s, vec2 d) {
  vec2 w = wristOf(s, d);
  float dd = 10.0;
  for (int k = 0; k < 6; k++) {
    float f = float(k);
    float off = -0.48 + f * 0.172;
    vec2 dir = turnv(d, off);
    float len = 0.34 + 0.13 * sin(clamp((f + 0.4) / 5.8, 0.0, 1.0) * 3.14159);
    dd = min(dd, plume(v, w - d * 0.03 + dir * 0.04, w + dir * len, 0.062, 0.022));
  }
  return dd;
}
float foldedInner(vec2 v, float s) {
  return plume(v, vec2(s * 0.095, 0.105), vec2(s * 0.062, -0.215), 0.105, 0.048);
}
float foldedTips(vec2 v, float s) {
  vec2 b = vec2(s * 0.062, -0.215);
  float dd = plume(v, b, vec2(s * 0.032, -0.385), 0.042, 0.012);
  dd = min(dd, plume(v, b + vec2(0.0, 0.065), vec2(s * 0.066, -0.335), 0.032, 0.010));
  return dd;
}
vec4 shape(vec2 uv) {
  vec2 v = vec2(uv.x * p_face, uv.y);
  float f = clamp(p_fold, 0.0, 1.0);
  float sw = 0.62 * clamp(p_beat, -1.5, 1.5) + 0.34 * clamp(p_bank, -1.5, 1.5);
  vec2 dR = turnv(vec2(1.0, 0.0), sw);
  vec2 dL = turnv(vec2(-1.0, 0.0), sw);

  // Body, head and beak: a top-down bird turning to an upright profile as it folds.
  float body = (length((v - vec2(0.0, -0.02)) / vec2(mix(0.128, 0.15, f), 0.228)) - 1.0) * 0.125;
  vec2 headC = mix(vec2(0.0, 0.285), vec2(0.040, 0.285), f) + vec2(0.028, 0.038) * p_head;
  float head = length(v - headC) - mix(0.094, 0.099, f);
  head = min(head, plume(v, vec2(0.0, 0.15), headC, 0.092, 0.080));
  vec2 b0 = mix(vec2(0.0, 0.342), vec2(0.105, 0.285), f) + vec2(0.028, 0.038) * p_head;
  vec2 b1 = mix(vec2(0.0, 0.478), vec2(0.278, 0.262), f) + vec2(0.028, 0.038) * p_head;
  float beak = plume(v, b0, b1, mix(0.054, 0.062, f), 0.012);
  float eye = length(v - (headC + vec2(0.043, 0.020))) - 0.021;

  // Tail: a wedge fan that trails behind in flight and points down-back when perched.
  float ta = -1.5708 - 0.30 * f;
  float tail = 10.0;
  for (int k = 0; k < 5; k++) {
    float q = float(k) - 2.0;
    float a = ta + q * (0.065 + 0.115 * p_fan);
    float len = 0.30 - 0.032 * abs(q);
    vec2 dir = vec2(cos(a), sin(a));
    vec2 base = vec2(0.0, -0.19);
    tail = min(tail, plume(v, base, base + dir * len, 0.064, 0.024));
  }

  // Wings: spread flight feather groups blended into a slim folded wing.
  float flyArm = min(wingArm(v, 1.0, dR), wingArm(v, -1.0, dL));
  float flySheet = min(wingSheet(v, 1.0, dR), wingSheet(v, -1.0, dL));
  float flyFingers = min(wingFingers(v, 1.0, dR), wingFingers(v, -1.0, dL));
  float fly = min(flyArm, min(flySheet, flyFingers));
  float foldIn = min(foldedInner(v, 1.0), foldedInner(v, -1.0));
  float foldTip = min(foldedTips(v, 1.0), foldedTips(v, -1.0));
  float wing = mix(fly, min(foldIn, foldTip), f);

  // Legs and toes show only when the bird is perched.
  float legVis = smoothstep(0.60, 0.92, f);
  float lw = max(0.027, 0.5 * PIXEL);
  float legs = 10.0;
  for (int k = 0; k < 2; k++) {
    float s = float(k) * 2.0 - 1.0;
    vec2 hip = vec2(s * 0.035, -0.215);
    vec2 foot = vec2(s * 0.062, -0.405);
    legs = min(legs, plume(v, hip, foot, lw, lw * 0.85));
    legs = min(legs, plume(v, foot, foot + vec2(s * 0.072, -0.016), lw * 0.8, lw * 0.55));
    legs = min(legs, plume(v, foot, foot + vec2(-s * 0.034, -0.015), lw * 0.7, lw * 0.5));
  }
  legs += (1.0 - legVis) * 0.6;

  float d = min(min(body, head), min(beak, wing));
  d = min(d, min(tail, legs));

  vec3 col = c0;
  float mMem = mix(fillw(flySheet, 0.35), fillw(foldIn, 0.3), f);
  col = mix(col, c1, mMem);
  col = mix(col, c1, fillw(tail, 0.28));
  float mFin = mix(fillw(flyFingers, 0.35), fillw(foldTip, 0.24), f);
  col = mix(col, c2, mFin);
  col = mix(col, c2, fillw(beak, 0.11));
  col = mix(col, c1, fillw(eye, 0.05));
  return vec4(inked(col, d * 2.0), fillw(d, 0.22));
}`,
});
