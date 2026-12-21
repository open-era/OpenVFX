import { defineShape } from '../core/define.ts';

/** A slender antelope in side view: grazing muzzle-down, neck and head swinging upright to alert when lifted. */
export const alertAntelope = defineShape({
  name: 'alert-antelope',
  about: 'A side-view antelope with swept ringed horns and long ears, its neck and head swinging up from grazing to alert.',
  params: { lift: 0, ear: 0.2, tail: 0, side: 1, tense: 0 },
  thin: '',
  glsl: `float auSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float auSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float auEll(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  // Facing right at side 1; mirrored when the antelope faces left.
  vec2 p = vec2(uv.x * p_side, uv.y);
  float up = clamp(p_lift, 0.0, 1.0);
  float earUp = clamp(p_ear, 0.0, 1.0);
  float tense = clamp(p_tense, 0.0, 1.0);
  float rise = 0.024 * tense;
  vec2 b = p - vec2(0.0, rise);

  // Neck pivots at the shoulder; the head swings from muzzle near the grass to held high.
  vec2 shoulder = vec2(0.14, -0.06 + rise);
  vec2 headC = mix(vec2(0.48, -0.64), vec2(0.34, 0.34), up);
  vec2 mid = mix(shoulder, headC, 0.5) + vec2(0.04, 0.05) * (0.35 + 0.65 * (1.0 - up));
  float ang = mix(-1.15, 0.12, up);
  float ca = cos(ang), sa = sin(ang);
  vec2 d = p - headC;
  vec2 q = vec2(ca * d.x + sa * d.y, -sa * d.x + ca * d.y);

  float dNeck = min(auSeg(b, shoulder, mid, 0.125, 0.100), auSeg(b, mid, headC, 0.100, 0.076));
  float dSkull = auEll(q, vec2(0.010, 0.0), vec2(0.145, 0.100));
  float dMuzzle = auSeg(q, vec2(0.080, -0.015), vec2(0.285, -0.045), 0.058, 0.038);
  float dHead = min(dSkull, dMuzzle);

  // Ears lie back along the neck when grazing and prick up and forward when alert.
  float phi = mix(2.42, 1.38, earUp);
  vec2 ebase = vec2(-0.035, 0.065);
  vec2 etip = ebase + 0.215 * vec2(cos(phi), sin(phi));
  vec2 ebase2 = ebase + vec2(0.045, 0.005);
  vec2 etip2 = ebase2 + 0.185 * vec2(cos(phi + 0.12), sin(phi + 0.12));
  float dEar = min(auSeg(q, ebase, etip, 0.036, 0.008), auSeg(q, ebase2, etip2, 0.030, 0.007));

  // Long slender ringed horns sweeping back over the shoulders.
  vec2 h0 = vec2(-0.015, 0.082);
  vec2 h1 = h0 + vec2(-0.09, 0.125);
  vec2 h2 = h1 + vec2(-0.13, 0.095);
  vec2 h3 = h2 + vec2(-0.15, 0.065);
  float dHornA = min(min(auSeg(q, h0, h1, 0.030, 0.025), auSeg(q, h1, h2, 0.025, 0.017)), auSeg(q, h2, h3, 0.017, 0.007));
  vec2 g0 = h0 + vec2(0.040, 0.010);
  vec2 g1 = g0 + vec2(-0.08, 0.135);
  vec2 g2 = g1 + vec2(-0.12, 0.100);
  vec2 g3 = g2 + vec2(-0.14, 0.070);
  float dHornB = min(min(auSeg(q, g0, g1, 0.027, 0.022), auSeg(q, g1, g2, 0.022, 0.015)), auSeg(q, g2, g3, 0.015, 0.006));
  float dHorn = min(dHornA, dHornB);

  // Barrel, chest and rump blended into one hide.
  float dBody = auSmin(auSmin(auEll(b, vec2(-0.15, -0.185), vec2(0.415, 0.200)), auEll(b, vec2(0.055, -0.135), vec2(0.165, 0.210)), 0.075),
    auEll(b, vec2(-0.455, -0.160), vec2(0.180, 0.200)), 0.06);

  // Short tufted tail; p_tail flicks it up.
  vec2 tailRoot = vec2(-0.615, -0.075 + rise);
  vec2 tailTip = tailRoot + vec2(-0.115 + 0.02 * p_tail, -0.035 + 0.155 * max(p_tail, 0.0) + 0.06 * min(p_tail, 0.0));
  float dTail = min(auSeg(b, tailRoot, tailTip, 0.026, 0.018), auEll(b, tailTip + vec2(-0.015, -0.010), vec2(0.052, 0.040)));

  // Slender legs with a slight knee; hooves planted on the ground line.
  float gy = -0.86;
  float kn = -0.57 + 0.4 * rise;
  vec2 fHindF = vec2(-0.445, gy + 0.035);
  vec2 fForeF = vec2(0.070, gy + 0.035);
  vec2 fHindN = vec2(-0.525, gy + 0.035);
  vec2 fForeN = vec2(0.150, gy + 0.035);
  float dFar = min(
    min(auSeg(b, vec2(-0.40, -0.26), vec2(-0.42, kn), 0.050, 0.032), auSeg(b, vec2(-0.42, kn), fHindF, 0.032, 0.023)),
    min(auSeg(b, vec2(0.04, -0.26), vec2(0.085, kn), 0.046, 0.030), auSeg(b, vec2(0.085, kn), fForeF, 0.030, 0.022)));
  float dNear = min(
    min(auSeg(b, vec2(-0.47, -0.25), vec2(-0.50, kn), 0.056, 0.034), auSeg(b, vec2(-0.50, kn), fHindN, 0.034, 0.024)),
    min(auSeg(b, vec2(0.12, -0.25), vec2(0.165, kn), 0.050, 0.032), auSeg(b, vec2(0.165, kn), fForeN, 0.032, 0.023)));
  float dHoof = min(
    min(auEll(b, fHindF + vec2(0.005, 0.0), vec2(0.036, 0.030)), auEll(b, fForeF + vec2(0.006, 0.0), vec2(0.034, 0.028))),
    min(auEll(b, fHindN + vec2(0.005, 0.0), vec2(0.038, 0.032)), auEll(b, fForeN + vec2(0.006, 0.0), vec2(0.036, 0.030))));

  // Coat: deeper back shading to a pale flank and belly, dark flank stripe, pale rump patch.
  vec3 coat = mix(c1, c0, smoothstep(-0.44, 0.06, b.y));
  coat = mix(coat, c2, 0.50 * (1.0 - smoothstep(-0.46, -0.26, b.y)));
  coat = mix(coat, c1, 0.72 * fillw(auSeg(b, vec2(-0.58, -0.10), vec2(-0.03, -0.125), 0.030, 0.024), 0.07));
  coat = mix(coat, c2, 0.66 * fillw(auEll(b, vec2(-0.545, -0.055), vec2(0.085, 0.075)), 0.06));
  coat = mix(coat, c2, 0.48 * fillw(auSeg(b, vec2(-0.30, -0.335), vec2(0.12, -0.30), 0.028, 0.026), 0.06));

  // Face: pale blaze, dark cheek band, eye and nostril.
  vec3 headCol = mix(c0, c1, 0.25);
  headCol = mix(headCol, c2, 0.84 * fillw(auSeg(q, vec2(0.07, 0.075), vec2(0.265, -0.005), 0.020, 0.012), 0.05));
  headCol = mix(headCol, c1, 0.82 * fillw(auSeg(q, vec2(0.03, 0.005), vec2(0.20, -0.035), 0.018, 0.012), 0.05));
  headCol = mix(headCol, c1 * 0.35, fillw(auEll(q, vec2(0.085, 0.045), vec2(0.028, 0.021)), 0.035));

  vec3 hornCol = mix(c1, c2, 0.58 + 0.34 * step(0.5, fract(length(q - h0) * 34.0)));
  vec3 earCol = mix(c1, c2, 0.55);
  vec3 tailCol = mix(c1, c2, 0.35);
  vec3 muzzleCol = mix(c1, c2, 0.55);

  float dAll = min(min(min(dBody, dNeck), dHead), min(min(dFar, dNear), min(dHoof, min(min(dEar, dHorn), dTail))));
  float aAll = fillw(dAll, 0.22);
  vec3 col = mix(c1, c0, 0.30);
  col = mix(col, mix(c1, c0, 0.22), fillw(dFar, 0.10));
  col = mix(col, tailCol, fillw(dTail, 0.10));
  col = mix(col, coat, fillw(dBody, 0.45));
  col = mix(col, mix(c0, c1, 0.30), fillw(dNeck, 0.14));
  col = mix(col, mix(c0, c1, 0.32), fillw(dNear, 0.10));
  col = mix(col, c1 * 0.52, fillw(dHoof, 0.08));
  col = mix(col, hornCol, fillw(dHorn, 0.08));
  col = mix(col, headCol, fillw(dHead, 0.14));
  col = mix(col, muzzleCol, fillw(dMuzzle, 0.09));
  col = mix(col, c1 * 0.35, fillw(auEll(q, vec2(0.29, -0.045), vec2(0.022, 0.017)), 0.035));
  col = mix(col, earCol, fillw(dEar, 0.08));
  return vec4(inked(col, dAll), aAll);
}`,
});
