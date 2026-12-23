// Custom SDF shapes for ui.rolling-number-wobble: a chunky display plate with an accent frame,
// rolling rounded seven-segment drums, a gliding diagonal glass sheen, and leftward motion bars.
import { defineShape } from '../core/define.ts';

export const nwHousing = defineShape({
  name: 'number-wobble-housing',
  about: 'A rounded display plate with an accent rim, recessed window, corner bolts and a right hinge spine.',
  params: { digits: 4 },
  glsl: `float rr(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float A = max(ASPECT, 0.5);
  vec2 q = vec2(uv.x * A, uv.y);
  vec2 bP = vec2(A * 0.90, 0.86);
  float dP = rr(q, bP, 0.22);
  vec2 bW = vec2(A * 0.80, 0.52);
  float dW = rr(q, bW, 0.145);
  float v = clamp(q.y / bP.y, -1.0, 1.0);

  // Body: shaded plate in the two main colours.
  vec3 body = mix(c0, c1, 0.18 + 0.36 * smoothstep(-1.0, 1.0, v));
  body *= 0.78 + 0.22 * smoothstep(-1.0, 1.0, v);
  body += c1 * 0.10 * (1.0 - smoothstep(0.0, 1.1, abs(q.x - q.y * 0.35)));

  // Bold accent rim band hugging the plate silhouette.
  float dRim = abs(dP + 0.105) - 0.075;
  float rimCov = fillw(dRim, 0.06) * fillw(dP, 0.06);
  vec3 rim = mix(c2, c1, 0.16 + 0.28 * smoothstep(-1.0, 1.0, v));
  vec3 col = mix(body, rim, rimCov);

  // Inner bezel lip around the window.
  float dB = abs(dW - 0.07) - 0.032;
  col = mix(col, mix(c1, c2, 0.30), fillw(dB, 0.05) * 0.75);

  // Recessed window backing (visible when the digits part is switched off).
  float winCov = fillw(dW, 0.08);
  vec3 recess = mix(c1 * 0.30, c0 * 0.22, 0.35 + 0.45 * smoothstep(-1.0, 1.0, v));
  recess += c1 * 0.12 * (1.0 - smoothstep(0.0, 0.15, -dW));
  col = mix(col, recess, winCov);

  // Right hinge spine with three grooves.
  vec2 hc = vec2(mix(bW.x, bP.x, 0.52), 0.0);
  float dH = rr(q - hc, vec2(0.052, bP.y * 0.60), 0.045);
  float hCov = fillw(dH, 0.05);
  vec3 hcol = mix(c2, c1, 0.20 + 0.25 * smoothstep(-1.0, 1.0, v));
  float g1 = fillw(abs(q.y - bP.y * 0.28) - 0.020, 0.03);
  float g2 = fillw(abs(q.y) - 0.020, 0.03);
  float g3 = fillw(abs(q.y + bP.y * 0.28) - 0.020, 0.03);
  hcol = mix(hcol, c1 * 0.42, max(g1, max(g2, g3)));
  col = mix(col, hcol, hCov);

  // Four corner bolts.
  vec2 rv = abs(q) - vec2(bP.x - 0.28, bP.y - 0.23);
  float dRv = length(rv) - 0.062;
  float rCov = fillw(dRv, 0.04);
  col = mix(col, mix(c1, c2, 0.45), rCov);
  col = mix(col, c1 * 0.48, fillw(length(rv) - 0.026, 0.03) * rCov);

  col = inked(col, dP);
  float cov = fillw(dP, 0.10);
  float haloOut = EDGE * 0.26 * halo(max(dP, 0.0), 0.11);
  float a = max(cov, haloOut);
  col = mix(c0, col, clamp(cov / max(a, 0.001), 0.0, 1.0));
  return vec4(col, a);
}`,
});

