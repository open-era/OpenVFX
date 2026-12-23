import { defineShape } from '../core/define.ts';

export const metalTrim = defineShape({
  name: 'metal-trim',
  about: 'Ornamental metal trim strip with egg-and-dart beads and end medallions, a creeping patina film and polished glints.',
  params: { layer: 0, thick: 0.25, flutes: 7, front: 0, cover: 0.78, grain: 7, seed: 0, glint: 6 },
  glsl: `float sdRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float trimBand(vec2 p, float h) {
  float main = sdRound(p, vec2(0.96, h * 0.94), min(0.05, h * 0.3));
  float block = sdRound(vec2(abs(p.x) - 0.78, p.y), vec2(0.18, h * 1.14), min(0.06, h * 0.3));
  return min(main, block);
}
float tarnishLimit(float front, float cover) {
  return 1.14 - 1.14 * front * (0.42 + 0.58 * cover);
}
float tarnishField(vec2 p, float h, float df) {
  float fb = fbm(p * p_grain + vec2(p_seed * 17.0 + 3.1, p_seed * 31.0 + 7.7));
  float hi = vnoise(p * min(21.0, df * 0.6) + vec2(p_seed * 37.0, 11.0));
  float ends = smoothstep(0.14, 0.94, abs(p.x));
  float low = (1.0 - smoothstep(-0.9, 0.55, p.y / max(h, 0.001))) * 0.04;
  return 0.62 * fb + 0.28 * ends + 0.04 * low + 0.06 * hi;
}
vec2 trimRelief(vec2 p, float h, float s, float df) {
  float yn = clamp(p.y / h, -1.0, 1.0);
  float crown = fillw(h * 0.54 - p.y, 0.14);
  float cove = fillw(abs(p.y - h * 0.02) - h * 0.52, 0.14);
  float tone = 0.42 + 0.36 * yn;
  tone -= 0.14 * cove;
  tone += 0.08 * crown * smoothstep(0.54, 0.98, yn);
  float spec = 0.0;
  // Crown bead ridge and the dark crease below it.
  spec += 0.85 * fillw(abs(p.y - h * 0.80) - h * 0.085, 0.09);
  tone -= 0.34 * fillw(abs(p.y - h * 0.56) - 0.013, 0.05);
  // Egg-and-dart beads along the cove, between the end brackets.
  float lx = fract((p.x + 0.60) / s) - 0.5;
  float span = fillw(abs(p.x) - 0.60, 0.035);
  float beadR = s * 0.38;
  float beadH = h * 0.46;
  vec2 bq = vec2(lx * s / beadR, p.y / beadH);
  float bn = length(bq);
  float beadM = fillw((bn - 1.0) * beadH, 0.10) * span;
  tone -= 0.30 * (1.0 - smoothstep(1.0, 1.42, bn)) * (1.0 - beadM) * span;
  float bshade = 0.30 + 0.62 * (bq.y * 0.5 + 0.5);
  tone = mix(tone, bshade, beadM);
  spec += 0.90 * fillw((length(bq - vec2(-0.30, 0.34)) - 0.27) * min(beadR, beadH), 0.06) * beadM;
  // Darts between the beads.
  vec2 dq = vec2((0.5 - abs(lx)) * s / (s * 0.085), p.y / (h * 0.27));
  float dartM = fillw((length(dq) - 1.0) * h * 0.27, 0.07) * span * (1.0 - beadM);
  tone = mix(tone, 0.34 + 0.50 * (dq.y * 0.5 + 0.5), dartM);
  spec += 0.40 * fillw((length(dq - vec2(-0.24, 0.30)) - 0.30) * h * 0.27, 0.05) * dartM;
  // End medallions with a groove ring, a bright rim and a centre stud.
  float mr = length(vec2(abs(p.x) - 0.79, p.y));
  float medM = fillw(mr - 0.155, 0.09);
  tone = mix(tone, 0.36 + 0.50 * (yn * 0.5 + 0.5) - 0.18 * smoothstep(0.6, 1.0, mr), medM);
  tone -= 0.38 * fillw(abs(mr - 0.108) - 0.014, 0.05) * medM;
  spec += 0.85 * fillw(abs(mr - 0.138) - 0.011, 0.04) * medM * smoothstep(-0.02, 0.07, p.y);
  tone = mix(tone, 0.84, fillw(mr - 0.048, 0.05) * medM);
  spec += 0.70 * fillw(mr - 0.024, 0.03) * medM;
  // Lower fillet with a dark groove and a thin light line.
  tone -= 0.26 * fillw(abs(p.y + h * 0.72) - 0.011, 0.04);
  spec += 0.30 * fillw(abs(p.y + h * 0.86) - 0.012, 0.04);
  // Brushed grain and a slow sheen sliding across the polished metal.
  tone += 0.07 * (vnoise(vec2(p.x * 1.3 + p_seed * 7.0, p.y * df + p_seed * 11.0)) - 0.5) * (1.0 - 0.5 * medM);
  float sweepX = 1.7 * cos(6.2831853 * U * 2.0 + p_seed * 6.0);
  spec += 0.42 * fillw(abs(p.x - sweepX) - 0.085, 0.14) * (0.5 + 0.5 * crown) * (1.0 - 0.45 * cove);
  return vec2(tone, spec);
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float h = max(p_thick, 0.05);
  float df = PIXEL > 0.0 ? clamp(1.0 / (PIXEL * 2.2), 8.0, 44.0) : 44.0;
  float dband = trimBand(p, h);
  float cov = fillw(dband, 0.14);
  if (cov <= 0.0) return vec4(0.0);
  float yn = clamp(p.y / h, -1.0, 1.0);
  float s = 1.20 / max(1.0, p_flutes);
  if (p_layer < 0.5) {
    vec2 rl = trimRelief(p, h, s, df);
    vec3 col = mix(c1, c0, clamp(rl.x, 0.0, 1.0));
    col = mix(col, c2, clamp(rl.y, 0.0, 1.0));
    return vec4(inked(col, dband), cov);
  }
  if (p_layer < 1.5) {
    float field = tarnishField(p, h, df);
    float limit = tarnishLimit(p_front, p_cover);
    float edge = field - limit;
    float dpat = max(dband, -edge * 0.42);
    float pcov = fillw(dpat, 0.16);
    if (pcov <= 0.0) return vec4(0.0);
    float mott = fbm(p * p_grain * min(2.1, df / 30.0) + vec2(p_seed * 5.0 + 13.0, p_seed * 9.0 + 4.0));
    float fine = vnoise(p * df + p_seed * 21.0);
    vec3 pat = mix(c1, c0, clamp(0.18 + 1.05 * mott, 0.0, 1.0));
    pat = mix(pat, c1, 0.52 * smoothstep(0.60, 0.82, fine) * (0.4 + 0.6 * mott));
    float fleck = smoothstep(0.60, 0.84, vnoise(p * vec2(df * 0.78, df * 0.88) + p_seed * 13.0)) * smoothstep(0.36, 0.80, mott);
    pat = mix(pat, c2, 0.62 * fleck);
    pat = mix(pat, c2, 0.55 * (1.0 - smoothstep(0.0, 0.12, edge)) * (0.35 + 0.45 * mott));
    vec2 rl = trimRelief(p, h, s, df);
    float rd = clamp(rl.x, 0.0, 1.0);
    pat = mix(c1 * 0.55, pat, clamp(0.12 + rd, 0.0, 1.0));
    pat = mix(pat, c2, 0.30 * clamp(rl.y, 0.0, 1.0));
    return vec4(inked(pat, dband), pcov);
  }
  float limit = tarnishLimit(p_front, p_cover);
  float acc = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi, p_glint - 0.5);
    float h1 = hash21(vec2(fi * 7.13 + p_seed * 31.0, 3.7));
    float h2 = hash21(vec2(fi * 3.71 + p_seed * 17.0, 9.1));
    float h3 = hash21(vec2(fi * 5.39 + p_seed * 23.0, 1.3));
    float row = step(0.5, h2);
    vec2 gp = vec2(mix(-0.58, 0.58, h1), mix(h * 0.16, h * 0.80, row));
    float sb = tarnishField(gp, h, df);
    float vis = 1.0 - smoothstep(limit - 0.04, limit + 0.05, sb);
    float tw = 0.5 + 0.5 * sin(6.2831853 * (U * mix(1.0, 2.0, h3) + fi * 0.37 + p_seed * 3.0));
    tw = tw * tw;
    vec2 d = p - gp;
    vec2 ad = abs(d);
    float gs = mix(0.10, 0.17, h2);
    float gc = mix(0.024, 0.034, h1);
    float armH = max(0.0, 1.0 - ad.x / gs) * max(0.0, 1.0 - ad.y / (gc * 1.15 * max(0.08, 1.0 - ad.x / gs)));
    float armV = max(0.0, 1.0 - ad.y / gs) * max(0.0, 1.0 - ad.x / (gc * 1.15 * max(0.08, 1.0 - ad.y / gs)));
    float core = halo(length(d), gc * 2.6);
    float st = max(max(armH, armV), core) * tw * vis * on;
    acc = max(acc, st);
  }
  acc *= cov * 0.92;
  if (acc <= 0.002) return vec4(0.0);
  return vec4(c0, clamp(acc, 0.0, 1.0));
}`,
});
