// Paper dragon balloon shapes: a long pleated paper body, a horned paper head with a fanned fin and whiskers that
// swell from a small folded bundle on the tether knot, a glossy eye and highlight layer, and the tether itself.
// All three share one parameter set and one inflation transform about the knot so the parts stay aligned.
import { defineShape } from '../core/define.ts';

const PARAMS = {
  /** Balloon swell scale about the knot: under 1 is a folded bundle, 1 is fully inflated. */
  inflate: 1,
  /** Paper pleats along the body. */
  segments: 7,
  /** Body thickness multiplier. */
  girth: 1,
  /** Body length multiplier. */
  length: 1,
  /** Depth of the S-wave along the body centreline. */
  wave: 1,
  /** Head scale multiplier. */
  head: 1,
  /** Whole-dragon rock about the knot in radians. */
  rock: 0,
  /** Sway amplitude of the whiskers, tail and tether. */
  sway: 0,
  /** Sway phase in radians. */
  phase: 0,
  /** Tether drop as a share of its full length (0.55 to 1). */
  string: 0.9,
};

const ABOUT = 'A paper-cut dragon balloon with a pleated body, horned head, whiskers and a fanned tail, swelling from its knot.';

const COMMON = `
const vec2 DRAGON_KNOT = vec2(0.10, 0.10);
const vec2 DRAGON_HEAD = vec2(-0.46, 0.28);

float sdSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float sdEllipse(vec2 p, vec2 r) {
  return (length(p / r) - 1.0) * min(r.x, r.y);
}

float sdRotEllipse(vec2 p, vec2 c, vec2 r, float ang) {
  vec2 d = p - c;
  float s = sin(ang);
  float co = cos(ang);
  d = vec2(co * d.x + s * d.y, -s * d.x + co * d.y);
  return sdEllipse(d, r);
}

float sdSpike(vec2 p, vec2 base, vec2 tip, float w) {
  vec2 d = tip - base;
  float L = max(length(d), 1e-4);
  vec2 v = d / L;
  vec2 u = vec2(v.y, -v.x);
  vec2 q = p - base;
  float along = dot(q, v);
  float perp = dot(q, u);
  float side = (abs(perp) - w * (1.0 - along / L)) * L / sqrt(L * L + w * w);
  return max(max(-along, along - L), side);
}

float dragonScale() {
  return max(p_inflate, 0.05);
}

vec2 dragonPoint(vec2 uv) {
  float s = dragonScale();
  vec2 d = uv - DRAGON_KNOT;
  float a = -p_rock;
  float ca = cos(a);
  float sa = sin(a);
  d = vec2(ca * d.x - sa * d.y, sa * d.x + ca * d.y);
  return DRAGON_KNOT + d / s;
}

float bodyCy(float x) {
  return 0.23 + 0.115 * p_wave * sin((x + 0.30) * 5.6);
}

float bodySl(float x) {
  return 0.115 * p_wave * 5.6 * cos((x + 0.30) * 5.6);
}

float bodyLen() {
  return 1.04 * p_length;
}

float bodyT(float x) {
  return clamp((x + 0.30) / bodyLen(), 0.0, 1.0);
}

float bodySeg(float x) {
  return bodyT(x) * p_segments;
}

float bodyC(float x) {
  return abs(sin(bodySeg(x) * 3.14159265));
}

float bodyR(float x) {
  float t = bodyT(x);
  float base = mix(0.14, 0.17, smoothstep(0.0, 0.28, t));
  float taper = pow(max(0.0, 1.0 - smoothstep(0.52, 1.0, t)), 0.78);
  float pleat = mix(0.80, 1.0, pow(bodyC(x), 0.5));
  return base * taper * pleat * p_girth;
}

float bodyDist(vec2 q) {
  float x = q.x;
  float xs = -0.30;
  float xe = xs + bodyLen();
  float cy = bodyCy(x);
  float sl = bodySl(x);
  float rr = bodyR(x);
  float d = abs(q.y - cy) / sqrt(1.0 + sl * sl) - rr;
  d = max(d, xs - x);
  d = max(d, x - xe);
  return d;
}

float finDist(vec2 q) {
  float xe = -0.30 + bodyLen();
  float bx = xe - 0.04;
  vec2 base = vec2(bx, bodyCy(bx));
  float d = sdSpike(q, base, base + vec2(0.085, 0.17), 0.085);
  d = min(d, sdSpike(q, base, base + vec2(0.092, 0.0), 0.075));
  d = min(d, sdSpike(q, base, base + vec2(0.082, -0.16), 0.075));
  return d;
}

float dorsalSpike(vec2 q, float t, float lean) {
  float L = bodyLen();
  float x = -0.30 + L * t;
  float cy = bodyCy(x);
  float sl = bodySl(x);
  float rr = bodyR(x) * sqrt(1.0 + sl * sl);
  vec2 base = vec2(x, cy + rr * 0.55);
  vec2 tip = vec2(x + lean, cy + rr + 0.13);
  return sdSpike(q, base, tip, 0.042);
}

float crestDist(vec2 q) {
  float d = dorsalSpike(q, 0.16, 0.10);
  d = min(d, dorsalSpike(q, 0.34, 0.11));
  d = min(d, dorsalSpike(q, 0.52, 0.10));
  return d;
}

float headDist(vec2 q) {
  vec2 hp = (q - DRAGON_HEAD) / p_head;
  float d = sdRotEllipse(hp, vec2(0.0, 0.0), vec2(0.185, 0.165), -0.06);
  d = min(d, sdRotEllipse(hp, vec2(-0.15, -0.055), vec2(0.17, 0.098), -0.14));
  d = min(d, sdRotEllipse(hp, vec2(-0.115, -0.145), vec2(0.125, 0.052), -0.08));
  d = min(d, sdRotEllipse(hp, vec2(-0.295, -0.07), vec2(0.05, 0.045), -0.1));
  d = min(d, sdSpike(hp, vec2(-0.09, 0.12), vec2(-0.10, 0.41), 0.042));
  d = min(d, sdSpike(hp, vec2(0.05, 0.12), vec2(0.14, 0.40), 0.040));
  d = min(d, sdSpike(hp, vec2(0.13, 0.00), vec2(0.40, 0.03), 0.055));
  d = min(d, sdSpike(hp, vec2(0.12, 0.075), vec2(0.37, 0.17), 0.050));
  d = min(d, sdSpike(hp, vec2(0.10, 0.14), vec2(0.30, 0.28), 0.045));
  return d * p_head;
}

float whiskerDist(vec2 q) {
  vec2 hp = (q - DRAGON_HEAD) / p_head;
  float w1 = p_sway * 0.018 * sin(p_phase);
  float w2 = p_sway * 0.014 * cos(p_phase * 1.3);
  vec2 a1 = vec2(-0.27, -0.10);
  vec2 b1 = vec2(-0.325 + w1, -0.18 - w2);
  vec2 t1 = vec2(-0.305 + w1 * 1.5, -0.29 - w2 * 0.6);
  float d = sdSeg(hp, a1, b1, 0.012);
  d = min(d, sdSeg(hp, b1, t1, 0.009));
  vec2 a2 = vec2(-0.25, -0.14);
  vec2 b2 = vec2(-0.315 + w2, -0.215 - w1);
  vec2 t2 = vec2(-0.33 + w2 * 1.4, -0.325 - w1 * 0.5);
  d = min(d, sdSeg(hp, a2, b2, 0.011));
  d = min(d, sdSeg(hp, b2, t2, 0.008));
  return d * p_head;
}

float mouthOpenDist(vec2 q) {
  vec2 hp = (q - DRAGON_HEAD) / p_head;
  return sdSpike(hp, vec2(-0.33, -0.105), vec2(-0.14, -0.115), 0.045) * p_head;
}

float mouthLineDist(vec2 q) {
  vec2 hp = (q - DRAGON_HEAD) / p_head;
  float d = sdSeg(hp, vec2(-0.14, -0.115), vec2(-0.03, -0.118), 0.010);
  d = min(d, sdSeg(hp, vec2(-0.16, 0.118), vec2(-0.02, 0.100), 0.009));
  return d * p_head;
}
`;

