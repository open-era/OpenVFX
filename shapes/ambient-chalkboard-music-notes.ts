// Shapes for ambient.chalkboard-music-notes: a framed slate board, five ruled chalk staff lines and chalk music notes
// that are written stroke by stroke and stay on the board.
import { defineShape } from '../core/define.ts';

/** A wooden-framed writing slate with eraser smudges, a dusty chalk low band and a beveled rim. */
export const chalkBoard = defineShape({
  name: 'chalkboard-panel',
  about: 'A dark framed chalkboard with a beveled wooden rim, eraser wipes and chalk dust gathered low on the slate.',
  params: { halfW: 0.86, halfH: 0.53, frame: 0.072, corner: 0.05, pigment: 0.24, grain: 0.55 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float corner = p_corner;
  vec2 q = abs(uv) - (vec2(p_halfW, p_halfH) - corner);
  float dOut = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - corner;

  float iw = p_halfW - p_frame;
  float ih = p_halfH - p_frame;
  float cIn = corner * 0.36;
  vec2 qi = abs(uv) - vec2(iw - cIn, ih - cIn);
  float dIn = length(max(qi, vec2(0.0))) + min(max(qi.x, qi.y), 0.0) - cIn;

  // frame: a wooden rim in the accent colour with grain along it, a lit bevel and a primary inner trim
  float wood = vnoise(vec2(uv.x * 5.0, uv.y * 30.0) + PLAY * 11.0);
  float woodFine = vnoise(vec2(uv.x * 18.0, uv.y * 95.0) - PLAY * 7.0);
  float bevel = clamp((uv.y - uv.x) * 0.5 + 0.62, 0.0, 1.0);
  bevel = bevel * bevel * (3.0 - 2.0 * bevel);
  vec3 woodRgb = c2 * (0.70 + 0.34 * wood) * (0.84 + 0.22 * bevel) + c0 * (0.05 + 0.12 * bevel);
  vec3 trimRgb = mix(c0, c2, 0.20 + 0.22 * woodFine * bevel);
  float trim = 1.0 - fillw(dIn - 0.020, 0.035);
  vec3 frameRgb = mix(woodRgb, trimRgb, trim);

  // slate face: deep tinted slate, faint horizontal eraser wipes and fine dust tooth
  float wipe = vnoise(vec2(uv.x * 2.1, uv.y * 6.5) + PLAY * 5.0);
  float wipe2 = vnoise(vec2(uv.x * 4.4 + 1.3, uv.y * 11.0) - PLAY * 3.0);
  float haze = vnoise(uv * 27.0 + PLAY * 17.0);
  float smudge = smoothstep(0.25, 0.85, wipe) * 0.5 + smoothstep(0.35, 0.90, wipe2) * 0.35;
  vec3 slate = mix(c1, c0, 0.16 + 0.16 * wipe);
  slate *= p_pigment + 0.085 * smudge + 0.035 * (haze - 0.5);

  // chalk dust settles along the bottom of the slate
  float lowBand = 1.0 - smoothstep(-ih, -ih + 0.24, uv.y);
  float dust = lowBand * smoothstep(0.45, 0.88, vnoise(vec2(uv.x * 6.5, uv.y * 26.0) + 2.0 + PLAY * 9.0));
  slate = mix(slate, mix(c1, c2, 0.4) * 0.70, dust * 0.20 * p_grain);

  // inner shadow under the wooden lip
  float lip = 1.0 - smoothstep(-0.065, 0.0, dIn);
  slate *= 1.0 - 0.42 * lip;

  vec3 paint = mix(frameRgb, slate, fillw(dIn, 0.07));
  float seam = fillw(dIn + 0.012, 0.014) * (1.0 - fillw(dIn, 0.014));
  paint = mix(paint, mix(c2, c0, 0.35), seam * 0.28);
  return vec4(inked(paint, dOut), fillw(dOut, 0.09));
}`,
});

/** Five wavering chalk staff lines ruled across the board from the left. */
export const chalkStaff = defineShape({
  name: 'chalk-staff',
  about: 'Five wobbly chalk lines of a music staff, swept in from the left with rough chalk pressure.',
  params: { span: 0.94, gap: 0.36, stroke: 0.085, progress: 1, wobble: 0.06, grain: 0.55 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float xr = mix(-1.05, 1.05, clamp(p_progress, 0.0, 1.0));
  float soft = step(0.2, EDGE);
  float d = 1e4;
  float tint = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float wave = 0.55 * sin(x * 4.4 + PLAY * 6.3 + fi * 1.9) + 0.32 * sin(x * 10.7 - PLAY * 4.1 + fi * 2.7);
    float y = (fi - 2.0) * p_gap + p_wobble * wave;
    float press = 0.80 + 0.20 * sin(x * 12.0 + PLAY * 9.0 + fi * 1.3);
    float hw = p_stroke * max(press, 0.35);
    float di = abs(uv.y - y) - hw;
    // rough chalk leading edge while the line is being ruled in
    float rough = 0.035 * (vnoise(vec2(x * 24.0, fi * 3.1 + PLAY * 17.0)) - 0.5);
    di = max(di, x - xr + rough + 0.01);
    di = max(di, abs(x) - p_span);
    d = min(d, di);
    tint += (0.5 + 0.5 * sin(x * 9.0 + fi * 1.7 + PLAY * 4.0)) * step(abs(uv.y - y), hw);
  }
  tint = clamp(tint, 0.0, 1.0);
  float tooth = vnoise(vec2(x * 42.0, uv.y * 96.0 + PLAY * 13.0));
  float stria = vnoise(vec2(x * 7.0, uv.y * 128.0 + PLAY * 5.0));
  float breakUp = clamp(mix(1.0, 0.68 + 0.50 * (tooth * 0.62 + stria * 0.38), p_grain), 0.0, 1.0);
  float cover = fillw(d, 0.14) * mix(1.0, breakUp, soft);
  vec3 rgb = mix(c0, c1, 0.30 + 0.35 * stria + 0.25 * tint);
  vec3 outRgb = inked(rgb, d);
  float glowA = EDGE * 0.24 * p_grain * halo(max(d, 0.0), 0.10) * (0.5 + 0.5 * tooth);
  return vec4(outRgb, clamp(max(cover, glowA), 0.0, 1.0));
}`,
});

