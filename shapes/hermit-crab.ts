import { defineShape } from '../core/define.ts';

const SDF = `
float hcSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float hcSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float hcEll(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
`;

export const hermitTracks = defineShape({
  name: 'hermit-tracks',
  about: 'A shell drag furrow with scrape ridges and paired hermit-crab leg prints in sand, traced along a wandering path.',
  params: {
    len: 1.5, amp: 0.15, freq: 6.28, phase: 0, groove: 0.34, reach: 0.45,
    steps: 6, printR: 0.08, head: 1, tail: 0, lump: 0,
  },
  glsl: `${SDF}
float htPath(float s) {
  return p_amp * (sin(p_freq * s + p_phase) + 0.15 * sin(p_freq * 2.3 * s + p_phase * 1.9));
}
float htSlope(float s) {
  return p_amp * p_freq * (cos(p_freq * s + p_phase) + 0.345 * cos(p_freq * 2.3 * s + p_phase * 1.9)) / max(2.0 * p_len, 1e-3);
}
float htPrint(vec2 l, float r) {
  float d = hcEll(l, vec2(-0.08, -0.10) * r, vec2(0.36, 0.30) * r);
  d = hcSmin(d, hcSeg(l, vec2(0.00, 0.08) * r, vec2(0.84, 0.62) * r, 0.25 * r, 0.07 * r), 0.12 * r);
  d = hcSmin(d, hcSeg(l, vec2(-0.02, 0.22) * r, vec2(0.46, 0.92) * r, 0.22 * r, 0.06 * r), 0.12 * r);
  d = hcSmin(d, hcSeg(l, vec2(-0.20, 0.04) * r, vec2(-0.58, 0.48) * r, 0.20 * r, 0.06 * r), 0.12 * r);
  return d;
}
float htStation(vec2 q, float idx, out vec2 lOut, out float rOut) {
  lOut = vec2(0.0);
  rOut = 0.0;
  float si = (idx + 0.5) / p_steps;
  vec2 c = vec2(-p_len + 2.0 * p_len * si, htPath(si));
  vec2 dq = q - c;
  float sli = htSlope(si);
  vec2 tn = normalize(vec2(1.0, sli));
  vec2 nm = vec2(-tn.y, tn.x);
  float along = dot(dq, tn);
  float lat = dot(dq, nm);
  float rb = 1.55 * p_printR;
  if (abs(along) > rb || abs(abs(lat) - p_reach) > rb) return 20.0;
  float a = clamp((p_head - si) / 0.07, 0.0, 1.0);
  float b = clamp((si - p_tail) / 0.13, 0.0, 1.0);
  float vis = a * b;
  if (vis <= 0.015) return 20.0;
  float rs = p_printR * vis;
  float stag = 0.05 * vis;
  vec2 lr = vec2(along + stag, lat - p_reach);
  vec2 ll = vec2(along - stag, -lat - p_reach);
  float dr = htPrint(lr, rs);
  float dl = htPrint(ll, rs);
  if (dr < dl) { lOut = lr; rOut = rs; return dr; }
  lOut = ll; rOut = rs;
  return dl;
}
vec4 shape(vec2 uv) {
  float border = 1.0 - smoothstep(0.92, 0.99, max(abs(uv.x), abs(uv.y)));
  if (border <= 0.002) return vec4(0.0);
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float s = clamp((q.x + p_len) / max(2.0 * p_len, 1e-4), 0.0, 1.0);
  float yc = htPath(s);
  float sl = htSlope(s);
  float inv = inversesqrt(1.0 + sl * sl);
  float across = (q.y - yc) * inv;
  float halfG = p_groove * 0.5;
  float alive = clamp((p_head - s) / 0.04, 0.0, 1.0) * clamp((s - p_tail) / 0.10, 0.0, 1.0);
  vec3 col = c1;
  float cover = 0.0;

  // Cut furrow dragged by the shell: drag ridges, grit and a lit lip along the cut edge.
  float inF = abs(across) - halfG;
  if (inF < 0.03 && alive > 0.002) {
    float fcov = fillw(inF, 0.14) * alive * border;
    if (fcov > 0.002) {
      float n = across / max(halfG, 1e-3);
      float rphase = s * 28.0 + p_lump + 2.6 * n * n + 0.9 * sin(s * 6.3 + p_lump * 1.7);
      float ridge = sin(rphase);
      float grit = vnoise(q * 46.0 + p_lump) - 0.5;
      float crest = smoothstep(0.05, 0.9, ridge);
      float trough = smoothstep(-0.1, -0.9, ridge);
      vec3 fc = mix(c1, c0, 0.18 + 0.14 * grit);
      fc = mix(fc, mix(c1, c1 * 0.45, 0.65), trough * 0.60);
      fc = mix(fc, c2, crest * 0.55);
      float wallLit = clamp(0.5 - 0.55 * n, 0.0, 1.0);
      fc = mix(fc, c0, wallLit * 0.22);
      float lip = smoothstep(halfG - 0.038, halfG - 0.004, abs(across));
      fc = mix(fc, c2, lip * 0.42);
      col = mix(col, fc, fcov);
      cover = max(cover, fcov);
    }
  }

  // Paired leg prints, two per stride station, alternating either side of the trail.
  vec2 bl = vec2(0.0);
  float br = 0.0;
  float bd = 20.0;
  float jf = ((q.x + p_len) / max(2.0 * p_len, 1e-4)) * p_steps;
  float i0 = floor(jf);
  for (int k = -2; k <= 2; k++) {
    float idx = i0 + float(k);
    if (idx >= 0.0 && idx < p_steps) {
      vec2 tl = vec2(0.0);
      float tr = 0.0;
      float d = htStation(q, idx, tl, tr);
      if (d < bd) { bd = d; bl = tl; br = tr; }
    }
  }
  if (br > 0.0 && bd < br * 0.36) {
    vec2 cn = normalize(bl / br + vec2(1e-4, 0.0));
    vec2 sun = normalize(vec2(-0.55, 0.82));
    float sf = dot(cn, sun);
    float rimW = 0.22 * br;
    float pcov = fillw(bd - rimW, 0.16) * border;
    if (pcov > 0.002) {
      float inDent = 1.0 - smoothstep(-0.03 * br, 0.03 * br, bd);
      float lipLit = clamp(0.5 + 0.5 * sf, 0.0, 1.0);
      vec3 lipCol = mix(mix(c1, c0, 0.45), c2, step(0.58, lipLit) * 0.90);
      float wallLit = clamp(0.5 - 0.5 * sf, 0.0, 1.0);
      vec3 dentCol = mix(mix(c1, c1 * 0.30, 0.78), c0, wallLit * smoothstep(-0.60 * br, -0.05 * br, bd) * 0.55);
      dentCol = mix(dentCol, c1, 0.16 * (vnoise(bl * 34.0 + p_lump) - 0.5));
      vec3 pcol = mix(lipCol, dentCol, inDent);
      col = mix(col, pcol, pcov);
      cover = max(cover, pcov);
    }
  }
  return vec4(col, cover);
}`,
});

