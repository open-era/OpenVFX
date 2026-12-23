// Shapes for nature.pigeon-symbol-wake: a flying pigeon, the fading rune marks it leaves behind, and its floor shadow.
import { defineShape } from '../core/define.ts';

/**
 * A plump pigeon in three-quarter side view flying along +x with wide flapping wings, a short cere-topped beak,
 * a fan tail and a sunlit breast. c0 is the main plumage and near wing, c1 the shaded far wing, tail and belly,
 * c2 the lit breast, neck band and wing highlight.
 */
export const wakePigeon = defineShape({
  name: 'pigeon-wake-bird',
  about:
    'A plump pigeon in side view flying along +x with wide flapping wings, short cere-topped beak and fan tail. ' +
    'c0 is the main plumage and near wing, c1 the shaded far wing, tail and belly, c2 the lit breast, neck band and wing edge.',
  params: { flap: 0.5, lag: 0.2, bank: 1 },
  thin: '',
  glsl: `
float pwCap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float pwSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float minR = clamp(PIXEL * 0.62, 0.028, 0.075);
  float f = clamp(p_flap, -1.0, 1.0);
  float fl = clamp(p_lag, -1.0, 1.0);
  float bank = clamp(p_bank, 0.7, 1.0);
  vec2 q = uv - vec2(0.0, -f * 0.045);

  // Plump torso, round head, short cere-topped beak.
  float dTorso = pwCap(q, vec2(-0.34, -0.02), vec2(0.22, 0.06), max(0.105, minR), max(0.185, minR));
  float dHead = length(q - vec2(0.40, 0.22)) - max(0.135, minR);
  float dBody = pwSmin(dTorso, dHead, 0.075);
  float dBeak = pwCap(q, vec2(0.52, 0.225), vec2(0.74, 0.17), max(0.050, minR * 0.8), max(0.014, minR * 0.5));
  float dCere = length(q - vec2(0.53, 0.275)) - max(0.048, minR * 0.7);
  dBody = pwSmin(dBody, dBeak, 0.020);
  dBody = pwSmin(dBody, dCere, 0.025);

  // Fan tail of three broad feathers.
  float dTail1 = pwCap(q, vec2(-0.33, -0.02), vec2(-0.80, -0.24), max(0.062, minR), max(0.038, minR * 0.7));
  float dTail2 = pwCap(q, vec2(-0.33, 0.0), vec2(-0.86, -0.06), max(0.066, minR), max(0.040, minR * 0.7));
  float dTail3 = pwCap(q, vec2(-0.33, 0.02), vec2(-0.78, 0.12), max(0.058, minR), max(0.034, minR * 0.7));
  float dTail = pwSmin(pwSmin(dTail1, dTail2, 0.03), dTail3, 0.03);
  float dBodyAll = pwSmin(dBody, dTail, 0.05);

  // Broad near wing sweeping up and down.
  vec2 sh = vec2(0.06, 0.06);
  vec2 wr = sh + vec2(0.07 - 0.10 * abs(f), 0.05 + 0.36 * f * bank);
  vec2 tp = wr + vec2(-0.62 - 0.06 * (1.0 - abs(f)), 0.04 + 0.28 * fl * bank + 0.08 * (1.0 - fl * fl));
  float dNWin = pwCap(q, sh, wr, max(0.145, minR), max(0.100, minR));
  float dNWout = pwCap(q, wr, tp, max(0.100, minR), max(0.028, minR * 0.7));
  vec2 wmid = mix(sh, wr, 0.55) + vec2(-0.12, -0.02);
  float dNWweb = pwCap(q, sh + vec2(-0.12, -0.02), wmid, max(0.090, minR), max(0.075, minR));
  float dNear = pwSmin(pwSmin(dNWin, dNWout, 0.055), dNWweb, 0.05);

  // Far wing peeking above and ahead of the body.
  vec2 fs = vec2(0.16, 0.13);
  vec2 fwr = fs + vec2(0.12 - 0.05 * abs(f), 0.07 + 0.24 * f * bank);
  vec2 ftp = fwr + vec2(-0.52, 0.08 + 0.30 * fl * bank);
  float dFWin = pwCap(q, fs, fwr, max(0.120, minR), max(0.095, minR));
  float dFWout = pwCap(q, fwr, ftp, max(0.090, minR), max(0.026, minR * 0.7));
  float dFar = pwSmin(dFWin, dFWout, 0.05);

  float dFront = pwSmin(dBodyAll, dNear, 0.045);
  float dAll = min(dFront, dFar);

  // Plumage shading across the three roles.
  float isFront = smoothstep(-0.028, 0.028, dFar - dFront);
  float tipShade = smoothstep(0.24, 0.78, length(q - sh)) * (1.0 - smoothstep(-0.56, 0.26, q.x));
  float tailShade = (1.0 - smoothstep(-0.62, -0.12, q.x));
  float bellyShade = (1.0 - smoothstep(-0.14, 0.05, q.y)) * (1.0 - smoothstep(-0.14, 0.32, q.x));
  float chest = smoothstep(0.04, 0.50, q.x) * smoothstep(-0.06, 0.24, q.y);
  float neckBand = exp(-pow(abs((length(q - vec2(0.33, 0.13)) - 0.135) / 0.055), 2.0)) * smoothstep(0.20, 0.42, q.x);
  float wingEdge = exp(-pow(length(q - mix(sh, wr, 0.55)) / 0.24, 2.0));

  vec3 front = mix(c0, c1, clamp(tipShade * 0.85 + tailShade * 1.0 + bellyShade * 0.72, 0.0, 0.95));
  front = mix(front, c2, clamp(chest * 0.74 + wingEdge * 0.46 + neckBand * 0.58, 0.0, 0.88));
  vec3 farc = mix(c1, c0, 0.08);
  farc = mix(farc, c2, 0.32 * smoothstep(0.5, 0.95, length(q - fs) / 0.8));
  vec3 col = mix(farc, front, isFront);
  col = mix(col, c1 * 0.25, fillw(length(q - vec2(0.462, 0.248)) - max(0.030, PIXEL * 0.85), 0.2));
  col = mix(col, c2, 0.85 * fillw(dBeak, 0.22));

  float aFill = fill(dAll);
  float aGlow = EDGE * 0.40 * halo(max(dAll, 0.0), 0.14);
  float a = max(aFill, aGlow);
  vec3 glowRgb = mix(c0, c2, 0.55);
  vec3 rgb = mix(glowRgb, inked(col, dAll), aFill / max(a, 1e-4));
  return vec4(rgb, a);
}`,
});

