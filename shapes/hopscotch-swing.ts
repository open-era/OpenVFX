import { defineShape } from '../core/define.ts';

/** A chalked hopscotch court seen from above: seven rows of squares numbered 1 to 9 running left to right, a half-circle sky and a little chalk sun at the right end. */
export const hopscotchCourt = defineShape({
  name: 'hopscotch-court',
  about: 'Chalked hopscotch squares numbered 1 to 9 left to right, with a half-circle sky and a small sun at the far end.',
  params: { halfH: 0.39, cell: 0.3, chalk: 1, wobble: 1, seed: 0 },
  glsl: `float hsBox(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float hsSeg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a; vec2 ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0); return length(pa - ba * h); }
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0) * p_halfH;
  float cell = max(p_cell, 0.06);
  float rowf = (q.x + 4.0 * cell) / cell;
  float row = clamp(floor(rowf), 0.0, 6.0);
  float inRows = step(0.0, rowf) * step(rowf, 6.9999);
  float rowCx = -4.0 * cell + (row + 0.5) * cell;
  float dbl = (abs(row - 3.0) < 0.5 || abs(row - 5.0) < 0.5) ? 1.0 : 0.0;
  float side = q.y < 0.0 ? -1.0 : 1.0;
  float cy = dbl * side * cell * 0.5;
  vec2 lp = vec2(q.x - rowCx, q.y - cy);
  float sd = hsBox(lp, vec2(cell * 0.5, cell * 0.5));
  float lw = 0.030 * p_chalk;
  float wob = (vnoise(q * 9.0 + vec2(p_seed * 3.7, 1.3)) - 0.5) * 0.055 * p_wobble;
  float dLine = abs(sd + wob) - lw;
  float g1 = vnoise(q * 31.0 + vec2(p_seed * 5.1, 2.3));
  float g2 = vnoise(q * 13.0 + vec2(4.7, p_seed * 2.9));
  float grain = 0.62 + 0.38 * smoothstep(0.15, 0.75, g1);
  float gridCov = fillw(dLine, 0.05) * inRows * grain;
  float digit = 0.0;
  if (row < 0.5) { digit = 1.0; }
  else if (row < 1.5) { digit = 2.0; }
  else if (row < 2.5) { digit = 3.0; }
  else if (row < 3.5) { digit = side < 0.0 ? 4.0 : 5.0; }
  else if (row < 4.5) { digit = 6.0; }
  else if (row < 5.5) { digit = side < 0.0 ? 7.0 : 8.0; }
  else { digit = 9.0; }
  vec2 dc = lp + vec2(vnoise(q * 10.0 + p_seed) - 0.5, vnoise(q * 10.0 + 5.0 + p_seed) - 0.5) * 0.035 * p_wobble;
  float wd = 0.20 * cell;
  float hd = 0.30 * cell;
  float inset = 0.15 * wd;
  float gap = 0.18 * hd;
  float sa = hsSeg(dc, vec2(-wd + inset, hd), vec2(wd - inset, hd));
  float sb = hsSeg(dc, vec2(wd, gap), vec2(wd, hd - inset));
  float sc = hsSeg(dc, vec2(wd, -hd + inset), vec2(wd, -gap));
  float sdg = hsSeg(dc, vec2(-wd + inset, -hd), vec2(wd - inset, -hd));
  float se = hsSeg(dc, vec2(-wd, -hd + inset), vec2(-wd, -gap));
  float sf = hsSeg(dc, vec2(-wd, gap), vec2(-wd, hd - inset));
  float sg = hsSeg(dc, vec2(-wd + inset, 0.0), vec2(wd - inset, 0.0));
  float dd = 1e3;
  if (digit < 1.5) { dd = min(sb, sc); }
  else if (digit < 2.5) { dd = min(min(sa, sb), min(sg, min(se, sdg))); }
  else if (digit < 3.5) { dd = min(min(sa, sb), min(sg, min(sc, sdg))); }
  else if (digit < 4.5) { dd = min(min(sf, sg), min(sb, sc)); }
  else if (digit < 5.5) { dd = min(min(sa, sf), min(sg, min(sc, sdg))); }
  else if (digit < 6.5) { dd = min(min(sa, sf), min(sg, min(se, min(sc, sdg)))); }
  else if (digit < 7.5) { dd = min(sa, min(sb, sc)); }
  else if (digit < 8.5) { dd = min(min(min(sa, sb), min(sc, sdg)), min(se, min(sf, sg))); }
  else { dd = min(min(sa, sb), min(sc, min(sdg, min(sf, sg)))); }
  float dw = 0.032 * p_chalk;
  float digitCov = fillw(dd - dw, 0.05) * inRows * grain;
  // Half-circle sky at the right end of the court and a small chalk sun with six rays inside it.
  vec2 sk = q - vec2(3.0 * cell, 0.0);
  float arcWob = (vnoise(q * 8.0 + vec2(6.0 + p_seed, 0.4)) - 0.5) * 0.05 * p_wobble;
  float dArc = abs(length(sk) - cell + arcWob) - lw;
  float arcCov = fillw(dArc, 0.05) * step(0.0, sk.x);
  float dBase = max(abs(sk.x), abs(q.y) - cell) - lw * 0.9;
  float baseCov = fillw(dBase, 0.05);
  vec2 sunPos = vec2(3.5 * cell, 0.0);
  vec2 su = q - sunPos;
  float dSun = abs(length(su) - cell * 0.15) - lw * 0.85;
  float sunCov = fillw(dSun, 0.04);
  float dRay = 1e3;
  dRay = min(dRay, hsSeg(q, sunPos + vec2(0.0, cell * 0.22), sunPos + vec2(0.0, cell * 0.33)));
  dRay = min(dRay, hsSeg(q, sunPos + vec2(cell * 0.19, cell * 0.11), sunPos + vec2(cell * 0.285, cell * 0.165)));
  dRay = min(dRay, hsSeg(q, sunPos + vec2(cell * 0.19, -cell * 0.11), sunPos + vec2(cell * 0.285, -cell * 0.165)));
  dRay = min(dRay, hsSeg(q, sunPos + vec2(-cell * 0.19, cell * 0.11), sunPos + vec2(-cell * 0.285, cell * 0.165)));
  dRay = min(dRay, hsSeg(q, sunPos + vec2(-cell * 0.19, -cell * 0.11), sunPos + vec2(-cell * 0.285, -cell * 0.165)));
  dRay = min(dRay, hsSeg(q, sunPos + vec2(0.0, -cell * 0.22), sunPos + vec2(0.0, -cell * 0.33)));
  float rayCov = fillw(dRay - lw * 0.8, 0.04);
  float skyA = clamp(max(max(arcCov, baseCov), max(sunCov, rayCov)), 0.0, 1.0) * (0.7 + 0.3 * grain);
  float wash = 0.03 * EDGE * inRows * fill(sd);
  vec3 gridCol = mix(c1, c0, 0.30 + 0.32 * smoothstep(0.40, 0.90, g2));
  float gridA = clamp(max(gridCov, digitCov), 0.0, 1.0) * 0.95;
  vec3 skyCol = mix(c0, c1, 0.35);
  vec3 col = mix(c0, c1, 0.45);
  float a = wash;
  if (gridA > a) { col = gridCol; a = gridA; }
  if (skyA > a) { col = skyCol; a = skyA; }
  return vec4(col, a);
}`,
});

