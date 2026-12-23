import { defineShape } from '../core/define.ts';

/**
 * A sleek cat in profile, facing +x, stretched into a pounce. q = uv with q.y in -1..1 and q.x in +-ASPECT, so the
 * quad's half-height is one q unit. The pose is driven by stretch, arch, paw, hind and tail; `out` erodes the cat
 * from tail to head as it leaves.
 */
export const lungeCat = defineShape({
  name: 'lunge-cat',
  about: 'A sleek cat in profile stretched into a pounce: reaching forepaws, trailing hind legs, streaming tail, pointed ears and a bright eye.',
  params: { stretch: 0.5, arch: 0.3, paw: 0.2, hind: 0.7, tail: 0.55, out: 0 },
  glsl: `float catSeg(vec2 q, vec2 a, vec2 b, float ra, float rb) {
  vec2 v = b - a;
  float t = clamp(dot(q - a, v) / max(dot(v, v), 1e-5), 0.0, 1.0);
  return length(q - a - v * t) - mix(ra, rb, t);
}
float catOval(vec2 q, vec2 c, vec2 r) {
  vec2 v = (q - c) / r;
  return (length(v) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float s = p_stretch;
  float arch = p_arch;
  float paw = p_paw;
  float hind = p_hind;
  float tl = p_tail;
  // Torso: rump, arched spine, shoulder, haunch and chest.
  vec2 R = vec2(-0.50 - 0.14 * s, -0.10);
  vec2 S = vec2(0.26 + 0.26 * s, -0.03 + 0.10 * arch);
  vec2 M = 0.5 * (R + S) + vec2(0.0, 0.19 * arch);
  float d = catSeg(q, R, M, 0.27, 0.245);
  d = min(d, catSeg(q, M, S, 0.245, 0.20));
  d = min(d, catOval(q, R + vec2(-0.02, 0.0), vec2(0.30, 0.275)));
  d = min(d, catOval(q, S + vec2(0.0, 0.01), vec2(0.225, 0.205)));
  // Neck, head, muzzle and two pointed ears.
  vec2 H0 = S + vec2(0.30, 0.15 + 0.04 * arch);
  vec2 Hc = H0 + vec2(0.10, 0.02);
  d = min(d, catSeg(q, S, Hc, 0.17, 0.135));
  d = min(d, catOval(q, Hc, vec2(0.205, 0.165)));
  d = min(d, catOval(q, Hc + vec2(0.155, -0.055), vec2(0.115, 0.075)));
  d = min(d, catSeg(q, Hc + vec2(-0.04, 0.11), Hc + vec2(-0.05, 0.36), 0.095, 0.014));
  d = min(d, catSeg(q, Hc + vec2(-0.15, 0.09), Hc + vec2(-0.20, 0.29), 0.075, 0.012));
  // Forelegs: paw 0 reaches forward in the air, paw 1 plants down and forward.
  vec2 pawAir = vec2(0.96 + 0.12 * s, 0.0);
  vec2 pawFloor = vec2(0.64 + 0.08 * s, -0.86);
  vec2 pawN = mix(pawAir, pawFloor, paw);
  vec2 elbN = mix(S, pawN, 0.46) + vec2(0.01, -0.10 - 0.05 * paw);
  d = min(d, catSeg(q, S + vec2(-0.02, -0.02), elbN, 0.135, 0.10));
  d = min(d, catSeg(q, elbN, pawN, 0.10, 0.082));
  d = min(d, catOval(q, pawN + vec2(0.035, -0.01), vec2(0.115, 0.085)));
  vec2 Sf = S + vec2(-0.07, 0.07);
  vec2 pawF = pawN + vec2(-0.10, 0.10);
  vec2 elbF = mix(Sf, pawF, 0.46) + vec2(0.0, -0.09 - 0.05 * paw);
  d = min(d, catSeg(q, Sf, elbF, 0.12, 0.092));
  d = min(d, catSeg(q, elbF, pawF, 0.092, 0.078));
  d = min(d, catOval(q, pawF + vec2(0.03, -0.01), vec2(0.10, 0.078)));
  // Hind legs: hind 0 tucked under the hip to land, hind 1 kicked back in the leap.
  vec2 hip = R + vec2(-0.02, -0.03);
  vec2 hpTuck = R + vec2(0.05, -0.775);
  vec2 hpKick = R + vec2(-0.56 - 0.08 * s, -0.32);
  vec2 hpN = mix(hpTuck, hpKick, hind);
  vec2 kneeN = mix(hip, hpN, 0.5) + vec2(0.11, 0.02 + 0.04 * hind);
  d = min(d, catSeg(q, hip, kneeN, 0.20, 0.12));
  d = min(d, catSeg(q, kneeN, hpN, 0.105, 0.075));
  d = min(d, catOval(q, hpN + vec2(0.035, 0.0), vec2(0.12, 0.075)));
  vec2 hpF = mix(hpTuck, hpKick, hind) + vec2(-0.12, 0.10);
  d = min(d, catSeg(q, kneeN + vec2(-0.08, 0.07), hpF, 0.09, 0.07));
  d = min(d, catOval(q, hpF + vec2(0.03, 0.0), vec2(0.105, 0.07)));
  // Streaming tail: seven tapered segments along a curling curve.
  vec2 tb = R + vec2(-0.18, 0.05);
  float lift = 0.12 + 0.62 * tl;
  vec2 prev = tb;
  for (int i = 1; i <= 7; i++) {
    float t = float(i) / 7.0;
    vec2 pt = tb + vec2(-(0.42 + 0.12 * s) * t,
      lift * (1.0 - cos(t * 2.4)) * 0.52 - 0.16 * t * t + 0.09 * t * sin(t * 7.0 + tl * 5.0));
    d = min(d, catSeg(q, prev, pt, mix(0.105, 0.026, (float(i) - 1.0) / 7.0), mix(0.105, 0.026, t)));
    prev = pt;
  }
  // Shading: lit back, deep underside, accent rim on the upper edge and an accent eye.
  vec3 body = mix(c1, c0, smoothstep(-0.92, 0.42, q.y));
  float rim = (1.0 - smoothstep(0.0, 0.14, -d)) * smoothstep(-0.35, 0.35, q.y);
  body = mix(body, c2, 0.72 * rim);
  float eye = catOval(q, Hc + vec2(0.105, 0.045), vec2(0.052, 0.030));
  body = mix(body, c2, (1.0 - smoothstep(-0.006, 0.012, eye)) * 0.95);
  // Erode from the tail forward, with a bright noisy edge.
  float outT = clamp(p_out, 0.0, 1.0);
  float cutX = mix(-1.55, 1.32, outT);
  float wob = 0.10 * (vnoise(q * 7.0 + vec2(3.0, 1.0)) - 0.5) + 0.05 * (vnoise(q * 21.0) - 0.5);
  float cc = cutX + wob;
  float dd = max(d, cc - q.x);
  float edge = (1.0 - smoothstep(0.0, 0.13, q.x - cc)) * step(0.01, outT);
  body = mix(body, c2, 0.85 * edge);
  return vec4(inked(body, d), fillw(dd, 0.6));
}`,
});