export const hermitHeap = defineShape({
  name: 'hermit-heap',
  about: 'A pushed-up ridge of sand shoved ahead of the dragging shell, lit on its crest and tailing back into the furrow.',
  params: { lump: 0 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float mound = length(vec2((p.x - 0.12) * 1.0, p.y * 1.15)) - 0.58;
  float tail = hcEll(p, vec2(-0.44, 0.0), vec2(0.46, 0.46));
  float d = hcSmin(mound, tail, 0.16);
  float cov = fill(d) * (1.0 - smoothstep(0.90, 0.99, max(abs(uv.x), abs(uv.y))));
  if (cov <= 0.002) return vec4(0.0);
  vec2 g = normalize(vec2((p.x - 0.06) * 1.0, p.y * 1.2) + vec2(1e-4, 0.0));
  float lit = clamp(0.5 + 0.55 * dot(g, normalize(vec2(0.45, 0.89))), 0.0, 1.0);
  vec3 col = mix(c1 * 0.75, c0, smoothstep(-0.60, 0.10, d));
  col = mix(col, c2, smoothstep(0.55, 0.95, lit) * smoothstep(-0.10, -0.52, d) * 0.8);
  float grain = vnoise(p * 24.0 + p_lump) - 0.5;
  col = mix(col, c0, 0.16 * grain);
  col = inked(col, d * 1.6);
  return vec4(col, cov);
}`,
});


export const hermitShell = defineShape({
  name: 'hermit-shell',
  about: 'A spiral shell carried on the crab back: a big body whorl with a dark aperture and two smaller coils rising to a spire.',
  params: { lump: 0 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  float aw = max(0.5, ASPECT);
  vec2 p = vec2(uv.x * aw, uv.y) * 1.12;
  float dBody = hcEll(p, vec2(0.10, -0.20), vec2(0.74, 0.68));
  float dW2 = hcEll(p, vec2(-0.26, 0.42), vec2(0.48, 0.42));
  float dW3 = hcEll(p, vec2(-0.50, 0.72), vec2(0.27, 0.24));
  float dW4 = hcEll(p, vec2(-0.66, 0.86), vec2(0.13, 0.12));
  float dAp = hcEll(p, vec2(0.42, -0.44), vec2(0.34, 0.30));
  float dApIn = hcEll(p, vec2(0.40, -0.44), vec2(0.24, 0.21));
  float d = hcSmin(dBody, dW2, 0.10);
  d = hcSmin(d, dW3, 0.10);
  d = hcSmin(d, dW4, 0.08);
  d = min(d, dAp * 1.35 + 0.055);
  float cov = fill(d);
  if (cov <= 0.002) return vec4(0.0);
  vec2 sun = normalize(vec2(-0.45, 0.89));
  vec2 g = normalize(p - vec2(0.05, -0.22) + vec2(1e-4, 0.0));
  float lit = clamp(0.5 + 0.5 * dot(g, sun), 0.0, 1.0);
  vec3 col = mix(c0 * 0.48, c0, smoothstep(0.15, 0.85, lit));
  col = mix(col, c2, smoothstep(0.78, 1.0, lit) * 0.55);
  float rr = length(p - vec2(0.10, -0.20));
  float ang = atan(p.y + 0.20, p.x - 0.10);
  float ridge = sin(rr * 22.0 - ang * 3.0 + p_lump);
  col = mix(col, c2, smoothstep(0.55, 0.95, ridge) * 0.18);
  col = mix(col, c0 * 0.38, smoothstep(-0.45, -0.95, ridge) * 0.45);
  float seam1 = 1.0 - smoothstep(0.02, 0.055, abs(rr - 0.62));
  float seam2 = 1.0 - smoothstep(0.02, 0.05, abs(length(p - vec2(-0.26, 0.42)) - 0.37));
  float seam3 = 1.0 - smoothstep(0.015, 0.04, abs(length(p - vec2(-0.50, 0.72)) - 0.20));
  float seams = max(seam1, max(seam2, seam3));
  col = mix(col, c1 * 0.55, seams * 0.60);
  if (dAp < 0.06) {
    vec2 an = normalize(p - vec2(0.42, -0.44) + vec2(1e-4, 0.0));
    float lipLit = clamp(0.5 - 0.5 * dot(an, sun), 0.0, 1.0);
    vec3 lip = mix(c0 * 0.72, c2, smoothstep(0.40, 0.95, lipLit));
    vec3 mouth = c1 * 0.34;
    col = mix(col, lip, fillw(dAp, 0.35));
    col = mix(col, mouth, fillw(dApIn, 0.30));
  }
  col = inked(col, d * 1.8);
  return vec4(col, cov);
}`,
});

