// Shapes for a split-flap scoreboard: the housing, the flip plates, their seven-segment digits and the settle sweep.
import { defineShape } from '../core/define.ts';

/** Scoreboard housing: a rounded bezel around a recessed panel with one bay and one status lamp per plate. */
export const flipBoard = defineShape({
  name: 'scoreboard-flip-board',
  about: 'A rounded scoreboard bezel with a recessed panel, one mounting bay and one status lamp per digit plate.',
  params: { sweep: -1, plates: 4, pitch: 1, slotW: 0.5, slotH: 0.7 },
  glsl: `float sdRound(vec2 p, vec2 halfSize, float r) {
  vec2 q = abs(p) - (halfSize - vec2(r));
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 w = vec2(uv.x * ASPECT, uv.y);
  float ox = 0.88 * ASPECT;
  float oy = 0.88;
  float dOut = sdRound(w, vec2(ox, oy), 0.20);
  float trimW = 0.075;
  float dIn = sdRound(w, vec2(ox - trimW, oy - trimW), 0.14);
  float shade = smoothstep(-oy, oy, w.y);
  vec3 casing = mix(c0, c1, 0.25 + 0.55 * shade);
  float rim = fillw(dOut + 0.075, 0.12) * fillw(dOut, 0.14);
  casing = mix(casing, mix(c1, c0, 0.5), 0.35 * rim);
  vec3 panel = mix(c2, c0, 0.18) * 0.42;
  float pitchW = max(p_pitch, 0.02);
  float spanN = max(p_plates, 1.0);
  float cx = (w.x + 0.5 * (spanN - 1.0) * pitchW) / pitchW;
  float ci = clamp(floor(cx + 0.5), 0.0, spanN - 1.0);
  float bx = w.x - (ci - 0.5 * (spanN - 1.0)) * pitchW;
  float dBay = sdRound(vec2(bx, w.y), vec2(p_slotW, p_slotH), 0.12);
  float bayEdge = fillw(abs(dBay) - 0.018, 0.08) * fillw(dIn + 0.01, 0.15);
  panel = mix(panel, mix(c1, c0, 0.15) * 0.24, fillw(dBay + 0.015, 0.12));
  panel = mix(panel, c2 * 0.55, 0.7 * bayEdge);
  float rule = fillw(abs(dIn) - 0.014, 0.07) * fillw(dOut + 0.02, 0.12);
  vec3 col = mix(casing, panel, fillw(dIn, 0.16));
  col = mix(col, mix(c2, c0, 0.35), 0.8 * rule);
  float lampY = oy - trimW * 0.52;
  float lampX = (ci - 0.5 * (spanN - 1.0)) * pitchW;
  float dLamp = sdRound(w - vec2(lampX, lampY), vec2(0.07, 0.036), 0.03);
  float posN = (ci + 0.5) / spanN;
  float chase = step(0.0, p_sweep) * exp(-pow(abs((posN - p_sweep) / 0.28), 2.0));
  float lampLit = 0.26 + 0.74 * chase;
  float lampMask = fillw(dLamp, 0.07) * fillw(dOut - 0.015, 0.12);
  col = mix(col, mix(c2 * 0.35, mix(c2, c1, 0.3), lampLit), lampMask);
  float body = fillw(dOut, 0.14);
  float spill = EDGE * 0.22 * halo(max(dOut, 0.0), 0.085);
  col = inked(col, dOut);
  return vec4(col, clamp(body + spill, 0.0, 1.0));
}`,
});