/** The swing set's cast shadow on the floor, thrown rightwards by a low sun: two splayed A-frame chevrons, the top beam bar, two ropes and the seat plank, plus soft foot contact smudges. */
export const swingShadow = defineShape({
  name: 'swing-cast-shadow',
  about: 'The cast shadow of a playground swing frame, ropes and seat stretched rightwards across the floor by a low sun.',
  params: { halfH: 0.9, cx: -0.3, cy: 0, k: 0.85, sx: 0, sh: 1.02, span: 0.9, seat: 1, shear: 0, soft: 0.07, shade: 0.9, seed: 0 },
  glsl: `float ssBox(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float ssSeg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a; vec2 ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0); return length(pa - ba * h); }
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0) * p_halfH + vec2(p_cx, p_cy);
  float SWX = -1.15;
  float FR_OFF = 0.42;
  float FR_H = 1.52;
  float BM_H = 1.59;
  float BM_HALF = 0.52;
  float PIV_H = 1.54;
  float ROPE_HALF = 0.26;
  float k = p_k;
  float sh = p_shear;
  float span = p_span;
  float seat = p_seat;
  float d = 1e3;
  // Two A-frames at the near and far ends of the beam, each throwing a chevron rightwards from its feet.
  float baseN = -FR_OFF;
  float baseF = FR_OFF;
  vec2 apexN = vec2(SWX + k * FR_H, baseN + sh * FR_H);
  vec2 apexF = vec2(SWX + k * FR_H, baseF + sh * FR_H);
  d = min(d, ssSeg(q, vec2(SWX - span, baseN), apexN) - 0.075);
  d = min(d, ssSeg(q, vec2(SWX + span, baseN), apexN) - 0.075);
  d = min(d, ssSeg(q, vec2(SWX - span, baseF), apexF) - 0.075);
  d = min(d, ssSeg(q, vec2(SWX + span, baseF), apexF) - 0.075);
  // Top beam shadow: a bar across the court depth joining the two chevron apexes.
  d = min(d, ssBox(q - vec2(SWX + k * BM_H, sh * BM_H), vec2(0.08, BM_HALF)));
  // Ropes and the seat plank.
  float rp = ROPE_HALF * seat;
  float pivX = SWX + k * PIV_H;
  float seatX = SWX + p_sx + k * p_sh;
  float seatY = sh * p_sh;
  float pivY = sh * PIV_H;
  d = min(d, ssSeg(q, vec2(pivX, pivY - rp), vec2(seatX, seatY - rp)) - 0.035);
  d = min(d, ssSeg(q, vec2(pivX, pivY + rp), vec2(seatX, seatY + rp)) - 0.035);
  d = min(d, ssBox(q - vec2(seatX, seatY), vec2(0.13 * seat, rp)));
  // Soft contact smudges where the four feet touch the floor.
  vec2 fs = vec2(0.55, 1.0);
  float foot = min(min(length((q - vec2(SWX - span, baseN)) * fs), length((q - vec2(SWX + span, baseN)) * fs)),
                   min(length((q - vec2(SWX - span, baseF)) * fs), length((q - vec2(SWX + span, baseF)) * fs)));
  float cov = fill(d);
  float pen = EDGE * 0.55 * halo(max(d, 0.0), p_soft);
  float a = clamp(max(cov, pen) * p_shade, 0.0, 1.0);
  float smudge = (1.0 - smoothstep(0.02, 0.11, foot)) * 0.32 * p_shade;
  if (smudge > a) { a = smudge; d = min(d, foot - 0.06); }
  vec3 col = mix(c1, c0, (1.0 - smoothstep(-0.09, -0.005, d)));
  return vec4(col, a);
}`,
});
