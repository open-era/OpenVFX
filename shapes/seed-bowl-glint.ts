import { defineShape } from '../core/define.ts';

// Shared coordinate note: all three shapes are drawn in one square quad (half-size 2.2 units), so uv is -1..1
// directly in effect units divided by the quad half-size, with ASPECT 1. The bowl family (shapes/seed-bowl-glint.ts)
// is sized by the layer's `size`; every layer uses the same size so the bowl, seeds and glints stay registered.

export const seedBowl = defineShape({
  name: 'seed-bowl',
  about: 'A carved wooden bowl seen from above, its grain ringed round the rim, a lamp highlight sweeping the lip and a warm glow rising from the hollow.',
  params: { mouth: 1, grain: 1, glow: 0.45, shimmer: 0.35, lampArc: 0.55 },
  glsl: `float ell(vec2 p, vec2 r) {
  return (length(p / r) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float m = max(0.2, p_mouth);
  vec2 rimC = vec2(0.0, -0.015);
  vec2 rimR = vec2(0.63, 0.375 * m);
  vec2 wallC = vec2(0.0, -0.055);
  vec2 wallR = vec2(0.605, 0.40 * m);
  vec2 mouthC = vec2(0.0, 0.0);
  vec2 mouthR = vec2(0.525, 0.275 * m);
  vec2 shC = vec2(0.02, -0.195);
  vec2 shR = vec2(0.60, 0.335 * m);
  float lamp = PLAY * 6.2831853 + U * 6.2831853;
  float lampW = max(0.15, p_lampArc) * 1.55;
  vec3 rgb = vec3(0.0);
  float a = 0.0;

  // 1. Soft cast shadow under the bowl.
  float dSh = ell(q - shC, shR);
  float covSh = fillw(dSh, 0.85);
  vec3 shCol = EDGE < 0.2 ? mix(c1, c0, 0.04) * 0.34 : c1 * 0.16;
  float shA = EDGE < 0.2 ? covSh : covSh * 0.62;
  rgb = shCol * shA;
  a = shA;

  // 2. Outer wooden wall of the bowl, visible below the lip.
  float dWall = ell(q - wallC, wallR);
  float covW = fillw(dWall, 0.14);
  vec2 eW = (q - wallC) / wallR;
  float angW = atan(eW.y, eW.x);
  float dlW = atan(sin(angW - lamp), cos(angW - lamp));
  float litW = exp(-(dlW * dlW) / (lampW * lampW * 0.8));
  float grainW = 0.5 + 0.5 * sin(q.x * 95.0 + 5.0 * vnoise(vec2(q.x * 14.0, q.y * 5.0) + PLAY * 4.0));
  float down = smoothstep(-0.055 - 0.40 * m, -0.04, q.y);
  vec3 colW = mix(c1 * 0.36, c1 * 0.78, down);
  colW = mix(colW, c0, 0.30 * down * (0.35 + 0.65 * grainW) * p_grain);
  colW = mix(colW, c2, 0.55 * litW * (0.4 + 0.6 * down));
  colW = mix(colW, c2, 0.50 * stroke(dWall + 0.030, 0.010));
  colW = mix(colW, c1 * 0.28, 0.55 * stroke(dWall + 0.012, 0.010));
  colW = inked(colW, dWall);
  rgb = colW * covW + rgb * (1.0 - covW);
  a = covW + a * (1.0 - covW);

  // 3. Hollow interior: the carved pit, lit by the seeds inside.
  float dMouth = ell(q - mouthC, mouthR);
  float covM = fillw(dMouth, 0.12);
  vec2 eM = (q - mouthC) / mouthR;
  float angM = atan(eM.y, eM.x);
  float dlM = atan(sin(angM - lamp), cos(angM - lamp));
  float litM = exp(-(dlM * dlM) / (lampW * lampW * 1.4));
  float rr = length(eM);
  vec3 pit = mix(c1 * 0.46, c1 * 0.20, smoothstep(0.1, -0.55 * m, q.y));
  float back = smoothstep(0.02, 0.95, eM.y) * (1.0 - smoothstep(0.78, 1.05, rr));
  pit = mix(pit, mix(c1, c0, 0.42), 0.55 * back * (0.45 + 0.55 * litM));
  pit *= 1.0 - 0.42 * smoothstep(0.80, 1.0, rr);
  float pulse = 0.84 + 0.16 * sin(U * 12.5663706 + PLAY * 6.2831853);
  float gp = length((q - vec2(0.0, -0.02)) / vec2(0.40, 0.20 * m));
  float glowMask = halo(max(gp - 0.12, 0.0), 0.95) * (0.70 + 0.30 * pulse);
  pit = mix(pit, c2, 0.32 * (0.45 + 0.55 * p_shimmer) * (1.0 - smoothstep(0.55, 1.0, rr)));
  pit = mix(pit, mix(c2, c0, 0.55), clamp(0.75 * p_glow * glowMask, 0.0, 0.80));
  float shim = 0.5 + 0.5 * sin(q.x * 26.0 + q.y * 9.0 + PLAY * 6.2831853 + U * 12.5663706 + 2.4 * vnoise(q * 11.0 + U * 1.3));
  pit = mix(pit, c2, clamp(0.42 * p_shimmer * shim * (1.0 - smoothstep(0.55, 1.0, rr)), 0.0, 0.6));
  rgb = pit * covM + rgb * (1.0 - covM);
  a = covM + a * (1.0 - covM);

  // 4. Top of the rim: carved wood grain and the lamp highlight sweeping round it.
  float dRim = max(ell(q - rimC, rimR), -dMouth);
  float covR = fillw(dRim, 0.11);
  vec2 eR = (q - rimC) / rimR;
  float rn = length(eR);
  float ang = atan(eR.y, eR.x);
  float dl = atan(sin(ang - lamp), cos(ang - lamp));
  float lit = exp(-(dl * dl) / (lampW * lampW));
  float ring = 0.5 + 0.5 * sin(rn * 34.0 + 3.2 * vnoise(vec2(ang * 2.1, rn * 5.5) + PLAY * 7.0));
  float fine = 0.5 + 0.5 * sin(rn * 92.0 + 2.0 * vnoise(eR * 13.0 + PLAY * 3.0));
  float gr = clamp(p_grain, 0.0, 1.8) * (0.55 * ring + 0.45 * fine);
  float baseLum = 0.34 + 0.30 * smoothstep(-0.7, 0.8, -eR.x * 0.5 + eR.y * 0.75);
  if (EDGE < 0.2) {
    baseLum = floor(baseLum * 4.0 + 0.5) * 0.25;
    gr = floor(gr * 3.0 + 0.5) / 3.0;
    lit = floor(lit * 3.0 + 0.5) / 3.0;
  }
  vec3 rim = mix(c1, c0, baseLum + 0.42 * lit);
  rim = mix(rim, c1 * 0.42, clamp(0.58 * gr, 0.0, 0.72));
  rim = mix(rim, c2, clamp(0.42 * lit * (0.35 + 0.65 * gr), 0.0, 0.75));
  rim = mix(rim, c2, clamp(0.78 * lit * (0.65 + 0.35 * ring), 0.0, 0.90));
  rim = mix(rim, mix(c2, c0, 0.12), clamp(0.86 * stroke(ell(q - rimC, rimR) + 0.030, 0.012), 0.0, 0.92));
  rim = mix(rim, mix(c2, c0, 0.35 + 0.4 * lit), 0.68 * stroke(dMouth, 0.011));
  rim = inked(rim, dRim);
  rgb = rim * covR + rgb * (1.0 - covR);
  a = covR + a * (1.0 - covR);

  return vec4(rgb / max(a, 1e-4), a);
}`,
});

