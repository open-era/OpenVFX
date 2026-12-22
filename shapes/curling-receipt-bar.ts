import { defineShape } from '../core/define.ts';

/** A HUD gauge rail: recessed groove, raised rim, progress ticks, a feed lamp and the printer slot at the left. */
export const receiptTrack = defineShape({
  name: 'receipt-track',
  about: 'A rounded gauge groove with a printer slot at its left end, a raised rim, a feed lamp and progress ticks that light as the bar fills.',
  params: { ratio: 4, len: 2.8, half: 0.53, ticks: 11, progress: 0 },
  glsl: `float crBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_ratio, 1.0);
  float hx = max(p_ratio - 0.22, 0.2);
  vec2 hb = vec2(hx, 0.78);
  float dOut = crBox(q, hb, 0.34);
  float dIn = crBox(q, hb - vec2(0.10, 0.10), 0.26);
  // recessed groove with a raised accent rim
  vec3 paint = mix(c0 * 0.22, c0 * 0.45, smoothstep(-0.8, 0.8, uv.y));
  paint = mix(c2, paint, 1.0 - smoothstep(-0.014, 0.014, dIn));
  // progress ticks along the bottom band
  float span = 2.0 * max(p_len, 0.001);
  float n = max(2.0, floor(p_ticks + 0.5));
  float gx = clamp((q.x + p_len) / span, 0.0, 1.0);
  float pitch = span / n;
  float tcl = fract((q.x + p_len) / pitch) - 0.5;
  float dTick = max(abs(tcl * pitch) - 0.03, abs(q.y + p_half + 0.13) - 0.062);
  dTick = max(dTick, max(-p_len + 0.22 - q.x, q.x - (p_len - 0.12)));
  float lit = step(gx, p_progress);
  paint = mix(paint, mix(c0 * 0.85, c1, lit), 1.0 - smoothstep(-0.02, 0.02, dTick));
  // feed lamp beside the slot
  float dLamp = length(q - vec2(-p_len + 0.32, p_half + 0.12)) - 0.046;
  paint = mix(paint, mix(c0 * 0.6, c1, step(0.015, p_progress)), 1.0 - smoothstep(-0.012, 0.012, dLamp));
  // printer slot mouth at the left end
  vec2 sq = q - vec2(-p_len, 0.0);
  float dSlot = crBox(sq, vec2(0.17, 0.685), 0.12);
  float dMouth = crBox(sq, vec2(0.10, 0.60), 0.08);
  paint = mix(paint, c1, 1.0 - smoothstep(-0.02, 0.02, dSlot));
  paint = mix(paint, c0 * 0.14, 1.0 - smoothstep(-0.02, 0.02, dMouth));
  return vec4(inked(paint, dOut), fillw(dOut, 0.40));
}`,
});

