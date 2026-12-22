import { defineShape } from '../core/define.ts';

/** A rounded hanging card with cord and clamp, turning about its vertical axis, with a printed face, a plain back, a frame, sheen and a glowing highlight. */
export const turnCard = defineShape({
  name: 'turn-card',
  about: 'A rounded hanging card on a cord with a clamp, turning about its vertical axis; its face prints a frame, diamond and pips, its back is plain, and when lit it gains a bright frame, sheen sweep, corner sparkle and soft glow.',
  params: { yaw: 0, lit: 0, sheen: 0, spark: 0 },
  glsl: `float tcardBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float tcardStar(vec2 p, float r) {
  vec2 a = abs(p);
  float d1 = a.x + a.y * 3.2 - r;
  float d2 = a.y + a.x * 3.2 - r;
  return min(d1, d2) / 3.2;
}
vec4 shape(vec2 uv) {
  vec2 L = uv * 1.80;
  float cs = cos(p_yaw);
  float sn = sin(p_yaw);
  float ac = max(abs(cs), 0.16);
  float csc = cs >= 0.0 ? ac : -ac;
  float den = csc + L.x * sn * 0.10;
  float sgn = den >= 0.0 ? 1.0 : -1.0;
  den = sgn * max(abs(den), 0.14);
  vec2 q = vec2(L.x / den, L.y * csc / den);
  float delta = 0.0375 * sn / csc;
  float dA = tcardBox(q - vec2(delta, 0.0), vec2(0.66, 1.0), 0.16);
  float dB = tcardBox(q + vec2(delta, 0.0), vec2(0.66, 1.0), 0.16);
  float nearF = cs >= 0.0 ? dA : dB;
  float dBody = min(dA, dB);
  float bodyCov = fillw(dBody, 0.40);
  float faceCov = fillw(nearF, 0.32);
  float front = cs >= 0.0 ? 1.0 : 0.0;
  float lit = clamp(p_lit, 0.0, 1.0);
  float sheen = clamp(p_sheen, 0.0, 1.0);
  float sparkAmt = clamp(p_spark, 0.0, 1.0);
  float cordD = tcardBox(L - vec2(0.0, 1.24), vec2(0.032, 0.26), 0.02);
  float clampD = tcardBox(L - vec2(0.0, 1.52), vec2(0.10, 0.062), 0.035);
  float dHard = min(cordD, clampD);
  float hardCov = fillw(dHard, 0.15);
  float vv = clamp(q.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 faceF = mix(c1, c0, 0.22 + 0.6 * vv);
  float frameD = fillw(abs(tcardBox(q, vec2(0.66, 1.0), 0.16) + 0.085) - 0.020, 0.14);
  float dia = abs(q.x) * 1.15 + abs(q.y) - 0.28;
  float diaD = fillw(abs(dia) - 0.032, 0.13);
  vec2 pip = abs(q) - vec2(0.43, 0.76);
  float pipD = fillw(length(pip) - 0.045, 0.10);
  faceF = mix(faceF, c2, clamp(frameD * 0.60 + diaD * 0.85 + pipD * 0.85, 0.0, 1.0));
  vec3 faceB = mix(c1, c0, 0.12 + 0.16 * vv);
  float backDia = fillw(abs(abs(q.x) * 1.15 + abs(q.y) - 0.16) - 0.022, 0.10);
  faceB = mix(faceB, c2, backDia * 0.45);
  vec3 faceCol = mix(faceB, faceF, front);
  vec3 hotCol = mix(c0, c2, 0.42);
  faceCol = mix(faceCol, hotCol, 0.22 * lit * front);
  float st = (q.x + q.y * 0.42 - mix(-1.0, 1.0, sheen)) / 0.17;
  float band = exp(-st * st) * faceCov;
  faceCol = mix(faceCol, mix(c2, c0, 0.35), band * 0.55 * lit);
  float hotEdgeD = fillw(abs(tcardBox(q, vec2(0.66, 1.0), 0.16) + 0.038) - 0.030, 0.12);
  faceCol = mix(faceCol, c2, hotEdgeD * lit * front);
  vec3 edgeCol = mix(c1, c0, 0.18);
  vec3 hwCol = mix(c1, c0, 0.32);
  hwCol = mix(hwCol, c2, fillw(clampD, 0.15) * 0.45);
  vec3 col = mix(hwCol, edgeCol, bodyCov);
  col = mix(col, faceCol, faceCov);
  vec2 sp = q - vec2(0.52, 0.86);
  float sr = 0.26 * sparkAmt;
  float sparkCov = fillw(tcardStar(sp, sr), 0.16) * step(0.01, sr) * front * faceCov;
  col = mix(col, c2, sparkCov);
  float solidMode = EDGE < 0.20 ? 1.0 : 0.0;
  float glowA = EDGE * 0.6 * halo(max(dBody, 0.0), 0.20) * lit * (1.0 - bodyCov) * (1.0 - solidMode);
  col = mix(col, mix(c2, c0, 0.4), clamp(glowA * 1.4, 0.0, 1.0));
  float cov = max(max(bodyCov, hardCov), max(sparkCov, glowA));
  float dSil = min(min(dBody, cordD), clampD) / 1.80;
  col = inked(col, dSil);
  return vec4(col, clamp(cov, 0.0, 1.0));
}`,
});

