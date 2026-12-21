// Shapes for ice.refracting-spider-legs: a fan of jointed crystal-leg limbs, prismatic split rays,
// twinkling joint glints and a jagged ground frost ring.
import { defineShape } from '../core/define.ts';

// Shared capsule helper: distance, along fraction, signed cross offset (in radii) for a tapered crystal segment.
const GEO = `vec3 isSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  vec2 dv = pa - ba * h;
  float r = max(mix(ra, rb, h), 1e-4);
  vec2 nrm = normalize(vec2(-ba.y, ba.x) + vec2(1e-5, 0.0));
  return vec3(length(dv) - r, h, dot(dv, nrm) / r);
}`;

export const iceSpiderLegs = defineShape({
  name: 'ice-spider-legs',
  about: 'A fan of jointed crystal legs with faceted ice bodies, refracted prism bands and a faceted hub gem.',
  params: { pairs: 4, arch: 1, splay: 1, girth: 1, open: 1, prism: 1, sweep: 0.5 },
  glsl: `${GEO}
vec4 shape(vec2 uv) {
  float pairs = clamp(p_pairs, 3.0, 5.0);
  vec2 p = vec2(abs(uv.x), uv.y);
  vec2 hub = vec2(0.0, -0.30);
  float seedA = (PLAY - 0.5) * 0.11;
  float seedH = 0.94 + 0.10 * fract(PLAY * 7.13);
  float dAll = 10.0;
  float bT = 0.0;
  float bQ = 0.0;
  float bSeg = 0.0;
  float bLeg = 0.0;
  float bG = 0.0;
  for (int li = 0; li < 5; li++) {
    if (float(li) + 0.5 < pairs) {
      float t = float(li) / max(pairs - 1.0, 1.0);
      float phi = 0.52 + t * 0.72 * p_splay + seedA;
      float xt = 0.84 * sin(phi) * seedH;
      float af = mix(1.0, 0.72, t);
      float delay = 0.10 * t;
      float g = clamp((p_open - delay) / (1.0 - delay), 0.0, 1.12);
      vec2 k1b = vec2(xt * 0.70, -0.30 + p_arch * 0.80 * af * seedH);
      vec2 k2b = vec2(xt * 0.92, -0.30 + p_arch * 0.42 * af * seedH);
      float raised = 1.0 - step(0.001, t);
      vec2 tb = vec2(xt * mix(1.0, 0.94, raised), mix(-0.86, -0.06, raised));
      vec2 k1 = hub + (k1b - hub) * g;
      vec2 k2 = hub + (k2b - hub) * g;
      vec2 tip = hub + (tb - hub) * g;
      float thick = p_girth * clamp(g, 0.0, 1.0);
      float rH = 0.058 * thick;
      float rA = 0.048 * thick;
      float rB = 0.036 * thick;
      float rT = 0.008 * thick;
      float minR = PIXEL * 0.55 * smoothstep(0.02, 0.22, g);
      rH = max(rH, minR);
      rA = max(rA, minR);
      rB = max(rB, minR * 0.8);
      rT = max(rT, minR * 0.5);
      vec3 s0 = isSeg(p, hub, k1, rH, rA);
      vec3 s1 = isSeg(p, k1, k2, rA, rB);
      vec3 s2 = isSeg(p, k2, tip, rB, rT);
      float dl = s0.x;
      float lt = s0.y * 0.36;
      float lq = s0.z;
      float lseg = 0.0;
      if (s1.x < dl) { dl = s1.x; lt = 0.36 + s1.y * 0.32; lq = s1.z; lseg = 1.0; }
      if (s2.x < dl) { dl = s2.x; lt = 0.68 + s2.y * 0.32; lq = s2.z; lseg = 2.0; }
      float rK1 = 0.062 * thick;
      float dk1 = length(p - k1) - rK1;
      if (dk1 < dl) { dl = dk1; lt = 0.36; lq = (p.x - k1.x) / max(rK1, 1e-4); lseg = 3.0; }
      float rK2 = 0.050 * thick;
      float dk2 = length(p - k2) - rK2;
      if (dk2 < dl) { dl = dk2; lt = 0.68; lq = (p.y - k2.y) / max(rK2, 1e-4); lseg = 4.0; }
      if (dl < dAll) { dAll = dl; bT = lt; bQ = lq; bSeg = lseg; bLeg = float(li); bG = g; }
    }
  }
  float hubPulse = clamp(p_open * 2.4, 0.0, 1.0);
  float hubR = 0.135 * p_girth * hubPulse;
  vec2 hq = p - hub;
  float dHub = abs(hq.x) + abs(hq.y) * 0.80 - hubR;
  if (dHub < dAll) { dAll = dHub; bT = 0.06; bQ = hq.x / max(hubR, 1e-4); bSeg = 5.0; bLeg = 9.0; bG = hubPulse; }
  float tone = 0.5;
  if (bSeg < 2.5) {
    float f1 = floor(bT * 7.0 + bLeg * 1.9 + bSeg * 1.7);
    float f2 = floor(bQ * 1.55 + 1.55);
    float h1 = hash21(vec2(f1 + 0.5, bLeg * 3.1 + 1.0));
    float h2 = hash21(vec2(f2 + bLeg * 2.3, f1 + 0.5));
    tone = 0.22 + 0.42 * h1 + 0.36 * h2;
  } else if (bSeg < 4.5) {
    tone = 0.58 + 0.26 * hash21(vec2(bSeg * 2.0 + bLeg * 1.3, 0.5));
  } else {
    tone = 0.30 + 0.46 * step(0.0, hq.x * hq.y) + 0.18 * smoothstep(0.0, 0.05, abs(hq.y));
  }
  if (EDGE < 0.2) tone = floor(tone * 4.0 + 0.5) * 0.25;
  float dsp = 0.090 * p_prism;
  float bw = 0.055 + 0.040 * p_prism;
  float bc = bT + 0.34 * bQ * bQ - 0.14 * bQ - p_sweep;
  float band = exp(-(bc * bc) / max(bw * bw, 1e-4));
  float bl = exp(-((bc + dsp) * (bc + dsp)) / max(bw * bw * 0.20, 1e-4));
  float br = exp(-((bc - dsp) * (bc - dsp)) / max(bw * bw * 0.20, 1e-4));
  if (EDGE < 0.2) { band = step(0.5, band); bl = step(0.5, bl); br = step(0.5, br); }
  vec3 body = mix(c1, c0, clamp(tone, 0.0, 1.0));
  body = mix(body, c2, clamp(0.94 * band, 0.0, 1.0));
  body = mix(body, c0, clamp(0.95 * bl, 0.0, 1.0));
  body = mix(body, c1, clamp(0.88 * br, 0.0, 1.0));
  float rim = smoothstep(0.62, 1.0, abs(bQ));
  body = mix(body, mix(c0, c2, 0.5), 0.42 * rim);
  float inkK = clamp(2.0 / max(p_girth * clamp(bG, 0.12, 1.0), 0.12), 1.0, 3.5);
  float cover = fillw(dAll, 0.12) * step(0.004, bG);
  vec3 col = inked(body, dAll * inkK);
  float glowAmt = smoothstep(0.15, 0.4, EDGE);
  float haloA = glowAmt * 0.38 * halo(max(dAll, 0.0), 0.14) * (1.0 - smoothstep(0.84, 1.0, max(abs(p.x), abs(uv.y))));
  float a = max(cover, haloA);
  vec3 rgb = mix(mix(c0, c2, 0.45), col, clamp(cover / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

export const iceSpiderPrism = defineShape({
  name: 'ice-spider-prism',
  about: 'Three split prismatic light rays fanning from the hub and from each knee joint of the ice spider.',
  params: { pairs: 4, arch: 1, splay: 1, open: 1, prism: 1, sweep: 0.5, flash: 1 },
  glsl: `${GEO}
vec4 shape(vec2 uv) {
  float pairs = clamp(p_pairs, 3.0, 5.0);
  vec2 p = vec2(abs(uv.x), uv.y);
  vec2 hub = vec2(0.0, -0.30);
  float fl = clamp(p_flash, 0.0, 1.0);
  float dAll = 10.0;
  vec3 colAll = c0;
  float latLen = (0.34 + 0.24 * p_prism) * smoothstep(0.0, 0.18, fl);
  float sway = 0.07 * sin(p_sweep * 6.2831853 + PLAY * 6.2831853);
  float w0f = (0.005 + 0.006 * p_prism) * smoothstep(0.0, 0.25, fl);
  for (int si = 0; si < 2; si++) {
    float side = float(si) * 2.0 - 1.0;
    for (int j = 0; j < 3; j++) {
      float el = 0.12 + 0.28 * float(j) + sway * (0.5 + 0.5 * float(j));
      vec2 dir = vec2(side * cos(el), sin(el));
      vec2 q = p - (hub + vec2(side * 0.12, 0.0));
      float al = dot(q, dir);
      float sd = dot(q, vec2(dir.y, -dir.x));
      float halfW = w0f + max(al, 0.0) * (0.010 + 0.012 * p_prism);
      float len = latLen * (1.0 - 0.10 * float(j));
      float d = max(abs(sd) - halfW, max(-al, al - len));
      if (d < dAll) {
        dAll = d;
        if (j == 0) colAll = c2;
        else if (j == 1) colAll = c0;
        else colAll = c1;
      }
    }
  }
  float seedA = (PLAY - 0.5) * 0.11;
  float seedH = 0.94 + 0.10 * fract(PLAY * 7.13);
  for (int li = 0; li < 5; li++) {
    if (float(li) + 0.5 < pairs) {
      float t = float(li) / max(pairs - 1.0, 1.0);
      float phi = 0.52 + t * 0.72 * p_splay + seedA;
      float xt = 0.84 * sin(phi) * seedH;
      float af = mix(1.0, 0.72, t);
      float delay = 0.10 * t;
      float g = clamp((p_open - delay) / (1.0 - delay), 0.0, 1.12);
      if (g > 0.35) {
        vec2 k1b = vec2(xt * 0.70, -0.30 + p_arch * 0.80 * af * seedH);
        vec2 k1 = hub + (k1b - hub) * g;
        vec2 dd = normalize(k1 - hub + vec2(0.0, 0.002));
        float baseA = atan(dd.y, dd.x);
        for (int j = 0; j < 3; j++) {
          float ang = baseA + (float(j) - 1.0) * (0.16 + 0.18 * p_prism);
          vec2 dir = vec2(cos(ang), sin(ang));
          vec2 q = p - k1;
          float al = dot(q, dir);
          float sd = dot(q, vec2(dir.y, -dir.x));
          float L = (0.10 + 0.12 * (1.0 - t)) * fl * (0.55 + 0.45 * clamp(g, 0.0, 1.0));
          float w0 = (0.005 + 0.006 * p_prism) * smoothstep(0.0, 0.25, fl);
          float halfW = w0 + max(al, 0.0) * (0.026 + 0.030 * p_prism);
          float d = max(abs(sd) - halfW, max(-al, al - L));
          if (d < dAll) {
            dAll = d;
            if (j == 0) colAll = c2;
            else if (j == 1) colAll = c0;
            else colAll = c1;
          }
        }
      }
    }
  }
  float cov = fillw(dAll, 0.07) * step(0.004, fl);
  float glowAmt = smoothstep(0.15, 0.4, EDGE);
  float haloA = glowAmt * 0.28 * halo(max(dAll, 0.0), 0.15) * (1.0 - smoothstep(0.84, 1.0, max(abs(p.x), abs(uv.y))));
  float a = max(cov, haloA);
  vec3 rgb = mix(mix(c0, colAll, 0.5), colAll, clamp(cov / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

export const iceSpiderGlints = defineShape({
  name: 'ice-spider-glints',
  about: 'Four-point frost star glints twinkling at the hub, knees, second joints and leg tips.',
  params: { pairs: 4, arch: 1, splay: 1, open: 1, glint: 1, phase: 0, flash: 1 },
  glsl: `${GEO}
vec4 shape(vec2 uv) {
  float pairs = clamp(p_pairs, 3.0, 5.0);
  vec2 p = vec2(abs(uv.x), uv.y);
  vec2 hub = vec2(0.0, -0.30);
  float fl = clamp(p_flash, 0.0, 1.0);
  vec3 colAll = mix(c2, c0, 0.45);
  float tw0 = 0.55 + 0.45 * sin(6.2831853 * (p_phase * 0.7 + 0.13 + PLAY));
  float R0 = 0.10 * p_glint * fl * tw0 * clamp(p_open * 1.6, 0.0, 1.0);
  vec2 dh = abs(p - hub);
  float dAll = sqrt(dh.x) + sqrt(dh.y) - sqrt(max(R0, 1e-5));
  float seedA = (PLAY - 0.5) * 0.11;
  float seedH = 0.94 + 0.10 * fract(PLAY * 7.13);
  for (int li = 0; li < 5; li++) {
    if (float(li) + 0.5 < pairs) {
      float t = float(li) / max(pairs - 1.0, 1.0);
      float phi = 0.52 + t * 0.72 * p_splay + seedA;
      float xt = 0.84 * sin(phi) * seedH;
      float af = mix(1.0, 0.72, t);
      float delay = 0.10 * t;
      float g = clamp((p_open - delay) / (1.0 - delay), 0.0, 1.12);
      vec2 k1b = vec2(xt * 0.70, -0.30 + p_arch * 0.80 * af * seedH);
      vec2 k2b = vec2(xt * 0.92, -0.30 + p_arch * 0.42 * af * seedH);
      float raised = 1.0 - step(0.001, t);
      vec2 tb = vec2(xt * mix(1.0, 0.94, raised), mix(-0.86, -0.06, raised));
      vec2 k1 = hub + (k1b - hub) * g;
      vec2 k2 = hub + (k2b - hub) * g;
      vec2 tip = hub + (tb - hub) * g;
      float gk = clamp(g, 0.0, 1.0);
      float tw = 0.5 + 0.5 * sin(6.2831853 * (p_phase + t * 0.37 + PLAY * 1.7));
      float twT = 0.5 + 0.5 * sin(6.2831853 * (p_phase + t * 0.37 + 0.31 + PLAY * 1.7));
      float RK = 0.085 * p_glint * gk * (0.22 + 0.78 * tw) * fl;
      float RT = 0.062 * p_glint * gk * (0.22 + 0.78 * twT) * fl;
      vec2 dk = abs(p - k1);
      float sk = sqrt(dk.x) + sqrt(dk.y) - sqrt(max(RK, 1e-5));
      if (sk < dAll) { dAll = sk; colAll = mix(c1, c0, 0.55); }
      vec2 d2 = abs(p - k2);
      float s2 = sqrt(d2.x) + sqrt(d2.y) - sqrt(max(RT * 0.8, 1e-5));
      if (s2 < dAll) { dAll = s2; colAll = mix(c1, c0, 0.35); }
      vec2 dt = abs(p - tip);
      float st = sqrt(dt.x) + sqrt(dt.y) - sqrt(max(RT, 1e-5));
      if (st < dAll) { dAll = st; colAll = mix(c2, c0, 0.45); }
    }
  }
  float cov = fillw(dAll, 0.05) * step(0.004, fl);
  float glowAmt = smoothstep(0.15, 0.4, EDGE);
  float haloA = glowAmt * 0.55 * halo(max(dAll, 0.0), 0.042) * fl;
  float a = max(cov, haloA);
  vec3 rgb = mix(c0, colAll, clamp(cov / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

export const iceSpiderFrost = defineShape({
  name: 'ice-spider-frost',
  about: 'A jagged ground frost ring with outward crystal spikes and radial spokes.',
  params: { radius: 0.85, width: 0.06, points: 8, grow: 1, spin: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float g = clamp(p_grow, 0.0, 1.05);
  float w = max(p_width, 0.0);
  float sec = 6.2831853 / max(p_points, 4.0);
  vec2 q = rot2(-p_spin) * uv;
  float r = length(q);
  float a = atan(q.y, q.x);
  float cell = floor(a / sec + 0.5);
  float la = a - cell * sec;
  float side = r * sin(la);
  float along = r * cos(la);
  float Rr = 0.86 * p_radius * g;
  float jag = 0.93 + 0.07 * sin(a * p_points * 2.0 + PLAY * 6.2831853);
  float ringD = abs(r - Rr * jag) - w * 0.5 * (0.55 + 0.45 * jag);
  float spikeL = Rr * 0.26;
  float ts = clamp((along - Rr * 0.80) / max(spikeL, 1e-4), 0.0, 1.0);
  float hw = Rr * 0.11 * (1.0 - ts) + 0.0035;
  float spikeD = max(abs(side) - hw, max(Rr * 0.80 - along, along - (Rr * 0.80 + spikeL)));
  float spokeD = max(abs(side) - w * 0.30, max(Rr * 0.20 - along, along - Rr * 0.82));
  float tone = clamp(0.30 + 0.42 * (0.5 + 0.5 * sin(a * 3.0 + PLAY * 6.2831853)) + 0.25 * (r / max(Rr, 0.05) - 0.6), 0.0, 1.0);
  if (EDGE < 0.2) tone = floor(tone * 4.0 + 0.5) * 0.25;
  float dAll = ringD;
  vec3 col = mix(c1, c0, tone);
  if (spikeD < dAll) { dAll = spikeD; col = mix(c2, c0, 0.35); }
  if (spokeD < dAll) { dAll = spokeD; col = mix(c0, c1, 0.5); }
  float alive = step(0.0004, w);
  float cov = fillw(dAll, 0.09) * alive;
  float inkK = clamp(0.16 / max(w, 0.012), 1.0, 5.0);
  vec3 colInk = inked(col, dAll * inkK);
  float glowAmt = smoothstep(0.15, 0.4, EDGE);
  float haloA = glowAmt * 0.45 * halo(max(dAll, 0.0), 0.10) * alive * (1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y))));
  float alpha = max(cov, haloA);
  vec3 rgb = mix(mix(c0, c2, 0.4), colInk, clamp(cov / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(rgb, alpha);
}`,
});