/**
 * Parallel curved claw tears raking down a vertical arc. Every tear is a circular arc of the same radius and height
 * (+-0.77 in q units), shifted sideways; `sweep` drives the bright cutting head from top to bottom, the head carries a
 * glowing claw tip, and `out` erases the tears from the top as they fade.
 */
export const clawRake = defineShape({
  name: 'claw-rake',
  about: 'Two to four parallel hooked claw tears sweeping down in a curved fan, each with a bright cutting head and a glowing tip.',
  params: { claws: 3, bow: 0.33, width: 0.115, sweep: 1, out: 0, glow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float n = clamp(floor(p_claws + 0.5), 2.0, 4.0);
  float mid = (n - 1.0) * 0.5;
  float bow = clamp(p_bow, 0.06, 0.5);
  float yMax = 0.77;
  float R = (yMax * yMax + bow * bow) / (2.0 * bow);
  float thm = asin(clamp(yMax / R, 0.0, 0.999));
  float head = clamp(p_sweep, 0.0, 1.0);
  float outT = clamp(p_out, 0.0, 1.0);
  vec3 col = vec3(0.0);
  float a = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float on = step(fi, n - 0.5);
    float oi = (fi - mid) * 0.28;
    vec2 cc = vec2(oi - R, 0.0);
    vec2 v = q - cc;
    float ang = atan(v.y, v.x);
    float ai = clamp(ang, -thm, thm);
    vec2 pnt = cc + R * vec2(cos(ai), sin(ai));
    float dist = length(q - pnt);
    float sPos = (thm - ai) / (2.0 * thm);
    float hd = clamp(head * 1.45 - fi * 0.06, 0.0, 1.0);
    float tl = clamp(outT * 1.35 - fi * 0.02, 0.0, 1.0);
    float vis = smoothstep(tl - 0.01, tl + 0.04, sPos) * (1.0 - smoothstep(hd - 0.01, hd + 0.02, sPos)) * on;
    float taper = pow(sin(clamp(sPos, 0.0, 1.0) * 3.14159), 1.15);
    float headCut = smoothstep(hd, hd - 0.12, sPos);
    float hw = p_width * (0.12 + 0.88 * taper) * (0.18 + 0.82 * headCut);
    float dtear = dist - hw;
    float cov = fillw(dtear, 0.22) * vis;
    float core = 1.0 - smoothstep(0.0, max(hw, 0.012), dist);
    vec3 tc = mix(c1, c0, 0.30 + 0.70 * core);
    tc = mix(tc, c2, smoothstep(0.32, 0.92, core) * 0.88);
    float ga = EDGE * 0.6 * p_glow * halo(max(dtear, 0.0), 0.24) * vis;
    float aa = max(cov, ga);
    vec3 gcol = mix(c0, c1, 0.45);
    vec3 cm = mix(gcol, inked(tc, dtear), clamp(cov / max(aa, 1e-4), 0.0, 1.0));
    col = mix(col, cm, aa);
    a = max(a, aa);
    // Glowing claw tip at the cutting head.
    float hAngle = thm - hd * 2.0 * thm;
    vec2 hp = cc + R * vec2(cos(hAngle), sin(hAngle));
    float dh = length(q - hp) - 0.045;
    float hv = (1.0 - smoothstep(0.97, 1.0, hd)) * step(0.01, hd) * on;
    float ha = fillw(dh, 0.1) * hv;
    float hg = EDGE * 0.75 * p_glow * halo(max(dh, 0.0), 0.17) * hv;
    float hm = max(ha, hg);
    col = mix(col, mix(c2, mix(c0, c2, 0.35), ha), hm);
    a = max(a, hm);
  }
  return vec4(col, a);
}`,
});

/**
 * One sharp hooked claw point, drawn pointing +x. Used as the flat fallback of a 3D claw spike.
 */
export const clawTip = defineShape({
  name: 'claw-tip',
  about: 'One sharp hooked claw blade tapering to a point.',
  params: { bend: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float t = clamp((q.x + 0.9) / 1.8, 0.0, 1.0);
  float yc = p_bend * (1.0 - t) * (1.0 - t) - 0.08;
  float w = 0.32 * (1.0 - t) * (0.25 + 0.75 * t);
  float d = max(abs(q.y - yc) - w, abs(q.x) - 0.92);
  float core = 1.0 - smoothstep(0.0, max(w, 0.02), abs(q.y - yc));
  vec3 col = mix(c1, c0, 0.35 + 0.65 * core);
  col = mix(col, c2, smoothstep(0.55, 1.0, core) * 0.7);
  return vec4(inked(col, d * 2.0), fillw(d, 0.35));
}`,
});