/** One split flap plate: two rounded halves that slide apart when loose and turn about their centre seam. */
export const flipCard = defineShape({
  name: 'scoreboard-flip-card',
  about: 'A split hinge flip plate with a seam groove, hinge pins and two halves that slide when the plate wobbles.',
  params: { flip: 1, wobble: 0, wRatio: 0.68, seam: 0.085, glint: 0 },
  glsl: `float sdRoundBox(vec2 p, vec2 halfSize, float r) {
  vec2 q = abs(p) - (halfSize - vec2(r));
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float H = 0.85;
  float W = H * p_wRatio;
  float s = max(abs(cos(3.14159265 * p_flip)), 0.13);
  float wob = clamp(p_wobble, -1.5, 1.5);
  float side = uv.y >= 0.0 ? 1.0 : -1.0;
  float shift = side * wob * 0.13;
  float gap = 0.006 + 0.055 * min(abs(wob), 1.5);
  vec2 q = vec2(uv.x - shift, uv.y / s);
  float dRect = sdRoundBox(q, vec2(W, H), 0.16);
  float d = min(max(dRect, gap - q.y), max(dRect, q.y + gap));
  float halfTone = smoothstep(-H * 0.9, H * 0.9, q.y);
  vec3 face = mix(c1, c0, 0.35 + 0.55 * halfTone);
  float rim = smoothstep(-0.10, -0.015, d) * fillw(d, 0.15);
  face = mix(face, c1, 0.32 * rim);
  float seamHalf = max(p_seam * 0.5, 0.016);
  float grooveD = max(gap - abs(q.y), abs(q.y) - seamHalf);
  float grooveMask = fillw(grooveD, 0.06) * fillw(d, 0.18);
  face = mix(face, mix(c1, c0, 0.18) * 0.48, 0.85 * grooveMask);
  float lipD = abs(abs(q.y) - seamHalf - 0.014) - 0.008;
  float lip = fillw(lipD, 0.05) * (0.2 + 0.8 * clamp(p_glint, 0.0, 1.0));
  face = mix(face, c2, 0.8 * lip);
  float pinD = min(length(q - vec2(-W * 0.84, 0.0)), length(q - vec2(W * 0.84, 0.0))) - 0.055;
  face = mix(face, c2, 0.95 * fillw(pinD, 0.09) * fillw(d, 0.15));
  float edgeOn = (1.0 - smoothstep(0.13, 0.5, s));
  face = mix(face, c2, 0.85 * edgeOn * fillw(d, 0.16));
  float sheen = exp(-pow(abs((q.x * 0.7 + q.y * 0.35 + wob * 0.9) / 0.28), 2.0)) * min(1.0, abs(wob));
  face = mix(face, c2, 0.42 * sheen * fillw(d, 0.18) * (1.0 - rim));
  float body = fillw(d, 0.22);
  float spill = EDGE * (0.5 * edgeOn + 0.5 * min(1.0, abs(wob))) * halo(max(d, 0.0), 0.10) * fillw(d + 0.015, 0.12);
  vec3 col = inked(face, d);
  return vec4(col, clamp(body + spill, 0.0, 1.0));
}`,
});