const BODY_GLSL = `
vec4 shape(vec2 uv) {
  float s = dragonScale();
  vec2 q = dragonPoint(uv);
  float dB = bodyDist(q);
  float dF = finDist(q);
  float dC = crestDist(q);
  float dH = headDist(q);
  float dAcc = min(dC, dF);
  float dMain = min(min(dB, dAcc), dH);
  vec2 hp = (q - DRAGON_HEAD) / p_head;

  // Pleated paper body: alternating panels, a shaded underside and dark grooves at every pleat.
  float cy = bodyCy(q.x);
  float sl = bodySl(q.x);
  float rr = bodyR(q.x);
  float c = bodyC(q.x);
  float pan = mod(floor(bodySeg(q.x)), 2.0);
  float v = (q.y - cy) / max(rr * sqrt(1.0 + sl * sl), 1e-4);
  float low = smoothstep(0.05, 0.85, v);
  float crease = 1.0 - smoothstep(0.03, 0.36, c);
  float groove = 1.0 - smoothstep(0.0, 0.16, c);
  vec3 bodyCol = mix(c0, c1, 0.22 * pan);
  bodyCol = mix(bodyCol, c1, 0.55 * low);
  bodyCol = mix(bodyCol, c1, 0.92 * crease);
  bodyCol *= 1.0 - 0.22 * groove;
  bodyCol *= 0.96 + 0.04 * (1.0 - low);

  // Accent head and fins, shaded from the crown down to the jaw.
  float hlow = 1.0 - smoothstep(-0.12, 0.04, hp.y);
  vec3 headCol = mix(c2, c1, 0.20 + 0.42 * hlow);
  vec3 finCol = mix(c2, c1, 0.32);

  float isHead = step(dH, min(dB, dAcc));
  float isFin = step(min(dF, dC), dB) * (1.0 - isHead);
  vec3 col = mix(bodyCol, finCol, isFin);
  col = mix(col, headCol, isHead);

  // Open paper mouth, smile line and nostril in ink.
  float dMO = mouthOpenDist(q) * s;
  float dML = mouthLineDist(q) * s;
  float dN = sdRotEllipse(hp, vec2(-0.305, -0.052), vec2(0.017, 0.012), -0.2) * p_head * s;
  float inkMask = max(max(fillw(dMO, 0.15), fillw(dML, 0.10)), fillw(dN, 0.08));
  col = mix(col, INK, inkMask * 0.88);

  // Main silhouette with paper-cut outline, then whiskers just outside it.
  float dU = dMain * s;
  vec3 mainInk = inked(col, dU);
  float aM = fillw(dU, 0.35);
  float dW = whiskerDist(q) * s;
  float aW = stroke(dW, max(0.017 * p_head * s, 0.004));
  vec3 wcol = mix(c2, c1, 0.22);
  float a = clamp(aM + aW * (1.0 - aM), 0.0, 1.0);
  vec3 rgb = mix(wcol, mainInk, aM);
  return vec4(rgb, a);
}
`;

