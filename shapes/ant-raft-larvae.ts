import { defineShape } from '../core/define.ts';

// Shared slot layout for the living raft: golden-angle packing gives every worker its own place in the
// oval cluster, and both layers (the workers and the grubs they carry) read the same slots so jaws and
// larvae line up from every angle. Radius grows with slot index, so a small raft stays tight.
const RAFT_BASE = `vec2 slotCentre(float k, float raft, float quad) {
  float rad = sqrt((k + 0.5) / 12.0) * 0.92 * raft;
  float th = k * 2.39996323 + PLAY * 6.2831853;
  rad *= 1.0 + 0.03 * sin(6.2831853 * U + k * 1.73);
  vec2 dir = vec2(cos(th), 0.86 * sin(th));
  return dir * rad / max(quad, 0.001);
}
float slotAngle(float k) {
  float th = k * 2.39996323 + PLAY * 6.2831853;
  float jit = (hash21(vec2(k + 1.0, PLAY * 31.0 + 7.0)) - 0.5) * 1.9;
  return atan(0.86 * sin(th), cos(th)) + jit + 0.5 * sin(6.2831853 * U + k * 2.17);
}
float joint(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(p - a - v * clamp(dot(p - a, v) / max(dot(v, v), 1e-6), 0.0, 1.0));
}`;

export const floodSurface = defineShape({
  name: 'flood-surface',
  about: 'A broad sheet of churning floodwater seen from above, with crossing wave trains, sliding sheen, thin travelling crests and a ragged foamy shore.',
  params: { chop: 1, ragged: 1, flow: 1, keep: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float r = length(q);
  float a = atan(q.y, q.x);
  float s = PLAY * 6.2831853;
  float t = 6.2831853 * U * p_flow;
  float wob = 0.055 * sin(3.0 * a + s + 0.7 * t)
    + 0.030 * sin(5.0 * a - 1.9 * s - t)
    + 0.014 * sin(8.0 * a + 2.2 * s + 2.0 * t);
  float shore = 0.90 + 0.09 * p_ragged * wob;
  float d = r - shore;
  float w1 = sin(q.x * 8.5 + q.y * 3.6 + t + 1.1 * p_chop * sin(q.y * 5.6 - t + s));
  float w2 = sin(q.x * 3.6 - q.y * 9.0 - t + 1.2 * p_chop * sin(q.x * 4.8 + t + s));
  float wv = (0.58 * w1 + 0.42 * w2) * p_chop;
  float crest = smoothstep(0.78, 0.97, wv);
  float trough = smoothstep(0.35, 0.90, -wv);
  float sheen = smoothstep(0.35, 0.95, 0.5 + 0.5 * sin(q.x * 3.2 - q.y * 4.6 - t + 1.4 * p_chop * sin(q.y * 2.8 + s)));
  float depthMix = clamp(r / max(shore, 0.01), 0.0, 1.0);
  vec3 body = mix(c1, c0, 0.34 + 0.56 * depthMix);
  body = mix(body, c1, 0.30 * trough);
  body = mix(body, c2, 0.42 * crest + 0.14 * sheen);
  float rim = 1.0 - smoothstep(0.0, 0.045, abs(d + 0.026));
  float foam = rim * (0.6 + 0.4 * sin(a * 17.0 + t + s));
  body = mix(body, c2, 0.45 * foam);
  float lip = 1.0 - smoothstep(0.0, 0.028, abs(d + 0.095));
  body = mix(body, c1, 0.30 * lip);
  float sw = 1.0 - p_keep;
  float bx = -1.0 + 2.2 * sw + sw * (0.10 * sin(uv.y * 5.0 + s) + 0.05 * sin(uv.y * 11.0 - 2.0 * s));
  float wipe = step(bx, uv.x);
  return vec4(inked(body, d * 1.5), fillw(d, 0.22) * wipe);
}`,
});

export const raftWake = defineShape({
  name: 'raft-wake',
  about: 'Broken rings of foam ripples spreading out from a floating raft, and a churning boil at its rim.',
  params: { inner: 0.70, chop: 1, flow: 1, fade: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float s = PLAY * 6.2831853;
  float t = 6.2831853 * U * p_flow;
  float band = 1.0;
  float crest = 1.0;
  float envAll = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float ph = fract(p_flow * U + fi / 3.0 + s * 0.11);
    float env = sin(3.14159265 * ph);
    float rad = p_inner + ph * (0.86 - p_inner);
    float brk = smoothstep(0.0, 0.55, sin(a * (2.0 + fi) + ph * 4.0 + s + fi * 1.9));
    float w = (0.024 + 0.028 * env) * (0.55 + 0.45 * env) * brk * p_fade;
    band = min(band, abs(r - rad) - w);
    crest = min(crest, abs(r - rad) - w * 0.45);
    envAll = max(envAll, env * brk);
  }
  float boilR = p_inner * (1.0 + 0.018 * sin(5.0 * a + t + s));
  float boil = abs(r - boilR) - 0.024 * p_chop * p_fade * (0.55 + 0.45 * sin(a * 8.0 + s + 3.0 * t));
  float dBand = min(band, boil);
  vec3 col = mix(c2, c0, 0.55 + 0.45 * envAll);
  col = mix(col, c1, 0.82 * (1.0 - smoothstep(-0.010, 0.004, crest)));
  col = inked(col, min(dBand, crest) * 2.0);
  return vec4(col, fillw(dBand, 0.10));
}`,
});

