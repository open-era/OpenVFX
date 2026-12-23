import { defineShape } from '../core/define.ts';

/**
 * A wide field of small hanging cloths on sagging clotheslines, drawn as one quad.
 * Panel 0 draws the cloths (each on its own gust phase, folds shading from c0/c1/c2),
 * panel 1 draws the lines and pegs that hold them, panel 2 draws wind streaks sweeping across.
 */
export const whiteClothField = defineShape({
  name: 'white-cloth-field',
  about: 'Hundreds of hanging cloths rippling in a travelling wave, with clotheslines, pegs and wind streaks.',
  params: {
    panel: 0, cols: 20, rows: 10, swing: 0.22, lean: 0.10, folds: 1.35, ripple: 1.0,
    wavelength: 9, pace: 1, sag: 0.06, gusts: 5, curl: 0.6, motion: 1, fill: 0,
  },
  glsl: `
vec4 clothCell(float k, float u, float row, float v, float waveK, float wavetime, float cw, float ch, float sag) {
  float h = hash21(vec2(mod(k + 0.5, 37.0) + PLAY * 7.0, mod(row + 0.5, 29.0) + PLAY * 11.0));
  float wave = wavetime - waveK * k - waveK * 0.55 * row + (h - 0.5) * 0.9;
  float gust = 0.5 + 0.5 * sin(wave);
  float m = clamp(p_motion, 0.0, 1.0);
  float lean = p_lean * (0.45 + 0.55 * gust) * (0.55 + 0.45 * m);
  float swing = p_swing * m * (0.15 + 0.85 * gust);
  float fill = clamp(p_fill, 0.0, 1.0);
  float vt = 0.07 - 0.09 * fill + sag;
  float hLen = (0.80 + 0.22 * fill) * (0.94 + 0.10 * h) * (1.0 + 0.035 * m * sin(wave + 0.7 + h * 6.2831853))
    * (1.0 - 0.04 * m * gust);
  float tRaw = (v - vt) / hLen;
  float t = clamp(tRaw, 0.0, 1.0);
  float tp = pow(max(t, 0.0), 1.35);
  float ox = tp * (lean + swing) + p_swing * m * 0.05 * tp * sin(2.0 * wave - 3.0 * t + h * 6.2831853);
  float hw = (0.35 + 0.065 * smoothstep(0.0, 0.5, t)) * (0.95 + 0.07 * h) * (1.0 + 0.30 * fill) * (1.0 + 0.05 * m * gust);
  float s = (u - 0.5 - ox) / hw;
  float hemAmp = 0.07 * m * (0.45 + 0.55 * gust);
  float tMax = 1.0 + hemAmp * sin(wave + 2.4 * s + h * 6.2831853) + hemAmp * 0.4 * sin(2.0 * s - wave + 1.1);
  float ex = (abs(s) - 1.0) * hw * cw;
  float ey = max(-tRaw, tRaw - tMax) * hLen * ch;
  float d = max(ex, ey);
  float coef = 1.20 - 0.35 * smoothstep(0.0, 0.55, t);
  float foldPhase = 3.1415927 * p_folds * s * coef + 0.7 * t
    + p_ripple * m * (0.5 + 0.5 * gust) * sin(wave + 1.5 * t + h * 6.2831853 + 0.6 * s)
    + (h - 0.5) * 1.5;
  float fold01 = 0.5 + 0.5 * cos(foldPhase);
  vec3 lit = mix(c0, c1, 0.14);
  vec3 col;
  if (EDGE < 0.2) {
    col = fold01 < 0.16 ? c2 : (fold01 < 0.45 ? mix(c1, lit, 0.60) : lit);
  } else {
    col = mix(c1, lit, smoothstep(0.10, 0.45, fold01));
    col = mix(c2, col, smoothstep(0.02, 0.13, fold01));
  }
  col = mix(col, mix(c1, lit, 0.25), 0.30 * (1.0 - fill) * smoothstep(0.82, 1.0, abs(s)));
  col = mix(col, mix(c1, lit, 0.15), 0.25 * (1.0 - smoothstep(0.0, 0.14, t)));
  float hem = smoothstep(tMax - 0.10, tMax - 0.045, tRaw);
  if (EDGE < 0.2) hem = step(tMax - 0.085, tRaw);
  col = mix(col, mix(c1, lit, 0.2), 0.50 * hem * (1.0 - 0.8 * fill));
  return vec4(col, d);
}
vec4 shape(vec2 uv) {
  float asp = ASPECT;
  float inv = 1.0 / 0.84;
  float ax = uv.x * inv * asp;
  float ay = uv.y * inv;
  float cols = max(2.0, floor(p_cols + 0.5));
  float rows = max(2.0, floor(p_rows + 0.5));
  float cw = 2.0 * asp / cols;
  float ch = 2.0 / rows;
  float gx = (ax + asp) / cw;
  float gy = (1.0 - ay) / ch;
  float col = floor(gx);
  float row = floor(gy);
  float u = gx - col;
  float v = gy - row;
  float fxRow = gx / cols;
  float sag = p_sag * sin(3.1415927 * clamp(fxRow, 0.0, 1.0));
  if (p_panel > 1.5) {
    float n = max(2.0, floor(p_gusts + 0.5));
    float laneW = 2.0 / n;
    float ly = clamp((ay + 1.0) / laneW, 0.0, n - 0.001);
    float lane = floor(ly);
    float yl = ly - lane;
    float h = hash21(vec2(mod(lane + 0.5, 13.0) + PLAY * 5.0, 3.7 + PLAY * 9.0));
    float fx = (ax + asp) / (2.0 * asp);
    float pace = max(1.0, floor(p_pace + 0.5));
    float travel = p_motion > 0.6 ? pace * U : 0.0;
    float wphase = 6.2831853 * (fx * 1.35 - travel) + h * 6.2831853;
    float curve = 0.5 + p_curl * 0.32 * sin(wphase) + p_curl * 0.10 * sin(2.0 * wphase + 1.0 + lane * 2.0);
    float env = pow(max(sin(3.1415927 * fract((fx - travel) * 2.0 + h + lane * 0.37)), 0.0), 0.9);
    env *= smoothstep(0.0, 0.07, fx) * (1.0 - smoothstep(0.93, 1.0, fx));
    float halfW = max(0.016, PIXEL * 0.55) * env * (0.65 + 0.35 * clamp(p_motion, 0.0, 1.0));
    float across = clamp((yl - curve) * laneW / max(halfW, 1e-4), -1.0, 1.0);
    float d = abs(yl - curve) * laneW - halfW;
    d = max(d, -min((0.86 - abs(uv.x)) * asp, 0.86 - abs(uv.y)));
    vec3 col = mix(c1, c0, 0.35 + 0.5 * (1.0 - abs(across)));
    col = mix(col, c2, 0.35 * (1.0 - smoothstep(0.0, 0.55, abs(across))));
    return vec4(col, fillw(d, 0.05));
  }
  if (p_panel > 0.5) {
    float vt = 0.07 + sag;
    float ropeD = abs(v - vt) * ch - max(0.010, PIXEL * 0.55);
    vec2 q = vec2((u - 0.5) * cw, (v - vt) * ch);
    vec2 b = vec2(0.15 * cw, 0.115 * ch);
    float rad = min(0.06 * cw, 0.04 * ch);
    float pegD = length(max(abs(q) - b + rad, 0.0)) - rad;
    float d = min(ropeD, pegD);
    vec3 col = pegD < ropeD ? mix(c1, c2, 0.35) : mix(c1, c0, 0.65);
    d = max(d, -min((0.85 - abs(uv.x)) * asp, 0.85 - abs(uv.y)));
    return vec4(col, fillw(d, 0.05));
  }
  float pace = max(1.0, floor(p_pace + 0.5));
  float waveK = 6.2831853 / max(3.0, p_wavelength);
  float wavetime = 6.2831853 * pace * U;
  vec4 a = clothCell(col, u, row, v, waveK, wavetime, cw, ch, sag);
  vec4 b = clothCell(col - 1.0, u + 1.0, row, v, waveK, wavetime, cw, ch, sag);
  vec4 cc = b.w < a.w ? b : a;
  float d = max(cc.w, -min((0.94 - abs(uv.x)) * asp, 0.94 - abs(uv.y)));
  float inkK = max(1.0, 0.12 * cols + 0.06 * rows);
  return vec4(inked(cc.rgb, d * inkK), fillw(d, 0.085));
}
`,
});