const SHINE_GLSL = `
vec4 shape(vec2 uv) {
  float s = dragonScale();
  vec2 q = dragonPoint(uv);
  vec2 hp = (q - DRAGON_HEAD) / p_head;

  // A paper-white highlight stripe along the upper body, broken at each pleat.
  float cy = bodyCy(q.x);
  float sl = bodySl(q.x);
  float rr = bodyR(q.x);
  float c = bodyC(q.x);
  float xe = -0.30 + bodyLen();
  float dBody = bodyDist(q);
  float yHi = cy - rr * 0.50 * sqrt(1.0 + sl * sl);
  float dHi = max(abs(q.y - yHi) - rr * 0.17, dBody);
  dHi = max(dHi, -0.12 - q.x);
  dHi = max(dHi, q.x - (xe - 0.10));
  dHi = max(dHi, (0.30 - c) * 0.035);
  float aHi = fillw(dHi * s, 0.25);

  // Big paper eye with an ink pupil.
  float dEye = sdEllipse(hp - vec2(-0.085, 0.042), vec2(0.056, 0.056)) * p_head;
  float dPup = sdEllipse(hp - vec2(-0.100, 0.038), vec2(0.026, 0.030)) * p_head;
  float dFang = sdSpike(hp, vec2(-0.29, -0.082), vec2(-0.282, -0.135), 0.020) * p_head;
  float dEyeU = dEye * s;
  float dPupU = dPup * s;
  float dFangU = dFang * s;
  float aEye = fillw(dEyeU, 0.12);
  vec3 eyeCol = mix(c0, INK, fillw(dPupU, 0.09));
  eyeCol = inked(eyeCol, dEyeU);
  float aFang = fillw(dFangU, 0.08);

  float a = clamp(max(aEye, aFang) + aHi * (1.0 - max(aEye, aFang)), 0.0, 1.0);
  vec3 col = mix(c0, eyeCol, aEye / max(aEye + aFang, 1e-4));
  return vec4(col, a);
}
`;

