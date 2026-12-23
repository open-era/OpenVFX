// Screen shapes for screen.shrinking-snapshot: the captured frame turns into a paper photo print that shrinks onto
// a table. uv is -1..1 across the whole screen for fx.post; (uv - ANCHOR) * vec2(ASPECT, 1.0) gives round coordinates
// q in which the screen is 2 high and ASPECT wide, centred on the effect. The print is a square photo opening of
// half-size `size` (in those coordinates, 1 is half the screen height) centred at (cx, cy), turned by `turn`.
import { defineShape } from '../core/define.ts';

const PRINT = `
vec2 printLocal(vec2 q, vec2 c, float turn) {
  vec2 d = q - c;
  float ct = cos(turn), st = sin(turn);
  return vec2(ct * d.x + st * d.y, -st * d.x + ct * d.y);
}
float roundBox(vec2 l, vec2 ext, float r) {
  vec2 d = abs(l) - (ext - vec2(r));
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}
float photoSdf(vec2 l, float s) {
  return roundBox(l, vec2(s), 0.052 * s + 0.004);
}
// Calm exit: the print dissolves away block by block at the scale of the flash checker's cells, so it leaves in a
// soft staggered fade instead of a full-screen drop. d is 0 (intact) to 1.12 (gone).
float dissolveKeep(vec2 q, float d, float phase) {
  if (d <= 0.0001) return 1.0;
  vec2 cq = q * 9.0 + vec2(phase * 5.0, phase * 11.0);
  float h = hash21(mod(floor(cq), 113.0) + 0.37);
  float fine = vnoise(cq * 5.0 + 2.3);
  float th = clamp(h * 0.80 + fine * 0.20, 0.0, 1.0);
  return smoothstep(d - 0.075, d + 0.075, th);
}
`;

/**
 * The capture: redraws the picture behind as a square print scaled to `size` about (cx, cy) and turned by `turn`.
 * At size 1 and no turn it is the frame itself; as size falls the whole captured frame shrinks with the print.
 */
export const snapshotWarp = defineShape({
  name: 'snapshot-warp',
  about: 'Redraws the picture behind as the shrinking paper print: the whole captured frame scaled to `size` about (cx, cy) and turned by `turn`.',
  warp: true,
  params: { size: 0.9, turn: 0, cx: 0, cy: 0 },
  glsl: `${PRINT}
vec2 warp(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 l = printLocal(q, vec2(p_cx, p_cy), p_turn);
  vec2 source = l / max(p_size, 0.05);
  return 0.5 * (source - q);
}`,
});

/**
 * The print itself: the table around it, a soft cast shadow, the paper frame with a wider foot and an accent rule,
 * and the rounded opening the captured frame shows through. Paint with color 'core' (paper), color2 'secondary'
 * (table and shadow), color3 'accent' (the rule).
 */