/**
 * One glowing rune symbol. `glyph` picks one of eight distinct marks; c0 paints the main strokes, c1 the inner
 * detail and c2 the bright core or spark.
 */
export const wakeGlyph = defineShape({
  name: 'pigeon-wake-glyph',
  about:
    'A single glowing rune symbol chosen from eight distinct marks by `glyph`: star, ring rune, chevrons, crescent moon, ' +
    'triskelion, feather, triad eye and clover knot. c0 is the main strokes, c1 the inner detail, c2 the bright core.',
  params: { glyph: 0 },
  thin: '',
  glsl: `
float wgCap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
vec4 shape(vec2 uv) {
  float rk = clamp(PIXEL * 5.5, 1.0, 3.0) * 1.14;
  float rr = 0.030 * rk;
  vec2 q = uv * 1.14;
  float g = floor(p_glyph + 0.5);
  float dMain = 9.0;
  float dSub = 9.0;
  float dHot = 9.0;
  if (g < 0.5) {
    // 0: four-point sparkle with a bright core.
    float r = 0.085 * rk;
    float t = 0.026 * rk;
    dMain = min(min(wgCap(q, vec2(0.0, 0.0), vec2(0.76, 0.0), r, t), wgCap(q, vec2(0.0, 0.0), vec2(-0.76, 0.0), r, t)),
                min(wgCap(q, vec2(0.0, 0.0), vec2(0.0, 0.76), r, t), wgCap(q, vec2(0.0, 0.0), vec2(0.0, -0.76), r, t)));
    float ds = 0.050 * rk;
    dSub = min(min(wgCap(q, vec2(0.0, 0.0), vec2(0.44, 0.44), ds, 0.020 * rk), wgCap(q, vec2(0.0, 0.0), vec2(-0.44, 0.44), ds, 0.020 * rk)),
               min(wgCap(q, vec2(0.0, 0.0), vec2(0.44, -0.44), ds, 0.020 * rk), wgCap(q, vec2(0.0, 0.0), vec2(-0.44, -0.44), ds, 0.020 * rk)));
    dHot = length(q) - 0.13 * rk;
  } else if (g < 1.5) {
    // 1: ring rune with a cross bar.
    float w = 0.085 * rk;
    float ring = abs(length(q) - 0.62) - w;
    float bar = min(wgCap(q, vec2(-0.46, 0.0), vec2(0.46, 0.0), w, w), wgCap(q, vec2(0.0, -0.40), vec2(0.0, 0.40), w, w));
    dMain = min(ring, bar);
    dSub = abs(length(q) - 0.33) - 0.055 * rk;
    dHot = length(q) - 0.12 * rk;
  } else if (g < 2.5) {
    // 2: double chevron with an underline and inner dot.
    float w = 0.082 * rk;
    float chA = min(wgCap(q, vec2(-0.48, 0.60), vec2(0.10, 0.0), w, w), wgCap(q, vec2(0.10, 0.0), vec2(-0.48, -0.60), w, w));
    float chB = min(wgCap(q, vec2(0.04, 0.60), vec2(0.62, 0.0), w, w), wgCap(q, vec2(0.62, 0.0), vec2(0.04, -0.60), w, w));
    dMain = min(chA, chB);
    dSub = wgCap(q, vec2(-0.62, -0.68), vec2(0.62, -0.68), 0.055 * rk, 0.055 * rk);
    dHot = length(q - vec2(-0.26, 0.0)) - 0.10 * rk;
  } else if (g < 3.5) {
    // 3: crescent moon with a small companion star in its hollow.
    dMain = max(length(q - vec2(0.02, 0.0)) - 0.68, -(length(q - vec2(0.24, 0.05)) - 0.56));
    float ds = 0.048 * rk;
    dSub = min(wgCap(q, vec2(0.30, 0.23), vec2(0.30, -0.23), ds, ds), wgCap(q, vec2(0.08, 0.0), vec2(0.52, 0.0), ds, ds));
    dHot = length(q - vec2(0.30, 0.0)) - 0.085 * rk;
  } else if (g < 4.5) {
    // 4: three-armed triskelion swirl.
    float w = 0.082 * rk;
    vec2 r1 = rot2(2.0943951) * q;
    vec2 r2 = rot2(4.1887902) * q;
    float a0 = min(wgCap(q, vec2(0.16, 0.0), vec2(0.40, 0.20), w, w * 0.9), wgCap(q, vec2(0.40, 0.20), vec2(0.62, 0.56), w * 0.9, 0.036 * rk));
    float a1 = min(wgCap(r1, vec2(0.16, 0.0), vec2(0.40, 0.20), w, w * 0.9), wgCap(r1, vec2(0.40, 0.20), vec2(0.62, 0.56), w * 0.9, 0.036 * rk));
    float a2 = min(wgCap(r2, vec2(0.16, 0.0), vec2(0.40, 0.20), w, w * 0.9), wgCap(r2, vec2(0.40, 0.20), vec2(0.62, 0.56), w * 0.9, 0.036 * rk));
    dMain = min(a0, min(a1, a2));
    dSub = abs(length(q) - 0.20) - 0.055 * rk;
    dHot = length(q) - 0.085 * rk;
  } else if (g < 5.5) {
    // 5: feather with a shaft and barbs.
    vec2 qf = rot2(0.5) * q;
    dMain = max(abs(qf.x) - 0.25 * (1.0 - pow(abs(qf.y) / 0.80, 2.0)), abs(qf.y) - 0.80);
    float shaft = wgCap(qf, vec2(0.0, -0.84), vec2(0.0, 0.78), 0.048 * rk, 0.038 * rk);
    float barb = min(wgCap(qf, vec2(0.0, 0.24), vec2(-0.15, 0.06), 0.038 * rk, 0.030 * rk), wgCap(qf, vec2(0.0, -0.06), vec2(0.15, -0.24), 0.038 * rk, 0.030 * rk));
    dSub = min(shaft, barb);
    dHot = length(qf - vec2(0.0, 0.58)) - 0.075 * rk;
  } else if (g < 6.5) {
    // 6: triangle with an inner eye ring.
    float w = 0.085 * rk;
    vec2 p0 = vec2(0.0, 0.68);
    vec2 p1 = vec2(-0.60, -0.40);
    vec2 p2 = vec2(0.60, -0.40);
    dMain = min(wgCap(q, p0, p1, w, w), min(wgCap(q, p1, p2, w, w), wgCap(q, p2, p0, w, w)));
    dSub = abs(length(q - vec2(0.0, -0.06)) - 0.23) - 0.055 * rk;
    dHot = length(q - vec2(0.0, -0.06)) - 0.10 * rk;
  } else {
    // 7: four-petal clover knot.
    float w = 0.080 * rk;
    float c0r = abs(length(q - vec2(0.32, 0.0)) - 0.25) - w;
    float c1r = abs(length(q - vec2(-0.32, 0.0)) - 0.25) - w;
    float c2r = abs(length(q - vec2(0.0, 0.32)) - 0.25) - w;
    float c3r = abs(length(q - vec2(0.0, -0.32)) - 0.25) - w;
    dMain = min(min(c0r, c1r), min(c2r, c3r));
    dSub = abs(length(q) - 0.20) - 0.055 * rk;
    dHot = length(q) - 0.085 * rk;
  }
  float d = min(dMain, min(dSub, dHot));
  float aMain = fill(dMain);
  float aSub = fill(dSub);
  float aHot = fill(dHot);
  float aFill = max(aMain, max(aSub, aHot));
  vec3 col = c0;
  col = mix(col, c1, aSub);
  col = mix(col, c2, aHot);
  vec3 glowRgb = mix(c0, c2, 0.5);
  float aGlow = EDGE * 0.5 * halo(max(d, 0.0), 0.16);
  float a = max(aFill, aGlow);
  vec3 rgb = mix(glowRgb, inked(col, d), aFill / max(a, 1e-4));
  return vec4(rgb, a);
}`,
});

/** A soft oval shadow pooled on the floor beneath the flying pigeon. */
export const wakeShadow = defineShape({
  name: 'pigeon-wake-shadow',
  about: 'A soft oval ground shadow beneath the flying pigeon, painted in the first two colour roles.',
  params: {},
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv * vec2(1.0, 1.5)) - 0.82;
  float soft = 1.0 - smoothstep(-0.95, 0.05, d);
  float hard = fillw(d, 0.45);
  float cov = mix(hard, soft, step(0.2, EDGE));
  vec3 tint = mix(c0, c1, smoothstep(-0.5, 0.15, d));
  vec3 dim = mix(c0 * 0.42, c1 * 0.58, smoothstep(-0.5, 0.15, d));
  vec3 col = mix(dim, tint, step(0.2, EDGE));
  return vec4(col, cov);
}`,
});