/** A single flagged quaver or two beaters joined by a beam, written in chalk stroke by stroke. */
export const chalkNote = defineShape({
  name: 'chalk-music-note',
  about: 'A chalk quaver or a beamed pair of notes that draws itself in place head, stem, then flag or beam.',
  params: { pair: 0, draw: 1, weight: 1, grain: 0.55 },
  thin: '',
  glsl: `float chalkCap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float chalkEll(vec2 p, vec2 c, vec2 r, float tilt) {
  vec2 d = p - c;
  float cs = cos(tilt);
  float sn = sin(tilt);
  vec2 q = vec2(d.x * cs + d.y * sn, -d.x * sn + d.y * cs) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float chalkReveal(float t, float draw, float soft) {
  float front = draw * 1.06;
  return mix(step(t, front), 1.0 - smoothstep(front - 0.055, front, t), soft);
}
vec4 shape(vec2 uv) {
  float w = p_weight;
  float soft = step(0.2, EDGE);
  float dUn;
  float dVis;
  float cov;
  if (p_pair > 0.5) {
    vec2 ac1 = vec2(-0.42, -0.34);
    vec2 ac2 = vec2(0.20, -0.18);
    vec2 rH = vec2(0.235 * w, 0.175 * w);
    float dH1 = chalkEll(uv, ac1, rH, 0.36);
    float dH2 = chalkEll(uv, ac2, rH, 0.36);
    float dS1 = chalkCap(uv, vec2(-0.20, -0.34), vec2(-0.20, 0.72), 0.070 * w, 0.062 * w);
    float dS2 = chalkCap(uv, vec2(0.42, -0.18), vec2(0.42, 0.68), 0.070 * w, 0.062 * w);
    float dBm = chalkCap(uv, vec2(-0.20, 0.68), vec2(0.42, 0.64), 0.088 * w, 0.088 * w);
    float tH1 = 0.18 * clamp(length((uv - ac1) / rH), 0.0, 1.0);
    float tS1 = 0.18 + 0.26 * clamp((uv.y + 0.34) / 1.06, 0.0, 1.0);
    float tH2 = 0.44 + 0.14 * clamp(length((uv - ac2) / rH), 0.0, 1.0);
    float tS2 = 0.58 + 0.26 * clamp((uv.y + 0.18) / 0.86, 0.0, 1.0);
    float tBm = 0.84 + 0.16 * clamp((uv.x + 0.20) / 0.62, 0.0, 1.0);
    float wH1 = chalkReveal(tH1, p_draw, soft);
    float wS1 = chalkReveal(tS1, p_draw, soft);
    float wH2 = chalkReveal(tH2, p_draw, soft);
    float wS2 = chalkReveal(tS2, p_draw, soft);
    float wBm = chalkReveal(tBm, p_draw, soft);
    dUn = min(min(min(dH1, dH2), min(dS1, dS2)), dBm);
    dVis = min(min(min(dH1 + (1.0 - wH1) * 1.2, dH2 + (1.0 - wH2) * 1.2), min(dS1 + (1.0 - wS1) * 1.2, dS2 + (1.0 - wS2) * 1.2)),
               dBm + (1.0 - wBm) * 1.2);
    cov = max(max(fillw(dH1, 0.28) * wH1, fillw(dS1, 0.12) * wS1),
              max(max(fillw(dH2, 0.28) * wH2, fillw(dS2, 0.12) * wS2), fillw(dBm, 0.16) * wBm));
  } else {
    vec2 hc = vec2(-0.10, -0.44);
    vec2 rH = vec2(0.275 * w, 0.195 * w);
    float dH = chalkEll(uv, hc, rH, 0.36);
    float dS = chalkCap(uv, vec2(0.15, -0.44), vec2(0.15, 0.74), 0.072 * w, 0.060 * w);
    float dF1 = chalkCap(uv, vec2(0.16, 0.70), vec2(0.34, 0.64), 0.095 * w, 0.086 * w);
    float dF2 = chalkCap(uv, vec2(0.34, 0.64), vec2(0.45, 0.50), 0.086 * w, 0.076 * w);
    float dF3 = chalkCap(uv, vec2(0.45, 0.50), vec2(0.47, 0.34), 0.076 * w, 0.064 * w);
    float dF4 = chalkCap(uv, vec2(0.47, 0.34), vec2(0.42, 0.20), 0.064 * w, 0.052 * w);
    float dF = min(min(dF1, dF2), min(dF3, dF4));
    float tH = 0.30 * clamp(length((uv - hc) / rH), 0.0, 1.0);
    float tS = 0.30 + 0.44 * clamp((uv.y + 0.44) / 1.18, 0.0, 1.0);
    float tF = 0.74 + 0.26 * clamp((0.70 - uv.y) / 0.50, 0.0, 1.0);
    float wH = chalkReveal(tH, p_draw, soft);
    float wS = chalkReveal(tS, p_draw, soft);
    float wF = chalkReveal(tF, p_draw, soft);
    dUn = min(min(dH, dS), dF);
    dVis = min(min(dH + (1.0 - wH) * 1.2, dS + (1.0 - wS) * 1.2), dF + (1.0 - wF) * 1.2);
    cov = max(max(fillw(dH, 0.30) * wH, fillw(dS, 0.12) * wS), fillw(dF, 0.14) * wF);
  }
  // dry chalk texture: streaks and fine tooth, soft themes only (flat themes keep a solid stroke)
  float stria = vnoise(vec2(uv.x * 16.0, uv.y * 44.0) + PLAY * 19.0);
  float tooth = vnoise(uv * vec2(62.0, 54.0) + PLAY * 31.0);
  float grit = mix(1.0, clamp(0.74 + 0.50 * (stria * 0.55 + tooth * 0.45), 0.55, 1.0), p_grain);
  vec3 paint = mix(c0, c1, 0.30 + 0.34 * stria);
  paint = mix(paint, c2, 0.12 * smoothstep(0.55, 0.95, tooth) * p_grain);
  paint = inked(paint, dUn);
  float cover = cov * mix(1.0, grit, soft);
  float haze = EDGE * 0.26 * p_grain * halo(max(dVis, 0.0), 0.16) * (0.55 + 0.45 * tooth);
  return vec4(paint, clamp(max(cover, haze * (1.0 - cover)), 0.0, 1.0));
}`,
});
