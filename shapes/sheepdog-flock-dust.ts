// Shapes for nature.sheepdog-flock-dust: a huddled flock of woolly sheep, a running sheepdog, the flock's
// contact shadow and the stirred dust wake with paw prints on the pasture floor.
import { defineShape } from '../core/index.ts';

const CAPSULE = `float fcap(vec2 p, vec2 a, vec2 b, float wa, float wb) {
  vec2 v = b - a;
  float t = clamp(dot(p - a, v) / max(dot(v, v), 1e-5), 0.0, 1.0);
  return length(p - a - v * t) - mix(wa, wb, t);
}
float fell(vec2 p, vec2 c, vec2 r) {
  vec2 d = (p - c) / r;
  return (length(d) - 1.0) * min(r.x, r.y);
}
`;

/** A huddled flock of sheep standing on the pasture, heads dipping to graze, ears and tails twitching. */
export const flockSheep = defineShape({
  name: 'flock-sheep',
  about: 'A huddle of woolly sheep standing side by side, some heads dipped to graze, each sheep with its own fleece, face and short legs.',
  params: { count: 4, size: 0.6, spacing: 0.27, calm: 0 },
  glsl: `${CAPSULE}vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE / ((SIZE.x + SIZE.y) * 0.5);
  float ss = max(p_size, 0.05);
  float n = p_count;
  float seedR = floor(PLAY * 31.0) + 0.5;
  float feet = -0.46 * ss;
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  vec3 outC = vec3(0.0);
  float outA = 0.0;
  for (int idx = 0; idx < 6; idx++) {
    float fs = float(idx);
    float pairI = floor(fs * 0.5);
    float leftSide = mod(fs, 2.0) < 0.5 ? 1.0 : 0.0;
    float pairs = floor(n * 0.5);
    bool ok = pairI < pairs;
    float fi = leftSide > 0.5 ? pairI : (n - 1.0 - pairI);
    if (!ok && mod(n, 2.0) > 0.5 && idx == 5) { ok = true; fi = (n - 1.0) * 0.5; }
    if (ok) {
      float r1 = hash21(vec2(fi + 1.0, seedR));
      float r2 = hash21(vec2(fi + 13.0, seedR));
      float r3 = hash21(vec2(fi + 29.0, seedR));
      float mid = (n - 1.0) * 0.5;
      float side = fi < mid - 0.01 ? -1.0 : (fi > mid + 0.01 ? 1.0 : (r1 > 0.5 ? 1.0 : -1.0));
      float jit = (r2 - 0.5) * 0.045 * ss;
      vec2 centre = vec2((fi - (n - 1.0) * 0.5) * p_spacing + jit, feet);
      vec2 q = (p - centre) / ss;
      q.x *= side;
      float ph = r3 * 6.2831853;
      float cyc = 1.0 + floor(r2 * 2.0);
      float bob = 0.010 * sin(6.2831853 * U * cyc + ph);
      float grazAmt = r1 < 0.42 ? 0.16 : 1.0;
      float pulse = 0.5 + 0.5 * sin(6.2831853 * 2.0 * U + ph * 1.7 + 2.0);
      float g = smoothstep(0.52, 0.94, pulse) * grazAmt * (1.0 - 0.6 * p_calm);
      float flick = pow(max(0.0, sin(6.2831853 * 3.0 * U + ph * 2.3)), 12.0) * (1.0 - 0.7 * p_calm);
      float tw = 0.016 * sin(6.2831853 * 4.0 * U + ph * 3.1) * (1.0 - 0.6 * p_calm);

      vec2 b = q - vec2(0.0, bob);
      // Fleecy body: an oval under a ring of wool bumps and a top tuft.
      vec2 wc = vec2(-0.03, 0.50);
      float dW = fell(b, wc, vec2(0.36, 0.24));
      for (int k = 0; k < 8; k++) {
        float fa = float(k) * 0.785398 + 0.35;
        vec2 bc = wc + vec2(0.32 * cos(fa), 0.18 * sin(fa));
        float br = 0.132 + 0.02 * sin(fa * 3.0 + ph);
        dW = min(dW, length(b - bc) - br);
      }
      dW = min(dW, length(b - vec2(0.03, 0.74)) - 0.115);
      float dTail = length(b - vec2(-0.46 + tw, 0.57)) - 0.075;

      // Head group turned down about the neck pivot while grazing.
      float ang = 0.14 + 1.25 * g;
      vec2 h = rot2(-ang) * (b - vec2(0.24, 0.51)) + vec2(0.24, 0.51);
      float dFace = fcap(h, vec2(0.29, 0.565), vec2(0.46, 0.455), 0.108, 0.076);
      float dEarA = fcap(h, vec2(0.29, 0.63), vec2(0.15, 0.71), 0.058, 0.028);
      float dEarB = fcap(h, vec2(0.385, 0.635), vec2(0.50 + 0.02 * flick, 0.72 + 0.02 * flick), 0.052, 0.024);
      float dFore = length(h - vec2(0.265, 0.66)) - 0.062;
      float dEye = length(h - vec2(0.41, 0.52)) - 0.024;
      float dMuzzle = length(h - vec2(0.482, 0.445)) - 0.056;
      float dNose = length(h - vec2(0.505, 0.425)) - 0.024;

      float dLegs = 1e3;
      for (int L = 0; L < 4; L++) {
        float fx = L == 0 ? -0.235 : L == 1 ? -0.125 : L == 2 ? 0.155 : 0.265;
        float st = 0.014 * sin(6.2831853 * 4.0 * U + ph + float(L) * 1.6) * (1.0 - 0.6 * p_calm);
        dLegs = min(dLegs, fcap(q, vec2(fx, 0.26), vec2(fx + st, 0.06), 0.050, 0.044));
        dLegs = min(dLegs, length(q - vec2(fx + st, 0.047)) - 0.046);
      }

      vec3 wool = c0;
      wool = mix(wool, c1, (1.0 - smoothstep(0.54, 0.86, b.y)) * 0.26);
      wool = mix(wool, c2, (1.0 - smoothstep(0.20, 0.62, b.y)) * 0.74);
      wool = mix(wool, c0, smoothstep(0.72, 0.88, b.y) * 0.55);
      vec3 face = mix(c1, c0, 0.06);
      vec3 legP = mix(c1, c0, 0.08);
      vec3 earP = mix(c1, c0, 0.18);

      // Painter order per sheep: fleece, legs, face, ears, then eye and muzzle details.
      vec3 acc = vec3(0.0);
      float aa = 0.0;
      float dWool = min(min(dW, dTail), dFore);
      float dw = dWool * ss;
      float cw = fillw(dw, 0.09 * ss);
      float aw = max(cw, soft * 0.28 * halo(max(dw, 0.0), 0.13 * ss));
      vec3 woolC = mix(wool, inked(wool, dw), clamp(cw, 0.0, 1.0));
      acc = woolC * aw;
      aa = aw;

      float dl = dLegs * ss;
      float cl = fillw(dl, 0.07 * ss);
      vec3 legC = mix(legP, inked(legP, dl), clamp(cl, 0.0, 1.0));
      acc = legC * cl + acc * (1.0 - cl);
      aa = cl + aa * (1.0 - cl);

      float df = dFace * ss;
      float cf = fillw(df, 0.06 * ss);
      vec3 faceC = mix(face, inked(face, df), clamp(cf, 0.0, 1.0));
      acc = faceC * cf + acc * (1.0 - cf);
      aa = cf + aa * (1.0 - cf);

      float de = min(dEarA, dEarB) * ss;
      float ce = fillw(de, 0.05 * ss);
      vec3 earC = mix(earP, inked(earP, de), clamp(ce, 0.0, 1.0));
      acc = earC * ce + acc * (1.0 - ce);
      aa = ce + aa * (1.0 - ce);

      float dm = dMuzzle * ss;
      float cm = fillw(dm, 0.05 * ss);
      vec3 muzC = mix(face, c0, 0.55);
      acc = muzC * cm + acc * (1.0 - cm);
      aa = cm + aa * (1.0 - cm);

      float dEyeS = dEye * ss;
      float ceye = fillw(dEyeS, 0.04 * ss);
      acc = c2 * ceye + acc * (1.0 - ceye);
      aa = ceye + aa * (1.0 - ceye);

      float dNoseS = dNose * ss;
      float cnose = fillw(dNoseS, 0.04 * ss);
      acc = mix(face, c1, 0.35) * cnose + acc * (1.0 - cnose);
      aa = cnose + aa * (1.0 - cnose);

      outC = acc + outC * (1.0 - aa);
      outA = aa + outA * (1.0 - aa);
    }
  }
  if (!(outA > 0.002)) return vec4(0.0);
  return vec4(outC / outA, clamp(outA, 0.0, 1.0));
}`,
});