export const snapshotCard = defineShape({
  name: 'snapshot-card',
  about: 'The table, soft cast shadow, paper frame with its wider foot and accent rule, and the rounded opening the print shows through.',
  params: { size: 0.9, turn: 0, cx: 0, cy: 0, margin: 0.068, shadow: 0, table: 1, phase: 0, dissolve: 0 },
  glsl: `${PRINT}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  vec2 c = vec2(p_cx, p_cy);
  vec2 l = printLocal(q, c, p_turn);
  float s = max(p_size, 0.05);
  float m = max(p_margin, 0.006);
  float dWin = photoSdf(l, s);
  vec2 lc = l + vec2(0.0, 0.5 * m);
  float dCard = roundBox(lc, vec2(s + m, s + 1.5 * m), 0.04 + 0.012 * s);
  // Table: deep secondary, lit softly around the print. With table 0 the card sits on the background alone.
  float t = clamp(p_table, 0.0, 1.0);
  vec3 table = c1 * (0.50 + 0.38 * (1.0 - smoothstep(0.18, 2.10, length((q - c) * vec2(0.85, 1.0)))));
  // Soft cast shadow just below and right of the card, growing as the print lifts off the whole screen.
  vec2 lsh = l - vec2(0.032, -0.05);
  float dSh = roundBox(lsh + vec2(0.0, 0.5 * m), vec2(s + m, s + 1.5 * m), 0.04 + 0.012 * s);
  float shade = clamp((1.0 - smoothstep(-0.03, 0.16, dSh)) * clamp(p_shadow, 0.0, 1.0) * 0.72, 0.0, 1.0);
  vec3 shadowCol = c1 * 0.14;
  vec3 back = t > 0.5 ? mix(table, shadowCol, shade) : shadowCol;
  float backA = t > 0.5 ? 1.0 : shade;
  // Paper with a soft edge shade and a recessed lip around the photo opening.
  vec3 paper = c0;
  float edge = smoothstep(-0.11, 0.0, dCard);
  paper = mix(paper, c0 * 0.78, edge * 0.55);
  float lip = (1.0 - smoothstep(0.0, 0.03, dWin)) * smoothstep(-0.002, 0.006, dWin);
  paper = mix(paper, c0 * 0.70, lip * 0.85);
  // Bold accent band across the wider foot of the print.
  float band = max(abs(l.y + s + 1.52 * m) - 0.34 * m, abs(l.x) - 0.78 * s);
  paper = mix(paper, c2, fillw(band, 0.05) * 0.95);
  float cardMask = fillw(dCard, 0.035);
  float inWin = fillw(dWin, 0.03);
  float outA = cardMask + backA * (1.0 - cardMask);
  vec3 col = mix(back, paper, cardMask / max(outA, 0.0001));
  return vec4(col, outA * (1.0 - inWin * cardMask) * dissolveKeep(q, p_dissolve, p_phase));
}`,
});

/**
 * Printed-photo finish laid over the captured frame and clipped to the rounded opening: edge burn and inner frame
 * shade (color2, darkened), a warm tone wash (color mixed with color3), a diagonal gloss band (color3) and fine
 * grain. `tint` scales the strength.
 */
export const snapshotFinish = defineShape({
  name: 'snapshot-finish',
  about: 'Printed-photo finish over the captured frame: edge burn, warm tone wash, diagonal gloss band and fine grain inside the rounded opening.',
  params: { size: 0.9, turn: 0, cx: 0, cy: 0, tint: 0.4, phase: 0, dissolve: 0 },
  glsl: `${PRINT}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  vec2 l = printLocal(q, vec2(p_cx, p_cy), p_turn);
  float s = max(p_size, 0.05);
  float dWin = photoSdf(l, s);
  float inside = fillw(dWin, 0.03);
  if (inside <= 0.001) return vec4(c0, 0.0);
  vec2 u = l / s;
  float rad = length(u);
  float burn = smoothstep(0.52, 1.34, rad);
  float inner = 1.0 - smoothstep(0.0, 0.15, -dWin);
  float bd = (u.x * 0.64 + u.y * 0.54 - 0.18) * 2.5;
  float band = exp(-bd * bd);
  float grain = hash21(mod(floor(u * 170.0 + p_phase * 23.0), 89.0)) - 0.5;
  float gk = 0.30 + 0.70 * clamp(EDGE / 0.2, 0.0, 1.0);
  float av = max(burn * 0.62, inner * 0.62);
  float aw = 0.20;
  float as = band * 0.34;
  float ag = grain * 0.20 * gk;
  float ap = max(ag, 0.0);
  float total = max(av + aw + as + ap, 0.0001);
  vec3 col = (c1 * 0.40 * av + mix(c0, c2, 0.5) * aw + c2 * as + mix(c0, c2, 0.5) * ap) / total;
  float a = clamp((av + aw + as + ag) * p_tint, 0.0, 0.94);
  return vec4(col, a * inside * dissolveKeep(q, p_dissolve, p_phase));
}`,
});

/**
 * Four viewfinder corner brackets around the frozen frame (`arm` is their length as a share of `size`, `weight`
 * their half-thickness); `grow` snaps them in from outside the frame.
 */