export const seedHeap = defineShape({
  name: 'seed-heap',
  about: 'A heap of distinct glossy game seeds in a shallow bowl, each an oval with its own tilt, size, colour and soft cast shadow.',
  params: { count: 7, mouth: 1, seedSize: 1, lift: 0 },
  glsl: `float ell(vec2 p, vec2 r) {
  return (length(p / r) - 1.0) * min(r.x, r.y);
}
float seedHash(float i, float q) {
  return hash21(vec2(i * 1.37 + q, i * 2.71 + q * 3.1 + PLAY * 17.0));
}
vec2 seedCenter(int i, float n, float m, float lift) {
  float fi = float(i);
  float h1 = seedHash(fi, 1.0);
  float h2 = seedHash(fi, 2.0);
  float ang = fi * 2.399963 + h1 * 0.9 + PLAY * 6.2831853;
  float rad = sqrt((fi + 0.65) / (n + 0.35));
  vec2 c = vec2(cos(ang) * rad * 0.318, sin(ang) * rad * 0.112 * m) + vec2(0.0, -0.02);
  float r = clamp(lift, 0.0, 1.0);
  float wave = 0.30 + 0.70 * (0.5 + 0.5 * sin(U * 6.2831853 - h1 * 5.4));
  c.y += r * (0.12 + 0.30 * wave) * (0.72 + 0.28 * h2);
  c.x += r * 0.045 * sin(U * 6.2831853 + h2 * 6.2831853);
  return c;
}
float seedTilt(int i) {
  float fi = float(i);
  float h1 = seedHash(fi, 1.0);
  float h2 = seedHash(fi, 2.0);
  float r = clamp(p_lift, 0.0, 1.0);
  return fi * 1.9 + h1 * 3.6 + r * 0.24 * sin(U * 6.2831853 + h2 * 6.2831853);
}
vec4 seedOne(vec2 q, int i, float n) {
  float fi = float(i);
  float h1 = seedHash(fi, 1.0);
  float h3 = seedHash(fi, 3.0);
  vec2 c = seedCenter(i, n, p_mouth, p_lift);
  float tilt = seedTilt(i);
  float sz = p_seedSize * (0.84 + 0.34 * h3);
  float hw = 0.114 * sz;
  float hh = 0.074 * sz;
  vec2 s = rot2(-tilt) * (q - c);
  // Contact shadow cast down and to the right, fading as the seed lifts away from the wood.
  float dsh = ell(s - vec2(0.016, -0.026), vec2(hw * 1.12, hh * 1.32));
  float shFade = 1.0 - 0.72 * clamp(p_lift, 0.0, 1.0);
  float covSh = fillw(dsh, 0.11);
  vec3 shCol = EDGE < 0.2 ? mix(c1, c0, 0.04) * 0.36 : c1 * 0.16;
  float shA = EDGE < 0.2 ? covSh * step(0.45, shFade) : covSh * 0.52 * shFade;
  // Bean body: an oval that tapers gently at one end.
  float ex = s.x / hw;
  float taper = 1.0 - 0.16 * clamp(ex, -1.0, 1.0);
  float ey = s.y / (hh * taper);
  float rr = length(vec2(ex, ey));
  float db = (rr - 1.0) * hh;
  float covB = fillw(db, 0.075);
  float r2 = clamp(rr, 0.0, 1.0);
  float z = sqrt(max(0.0, 1.0 - r2 * r2));
  vec3 nrm = normalize(vec3(ex, ey, 0.62 * z));
  float key = dot(nrm, normalize(vec3(-0.44, 0.66, 0.62)));
  float lightAmt = smoothstep(-0.42, 0.92, key);
  float fam = mod(fi, 3.0);
  vec3 litA = fam < 0.5 ? mix(c0, c2, 0.20 + 0.16 * h3) : (fam < 1.5 ? mix(c1, c0, 0.44 + 0.16 * h3) : mix(c2, c0, 0.12 + 0.12 * h3));
  vec3 darkB = fam < 0.5 ? mix(c1, c0, 0.16) : (fam < 1.5 ? mix(c1 * 0.72, c0, 0.08) : mix(c1, c2, 0.34));
  if (EDGE < 0.2) {
    lightAmt = clamp(floor(lightAmt * 4.0 + 0.35) * 0.25, 0.0, 1.0);
  }
  vec3 body = mix(darkB, litA, lightAmt);
  vec2 hp = (s - vec2(-0.34 * hw, 0.32 * hh)) * vec2(1.0, 1.5);
  float spec = halo(length(hp), 0.50 * hw);
  if (EDGE < 0.2) spec = floor(spec * 3.0 + 0.45) / 3.0;
  body = mix(body, mix(c2, c0, 0.18 + 0.22 * h3), 0.72 * spec * (0.55 + 0.45 * h3));
  float rim = smoothstep(0.60, 0.98, rr) * smoothstep(-0.15, 0.75, (s.x - s.y) / hw);
  body = mix(body, mix(c2, c0, 0.35), 0.34 * rim);
  float seamY = s.y - 0.10 * hh * sin(s.x / hw * 3.4 + h1 * 4.0);
  float seam = stroke(seamY, 0.009) * smoothstep(0.18, 0.48, lightAmt);
  body = mix(body, darkB, 0.34 * seam);
  if (EDGE < 0.2) {
    body = mix(body, mix(c1, c0, 0.10) * 0.34, 0.70 * stroke(db + 0.008, 0.007));
  }
  vec4 o = vec4(shCol * shA, shA);
  o = vec4(body * covB + o.rgb * (1.0 - covB), covB + o.a * (1.0 - covB));
  return o;
}
vec4 shape(vec2 uv) {
  vec4 acc = vec4(0.0);
  float n = max(1.0, p_count);
  for (int i = 0; i < 8; i++) {
    if (float(i) < n) {
      vec4 s = seedOne(uv, i, n);
      acc = s + acc * (1.0 - s.a);
    }
  }
  return vec4(acc.rgb / max(acc.a, 1e-4), acc.a);
}`,
});