export const raftWorker = defineShape({
  name: 'raft-worker',
  about: 'A tight floating raft of worker ants seen from above, legs paddling in alternating tripods while the whole knot jostles.',
  params: { first: 0, total: 8, raft: 1, ant: 0.32, quad: 1.7, stride: 7 },
  glsl: `${RAFT_BASE}
vec4 shape(vec2 uv) {
  float s = p_ant / max(p_quad, 0.001);
  float wL = max(0.078, PIXEL * 1.1 / max(s, 0.001));
  float best = 1.0;
  vec3 paint = c0;
  for (int j = 0; j < 8; j++) {
    float k = p_first + float(j);
    float act = step(k + 0.001, p_total);
    vec2 ctr = slotCentre(k, p_raft, p_quad);
    float ang = slotAngle(k);
    vec2 l = rot2(-ang) * (uv - ctr) / s;
    vec2 q = vec2(l.x, abs(l.y));
    float side = l.y < 0.0 ? -1.0 : 1.0;
    float ph = 6.2831853 * U * p_stride + k * 1.91 + PLAY * 5.0;
    float gw = sin(ph) * side;
    float aw = sin(ph + 1.3) * 0.06;
    float gaster = (length((q - vec2(-0.58, 0.0)) / vec2(0.44, 0.34)) - 1.0) * 0.34;
    float thorax = (length((q - vec2(0.06, 0.0)) / vec2(0.30, 0.21)) - 1.0) * 0.21;
    float head = (length((q - vec2(0.48, 0.0)) / vec2(0.28, 0.25)) - 1.0) * 0.25;
    float waist = joint(q, vec2(-0.28, 0.0), vec2(-0.05, 0.0)) - 0.085;
    float mand = min(joint(q, vec2(0.60, 0.12), vec2(0.88, 0.08)), joint(q, vec2(0.60, 0.05), vec2(0.82, 0.02))) - 0.045;
    float dBody = min(min(gaster, thorax), min(head, min(waist, mand)));
    float feel = min(joint(q, vec2(0.56, 0.16), vec2(0.82, 0.38 + aw)), joint(q, vec2(0.82, 0.38 + aw), vec2(1.08, 0.30 + 1.4 * aw))) - 0.05;
    vec2 kF = vec2(0.44, 0.38 + 0.06 * gw);
    vec2 fF = vec2(0.62, 0.60 + 0.13 * gw);
    vec2 kM = vec2(0.16, 0.50);
    vec2 fM = vec2(0.10, 0.76 - 0.13 * gw);
    vec2 kH = vec2(-0.36, 0.40);
    vec2 fH = vec2(-0.62, 0.58 + 0.12 * gw);
    float legF = min(joint(q, vec2(0.20, 0.14), kF), joint(q, kF, fF));
    float legM = min(joint(q, vec2(0.05, 0.16), kM), joint(q, kM, fM));
    float legH = min(joint(q, vec2(-0.12, 0.14), kH), joint(q, kH, fH));
    float dLimb = min(feel, min(legF, min(legM, legH)));
    vec3 shell = mix(c0, c1, 0.10);
    shell = mix(shell, c1, 0.28 * (1.0 - smoothstep(-0.02, 0.06, head)));
    shell = mix(shell, c1, 0.16 * (1.0 - smoothstep(-0.02, 0.07, thorax)));
    float gloss = 1.0 - smoothstep(0.03, 0.21, length((q - vec2(-0.66, 0.12)) / vec2(0.27, 0.12)));
    shell = mix(shell, c2, 0.55 * gloss);
    float eye = length(q - vec2(0.55, 0.135)) - 0.06;
    shell = mix(shell, c0 * 0.22, fillw(eye * s, 0.06));
    vec3 bodyCol = inked(shell, dBody * s * 2.4);
    vec3 limbCol = mix(c0 * 0.72, c1, 0.18);
    vec3 col = mix(limbCol, bodyCol, fillw(dBody * s, 0.22));
    float score = min(dBody, dLimb - wL) * s - 0.0045 * float(j) + (1.0 - act) * 10.0;
    if (score < best) { best = score; paint = col; }
  }
  return vec4(paint, fillw(best, 0.16));
}`,
});