export const nwDrums = defineShape({
  name: 'number-wobble-drums',
  about: 'A row of rolling rounded-segment numeral drums inside a recessed window with cylinder shading.',
  params: { digits: 4, roll: 0, turns: 1.35, lag: 0.16, seed: 0.5, pulse: 0 },
  glsl: `const int NW_SEG[10] = int[10](63, 6, 91, 79, 102, 109, 125, 7, 127, 111);

float nwRR(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float nwCap(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float nwGlyph(vec2 g, int d) {
  int m = NW_SEG[d];
  float t = 0.115;
  float res = 1e4;
  if ((m & 1) != 0)  res = min(res, nwCap(g, vec2(-0.42, 0.60), vec2(0.42, 0.60), t));
  if ((m & 2) != 0)  res = min(res, nwCap(g, vec2(0.50, 0.46), vec2(0.50, 0.06), t));
  if ((m & 4) != 0)  res = min(res, nwCap(g, vec2(0.50, -0.46), vec2(0.50, -0.06), t));
  if ((m & 8) != 0)  res = min(res, nwCap(g, vec2(-0.42, -0.60), vec2(0.42, -0.60), t));
  if ((m & 16) != 0) res = min(res, nwCap(g, vec2(-0.50, -0.46), vec2(-0.50, -0.06), t));
  if ((m & 32) != 0) res = min(res, nwCap(g, vec2(-0.50, 0.46), vec2(-0.50, 0.06), t));
  if ((m & 64) != 0) res = min(res, nwCap(g, vec2(-0.42, 0.0), vec2(0.42, 0.0), t));
  return res;
}
vec4 shape(vec2 uv) {
  float A = max(ASPECT, 0.5);
  vec2 q = vec2(uv.x * A, uv.y);
  vec2 bW = vec2(A * 0.80, 0.52);
  float dW = nwRR(q, bW, 0.145);
  float winCov = fillw(dW, 0.08);

  float cnt = clamp(floor(p_digits + 0.5), 3.0, 6.0);
  float wx = bW.x;
  float wy = bW.y;
  float ux = clamp((q.x + wx) / (2.0 * wx), 0.0001, 0.9999);
  float col = floor(ux * cnt);
  float cx = fract(ux * cnt) * 2.0 - 1.0;
  float cy = clamp(q.y / wy, -1.0, 1.0);

  // Per-column spring lag: leftmost drums catch last.
  float leftness = (cnt - 1.0 - col) / max(cnt - 1.0, 1.0);
  float lag = leftness * p_lag;
  float r = (p_roll - lag) / max(1.0 - lag, 0.001);
  r = clamp(r, 0.0, 1.35);

  float seedQ = floor(p_seed * 97.0);
  float tgt = floor(hash21(vec2(col + 3.0, seedQ + 11.0)) * 10.0);
  float off = 2.0 + floor(hash21(vec2(col + 23.0, floor(p_seed * 61.0) + 37.0)) * 7.0);
  float v = tgt + (10.0 * p_turns + off) * (1.0 - r);

  // Scroll strip coordinate and the two integer bands that can show.
  float s = v + cy * 0.5;
  float nA = floor(s);
  float nB = nA + 1.0;
  float lyA = 2.0 * (s - nA);
  float lyB = 2.0 * (s - nB);

  float cellAspect = (wx / cnt) / wy;
  vec2 gA = vec2(cx * cellAspect / 1.083, lyA / 1.083);
  vec2 gB = vec2(cx * cellAspect / 1.083, lyB / 1.083);
  int dA = int(mod(nA + 1000.0, 10.0));
  int dB = int(mod(nB + 1000.0, 10.0));
  float dg = min(nwGlyph(gA, dA), nwGlyph(gB, dB));
  float numCov = fillw(dg, 0.09);

  // Shaded cylindrical drum surface and seams between drums.
  vec3 drum = mix(c1, c0, 0.14 + 0.18 * (0.5 + 0.5 * cy));
  float cyl = 0.72 + 0.28 * cos(cy * 1.35);
  drum *= cyl;
  float topGloss = exp(-pow(abs((cy - 0.62) / 0.22), 2.0));
  drum = mix(drum, c2, 0.20 * topGloss);
  float seam = smoothstep(0.86, 1.0, abs(cx));
  drum = mix(drum, c1 * 0.40, seam * 0.75);

  vec3 glyphCol = mix(c0, c2, clamp(0.34 + 0.40 * p_pulse + 0.16 * smoothstep(-1.0, 1.0, cy), 0.0, 1.0));
  vec3 colr = mix(drum, glyphCol, numCov);
  float glowAmt = EDGE * halo(max(dg, 0.0), 0.24) * (0.28 + 0.34 * p_pulse);
  colr = mix(colr, c2, clamp(glowAmt, 0.0, 0.65));

  // Subtle inner top and bottom recess shadows.
  float innerShade = smoothstep(0.72, 1.0, abs(cy));
  colr *= 1.0 - 0.20 * innerShade;
  return vec4(colr, winCov);
}`,
});

export const nwSheen = defineShape({
  name: 'number-wobble-sheen',
  about: 'A diagonal glass reflection band sweeping across the display window.',
  params: { sweep: 0 },
  glsl: `float rr(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float A = max(ASPECT, 0.5);
  vec2 q = vec2(uv.x * A, uv.y);
  vec2 bW = vec2(A * 0.80, 0.52);
  float dW = rr(q, bW, 0.145);
  float winCov = fillw(dW, 0.08);

  float n = q.x * 0.42 + q.y;
  float d1 = abs(n - p_sweep);
  float band = fillw(d1 - 0.062, 0.055);
  float core = fillw(d1 - 0.020, 0.035);
  float d2 = abs(n - p_sweep + 0.215);
  float band2 = fillw(d2 - 0.017, 0.035);
  float cov = max(band, band2 * 0.62);
  vec3 col = mix(c1, c0, clamp(0.26 + core * 0.52 + band2 * 0.20, 0.0, 1.0));
  return vec4(col, winCov * cov);
}`,
});

export const nwStreaks = defineShape({
  name: 'number-wobble-streaks',
  about: 'Tapered horizontal motion bars trailing to the left of the display while it swings.',
  params: { count: 3, reach: 0, seed: 0.5, thick: 0.105 },
  glsl: `vec4 shape(vec2 uv) {
  float cnt = clamp(floor(p_count + 0.5), 0.0, 5.0);
  if (cnt < 0.5 || p_reach < 0.015) return vec4(0.0);
  float res = 1e4;
  float tone = 0.0;
  for (int i = 0; i < 5; ++i) {
    float fi = float(i);
    if (fi < cnt) {
      float var = hash21(vec2(fi + 1.0, floor(p_seed * 77.0) + 5.0));
      float yi = (fi - (cnt - 1.0) * 0.5) * 0.27;
      float hl = p_reach * (0.29 + 0.25 * var);
      float xr = -0.35 - 0.035 * fi;
      float xl = max(-0.95, xr - 2.0 * hl);
      float len = xr - xl;
      if (len > 0.02) {
        float rad = min(p_thick, len * 0.42);
        vec2 a = vec2(xl + rad, yi);
        vec2 b = vec2(xr - rad, yi);
        vec2 pa = uv - a;
        vec2 ba = b - a;
        float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
        float d = length(pa - ba * h) - rad;
        if (d < res) {
          res = d;
          tone = clamp((xr - uv.x) / max(len, 0.001), 0.0, 1.0);
        }
      }
    }
  }
  float cov = fillw(res, 0.08);
  vec3 col = mix(c1, c0, tone);
  return vec4(col, cov);
}`,
});
