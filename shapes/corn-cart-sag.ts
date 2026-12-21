import { defineShape } from '../core/define.ts';

export const cornCartRig = defineShape({
  name: 'corn-cart-rig',
  about: 'A wooden farm cart with iron-tired spoked wheels, leaf springs, a drawbar and a heaped load of corn that settles under its weight.',
  params: { part: 0, sag: 0, squash: 0, bow: 0, heap: 0.85, ears: 5, jitter: 0, phase: 0 },
  glsl: `const float Q = 2.0;
const vec2 CC = vec2(0.12, 1.16);
const float KINK = 2.6;
float sdBoxC(vec2 p, vec2 c, vec2 h) {
  vec2 d = abs(p - c) - h;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdSegC(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 g = uv * Q + CC;
  if (p_part < 0.5) {
    // --- bed: bowed plank box, raised stakes, drawbar and hitch ring
    float sag = p_sag;
    float xw = 1.12;
    float y1 = 1.46 - sag;
    float yb = 0.98 - sag - p_bow * (1.0 - g.x * g.x / (xw * xw));
    float dBox = max(abs(g.x) - xw, max(yb - g.y, g.y - y1));
    float stakeX = min(abs(abs(g.x) - 0.28), abs(abs(g.x) - 0.78));
    float dStake = max(stakeX - 0.075, max(yb - g.y, g.y - (y1 + 0.17)));
    vec2 da = vec2(xw - 0.04, 1.03 - sag);
    vec2 db = vec2(1.72, 0.86 - sag);
    float dBar = sdSegC(g, da, db) - 0.075;
    vec2 hc = vec2(1.82, 0.81 - sag);
    float dRing = abs(length(g - hc) - 0.085) - 0.055;
    float d = min(min(dBox, dStake), min(dBar, dRing));
    float along = (g.y - yb) / max(y1 - yb, 0.05);
    float row = floor(clamp(along, 0.0, 0.999) * 4.0);
    float grain = vnoise(vec2(g.x * 3.0, g.y * 11.0)) * 0.5 + vnoise(vec2(g.x * 9.0, g.y * 23.0)) * 0.5;
    vec3 wood = mix(c0, c1, 0.16 + 0.18 * hash21(vec2(row, 7.0)) + 0.18 * grain);
    float pl = fract(clamp(along, 0.0, 0.999) * 4.0);
    float seam = fillw(abs(pl - 0.5) - 0.44, 0.05);
    wood = mix(wood, c1 * 0.58, seam);
    vec3 col = wood;
    float rail = fillw((y1 - 0.085) - g.y, 0.07);
    col = mix(col, mix(c1, c2, 0.24), rail);
    col = mix(col, c2, fillw((y1 - 0.024) - g.y, 0.03) * 0.65);
    float stakeMask = fillw(dStake, 0.06);
    col = mix(col, mix(c0, c2, 0.26), stakeMask);
    col = mix(col, c2, stakeMask * fillw((y1 + 0.02) - g.y, 0.04) * 0.55);
    float dStrap = max(abs(abs(g.x) - (xw - 0.055)) - 0.05, abs(g.y - (yb + 0.13)) - 0.10);
    col = mix(col, c1 * 0.6, fillw(dStrap, 0.06) * 0.85);
    col = mix(col, mix(c1, c0, 0.22), fillw(dBar, 0.07));
    col = mix(col, c2, fillw(dRing, 0.05) * 0.8);
    return vec4(inked(col, d * KINK / Q), fillw(d / Q, 0.10));
  }
  if (p_part < 1.5) {
    // --- cargo: heaped corn ears and grain mound sitting on the bed rim
    float y1 = 1.46 - p_sag;
    float heap = max(p_heap, 0.25);
    float hk = heap / 0.85;
    float r = 0.16;
    float hl = 0.20;
    float bestD = 1000.0;
    vec2 bestC = vec2(0.0);
    for (int k = 0; k < 7; k++) {
      if (float(k) < p_ears - 0.5) {
        float fk = float(k);
        float cx = 0.0;
        float cy = y1;
        float ca = 0.0;
        if (k == 0) { cx = -0.68; cy = y1 + 0.11 * hk; ca = 0.28; }
        else if (k == 1) { cx = 0.02; cy = y1 + 0.10 * hk; ca = -0.10; }
        else if (k == 2) { cx = 0.70; cy = y1 + 0.12 * hk; ca = -0.30; }
        else if (k == 3) { cx = -0.36; cy = y1 + 0.36 * hk; ca = 0.20; }
        else if (k == 4) { cx = 0.36; cy = y1 + 0.35 * hk; ca = -0.24; }
        else if (k == 5) { cx = -0.02; cy = y1 + 0.58 * hk; ca = 0.06; }
        else { cx = 0.62; cy = y1 + 0.44 * hk; ca = -0.58; }
        float r1 = hash21(vec2(fk + 1.3, p_jitter * 31.0 + PLAY * 7.0));
        float r2 = hash21(vec2(fk + 7.7, p_jitter * 17.0 + PLAY * 3.0));
        cx += (r1 - 0.5) * 0.12;
        cy += (r2 - 0.5) * 0.09 * hk;
        ca += (r1 - 0.5) * 0.24;
        vec2 dir = vec2(cos(ca), sin(ca));
        vec2 p = g - vec2(cx, cy);
        float al = dot(p, dir);
        float ac = dot(p, vec2(-dir.y, dir.x));
        float qa = max(abs(al) - hl, 0.0);
        float dCob = length(vec2(qa, ac)) - r;
        if (dCob < bestD) { bestD = dCob; bestC = vec2(al, ac); }
      }
    }
    vec2 dm = vec2(g.x / 1.02, (g.y - (y1 - 0.06)) / (0.42 * heap + 0.06));
    float dMound = (length(vec2(dm.x, max(dm.y, 0.0))) - 1.0) * min(1.02, 0.42 * heap + 0.06);
    dMound = max(dMound, (y1 - 0.18) - g.y);
    vec2 kc = vec2(bestC.x / (r * 0.70), bestC.y / (r * 0.55));
    vec2 kf = fract(kc) - 0.5;
    float kernel = length(kf * vec2(1.0, 0.95)) - 0.34;
    float kmask = fillw(kernel, 0.10);
    vec3 cobBase = mix(c0, c1, 0.30 + 0.24 * smoothstep(-r, r, bestC.y));
    float tip = fillw(abs(bestC.x) - 0.235, 0.08);
    cobBase = mix(cobBase, mix(c1, c2, 0.35), tip * 0.7);
    vec3 cobCol = mix(cobBase, c2, kmask * 0.72);
    cobCol *= 0.83 + 0.27 * smoothstep(-r, r, bestC.y);
    float rim = smoothstep(-0.055, -0.012, bestD);
    cobCol = mix(cobCol, c1 * 0.55, rim * 0.75);
    float sp = hash21(floor(g * 15.0));
    vec3 moundCol = mix(c0, c1, 0.52 + 0.26 * vnoise(g * 7.0) + 0.14 * (sp - 0.5));
    float speck = fillw(length(fract(g * 12.0) - 0.5) - 0.30, 0.08);
    moundCol = mix(moundCol, c2, speck * 0.35);
    float cobSel = fillw(bestD - dMound, 0.06);
    vec3 heapCol = mix(moundCol, cobCol, cobSel);
    float dHeap = min(dMound, bestD);
    return vec4(inked(heapCol, dHeap * KINK / Q), fillw(dHeap / Q, 0.10));
  }
  if (p_part < 2.5) {
    // --- wheels: spoked wooden wheels with iron tires flattened under load
    float vx = abs(g.x) - 0.98;
    float vy = g.y - (0.48 - 0.145 * p_squash);
    vec2 v = vec2(vx, vy);
    float rx = 0.48 * (1.0 + 0.06 * p_squash);
    float ry = 0.48 * (1.0 - 0.02 * p_squash);
    vec2 e = v / vec2(rx, ry);
    float rn = length(e);
    float rw = rn * 0.48;
    float cutY = -ry + 0.135 * p_squash;
    float dCirc = (rn - 1.0) * 0.48;
    float dOut = max(dCirc, cutY - v.y);
    float ph = p_phase + step(0.0, g.x) * 0.45;
    vec2 vr = rot2(ph) * v;
    float sp1 = abs(vr.x);
    float sp2 = abs(-0.8660254 * vr.x + 0.5 * vr.y);
    float sp3 = abs(0.8660254 * vr.x + 0.5 * vr.y);
    float spokeD = min(sp1, min(sp2, sp3));
    float dSpoke = max(spokeD - 0.048, max(rw - 0.30, cutY - v.y));
    float dHub = rw - 0.155;
    float dRing = max(dOut, (0.62 - rn) * 0.48);
    float dWheel = min(dRing, min(dSpoke, dHub));
    float ang = atan(v.y, v.x);
    float grain = vnoise(vec2(vr.x * 9.0, vr.y * 9.0));
    vec3 col = mix(c0, c1, 0.18 + 0.20 * grain);
    float seamA = abs(fract(ang * 5.0 / 6.2831853 + 0.5) - 0.5) * rw * 6.2831853 / 5.0;
    float seam = fillw(seamA - 0.016, 0.03) * fillw(0.875 - rn, 0.03) * fillw((rn - 0.62) * 0.48, 0.04);
    col = mix(col, c1 * 0.58, seam * 0.9);
    float tireMask = fillw((0.87 - rn) * 0.48, 0.04);
    vec3 iron = mix(c1, c2, 0.14 + 0.26 * smoothstep(-0.4, 0.5, dot(normalize(v + vec2(1e-4)), vec2(-0.5, 0.85))));
    col = mix(col, iron, tireMask);
    float tick = abs(fract(ang * 12.0 / 6.2831853 + 0.5) - 0.5) * rw * 6.2831853 / 12.0;
    col = mix(col, c1 * 0.55, fillw(tick - 0.010, 0.025) * tireMask);
    float hubMask = fillw(dHub, 0.05);
    col = mix(col, mix(c1, c0, 0.30), hubMask);
    col = mix(col, c2, fillw(rw - 0.075, 0.05));
    col *= 0.86 + 0.22 * smoothstep(-0.45, 0.45, v.y);
    return vec4(inked(col, dWheel * KINK / Q), fillw(dWheel / Q, 0.10));
  }
  // --- frame: chassis sill, flattened leaf springs, axle clamps and spring eyes
  float sag = p_sag;
  float dRail = sdBoxC(g, vec2(0.0, 0.905 - sag), vec2(1.08, 0.055));
  float lx = abs(g.x) - 0.98;
  float eyeY = max(0.88 - sag, 0.60);
  float yEnd = eyeY;
  float yC = 0.60;
  float uu = clamp(lx / 0.48, -1.0, 1.0);
  float yCurve = yC + (yEnd - yC) * uu * uu;
  float packHalf = 0.068;
  float dLeaf = max(abs(g.y - yCurve) * 0.92 - packHalf, abs(lx) - 0.48);
  float dClamp = sdBoxC(vec2(lx, g.y), vec2(0.0, 0.60), vec2(0.10, 0.062));
  float dEye = length(vec2(abs(lx) - 0.48, g.y - eyeY)) - 0.072;
  float dFrame = min(dRail, min(dLeaf, min(dClamp, dEye)));
  vec3 col = mix(c0, c1, 0.26);
  float railMask = fillw(dRail, 0.07);
  col = mix(col, mix(c1, c0, 0.18 + 0.14 * vnoise(vec2(g.x * 8.0, g.y * 14.0))), railMask);
  col = mix(col, c2, railMask * fillw(abs(g.y - (0.96 - sag)) - 0.020, 0.03) * 0.40);
  float leafMask = fillw(dLeaf, 0.06);
  col = mix(col, mix(c0, c2, 0.32 + 0.18 * smoothstep(-packHalf, packHalf, g.y - yCurve)), leafMask);
  float off = g.y - yCurve;
  float seamL = min(abs(off - 0.023), abs(off + 0.023));
  col = mix(col, c1 * 0.50, fillw(seamL - 0.008, 0.025) * leafMask * 0.90);
  col = mix(col, c2, fillw(min(dClamp, dEye), 0.05) * 0.80);
  return vec4(inked(col, dFrame * KINK / Q), fillw(dFrame / Q, 0.10));
}`,
});
