// Front face of the bus destination sign for vehicle.bus-sign-letters-stutter: accent trim ring and metal bezel,
// backlit dot-matrix LED panel recess, a lamp bar along the top lip, forward chevrons along the bottom lip and
// corner screws.
import { defineShape } from '../core/define.ts';

const BS_HELPERS = `
float bsRound(vec2 p, vec2 b, float r) {
  vec2 k = abs(p) - b + r;
  return length(max(k, 0.0)) + min(max(k.x, k.y), 0.0) - r;
}
float bsSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}`;

export const signFace = defineShape({
  name: 'bus-sign-face',
  about:
    'Front of a bus destination LED sign: c0 bezel, c1 backlit window recess, c2 accent trim ring, lamp bar, ' +
    'forward chevrons and unlit dot matrix.',
  params: {
    /** Bezel border thickness in vertical uv units. */
    border: 0.12,
    /** Letter cells across the board; each cell is six LED dot columns wide. */
    cols: 7,
    /** Brightness of the trim, lamp bar, chevrons and LED dots, 0..1. */
    lamp: 0.6,
    /** Where the forward chevron pulse sits along the bottom lip, 0 left to 1 right. */
    chev: 0.15,
  },
  glsl: `${BS_HELPERS}
vec4 shape(vec2 uv) {
  float asp = max(ASPECT, 1.4);
  vec2 q = vec2(uv.x * asp, uv.y);
  vec2 halfBox = vec2(asp - 0.26, 0.72);
  float dOut = bsRound(q, halfBox, 0.10);
  float body = fill(dOut);
  if (body <= 0.0) return vec4(0.0);
  float borderW = max(p_border, 0.9 * PIXEL);
  float trimW = borderW * 0.40;
  float innerEdge = fillw(dOut + trimW, 0.22);
  float inside = fillw(dOut + borderW, 0.24);
  float gradY = smoothstep(-halfBox.y, halfBox.y, q.y);
  float gradX = smoothstep(-halfBox.x, halfBox.x, q.x);
  float lamp = clamp(p_lamp, 0.0, 1.0);
  vec3 trim = c2 * mix(0.82, 1.12, gradY);
  vec3 bezel = c0 * mix(0.72, 1.12, gradY) * mix(0.92, 1.06, gradX);
  float backGlow = 1.0 - clamp(length(q / vec2(max(halfBox.x, 0.2), halfBox.y)) * 0.82, 0.0, 1.0);
  vec3 recess = c1 * mix(0.22, 0.46, gradY);
  recess = mix(recess, c1 * 0.7, clamp(backGlow * 0.3 * lamp, 0.0, 0.4));
  vec3 rgb = mix(trim, bezel, innerEdge);
  rgb = mix(rgb, recess, inside);
  vec2 win = vec2(halfBox.x - borderW, halfBox.y - borderW);
  float dWin = bsRound(q, win, 0.045);
  float inWin = fillw(dWin, 0.22);
  // LED dot matrix across the window: six dot columns per letter cell and nine rows; in art-pixel themes the grid is
  // three times coarser so single LED dots stay readable and do not merge into one patch.
  float pxMode = step(0.0001, PIXEL);
  float stepC = mix(1.0, 3.0, pxMode);
  float nxBase = max(6.0, floor(p_cols + 0.5) * 6.0);
  float nyBase = 9.0;
  float nx = floor(nxBase / stepC);
  float ny = floor(nyBase / stepC);
  float pitchBase = 2.0 * win.y / nyBase;
  float pitch = pitchBase * stepC;
  vec2 g0 = vec2(-win.x + 0.5 * (2.0 * win.x - nx * pitch), -win.y + 0.5 * (2.0 * win.y - ny * pitch));
  vec2 cell = (q - g0) / pitch;
  vec2 ci = floor(cell);
  vec2 cpos = g0 + (ci + 0.5) * pitch;
  float inGrid = step(0.0, ci.x) * step(ci.x, nx - 0.5) * step(0.0, ci.y) * step(ci.y, ny - 0.5);
  float dDot = length(q - cpos) - 0.42 * pitchBase;
  float dotCov = fillw(dDot, 0.12) * inGrid * inWin;
  float dotTone = 0.84 + 0.16 * sin(ci.x * 1.9 + ci.y * 2.7);
  vec3 dotCol = c2 * (0.62 + 0.36 * dotTone);
  rgb = mix(rgb, dotCol, dotCov * (0.84 + 0.12 * lamp));
  // Inner lip of the glass.
  float rimWin = fillw(abs(dWin + 0.016) - 0.016, 0.10);
  rgb = mix(rgb, c2 * 0.9, rimWin * 0.55);
  // Lamp bar along the upper bezel band.
  vec2 lp = q - vec2(0.0, halfBox.y - borderW * 0.69);
  float dLamp = bsRound(lp, vec2(max(halfBox.x - borderW - 0.18, 0.05), max(0.028, 0.78 * PIXEL)), 0.01);
  float lampCov = fillw(dLamp, 0.12) * (1.0 - inside);
  rgb = mix(rgb, c2 * 1.16, lampCov * lamp);
  rgb = mix(rgb, c2, halo(max(dLamp, 0.0), 0.05) * (1.0 - inside) * 0.3 * lamp);
  // Forward chevrons along the lower bezel band.
  float nCh = 9.0;
  float span = max((win.x - 0.18) * 2.0, 0.3);
  float cj = clamp(floor(((q.x + win.x) / span) * nCh), 0.0, nCh - 1.0);
  float uj = (cj + 0.5) / nCh;
  vec2 rq = q - vec2(-win.x + uj * span, -halfBox.y + borderW * 0.69);
  float chH = min(0.038, borderW * 0.32);
  float chW = chH * 0.95;
  float dChev = min(bsSeg(rq, vec2(-chW, -chH), vec2(chW * 0.6, 0.0)), bsSeg(rq, vec2(-chW, chH), vec2(chW * 0.6, 0.0))) - max(0.014, 0.6 * PIXEL);
  float inStrip = step(abs(rq.x), span / nCh * 0.5);
  float pulse = 0.46 + 0.54 * exp(-pow((uj - p_chev) * 3.2, 2.0));
  rgb = mix(rgb, c2 * 1.12, fillw(dChev, 0.13) * inStrip * (1.0 - inside) * clamp(pulse * lamp, 0.0, 1.0));
  // Corner screws.
  vec2 sc = vec2(halfBox.x - borderW * 0.69, halfBox.y - borderW * 0.69);
  float dScrew = min(min(length(q - sc), length(q + sc)), min(length(q - vec2(sc.x, -sc.y)), length(q + vec2(sc.x, -sc.y)))) - max(0.016, 0.5 * PIXEL);
  rgb = mix(rgb, c0 * 0.55, fillw(dScrew, 0.10) * (1.0 - inside) * 0.9);
  // Soft diagonal glass sheen.
  float sheen = exp(-pow((q.x * 0.42 + q.y * 0.58 + 0.16) / 0.52, 2.0));
  rgb = mix(rgb, c2, sheen * inWin * 0.05);
  return vec4(inked(rgb, dOut), body);
}`,
});
