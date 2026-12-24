import { defineShape } from '../core/define.ts';

// Side-profile lion built as separate upright cards standing at different depths: body and head, the near and far
// leg pairs with tuck and reach kinematics, and a ground stamp of the beat ring with four paw prints.
const LION_HELPERS = `
float lionSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float lionOval(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float lionBone(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
`;

/** Body, head, mane and tail of a right-facing lion in profile. Local zero is the barrel. */
export const lionBody = defineShape({
  name: 'lion-body-profile',
  about: 'A right-facing lion in profile: tawny barrel and rump, thick scalloped mane, maned head with ear and eye, and a tufted tail.',
  params: { nod: 0, tail: 0, mane: 0.5 },
  glsl: `${LION_HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  // Torso: deep chest, tucked waist and rounded rump.
  float torso = lionOval(q, vec2(-0.05, 0.03), vec2(0.39, 0.195));
  float rump = lionOval(q, vec2(-0.33, 0.075), vec2(0.205, 0.215));
  float chest = lionOval(q, vec2(0.235, 0.085), vec2(0.215, 0.245));
  float hide = lionSmin(torso, lionSmin(rump, chest, 0.09), 0.09);

  // Thick mane around the neck and shoulder, flaring with p_mane.
  vec2 mc = q - vec2(0.40, 0.30);
  float mang = atan(mc.y, mc.x);
  vec2 mr = vec2(0.260, 0.310) * (1.0 + 0.13 * clamp(p_mane, 0.0, 1.5));
  float maneD = (length(mc / mr) - 1.0 + 0.08 * sin(mang * 9.0 + 0.8) + 0.05 * sin(mang * 5.0 - 1.7)) * min(mr.x, mr.y);
  float lockA = lionBone(q, vec2(0.30, 0.25), vec2(0.20, 0.03), 0.075, 0.022);
  float lockB = lionBone(q, vec2(0.35, 0.19), vec2(0.28, -0.05), 0.070, 0.020);
  float lockC = lionBone(q, vec2(0.24, 0.33), vec2(0.11, 0.15), 0.068, 0.022);
  float maneAll = min(maneD, min(lockA, min(lockB, lockC)));

  // Head, nodding about the neck pivot.
  vec2 pivot = vec2(0.47, 0.30);
  float na = p_nod * 0.26;
  vec2 hp = q - pivot;
  vec2 hq = vec2(cos(na) * hp.x - sin(na) * hp.y, sin(na) * hp.x + cos(na) * hp.y) + pivot;
  float skull = lionOval(hq, vec2(0.565, 0.35), vec2(0.150, 0.142));
  float muzzle = lionOval(hq, vec2(0.735, 0.285), vec2(0.112, 0.082));
  float jaw = lionOval(hq, vec2(0.705, 0.232), vec2(0.086, 0.050));
  float cheek = lionOval(hq, vec2(0.615, 0.255), vec2(0.100, 0.105));
  float head = lionSmin(skull, lionSmin(muzzle, jaw, 0.032), 0.05);
  head = lionSmin(head, cheek, 0.06);
  float ear = lionOval(hq, vec2(0.49, 0.482), vec2(0.058, 0.066));
  head = lionSmin(head, ear, 0.022);

  // Tail with a swinging tuft.
  float tl = clamp(p_tail, -1.4, 1.4);
  vec2 t0 = vec2(-0.48, 0.18);
  vec2 t1 = vec2(-0.635, 0.25 + 0.045 * tl);
  vec2 t2 = vec2(-0.745, 0.38 + 0.105 * tl);
  vec2 t3 = vec2(-0.755 + 0.040 * tl, 0.51 + 0.12 * tl);
  float tailD = lionBone(q, t0, t1, 0.046, 0.036);
  tailD = min(tailD, lionBone(q, t1, t2, 0.036, 0.028));
  tailD = min(tailD, lionBone(q, t2, t3, 0.028, 0.020));
  float tuftA = lionBone(q, t3, t3 + vec2(-0.048, 0.098), 0.052, 0.004);
  float tuftB = lionBone(q, t3, t3 + vec2(0.010, 0.118), 0.046, 0.004);
  float tuftC = lionBone(q, t3, t3 + vec2(-0.078, 0.048), 0.040, 0.004);
  float tuft = min(tuftA, min(tuftB, tuftC));
  float tailAll = min(tailD, tuft);

  float d = min(min(hide, maneAll), min(head, tailAll));

  // Colour: tawny gradient with a lighter chest, striped mane and darker tail tuft.
  vec3 hideCol = mix(c1, c0, smoothstep(-0.22, 0.20, q.y + 0.10 * q.x));
  hideCol = mix(hideCol, mix(c0, c2, 0.55), 0.55 * fillw(lionOval(q, vec2(0.19, -0.05), vec2(0.14, 0.10)), 0.10));

  float streak = 0.5 + 0.5 * sin(mang * 11.0 + length(mc) * 9.0);
  vec3 maneCol = mix(c1 * 0.80, c2, 0.55 * smoothstep(0.35, 0.95, streak));
  maneCol = mix(maneCol, c1 * 0.55, 0.45 * fillw(lionOval(q, vec2(0.50, 0.32), vec2(0.16, 0.20)), 0.10));

  vec3 headCol = mix(mix(c1, c0, 0.72), c0, smoothstep(0.16, 0.46, hq.y));
  headCol = mix(headCol, mix(c0, c2, 0.60), fillw(muzzle, 0.08));
  headCol = mix(headCol, c1 * 0.72, fillw(ear, 0.05));
  headCol = mix(headCol, c2, 0.65 * fillw(lionOval(hq, vec2(0.493, 0.486), vec2(0.026, 0.033)), 0.025));
  float nose = lionOval(hq, vec2(0.832, 0.292), vec2(0.032, 0.024));
  float eye = lionOval(hq, vec2(0.635, 0.376), vec2(0.031, 0.027));
  float mouth = lionBone(hq, vec2(0.705, 0.238), vec2(0.80, 0.258), 0.010, 0.006);
  headCol = mix(headCol, c1 * 0.14, fillw(min(min(nose, eye), mouth), 0.03));
  headCol = mix(headCol, c2, fillw(length(hq - vec2(0.646, 0.386)) - 0.011, 0.012));
  float dots = min(lionOval(hq, vec2(0.775, 0.296), vec2(0.012, 0.011)), lionOval(hq, vec2(0.792, 0.268), vec2(0.011, 0.010)));
  headCol = mix(headCol, c1 * 0.40, 0.7 * fillw(dots, 0.015));

  vec3 tailCol = mix(c1 * 0.86, c0, 0.35);
  tailCol = mix(tailCol, c2, 0.35 * smoothstep(-0.85, 0.30, q.y));
  tailCol = mix(tailCol, c1 * 0.78, 0.75 * fillw(tuft, 0.06));

  vec3 col = tailCol;
  col = mix(col, hideCol, fillw(hide, 0.12));
  col = mix(col, maneCol, fillw(maneAll, 0.10));
  col = mix(col, headCol, fillw(head, 0.12));
  return vec4(inked(col, d * 2.7), fillw(d, 0.14));
}`,
});