/** A rounded backing glow behind the highlighted front card. */
export const turnCardAura = defineShape({
  name: 'turn-card-aura',
  about: 'A rounded luminous plate behind the front card, with a bright rim and a soft outer haze.',
  params: { card: 0.5, lit: 1, pulse: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float A = ASPECT;
  vec2 q = vec2(uv.x * A, uv.y);
  float c = clamp(p_card, 0.25, 0.92);
  float pad = (1.0 - c) * 0.42;
  vec2 h = vec2(A * (c + pad), c + pad);
  float rad = min(A * 0.20, h.x * 0.55);
  vec2 dq = abs(q) - (h - rad);
  float sdf = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0) - rad;
  float lit = clamp(p_lit, 0.0, 1.0);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float solidMode = EDGE < 0.20 ? 1.0 : 0.0;
  float plate = fillw(sdf, 0.30);
  float haze = EDGE * 0.6 * halo(max(sdf, 0.0), mix(0.10, 0.19, pulse)) * (1.0 - solidMode);
  float rim = fillw(abs(sdf) - 0.020, 0.11);
  vec3 col = mix(c2, c0, clamp(-sdf / 0.22, 0.0, 1.0));
  col = mix(col, c1, rim);
  float a = clamp(max(max(plate * mix(0.78, 1.0, solidMode), haze), rim), 0.0, 1.0) * lit;
  return vec4(col, a);
}`,
});

/** Floor mark under the carousel: a soft pool, a ring and a landing pulse at the front slot. */
export const turnStage = defineShape({
  name: 'turn-card-stage',
  about: 'A soft floor pool under the ring, a bright rim with front arc and a landing pulse at the front slot.',
  params: { ring: 0.72, width: 0.055, front: -0.565, pulse: 0, amp: 0, lit: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float lit = clamp(p_lit, 0.0, 1.0);
  float solidMode = EDGE < 0.20 ? 1.0 : 0.0;
  float ringD = abs(r - p_ring) - p_width * 0.5;
  float ring = fillw(ringD, 0.14);
  float ringGlow = EDGE * 0.55 * halo(max(ringD, 0.0), 0.085) * (1.0 - solidMode);
  float innerD = abs(r - p_ring * 0.74) - p_width * 0.30;
  float inner = fillw(innerD, 0.10) * mix(0.45, 1.0, solidMode);
  float poolD = max(r - p_ring * 1.14, 0.0);
  float pool = EDGE * 0.5 * halo(poolD, 0.30) * clamp((p_ring * 1.14 - r) / 0.25, 0.0, 1.0) * (1.0 - solidMode);
  float ang = atan(uv.x, -uv.y);
  float front = pow(max(0.0, cos(ang)), 5.0);
  float ringA = ring * mix(0.55 + 0.45 * front, 1.0, solidMode);
  vec2 fq = uv - vec2(0.0, p_front);
  float fr = length(fq);
  float amp = clamp(p_amp, 0.0, 1.0);
  float pr = mix(0.09, 0.29, clamp(p_pulse, 0.0, 1.0));
  float bow = fillw(abs(fr - pr) - p_width * 0.7 * mix(1.0, amp, solidMode), 0.16);
  float pulse = bow * mix(amp, step(0.02, amp), solidMode);
  float pglow = EDGE * 0.55 * halo(max(abs(fr - pr) - p_width * 0.7, 0.0), 0.08) * amp * (1.0 - solidMode);
  vec3 col = mix(c1, c0, clamp(ring * (0.35 + 0.55 * front) + inner * 0.25, 0.0, 1.0));
  col = mix(col, c2, clamp(bow * 0.85 + ring * front * 0.6, 0.0, 1.0));
  float a = max(max(ringA, inner), max(pulse, pglow)) + pool;
  return vec4(col, clamp(a, 0.0, 1.0) * lit);
}`,
});