export const snapshotMarks = defineShape({
  name: 'snapshot-marks',
  about: 'Four viewfinder corner brackets that snap in around the frozen frame and pull away as the print starts to shrink.',
  params: { size: 0.9, turn: 0, cx: 0, cy: 0, arm: 0.16, weight: 0.017, grow: 1, phase: 0, dissolve: 0 },
  glsl: `${PRINT}
vec4 shape(vec2 uv) {
  float g = clamp(p_grow, 0.0, 1.0);
  if (g <= 0.001) return vec4(c0, 0.0);
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  vec2 l = printLocal(q, vec2(p_cx, p_cy), p_turn);
  float s = max(p_size, 0.05);
  float h = s * (0.945 + 0.085 * (1.0 - g));
  float arm = clamp(p_arm, 0.03, 0.6) * s;
  float w = max(p_weight, 0.55 * PIXEL);
  vec2 a = abs(l);
  float dv = max(abs(a.x - h) - w, abs(a.y - (h - arm * 0.5)) - arm * 0.5);
  float dh = max(abs(a.y - h) - w, abs(a.x - (h - arm * 0.5)) - arm * 0.5);
  float mask = fillw(min(dv, dh), 0.04) * g * dissolveKeep(q, p_dissolve, p_phase);
  if (mask <= 0.002) return vec4(c0, 0.0);
  return vec4(c0, mask);
}`,
});