/** A lean herding dog in full gallop, facing +x, with a white ruff, blaze, socks and tail tip. */
export const sheepdogRun = defineShape({
  name: 'sheepdog-run',
  about: 'A lean sheepdog in a bounding gallop facing right, with a white chest ruff, snout blaze, socks and tail tip, and a collar at the neck.',
  params: { stride: 0, face: 1, calm: 0 },
  glsl: `${CAPSULE}vec4 shape(vec2 uv) {
  float face = p_face < 0.0 ? -1.0 : 1.0;
  vec2 q = vec2(uv.x * face, uv.y);
  float g = p_stride;
  float amp = 1.0 - 0.62 * p_calm;

  // Tail sweeping up and back from the rump, wagging with the stride.
  float tw = 0.24 * sin(g) * amp;
  vec2 tb = vec2(-0.34, 0.12);
  vec2 tr = rot2(tw) * (q - tb) + tb;
  float dTail = fcap(tr, vec2(-0.34, 0.12), vec2(-0.52, 0.30), 0.085, 0.068);
  dTail = min(dTail, fcap(tr, vec2(-0.52, 0.30), vec2(-0.68, 0.40), 0.068, 0.040));
  dTail = min(dTail, length(tr - vec2(-0.69, 0.41)) - 0.058);

  float dTorso = fcap(q, vec2(-0.30, 0.05), vec2(0.20, 0.07), 0.158, 0.142);
  dTorso = min(dTorso, length(q - vec2(0.25, 0.04)) - 0.162);
  float dNeck = fcap(q, vec2(0.24, 0.12), vec2(0.42, 0.31), 0.120, 0.090);
  float dHead = fcap(q, vec2(0.45, 0.33), vec2(0.66, 0.26), 0.098, 0.062);
  dHead = min(dHead, length(q - vec2(0.665, 0.255)) - 0.060);
  float earc = 0.03 * sin(g * 2.0) * amp;
  float dEarA = fcap(q, vec2(0.47, 0.40), vec2(0.53 + earc, 0.65), 0.066, 0.017);
  float dEarB = fcap(q, vec2(0.38, 0.42), vec2(0.415 + earc * 0.6, 0.61), 0.058, 0.015);

  float dLegs = 1e3;
  float dPaw = 1e3;
  float dFar = 1e3;
  for (int L = 0; L < 4; L++) {
    bool front = L < 2;
    float sd = (L == 0 || L == 2) ? -1.0 : 1.0;
    float hipx = front ? 0.15 + 0.02 * sd : -0.22 + 0.03 * sd;
    float hipy = front ? -0.01 : 0.02;
    float ph = g + (front ? 0.0 : 2.1) + sd * 0.55 + float(L) * 0.12;
    float fx = hipx + 0.21 * sin(ph) * (front ? 1.0 : 0.92) * amp;
    float lift = 0.20 * max(0.0, sin(ph - 0.5)) * amp;
    vec2 hip = vec2(hipx, hipy);
    vec2 foot = vec2(fx, -0.85 + lift);
    vec2 knee = 0.5 * (hip + foot) + vec2((front ? 0.035 : -0.045) * cos(ph) * amp, 0.02);
    float dl = fcap(q, hip, knee, 0.070, 0.058);
    dl = min(dl, fcap(q, knee, foot, 0.058, 0.047));
    dl = min(dl, length(q - foot - vec2(0.02, 0.012)) - 0.050);
    dLegs = min(dLegs, dl);
    if (L == 0 || L == 2) dFar = min(dFar, dl);
    dPaw = min(dPaw, length(q - foot - vec2(0.015, -0.004)) - 0.075);
  }

  float d = dTorso;
  vec3 body = mix(c0, c1, 0.08);
  body = mix(body, c2, 0.42 * (1.0 - smoothstep(-0.12, 0.10, q.y)));
  float bib = fell(q, vec2(0.30, 0.03), vec2(0.160, 0.170));
  body = mix(body, c1, (1.0 - smoothstep(-0.02, 0.025, bib)) * 0.94);
  float blaze = fcap(q, vec2(0.47, 0.37), vec2(0.69, 0.295), 0.028, 0.044);
  body = mix(body, c1, (1.0 - smoothstep(-0.018, 0.022, blaze)) * 0.88);
  vec3 paint = body;

  if (dNeck < d) { d = dNeck; paint = body; }
  if (dTail < d) {
    d = dTail;
    float tip = length(tr - vec2(-0.69, 0.41)) - 0.085;
    vec3 tp = mix(c0, c2, 0.30);
    tp = mix(tp, c1, (1.0 - smoothstep(-0.03, 0.03, tip)) * 0.95);
    paint = tp;
  }
  if (dHead < d) {
    d = dHead;
    float nose = length(q - vec2(0.715, 0.252)) - 0.036;
    vec3 hp = body;
    hp = mix(hp, c2, (1.0 - smoothstep(-0.015, 0.018, nose)) * 0.9);
    float eye = length(q - vec2(0.575, 0.378)) - 0.032;
    hp = mix(hp, c2, (1.0 - smoothstep(-0.012, 0.014, eye)) * 0.96);
    paint = hp;
  }
  float ears = min(dEarA, dEarB);
  if (ears < d) { d = ears; paint = mix(c0, c2, 0.22); }
  if (dLegs < d) {
    d = dLegs;
    vec3 lp = mix(c0, c2, 0.34);
    lp = mix(lp, c2, 0.40 * (1.0 - smoothstep(-0.86, -0.55, q.y)));
    lp = mix(lp, c1, (1.0 - smoothstep(-0.02, 0.028, dPaw)) * 0.92);
    if (dFar <= dLegs) lp = mix(lp, c2, 0.30);
    paint = lp;
  }
  // Collar band across the neck.
  float collar = fcap(q, vec2(0.285, 0.300), vec2(0.395, 0.155), 0.038, 0.038);
  paint = mix(paint, c2, (1.0 - smoothstep(-0.014, 0.016, collar)) * 0.85);

  float cov = fillw(d, 0.10);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float aura = soft * 0.26 * halo(max(d, 0.0), 0.11);
  float a = max(cov, aura);
  if (!(a > 0.002)) return vec4(0.0);
  vec3 solid = inked(paint, d);
  vec3 col = mix(paint, solid, clamp(cov, 0.0, 1.0));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** Contact shadow on the pasture floor under the whole huddle of sheep. */
export const flockShadows = defineShape({
  name: 'flock-shadows',
  about: 'Soft contact shadows pooled on the floor beneath a huddled flock, one oval under each sheep.',
  params: { count: 4, size: 0.6, spacing: 0.27 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE / ((SIZE.x + SIZE.y) * 0.5);
  float ss = max(p_size, 0.05);
  float n = p_count;
  float seedR = floor(PLAY * 31.0) + 0.5;
  float cov = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < n - 0.5) {
      float r1 = hash21(vec2(fi + 1.0, seedR));
      float r2 = hash21(vec2(fi + 13.0, seedR));
      float jit = (r2 - 0.5) * 0.045 * ss;
      vec2 c = vec2((fi - (n - 1.0) * 0.5) * p_spacing + jit, 0.0);
      float sz = 0.94 + 0.12 * r1;
      vec2 e = (p - c) / vec2(0.64 * ss * sz, 0.215 * ss * sz);
      float d = (length(e) - 1.0) * 0.215 * ss * sz;
      cov = max(cov, fillw(d, 0.32 * ss) + EDGE * 0.55 * halo(max(d, 0.0), 0.24 * ss));
    }
  }
  if (!(cov > 0.002)) return vec4(0.0);
  return vec4(c0, clamp(cov, 0.0, 1.0));
}`,
});