/** A pair of lion legs (fore and hind) that tuck up mid-air and reach out to plant on the beat. */
export const lionLegs = defineShape({
  name: 'lion-legs-run',
  about: 'A pair of big-pawed lion legs hinged at shoulder and hip: near or far pair, tucking mid-leap and spreading to plant.',
  params: { near: 0, tuck: 0, reach: 0 },
  glsl: `${LION_HELPERS}
float lionClaw(vec2 p, vec2 c, float s) {
  float d = lionBone(p, c + vec2(0.098, 0.014) * s, c + vec2(0.136, 0.010) * s, 0.013 * s, 0.003);
  d = min(d, lionBone(p, c + vec2(0.108, -0.025) * s, c + vec2(0.146, -0.033) * s, 0.013 * s, 0.003));
  d = min(d, lionBone(p, c + vec2(0.084, -0.050) * s, c + vec2(0.118, -0.062) * s, 0.012 * s, 0.003));
  return d;
}
float lionToes(vec2 p, vec2 c, float s) {
  float d = (length((p - c - vec2(0.070, 0.022) * s) / vec2(0.036, 0.029)) - s) * 0.029;
  d = min(d, (length((p - c - vec2(0.086, -0.014) * s) / vec2(0.033, 0.028)) - s) * 0.028);
  d = min(d, (length((p - c - vec2(0.062, -0.046) * s) / vec2(0.031, 0.026)) - s) * 0.026);
  return d;
}
vec4 shape(vec2 uv) {
  float near = step(0.5, p_near);
  vec2 q = uv - vec2(mix(-0.10, 0.0, near), 0.0);
  float thin = mix(0.86, 1.0, near);
  float tuck = clamp(p_tuck, 0.0, 1.0);
  float reach = clamp(p_reach, 0.0, 1.0);

  vec2 fHip = vec2(0.22, 0.02);
  vec2 fElbow = vec2(0.175, -0.29) + vec2(0.02, 0.05) * tuck + vec2(0.015, 0.0) * reach;
  vec2 fWrist = vec2(0.225, -0.49) + vec2(-0.10, 0.16) * tuck + vec2(0.055, 0.0) * reach;
  vec2 fPaw = vec2(0.285, -0.595) + vec2(-0.13, 0.235) * tuck + vec2(0.11, 0.0) * reach;

  vec2 hHip = vec2(-0.30, 0.04);
  vec2 hKnee = vec2(-0.225, -0.23) + vec2(0.09, 0.07) * tuck + vec2(0.02, 0.0) * reach;
  vec2 hHock = vec2(-0.365, -0.40) + vec2(0.07, 0.17) * tuck + vec2(-0.03, 0.0) * reach;
  vec2 hPaw = vec2(-0.30, -0.595) + vec2(0.035, 0.26) * tuck + vec2(-0.10, 0.0) * reach;

  float legD = lionBone(q, fHip, fElbow, 0.108 * thin, 0.078 * thin);
  legD = min(legD, lionBone(q, fElbow, fWrist, 0.072 * thin, 0.054 * thin));
  legD = min(legD, lionBone(q, fWrist, fPaw, 0.054 * thin, 0.062 * thin));
  legD = min(legD, lionBone(q, hHip, hKnee, 0.138 * thin, 0.090 * thin));
  legD = min(legD, lionBone(q, hKnee, hHock, 0.088 * thin, 0.056 * thin));
  legD = min(legD, lionBone(q, hHock, hPaw, 0.056 * thin, 0.062 * thin));

  float padD = min((length((q - fPaw - vec2(0.012, -0.010) * thin) / vec2(0.100, 0.082)) - thin) * 0.082,
                   (length((q - hPaw - vec2(0.012, -0.010) * thin) / vec2(0.108, 0.082)) - thin) * 0.082);
  float toeD = min(lionToes(q, fPaw, thin), lionToes(q, hPaw, thin * 1.04));
  float clawD = min(lionClaw(q, fPaw, thin), lionClaw(q, hPaw, thin));
  float pawD = min(padD, toeD);

  // Fur tufts trailing off the elbows and haunch.
  float tuftD = lionBone(q, fElbow + vec2(-0.02, 0.02), fElbow + vec2(-0.115, 0.065), 0.045 * thin, 0.005);
  tuftD = min(tuftD, lionBone(q, fElbow + vec2(-0.03, -0.02), fElbow + vec2(-0.105, -0.05), 0.038 * thin, 0.005));
  tuftD = min(tuftD, lionBone(q, hHip + vec2(-0.10, -0.02), hHip + vec2(-0.195, 0.045), 0.050 * thin, 0.006));

  float bodyD = min(legD, pawD);
  float allD = min(min(bodyD, tuftD), clawD);

  vec3 col = mix(c1, c0, smoothstep(-0.62, -0.05, q.y));
  float edge = min(lionBone(q, fWrist, fPaw, 0.024 * thin, 0.028 * thin), lionBone(q, hHock, hPaw, 0.024 * thin, 0.028 * thin));
  col = mix(col, mix(c0, c2, 0.35), 0.35 * fillw(edge, 0.06));
  col = mix(col, mix(c1, c0, 0.32), fillw(tuftD, 0.07));
  col = mix(col, mix(c0, c2, 0.30), 0.70 * fillw(pawD, 0.09));
  col = mix(col, c2, fillw(clawD, 0.03));
  return vec4(inked(col, allD * 2.7), fillw(allD, 0.14));
}`,
});