/** Seven-segment digit printed on a flip plate, turning with the plate and following its loose halves. */
export const flipDigit = defineShape({
  name: 'scoreboard-flip-digit',
  about: 'A seven segment numeral with dim unlit segments, squashed with its flip plate and sliding with its loose halves.',
  params: { digit: 0, prev: 0, flip: 1, wobble: 0, wRatio: 0.68, seg: 0.085, flash: 0 },
  glsl: `float sdRoundBox(vec2 p, vec2 halfSize, float r) {
  vec2 q = abs(p) - (halfSize - vec2(r));
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float segBits(float d) {
  float n = floor(d + 0.5);
  if (n < 0.5) return 63.0;
  if (n < 1.5) return 6.0;
  if (n < 2.5) return 91.0;
  if (n < 3.5) return 79.0;
  if (n < 4.5) return 102.0;
  if (n < 5.5) return 109.0;
  if (n < 6.5) return 125.0;
  if (n < 7.5) return 7.0;
  if (n < 8.5) return 127.0;
  return 111.0;
}
float digitDist(vec2 p, float mask, vec2 box, float th) {
  float vx = box.x * 0.66;
  float vy = box.y * 0.78;
  float ly = vy * 0.42;
  float r = th * 0.85;
  float d = 1e3;
  if (mod(floor(mask), 2.0) > 0.5) d = min(d, sdRoundBox(p - vec2(0.0, vy), vec2(vx, th), r));
  if (mod(floor(mask * 0.5), 2.0) > 0.5) d = min(d, sdRoundBox(p - vec2(vx, vy * 0.5), vec2(th, ly), r));
  if (mod(floor(mask * 0.25), 2.0) > 0.5) d = min(d, sdRoundBox(p - vec2(vx, -vy * 0.5), vec2(th, ly), r));
  if (mod(floor(mask * 0.125), 2.0) > 0.5) d = min(d, sdRoundBox(p - vec2(0.0, -vy), vec2(vx, th), r));
  if (mod(floor(mask * 0.0625), 2.0) > 0.5) d = min(d, sdRoundBox(p - vec2(-vx, -vy * 0.5), vec2(th, ly), r));
  if (mod(floor(mask * 0.03125), 2.0) > 0.5) d = min(d, sdRoundBox(p - vec2(-vx, vy * 0.5), vec2(th, ly), r));
  if (mod(floor(mask * 0.015625), 2.0) > 0.5) d = min(d, sdRoundBox(p - vec2(0.0, 0.0), vec2(vx, th), r));
  return d;
}
vec4 shape(vec2 uv) {
  float H = 0.85;
  float W = H * p_wRatio;
  float s = max(abs(cos(3.14159265 * p_flip)), 0.13);
  float wob = clamp(p_wobble, -1.5, 1.5);
  float side = uv.y >= 0.0 ? 1.0 : -1.0;
  float shift = side * wob * 0.13;
  float gap = 0.006 + 0.055 * min(abs(wob), 1.5);
  vec2 q = vec2(uv.x - shift, uv.y / s);
  float dRect = sdRoundBox(q, vec2(W, H), 0.16);
  float dCard = min(max(dRect, gap - q.y), max(dRect, q.y + gap));
  float inside = fillw(dCard, 0.18);
  vec2 box = vec2(0.61 * W, 0.72 * H);
  float th = max(p_seg * 0.95, PIXEL * 0.6);
  float shown = p_flip < 0.5 ? p_prev : p_digit;
  float mask = segBits(shown);
  float dOn = digitDist(q, mask, box, th);
  float dAll = digitDist(q, 127.0, box, th);
  float litA = fillw(dOn, 0.14);
  float ghostA = fillw(dAll, 0.14);
  float grad = 0.5 + 0.5 * smoothstep(-box.y, box.y, q.y);
  vec3 ghost = c2 * 0.34;
  vec3 lit = mix(c0, c1, clamp(0.06 + 0.20 * grad + 0.62 * p_flash, 0.0, 1.0));
  float spill = EDGE * 0.55 * halo(max(dOn, 0.0), 0.11) * (0.5 + 0.75 * clamp(p_flash, 0.0, 1.0));
  float cover = clamp(max(litA, spill), 0.0, 1.0);
  vec3 col = mix(ghost, lit, cover);
  float a = max(litA, ghostA);
  a = max(a, spill);
  return vec4(col, clamp(a * inside, 0.0, 1.0));
}`,
});

/** A bright vertical sweep with a soft halo across the board when the row lands on zero. */
export const zeroSweep = defineShape({
  name: 'scoreboard-zero-sweep',
  about: 'A bright slightly slanted bar and its soft halo crossing the scoreboard.',
  params: { phase: 0, band: 0.1 },
  glsl: `float sdRound(vec2 p, vec2 halfSize, float r) {
  vec2 q = abs(p) - (halfSize - vec2(r));
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 w = vec2(uv.x * ASPECT, uv.y);
  float ox = 0.88 * ASPECT;
  float oy = 0.88;
  float dOut = sdRound(w, vec2(ox, oy), 0.20);
  float mask = fillw(dOut + 0.005, 0.12);
  float cx = mix(-ox - 0.25, ox + 0.25, p_phase);
  float xr = w.x - cx + w.y * 0.12;
  float d = abs(xr) - p_band * 0.5;
  float core = fillw(d, 0.12);
  float glow = EDGE * 0.85 * halo(max(d, 0.0), p_band * 2.6);
  float a = max(core, glow) * mask;
  vec3 col = mix(c1, c0, core * 0.85 + 0.15);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