/** The stirred dust wake and paired paw prints trailing around the flock on the pasture floor. */
export const dustWake = defineShape({
  name: 'dust-wake',
  about: 'A row of billowing dust puffs and paired paw prints lying on the floor in a circuit around the flock, trailing behind a moving point.',
  params: { rx: 0.72, ry: 0.04, thick: 0.09, phase: 0, arc: 2.4, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE / ((SIZE.x + SIZE.y) * 0.5);
  float rx = max(p_rx, 1e-3);
  float ry = max(p_ry, 1e-3);
  float arc = max(p_arc, 0.08);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  vec3 acc = vec3(0.0);
  float aa = 0.0;

  // Row of billowing dust puffs trailing behind the moving point along the ellipse path.
  float ang = atan(p.y / ry, p.x / rx);
  float stepA = 0.175;
  float base = floor(ang / stepA);
  for (int j = -2; j <= 2; j++) {
    float k = base + float(j);
    float th = k * stepA;
    float lag = mod(p_phase - th, 6.2831853);
    if (lag < arc) {
      float life = clamp(1.0 - lag / arc, 0.0, 1.0);
      float h1 = hash21(vec2(k + 40.0, p_seed * 7.0));
      float h2 = hash21(vec2(k + 90.0, p_seed * 7.0));
      float r = p_thick * (0.30 + 0.90 * life) * (0.60 + 0.55 * h1);
      vec2 c = vec2(rx * cos(th), ry * sin(th));
      float d1 = length(p - c) - r;
      float d2 = length(p - c - vec2((h2 - 0.5) * r * 1.1, r * (0.30 + 0.55 * h2))) - r * 0.70;
      float d = min(d1, d2);
      if (d < r * 1.6 + 0.06) {
        float cov = fillw(d, 0.18);
        float aura = soft * 0.55 * halo(max(d, 0.0), r * 0.9 + 0.06) * (0.35 + 0.65 * life);
        float pa = max(cov, aura);
        vec3 pc = mix(c1, c0, smoothstep(0.10, 0.72, life));
        pc = mix(pc, c1, smoothstep(-r * 0.9, 0.0, d) * 0.40);
        vec3 solid = inked(pc, d);
        vec3 pcol = mix(pc, solid, clamp(cov, 0.0, 1.0));
        float paOut = soft > 0.5 ? pa : cov;
        acc = pcol * paOut + acc * (1.0 - paOut);
        aa = paOut + aa * (1.0 - paOut);
      }
    }
  }

  // Paired paw prints lingering just behind the end of the dust trail.
  float spacing = 0.3927;
  float lag = mod(p_phase - ang, 6.2831853);
  float m = floor(lag / spacing + 0.5);
  float lagP = m * spacing;
  if (lagP > arc * 0.80 && lagP < arc * 1.34) {
    float thp = p_phase - lagP;
    vec2 pc = vec2(rx * cos(thp), ry * sin(thp));
    vec2 tang = normalize(vec2(-rx * sin(thp), ry * cos(thp)) + vec2(1e-5, 0.0));
    vec2 nrm = vec2(-tang.y, tang.x);
    float ageP = clamp((lagP - arc * 0.80) / (arc * 0.54), 0.0, 1.0);
    float shrink = 1.0 - 0.50 * ageP;
    vec2 rel = p - pc;
    float al = dot(rel, tang);
    float ac = dot(rel, nrm);
    float d1 = length(vec2((al - 0.032) / (0.076 * shrink), (ac - 0.064 * shrink) / (0.042 * shrink))) - 1.0;
    float d2 = length(vec2((al + 0.032) / (0.076 * shrink), (ac + 0.064 * shrink) / (0.042 * shrink))) - 1.0;
    float dp = min(d1, d2) * 0.042 * shrink;
    float cp = fillw(dp, 0.09);
    if (cp > 0.002) {
      vec3 pcol = mix(c1, c2, 0.55 + 0.15 * (1.0 - ageP));
      vec3 solid = inked(pcol, dp);
      vec3 outP = mix(pcol, solid, clamp(cp, 0.0, 1.0));
      acc = outP * cp + acc * (1.0 - cp);
      aa = cp + aa * (1.0 - cp);
    }
  }
  if (!(aa > 0.002)) return vec4(0.0);
  return vec4(acc / aa, clamp(aa, 0.0, 1.0));
}`,
});