/** The receipt strip itself: printed rows, a barcode near the tip and a leading edge curling up and over. */
export const receiptStrip = defineShape({
  name: 'receipt-strip',
  about: 'A printed paper strip that feeds from its left end with a curling leading edge, rows of printed dashes and a barcode near the tip.',
  params: { ratio: 4, len: 2.0, half: 0.4, curl: 0.5, curlA: 3.5, fill: 0.6, rows: 5, cells: 24, bars: 16 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_ratio, 1.0);
  float R = max(p_curl, 0.08);
  float y0 = -R;
  float xL = -p_len;
  float xTip = -p_len + 2.0 * p_len * clamp(p_fill, 0.0, 1.0);
  // straight body from the slot to the leading tip
  float dBody = length(vec2(q.x - clamp(q.x, xL, xTip), q.y - y0));
  // leading edge curled up and over in a circular arc
  vec2 cc = q - vec2(xTip, y0 + R);
  float r = length(cc);
  float ang = mod(atan(cc.y, cc.x) + 1.5707963, 6.2831853);
  float endA = max(p_curlA, 0.15);
  vec2 eEnd = vec2(xTip, y0 + R) + R * vec2(cos(endA - 1.5707963), sin(endA - 1.5707963));
  float dCurl = ang <= endA ? abs(r - R) : length(q - eEnd);
  float d = min(dBody, dCurl) - p_half;

  // unwrapped paper coordinates: s along the paper from the slot, t across its half-thickness
  float isCurl = step(dCurl, dBody);
  float sBody = clamp(q.x, xL, xTip) - xL;
  float sCurl = (xTip - xL) + R * clamp(ang, 0.0, endA);
  float s = mix(sBody, sCurl, isCurl);
  float t = mix(clamp((q.y - y0) / p_half, -1.0, 1.0), clamp((r - R) / p_half, -1.0, 1.0), isCurl);
  float bodyLen = max(2.0 * p_len, 0.001);
  float bN = s / bodyLen;

  // printed content: rows of word dashes over the body, a barcode near the tip
  float rows = max(1.0, floor(p_rows + 0.5));
  float pitch = 1.62 / rows;
  float rowF = (t + 0.81) / pitch;
  float rowId = floor(rowF);
  float rowOff = (fract(rowF) - 0.5) * pitch;
  float inRows = step(0.0, rowId) * step(rowId, rows - 0.5);
  float bold = step(rows - 1.5, rowId);
  float strokeY = mix(0.060, 0.084, bold);
  float line = (1.0 - smoothstep(strokeY, strokeY + 0.024, abs(rowOff))) * inRows;

  float cells = max(4.0, floor(p_cells + 0.5));
  float cellF = bN / 0.68 * cells;
  float cellId = floor(cellF);
  float cellL = fract(cellF);
  float hw = hash21(vec2(cellId + 0.37, rowId * 7.13 + 1.0));
  float word = step(0.32, hw) * smoothstep(0.08, 0.16, cellL) * (1.0 - smoothstep(0.80, 0.90, cellL));
  float hlen = hash21(vec2(rowId + 3.7, 9.1));
  float reach = mix(0.18, 0.62, hlen);
  float startS = rowId < 0.5 ? 0.34 - 0.5 * reach : (bold > 0.5 ? 0.66 - reach : 0.03);
  float textOn = step(startS, bN) * step(bN, startS + reach);
  float ink = line * word * textOn;

  float bars = max(6.0, floor(p_bars + 0.5));
  float bc = (bN - 0.71) / 0.23;
  float inBar = step(0.0, bc) * step(bc, 1.0) * step(abs(t), 0.62);
  float bi = floor(bc * bars);
  float bl = fract(bc * bars);
  float bh = hash21(vec2(bi * 1.31 + 5.0, 17.0));
  float bw = 0.26 + 0.62 * hash21(vec2(bi + 0.5, 3.3));
  float bar = (1.0 - smoothstep(bw - 0.07, bw + 0.07, bl)) * step(0.34, bh);
  ink = max(ink, inBar * bar);

  // paper shading: face, darker back inside the curl, shaded rims and the printed ink
  float tAbs = abs(t);
  vec3 paint = mix(c0 * 0.88, c0, smoothstep(-1.0, 0.85, t));
  float inner = isCurl * (1.0 - smoothstep(-0.35, 0.08, t));
  paint = mix(paint, c1 * 0.78, inner * 0.92);
  paint = mix(paint, c1, smoothstep(0.70, 1.0, tAbs) * 0.32);
  float show = ink * mix(1.0, smoothstep(-0.30, 0.06, t), isCurl);
  paint = mix(paint, c2, clamp(show, 0.0, 1.0));
  return vec4(inked(paint, d), fillw(d, 0.30));
}`,
});

/** The completion seal: a scalloped disc, ring, pips and a bold check mark. */
export const receiptStamp = defineShape({
  name: 'receipt-stamp',
  about: 'A round approval seal with a scalloped edge, a ring of pips and a bold check mark.',
  params: { spin: 0, pips: 12, ring: 0.8 },
  glsl: `float crSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 q = rot2(p_spin) * uv;
  float rad = length(q);
  float a = atan(q.y, q.x);
  float n = max(4.0, floor(p_pips + 0.5));
  float R = min(p_ring, 0.9);
  float scallop = 0.032 * (1.0 - abs(cos(a * n * 0.5)));
  float dDisc = rad - (R + scallop);
  float dRing = abs(rad - (R - 0.10)) - 0.055;
  float pc = mod(a + 3.1415927 / n, 6.2831853 / n) - 3.1415927 / n;
  float dPip = length(vec2(pc * (R - 0.36), rad - (R - 0.36))) - 0.048;
  float dChk = min(crSeg(q, vec2(-0.33, 0.03), vec2(-0.09, -0.27)), crSeg(q, vec2(-0.09, -0.27), vec2(0.36, 0.31))) - 0.078;
  vec3 paint = mix(c2 * 0.78, c2, smoothstep(0.0, R, rad));
  paint = mix(paint, c0, 1.0 - smoothstep(-0.025, 0.025, dRing));
  paint = mix(paint, c1, 1.0 - smoothstep(-0.02, 0.02, dPip));
  paint = mix(paint, c1, 1.0 - smoothstep(-0.022, 0.022, dChk));
  float d = min(dDisc, min(dRing, dPip));
  d = min(d, dChk);
  return vec4(inked(paint, d), fillw(d, 0.36));
}`,
});