const TETHER_GLSL = `
float stringX(float y) {
  float bottomY = -0.80 * p_string;
  float H = max(DRAGON_KNOT.y - bottomY, 0.08);
  float qy = clamp((DRAGON_KNOT.y - y) / H, 0.0, 1.0);
  float bow = 0.085 * p_sway * (0.35 + 0.65 * qy) * sin(p_phase + qy * 2.6);
  return DRAGON_KNOT.x + (0.01 - DRAGON_KNOT.x) * qy + bow * sin(qy * 3.14159265);
}

vec4 shape(vec2 uv) {
  float bottomY = -0.80 * p_string;
  float topY = DRAGON_KNOT.y + 0.14;
  float yc = clamp(uv.y, bottomY, topY);
  float sx = stringX(yc);
  float dStr = length(vec2(uv.x - sx, uv.y - yc));
  float aStr = stroke(dStr, 0.013);

  // Knot under the belly and a small folded paper tag at the end of the string.
  float dKnot = sdRotEllipse(uv, DRAGON_KNOT + vec2(0.0, -0.035), vec2(0.052, 0.062), 0.35);
  float dTag = sdRotEllipse(uv, vec2(0.01, bottomY - 0.05), vec2(0.052, 0.072), 0.22);
  float dBlob = min(dKnot, dTag);
  vec3 blobCol = mix(c1, c2, step(dKnot, dTag));
  vec3 mainCol = inked(blobCol, dBlob);
  float aBlob = fill(dBlob);
  float a = clamp(aBlob + aStr * (1.0 - aBlob), 0.0, 1.0);
  vec3 rgb = mix(c0, mainCol, aBlob);
  return vec4(rgb, a);
}
`;

export const paperDragon = defineShape({
  name: 'paper-dragon',
  about: ABOUT,
  params: { ...PARAMS },
  glsl: `${COMMON}${BODY_GLSL}`,
});

export const paperDragonShine = defineShape({
  name: 'paper-dragon-shine',
  about: 'The paper-white eye and highlight stripe over the paper dragon.',
  params: { ...PARAMS },
  glsl: `${COMMON}${SHINE_GLSL}`,
});

export const paperDragonTether = defineShape({
  name: 'paper-dragon-tether',
  about: 'The swaying string, belly knot and folded paper tag that hold the paper dragon balloon.',
  params: { ...PARAMS },
  glsl: `${COMMON}${TETHER_GLSL}`,
});