export const hermitCrab = defineShape({
  name: 'hermit-crab',
  about: 'Front of a hermit crab emerging from its shell: spiral lip, carapace, eye stalks, antennae and two snapping claws.',
  params: { open: 0.35, gaze: 0, twitch: 0 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  float aw = max(0.5, ASPECT);
  vec2 p = vec2(uv.x * aw, uv.y);
  float open = clamp(p_open, 0.0, 1.0);
  float gaze = clamp(p_gaze, -1.0, 1.0);
  float tw = clamp(p_twitch, -1.0, 1.0);

  float dAperOut = hcEll(p, vec2(-0.50, 0.04), vec2(0.50, 0.60));
  float dAperIn = hcEll(p, vec2(-0.47, 0.02), vec2(0.34, 0.43));
  float dBody = hcEll(p, vec2(0.02, 0.02), vec2(0.42, 0.40));
  vec2 e1 = vec2(-0.13 + 0.03 * tw, 0.68);
  vec2 e2 = vec2(0.18 + 0.05 * tw, 0.70);
  float dStalk1 = hcSeg(p, vec2(-0.14, 0.30), e1, 0.075, 0.06);
  float dStalk2 = hcSeg(p, vec2(0.13, 0.30), e2, 0.075, 0.06);
  float dEye1 = length(p - e1) - 0.11;
  float dEye2 = length(p - e2) - 0.11;
  vec2 wrist = vec2(0.72, 0.22);
  float dArm = hcSeg(p, vec2(0.30, 0.10), wrist, 0.15, 0.105);
  float dPalm = hcEll(p, vec2(0.63, 0.22), vec2(0.24, 0.20));
  vec2 tipF = vec2(1.02, 0.36);
  float angM = -0.10 - 0.55 * open;
  vec2 tipM = wrist + 0.34 * vec2(cos(angM), sin(angM));
  float dFingerF = hcSeg(p, vec2(0.80, 0.31), tipF, 0.09, 0.025);
  float dFingerM = hcSeg(p, vec2(0.80, 0.16), tipM, 0.085, 0.025);
  float dLimb = hcEll(p, vec2(0.44, -0.19), vec2(0.22, 0.12));
  float dToe1 = hcSeg(p, vec2(0.60, -0.17), vec2(0.88, -0.11), 0.055, 0.02);
  float dToe2 = hcSeg(p, vec2(0.58, -0.23), vec2(0.82, -0.27), 0.05, 0.02);

  float dSil = dAperOut;
  dSil = min(dSil, dBody);
  dSil = min(dSil, dStalk1);
  dSil = min(dSil, dStalk2);
  dSil = min(dSil, dEye1);
  dSil = min(dSil, dEye2);
  dSil = min(dSil, dArm);
  dSil = min(dSil, dPalm);
  dSil = min(dSil, dFingerF);
  dSil = min(dSil, dFingerM);
  dSil = min(dSil, dLimb);
  dSil = min(dSil, dToe1);
  dSil = min(dSil, dToe2);
  float cov = fill(dSil);
  if (cov <= 0.002) return vec4(0.0);
  vec2 sun = normalize(vec2(-0.45, 0.89));
  vec3 col = c0;

  // Shell lip and dark aperture mouth on the left.
  if (dAperOut < 0.03) {
    vec2 an = normalize(p - vec2(-0.50, 0.04) + vec2(1e-4, 0.0));
    float lipLit = clamp(0.5 + 0.5 * dot(an, sun), 0.0, 1.0);
    vec3 lipCol = mix(c0 * 0.62, c2, smoothstep(0.40, 0.95, lipLit));
    float band = 0.92 + 0.08 * sin(length((p - vec2(-0.50, 0.04)) * vec2(1.0, 0.86)) * 58.0);
    lipCol = lipCol * band;
    vec3 mouth = c1 * 0.34;
    float mouthCov = fillw(dAperIn, 0.30);
    col = mix(lipCol, mouth, mouthCov);
  }
  // Carapace.
  if (dBody < 0.02) {
    vec2 bn = normalize(p - vec2(0.02, 0.02) + vec2(1e-4, 0.0));
    float bl = clamp(0.5 + 0.5 * dot(bn, sun), 0.0, 1.0);
    vec3 bc = mix(c0 * 0.50, c0, smoothstep(0.12, 0.80, bl));
    bc = mix(bc, c2, smoothstep(0.74, 1.0, bl) * 0.62);
    bc = mix(bc, c2, 0.10 * max(0.0, vnoise(p * 18.0 + SEED * 7.0) - 0.62));
    bc = mix(bc, c0 * 0.32, smoothstep(-0.18, -0.38, p.y) * 0.60);
    col = mix(col, bc, fillw(dBody, 0.45));
  }
  // Eye stalks and eyes.
  float dStalk = min(dStalk1, dStalk2);
  if (dStalk < 0.02) {
    float sl = clamp(0.50 + 0.55 * (p.y - 0.30), 0.0, 1.0);
    vec3 sc = mix(c0 * 0.55, c0, sl);
    sc = mix(sc, c2, smoothstep(0.85, 1.0, sl) * 0.5);
    col = mix(col, sc, fillw(dStalk, 0.22));
  }
  for (int i = 0; i < 2; i++) {
    vec2 e = i == 0 ? e1 : e2;
    float dEye = length(p - e) - 0.11;
    if (dEye < 0.02) {
      vec2 en = normalize(p - e + vec2(1e-4, 0.0));
      float el = clamp(0.5 + 0.5 * dot(en, sun), 0.0, 1.0);
      vec3 ec = mix(c0 * 0.72, c2, smoothstep(0.35, 0.9, el));
      vec2 pu = e + vec2(0.035 + 0.03 * gaze, 0.01);
      vec2 gl = e + vec2(-0.02 + 0.02 * gaze, 0.05);
      ec = mix(ec, c1 * 0.28, 1.0 - smoothstep(0.050, 0.062, length(p - pu)));
      ec = mix(ec, c2, 1.0 - smoothstep(0.022, 0.030, length(p - gl)));
      col = mix(col, ec, fillw(dEye, 0.22));
    }
  }
  // Claws and small lower limb.
  float dClaw = min(min(dArm, dPalm), min(dFingerF, dFingerM));
  if (dClaw < 0.02) {
    vec2 cn = normalize(p - vec2(0.63, 0.22) + vec2(1e-4, 0.0));
    float cl = clamp(0.5 + 0.5 * dot(cn, sun), 0.0, 1.0);
    vec3 cc = mix(c0 * 0.52, c0, smoothstep(0.18, 0.88, cl));
    cc = mix(cc, c2, smoothstep(0.76, 1.0, cl) * 0.60);
    float tips = smoothstep(0.80, 1.04, p.x);
    cc = mix(cc, c2, 0.50 * tips);
    col = mix(col, cc, fillw(dClaw, 0.32));
  }
  float dLow = min(min(dLimb, dToe1), dToe2);
  if (dLow < 0.02) {
    float ll = clamp(0.55 + 0.45 * (p.y + 0.20) * 4.0, 0.0, 1.0);
    vec3 lc = mix(c0 * 0.52, c0, ll);
    col = mix(col, lc, fillw(dLow, 0.25));
  }
  col = inked(col, dSil * 1.9);

  // Thin antennae in front of the face, drawn without ink so they stay readable.
  vec2 a0 = vec2(0.34, 0.15);
  vec2 a1 = vec2(0.68, 0.36 + 0.05 * tw);
  vec2 a2 = vec2(0.97, 0.46 + 0.10 * tw);
  vec2 b1 = vec2(0.62, 0.10);
  vec2 b2 = vec2(0.92, 0.06 + 0.09 * tw);
  float dAnt = min(hcSeg(p, a0, a1, 0.034, 0.026), hcSeg(p, a1, a2, 0.026, 0.014));
  dAnt = min(dAnt, min(hcSeg(p, a0, b1, 0.032, 0.024), hcSeg(p, b1, b2, 0.024, 0.014)));
  float ac = fillw(dAnt, 0.08);
  if (ac > 0.002) {
    col = mix(col, mix(c0 * 0.7, c2, 0.35), ac);
    cov = max(cov, ac);
  }
  return vec4(col, cov);
}`,
});

export const hermitCrabLegs = defineShape({
  name: 'hermit-crab-legs',
  about: 'Four jointed walking legs of a hermit crab, swinging and lifting in a scuttling gait.',
  params: { gait: 0, swing: 1 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  float aw = max(0.5, ASPECT);
  vec2 p = vec2(uv.x * aw, uv.y);
  float g = p_gait;
  float amp = clamp(p_swing, 0.0, 1.5);
  float ph0 = g;
  float ph1 = g + 3.1416;
  float ph2 = g + 3.1416;
  float ph3 = g;
  float s0 = sin(ph0), s1 = sin(ph1), s2 = sin(ph2), s3 = sin(ph3);
  float l0 = max(0.0, sin(ph0 + 0.9)) * 0.16 * amp;
  float l1 = max(0.0, sin(ph1 + 0.9)) * 0.16 * amp;
  float l2 = max(0.0, sin(ph2 + 0.9)) * 0.16 * amp;
  float l3 = max(0.0, sin(ph3 + 0.9)) * 0.16 * amp;
  vec2 f0 = vec2(-0.70 + 0.14 * s0 * amp, -0.84 + l0);
  vec2 f1 = vec2(-0.38 + 0.15 * s1 * amp, -0.88 + l1);
  vec2 f2 = vec2(0.36 + 0.15 * s2 * amp, -0.86 + l2);
  vec2 f3 = vec2(0.66 + 0.14 * s3 * amp, -0.82 + l3);
  vec2 k0 = vec2(-0.80 + 0.06 * s0 * amp, -0.14 + 0.05 * l0);
  vec2 k1 = vec2(-0.50 + 0.06 * s1 * amp, -0.30 + 0.05 * l1);
  vec2 k2 = vec2(0.44 + 0.06 * s2 * amp, -0.24 + 0.05 * l2);
  vec2 k3 = vec2(0.70 + 0.06 * s3 * amp, -0.18 + 0.05 * l3);
  vec2 h0 = vec2(-0.46, 0.24), h1 = vec2(-0.20, 0.16), h2 = vec2(0.10, 0.16), h3 = vec2(0.28, 0.24);
  float d0 = min(hcSeg(p, h0, k0, 0.10, 0.085), hcSeg(p, k0, f0, 0.085, 0.03));
  float d1 = min(hcSeg(p, h1, k1, 0.11, 0.09), hcSeg(p, k1, f1, 0.09, 0.032));
  float d2 = min(hcSeg(p, h2, k2, 0.10, 0.085), hcSeg(p, k2, f2, 0.085, 0.03));
  float d3 = min(hcSeg(p, h3, k3, 0.11, 0.09), hcSeg(p, k3, f3, 0.09, 0.032));
  float dFar = min(d0, d2);
  float dNear = min(d1, d3);
  float dAll = min(dFar, dNear);
  float cov = fill(dAll);
  if (cov <= 0.002) return vec4(0.0);
  vec3 col = c0 * 0.42;
  if (dFar < 0.02) {
    col = mix(col, c0 * 0.42, fillw(dFar, 0.3));
  }
  if (dNear < 0.02) {
    float sh = clamp(0.55 + 0.38 * (p.y + 0.25), 0.0, 1.0);
    vec3 nc = mix(c0 * 0.52, c0, sh);
    float kn = smoothstep(0.17, 0.03, min(length(p - k1), length(p - k3)));
    nc = mix(nc, c2, 0.42 * kn);
    float ft = smoothstep(-0.78, -0.90, p.y);
    nc = mix(nc, c2, 0.40 * ft);
    col = mix(col, nc, fillw(dNear, 0.35));
  }
  col = inked(col, dAll * 1.8);
  return vec4(col, cov);
}`,
});