export const seedGlint = defineShape({
  name: 'seed-glint',
  about: 'Four-point star glints resting on the glossy shoulders of each seed, flashing as the lamp sweeps round the rim.',
  params: { count: 7, mouth: 1, seedSize: 1, lift: 0, glintSize: 1, twinkle: 2.6, lampArc: 0.55, glow: 0.45, shimmer: 0.35 },
  glsl: `float seedHash(float i, float q) {
  return hash21(vec2(i * 1.37 + q, i * 2.71 + q * 3.1 + PLAY * 17.0));
}
vec2 seedCenter(int i, float n, float m, float lift) {
  float fi = float(i);
  float h1 = seedHash(fi, 1.0);
  float h2 = seedHash(fi, 2.0);
  float ang = fi * 2.399963 + h1 * 0.9 + PLAY * 6.2831853;
  float rad = sqrt((fi + 0.65) / (n + 0.35));
  vec2 c = vec2(cos(ang) * rad * 0.318, sin(ang) * rad * 0.112 * m) + vec2(0.0, -0.02);
  float r = clamp(lift, 0.0, 1.0);
  float wave = 0.30 + 0.70 * (0.5 + 0.5 * sin(U * 6.2831853 - h1 * 5.4));
  c.y += r * (0.12 + 0.30 * wave) * (0.72 + 0.28 * h2);
  c.x += r * 0.045 * sin(U * 6.2831853 + h2 * 6.2831853);
  return c;
}
float seedTilt(int i) {
  float fi = float(i);
  float h1 = seedHash(fi, 1.0);
  float h2 = seedHash(fi, 2.0);
  float r = clamp(p_lift, 0.0, 1.0);
  return fi * 1.9 + h1 * 3.6 + r * 0.24 * sin(U * 6.2831853 + h2 * 6.2831853);
}
vec4 glintStar(vec2 uv, vec2 gp, float gs, float peak) {
  vec2 g = rot2(-0.18) * (uv - gp);
  vec2 av = abs(g);
  float star = pow(sqrt(av.x) + sqrt(av.y), 2.0) - gs;
  float coreD = length(uv - gp) - gs * 0.36;
  float dB = min(star, coreD);
  float cov = fillw(dB, 0.055);
  float mist = EDGE > 0.2 ? halo(length(uv - gp), gs * 2.1 + 1e-4) * 0.55 * peak : 0.0;
  float alpha = max(cov, mist);
  float centre = smoothstep(gs * 0.85, 0.0, length(uv - gp));
  vec3 col = mix(c1, c0, clamp(0.35 + 0.65 * centre, 0.0, 1.0));
  col = mix(col, c2, 0.25 * (1.0 - centre));
  return vec4(col * alpha, alpha);
}
vec4 shape(vec2 uv) {
  vec4 acc = vec4(0.0);
  float n = max(1.0, p_count);
  float m = max(0.2, p_mouth);
  float lamp = PLAY * 6.2831853 + U * 6.2831853;
  float lampW = max(0.15, p_lampArc) * 1.55;
  vec2 rimC = vec2(0.0, -0.015);
  vec2 rimR = vec2(0.63, 0.375 * m);
  for (int i = 0; i < 8; i++) {
    if (float(i) < n) {
      float fi = float(i);
      float h2 = seedHash(fi, 2.0);
      float h3 = seedHash(fi, 3.0);
      vec2 c = seedCenter(i, n, m, p_lift);
      float tilt = seedTilt(i);
      float sz = p_seedSize * (0.84 + 0.34 * h3);
      float hw = 0.114 * sz;
      float hh = 0.074 * sz;
      vec2 gp = c + rot2(tilt) * vec2(-0.30 * hw, 0.30 * hh);
      vec2 e = (c - rimC) / rimR;
      float ang = atan(e.y, e.x);
      float dl = atan(sin(ang - lamp), cos(ang - lamp));
      float lit = exp(-(dl * dl) / (lampW * lampW * 1.15));
      float env = (0.22 + 0.78 * lit) * (0.78 + 0.36 * p_glow) * (0.72 + 0.42 * p_shimmer);
      float ph = seedHash(fi, 6.0);
      float cyc = 1.0 + floor(h3 * 1.999);
      float tw = 0.5 + 0.5 * cos((U - ph) * 6.2831853 * cyc);
      float peak = min(1.0, (0.38 + 0.62 * pow(max(tw, 0.0), max(0.5, p_twinkle))) * env);
      float gs = p_glintSize * (0.095 + 0.045 * h2) * sz * peak;
      vec4 s1 = glintStar(uv, gp, gs, peak);
      float ph2 = fract(ph + 0.43);
      float tw2 = 0.5 + 0.5 * cos((U - ph2) * 6.2831853 * cyc);
      float peak2 = min(0.9, (0.10 + 0.90 * pow(max(tw2, 0.0), max(0.5, p_twinkle) * 1.25)) * env);
      vec2 gp2 = c + rot2(tilt) * vec2(0.34 * hw, -0.22 * hh);
      float gs2 = p_glintSize * (0.046 + 0.024 * h2) * sz * peak2;
      vec4 s2 = glintStar(uv, gp2, gs2, peak2);
      acc = s1 + acc * (1.0 - s1.a);
      acc = s2 + acc * (1.0 - s2.a);
    }
  }
  return vec4(acc.rgb / max(acc.a, 1e-4), acc.a);
}`,
});