/** Ground stamp: an expanding beat ring that leaves four small lion paw prints at the contact spots. */
export const pawStamp = defineShape({
  name: 'paw-beat-stamp',
  about: 'An expanding ground ring with four little paw prints stamped at the paw contact positions.',
  params: { radius: 0.7, width: 0.1, stamp: 1, px: 0.3, pz: 0.25, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float r = length(q);
  float rd = abs(r - p_radius) - p_width * 0.5;
  float ringCov = fill(rd);
  float inkD = rd * max(1.0, 0.12 / max(p_width, 1e-4));
  vec3 ringCol = mix(c1, c0, clamp((r - p_radius) / max(p_width, 0.001) + 0.5, 0.0, 1.0));

  float s = clamp(p_stamp, 0.0, 1.0);
  float pxs = max(p_px, 0.02);
  float pzs = max(p_pz, 0.02);
  float pawD = 1000.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float sx = mod(fi, 2.0) < 0.5 ? -1.0 : 1.0;
    float sz = fi < 2.0 ? 1.0 : -1.0;
    vec2 c = vec2(sx * pxs, sz * pzs);
    float pad = (length((q - c) / vec2(0.095, 0.078)) - s) * 0.078;
    float t1 = (length((q - c - vec2(0.104, 0.046) * s) / vec2(0.035, 0.030)) - s) * 0.030;
    float t2 = (length((q - c - vec2(0.140, 0.000) * s) / vec2(0.033, 0.030)) - s) * 0.030;
    float t3 = (length((q - c - vec2(0.104, -0.048) * s) / vec2(0.035, 0.030)) - s) * 0.030;
    pawD = min(pawD, min(pad, min(t1, min(t2, t3))));
  }
  float pawVis = EDGE < 0.2 ? step(0.06, p_stamp) : smoothstep(0.02, 0.12, p_stamp);
  float pawCov = fillw(pawD, 0.07) * pawVis;
  vec3 ringInk = inked(ringCol, inkD);
  vec3 pawInk = inked(c2, pawD * 2.2);
  vec3 col = mix(ringInk, pawInk, step(pawD, rd));
  float glowA = EDGE * p_bloom * 0.5 * halo(max(rd, 0.0), p_width * 1.2 + 0.01);
  float a = max(max(ringCov, pawCov), glowA);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