/** A warm paper-white shutter flash, brightest at the centre and tinted toward color and color3 at the edges. */
export const snapshotFlash = defineShape({
  name: 'snapshot-flash',
  about: 'A warm paper-white shutter flash, brightest at the centre and warming toward the edges.',
  params: { power: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float r = length(q * vec2(0.85, 1.0));
  vec3 col = mix(c0, c1, smoothstep(0.10, 1.55, r) * 0.50);
  col = mix(col, c2, (1.0 - smoothstep(0.0, 0.75, r)) * 0.22);
  return vec4(col, clamp(p_power, 0.0, 1.0));
}`,
});

/**
 * A drawn snapshot of the moment, shown in the print where no scene image was handed over: a low sun over layered
 * hills, a warm lake with the sun's reflection, pines along the near bank and two birds. Painted with color (sky),
 * color2 (hills, bank, pines) and color3 (sun, clouds, lake, crest). On a full-screen post shape (screen 1) it is
 * clipped to the photo opening.
 *
 * With `screen` 1 it is drawn as a full-screen post shape; with `screen` 0 it is the warp's fallback on a square quad
 * of the effect's extent, mapped to the same screen coordinates as the print around it.
 */
export const snapshotPlate = defineShape({
  name: 'snapshot-plate',
  about: 'A drawn snapshot of the moment: a low sun over layered hills, a lake with its reflection, pines along the near bank and two birds.',
  params: { size: 0.9, turn: 0, cx: 0, cy: 0, phase: 0.5, screen: 0, dissolve: 0 },
  glsl: `${PRINT}
float bankAt(float x) {
  return -0.45 + 0.10 * smoothstep(-0.25, 0.85, x) + 0.035 * sin(x * 4.2 + 0.9) + 0.02 * sin(x * 9.0);
}
float pine(vec2 u, float x, float h, float w) {
  float base = bankAt(x) - 0.004;
  vec2 q = u - vec2(x, base);
  float t = clamp(q.y / h, 0.0, 1.0);
  float hw = w * (1.0 - t);
  return step(0.0, q.y) * step(q.y, h) * (1.0 - smoothstep(hw - 0.014, hw + 0.014, abs(q.x)));
}
float bird(vec2 u, vec2 at, float sz) {
  vec2 b = (u - at) / sz;
  float m = abs(b.y + 0.55 * abs(b.x) - 0.10);
  return (1.0 - smoothstep(0.07, 0.11, m)) * (1.0 - smoothstep(0.82, 1.0, abs(b.x)));
}
vec4 shape(vec2 uv) {
  vec2 q = p_screen > 0.5 ? (uv - ANCHOR) * vec2(ASPECT, 1.0) : uv * vec2(SIZE.x, SIZE.y) / 4.32;
  vec2 l = printLocal(q, vec2(p_cx, p_cy), p_turn);
  float s = max(p_size, 0.05);
  vec2 u = l / s;
  float px = p_phase;
  float sunX = 0.30 + 0.16 * (px - 0.5);
  vec2 sun = u - vec2(sunX, 0.22);
  float sunD = length(sun);
  // Sky, warm sun glow and sun disc.
  vec3 col = mix(c0 * 0.58, c0, smoothstep(-0.10, 0.92, u.y));
  col = mix(col, c2, 0.55 * (1.0 - smoothstep(0.12, 0.64, sunD)));
  col = mix(col, c2, 1.0 - smoothstep(0.185, 0.205, sunD));
  // Slender accent cloud streaks high in the sky.
  float cloud = vnoise(vec2(u.x * 2.2 + px * 9.0, u.y * 14.0 + 3.0));
  cloud = smoothstep(0.56, 0.70, cloud) * smoothstep(0.28, 0.46, u.y) * (1.0 - smoothstep(0.68, 0.96, u.y));
  col = mix(col, c2, cloud * 0.85);
  // Two birds.
  float bd = max(bird(u, vec2(0.16 + 0.2 * px, 0.60), 0.085), bird(u, vec2(0.40 + 0.2 * px, 0.72), 0.065));
  col = mix(col, c1 * 0.34, bd * 0.9);
  // Far mountains.
  float ridge = -0.022 + 0.30 * max(0.0, 1.0 - abs(u.x + 0.52) * 1.55) + 0.21 * max(0.0, 1.0 - abs(u.x - 0.62) * 1.85);
  ridge += 0.022 * sin(u.x * 11.0 + 0.5);
  float mFar = (1.0 - smoothstep(-0.006, 0.006, u.y - ridge)) * smoothstep(-0.06, -0.03, u.y);
  vec3 farCol = mix(mix(c1, c0, 0.46), mix(c1, c0, 0.20), smoothstep(0.0, 0.18, ridge - u.y));
  col = mix(col, farCol, mFar);
  // Lake: the sunset reflected in the accent colour, with lighter ripples and the sun's bright column.
  float lakeMask = 1.0 - smoothstep(-0.058, -0.030, u.y);
  float rip = 0.5 + 0.5 * sin(u.y * 58.0 + sin(u.x * 9.0 + 1.2) * 1.4);
  vec3 lake = mix(c2, mix(c0, c1, 0.25), rip * 0.24);
  lake = mix(lake, mix(c0, c2, 0.5), smoothstep(-0.42, -0.06, u.y) * 0.25);
  float colX = abs(u.x - sunX + 0.04 * sin(u.y * 26.0));
  float sunPath = (1.0 - smoothstep(0.05, 0.18, colX)) * smoothstep(-0.42, -0.08, u.y);
  lake = mix(lake, c2, clamp(sunPath * (0.80 + 0.20 * rip), 0.0, 1.0));
  col = mix(col, lake, lakeMask);
  // Near bank with an accent crest and pines.
  float by = bankAt(u.x);
  float bank = 1.0 - smoothstep(-0.009, 0.009, u.y - by);
  vec3 bankCol = mix(c1 * 0.60, c1 * 0.48, smoothstep(by, by - 0.24, u.y));
  bankCol = mix(c2, bankCol, smoothstep(0.004, 0.030, by - u.y));
  col = mix(col, bankCol, bank);
  float trees = max(max(pine(u, -0.66, 0.22, 0.075), pine(u, -0.52, 0.16, 0.06)), max(pine(u, 0.58, 0.20, 0.07), pine(u, 0.72, 0.15, 0.055)));
  col = mix(col, c1 * 0.36, trees);
  float inside = fillw(photoSdf(l, s), 0.03);
  return vec4(col, (p_screen > 0.5 ? inside : 1.0) * dissolveKeep(q, p_dissolve, p_phase));
}`,
});