export const carriedGrub = defineShape({
  name: 'carried-grub',
  about: 'A pale segmented grub curled across the jaws of each raft worker, lifted above the water and wriggling.',
  params: { first: 0, total: 8, raft: 1, ant: 0.32, quad: 2.15, larva: 0.95, reach: 0.45 },
  glsl: `${RAFT_BASE}
vec4 shape(vec2 uv) {
  float s = p_ant / max(p_quad, 0.001);
  float L = 0.74 * p_larva;
  float W = 0.31 * p_larva;
  float best = 1.0;
  vec3 paint = c0;
  for (int j = 0; j < 8; j++) {
    float k = p_first + float(j);
    float act = step(k + 0.001, p_total);
    vec2 ctr = slotCentre(k, p_raft, p_quad);
    float ang = slotAngle(k);
    vec2 l = rot2(-ang) * (uv - ctr) / s;
    float spin = 0.30 + 0.22 * sin(6.2831853 * U * 2.0 + k * 2.3 + PLAY * 4.0);
    vec2 q = rot2(-spin) * (l - vec2(0.82 + 0.90 * p_reach, 0.0));
    vec2 g = vec2(q.y, q.x);
    float bx = g.x / max(L, 0.01);
    g.y += 0.30 * W * clamp(bx * bx, 0.0, 1.2);
    vec2 e0 = vec2(g.x / L, g.y / W);
    float k0 = length(e0);
    float k1 = length(vec2(g.x / (L * L), g.y / (W * W)));
    float d = k0 * (k0 - 1.0) / max(k1, 1e-5);
    float across = clamp(g.y / max(W, 0.01), -1.0, 1.0);
    vec3 grub = mix(c1, c0, 1.0 - smoothstep(-0.75, 0.55, across));
    float band = smoothstep(0.60, 0.95, 0.5 + 0.5 * sin(bx * 13.0 + 0.7 + across * 0.8));
    grub = mix(grub, c2, 0.45 * band);
    vec3 col = inked(grub, d * s * 2.4);
    float score = d * s - 0.0045 * float(j) + (1.0 - act) * 10.0;
    if (score < best) { best = score; paint = col; }
  }
  return vec4(paint, fillw(best, 0.16));
}`,
});
