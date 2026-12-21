import { defineShape } from '../core/define.ts';

/**
 * A round-seated wooden stool in three-quarter view: four splayed legs with two rear legs set back and higher on
 * screen, side and front stretchers, turned foot pads, pegs on the apron and worn rings around a knot in the grain.
 * All geometry lives in the quad's own coordinates so the effect scales and rotates the whole stool as one piece.
 * In art-pixel themes every detail is widened to at least one art pixel and the fine grain is calmed.
 */
export const woodenStool = defineShape({
  name: 'wooden-stool',
  about: 'A round-seated wooden stool with four splayed legs, stretchers, pegs and a ringed grain knot.',
  params: { seat: 1, splay: 1, thick: 1, grain: 0.8, knot: 0, shine: 0 },
  glsl: `float stoolEll(vec2 q, vec2 r) {
  float k = length(q / r);
  float g = length(q / (r * r)) / max(k, 0.0001);
  return (k - 1.0) / max(g, 1.0 / max(r.x, r.y));
}
float stoolBox(vec2 q, vec2 c, vec2 h, float r) {
  vec2 d = abs(q - c) - (h - r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float stoolCap(vec2 q, vec2 a, vec2 b, float r) {
  vec2 ab = b - a;
  float t = clamp(dot(q - a, ab) / max(dot(ab, ab), 0.0001), 0.0, 1.0);
  return length(q - a - ab * t) - r;
}
float stoolLeg(vec2 q, float side, vec2 top, vec2 bot, float wt, float wb) {
  float t = clamp((top.y - q.y) / max(0.001, top.y - bot.y), 0.0, 1.0);
  float cx = side * mix(top.x, bot.x, t);
  float hw = mix(wt, wb, t);
  float dx = abs(q.x - cx) - hw;
  float dy = max(q.y - top.y, bot.y - q.y);
  return length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float ph = PLAY * 6.2831853;
  float px = step(0.0005, PIXEL);
  vec3 line = min(c0, min(c1, c2)) * 0.24;
  float fs = max(p_splay, 0.3);
  float tk = max(p_thick, 0.35);
  float rw = 0.80 * max(p_seat, 0.3);
  float rh = 0.235 * rw;
  float cyT = 0.56;
  float th = 0.155;
  float cyB = cyT - th;
  float gr = p_grain * (1.0 - 0.55 * px);

  // Rear legs, their foot pads and the rear stretcher sit behind everything else.
  float dRearLegs = min(
    stoolLeg(q, -1.0, vec2(0.29 * fs, 0.48), vec2(0.41 * fs, -0.60), 0.070 * tk, 0.058 * tk),
    stoolLeg(q,  1.0, vec2(0.29 * fs, 0.48), vec2(0.41 * fs, -0.60), 0.070 * tk, 0.058 * tk));
  float dRearPads = min(
    stoolBox(q, vec2(-0.41 * fs, -0.62 + 0.046 * tk), vec2(0.088 * tk, 0.046 * tk), 0.020 * tk),
    stoolBox(q, vec2( 0.41 * fs, -0.62 + 0.046 * tk), vec2(0.088 * tk, 0.046 * tk), 0.020 * tk));
  float dRearRung = stoolBox(q, vec2(0.0, -0.26), vec2(0.3722 * fs + 0.02, 0.050 * tk), 0.024 * tk);
  float dRear = min(min(dRearLegs, dRearPads), dRearRung);

  // Short side stretchers run from the front legs back to the rear ones.
  float dSideRungs = min(
    stoolCap(q, vec2(-0.5756 * fs, -0.40), vec2(-0.3722 * fs, -0.26), 0.040 * tk),
    stoolCap(q, vec2( 0.5756 * fs, -0.40), vec2( 0.3722 * fs, -0.26), 0.040 * tk));
  float dFrontRung = stoolBox(q, vec2(0.0, -0.40), vec2(0.5756 * fs + 0.03, 0.055 * tk), 0.028 * tk);

  // Front legs with turned foot pads.
  float dFrontLegs = min(
    stoolLeg(q, -1.0, vec2(0.43 * fs, 0.46), vec2(0.64 * fs, -0.78), 0.098 * tk, 0.080 * tk),
    stoolLeg(q,  1.0, vec2(0.43 * fs, 0.46), vec2(0.64 * fs, -0.78), 0.098 * tk, 0.080 * tk));
  float dFrontPads = min(
    stoolBox(q, vec2(-0.64 * fs, -0.80 + 0.052 * tk), vec2(0.108 * tk, 0.052 * tk), 0.022 * tk),
    stoolBox(q, vec2( 0.64 * fs, -0.80 + 0.052 * tk), vec2(0.108 * tk, 0.052 * tk), 0.022 * tk));
  float dFrontLegsAll = min(dFrontLegs, dFrontPads);

  // Seat slab: top ellipse, lower ellipse shifted down by its thickness, and the band between them.
  float xs = clamp(q.x / rw, -1.0, 1.0);
  float sArc = sqrt(max(0.0, 1.0 - xs * xs));
  float arcB = cyB - rh * sArc;
  float sv = clamp((q.y - arcB) / max(th, 0.001), 0.0, 1.0);
  float dTop = stoolEll(q - vec2(0.0, cyT), vec2(rw, rh));
  float dBot = stoolEll(q - vec2(0.0, cyB), vec2(rw, rh));
  float dRect = max(abs(q.x) - rw, max(cyB - q.y, q.y - cyT));
  float dSeat = min(min(dTop, dBot), dRect);

  // Grained top: a ringed knot, a light sheen that slides with the rocking, and a bevel near the rim.
  float ty = clamp((q.y - cyT) / rh, -1.0, 1.0);
  float tx = clamp(q.x / rw, -1.0, 1.0);
  float lit = clamp(0.31 + 0.34 * (0.5 + 0.5 * ty) + 0.30 * (0.5 - 0.5 * tx), 0.0, 1.0);
  vec3 top = mix(c1, c0, smoothstep(0.14, 0.70, lit));
  top = mix(top, c2, smoothstep(0.66, 0.98, lit) * 0.78);
  vec2 kq = vec2((q.x - p_knot * rw) / rw, (q.y - cyT - 0.08 * rh) / rh);
  float kd = max(length(kq), 0.0001);
  float gw = 0.5 + 0.5 * sin(kd * mix(22.0, 12.0, px) + mix(1.5, 0.6, px) * sin(atan(kq.y, kq.x) * 2.0 + ph));
  float gf = 0.5 + 0.5 * sin(kd * 46.0 + ph * 2.0);
  top = mix(top, c1 * 0.62, (1.0 - gw) * 0.36 * gr);
  top = mix(top, c0, gf * 0.08 * p_grain * (1.0 - px));
  float kn = 1.0 - smoothstep(0.04, 0.15, kd);
  float kr = 1.0 - smoothstep(0.015, 0.06, abs(kd - 0.21));
  top = mix(top, c1 * 0.45, max(kn * 0.82, kr * 0.5 * (1.0 - px)) * gr);
  float shineBand = 1.0 - smoothstep(0.0, 0.13, abs(q.x * 0.55 + (q.y - cyT) * 0.85 - (0.16 + 0.22 * p_shine)));
  top = mix(top, mix(c0, c2, 0.5), shineBand * 0.22);
  float bevelT = 1.0 - smoothstep(0.0, mix(0.016, 0.045, px), abs(dTop + mix(0.034, 0.070, px)));
  top = mix(top, mix(c0, c2, 0.75), bevelT * 0.88);

  // Apron band around the front of the slab, with a bevelled top edge, dark underside and two pegs.
  float sg = 0.5 + 0.5 * sin(q.x * mix(58.0, 15.0, px) + 2.2 * sin(q.y * mix(8.0, 3.0, px) + ph) + ph);
  vec3 side = mix(c1 * 0.72, c0, 0.16 + 0.42 * sv + 0.12 * (sg - 0.5) * gr);
  side = mix(side, c1 * 0.55, (1.0 - sg) * 0.35 * gr);
  float bev = smoothstep(0.54, 0.80, sv) * (1.0 - smoothstep(0.90, 1.0, sv));
  side = mix(side, mix(c0, c2, 0.70), bev * 0.85);
  side = mix(side, c1 * 0.45, (1.0 - smoothstep(0.0, 0.2, sv)) * 0.65);
  float pegX = min(0.42 * fs, 0.72 * rw);
  float pegS = sqrt(max(0.0, 1.0 - (pegX / rw) * (pegX / rw)));
  float pegY = cyT - rh * pegS - th * 0.46;
  float pd = min(length(q - vec2(pegX, pegY)), length(q - vec2(-pegX, pegY))) - mix(0.030, 0.052, px);
  side = mix(side, line, fillw(pd - mix(0.012, 0.030, px), 0.02) * 0.6);
  side = mix(side, c2, fillw(pd, 0.035));
  vec3 seatCol = mix(side, top, fillw(dTop, 0.05));

  // Wood tones: rear parts in shade, front legs lit from the left with grain running down them.
  float gRear = 0.5 + 0.5 * sin(q.y * mix(30.0, 14.0, px) + 2.0 * sin(q.x * 8.0 + ph) + ph);
  vec3 rearWood = mix(c1 * 0.50, c1 * 0.84, 0.30 + 0.40 * gRear * gr);
  vec3 rearPadWood = mix(rearWood, c2 * 0.55, 0.5);
  vec3 sideRungWood = mix(c1 * 0.58, c1 * 0.86, 0.30 + 0.40 * gRear);
  vec3 rungWood = mix(c1 * 0.70, c0, 0.26 + 0.26 * gRear);
  float gLeg = 0.5 + 0.5 * sin(q.x * mix(74.0, 26.0, px) + 2.4 * sin(q.y * mix(4.5, 2.5, px) + ph) + ph * 1.3);
  float legLit = clamp(0.50 - 0.44 * q.x / (0.66 * max(fs, 0.2)) + 0.16 * (gLeg - 0.5) * gr, 0.0, 1.0);
  vec3 legWood = mix(c1, c0, 0.16 + 0.76 * legLit);
  legWood = mix(legWood, c1 * 0.62, (1.0 - gLeg) * 0.36 * gr);
  vec3 padWood = mix(c0, c2, 0.40 + 0.25 * gLeg);
  padWood = mix(padWood, c1 * 0.55, (1.0 - smoothstep(-0.795, -0.745, q.y)) * 0.6);

  // Paint from the rear forward, with a darker rim around each part that crosses in front of another.
  float ln = 1.0 - 0.25 * px;
  vec3 paint = c1 * 0.55;
  paint = mix(paint, rearWood, fillw(dRearLegs, 0.06));
  paint = mix(paint, rearPadWood, fillw(dRearPads, 0.05));
  paint = mix(paint, rearWood, fillw(dRearRung, 0.05));
  paint = mix(paint, line, fillw(dSideRungs - mix(0.012, 0.045, px), 0.03) * ln);
  paint = mix(paint, sideRungWood, fillw(dSideRungs, 0.05));
  paint = mix(paint, line, fillw(dFrontRung - mix(0.016, 0.045, px), 0.03) * ln);
  paint = mix(paint, rungWood, fillw(dFrontRung, 0.05));
  paint = mix(paint, line, fillw(dFrontLegsAll - mix(0.020, 0.050, px), 0.035) * ln);
  paint = mix(paint, legWood, fillw(dFrontLegs, 0.05));
  paint = mix(paint, padWood, fillw(dFrontPads, 0.05));
  paint = mix(paint, line, fillw(dSeat - mix(0.024, 0.050, px), 0.04) * ln);
  paint = mix(paint, seatCol, fillw(dSeat, 0.05));
  float dAll = min(min(dRear, dFrontLegsAll), min(min(dSideRungs, dFrontRung), dSeat));
  float inkK = mix(1.1, 0.035 / max(PIXEL, 0.01), px);
  return vec4(inked(paint, dAll * inkK), fillw(dAll, 0.12));
}`,
});

/** Three short curved strokes that trail the side a rocking stool leans toward. */
export const stoolSway = defineShape({
  name: 'stool-sway',
  about: 'Three short curved strokes marking the side a rocking stool leans toward.',
  params: { lean: 0 },
  glsl: `float swayTick(vec2 p, float cx, float y0, float hl, float hw) {
  float dx = abs(p.x - cx) - hw;
  float dy = abs(p.y - y0) - hl;
  return length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0);
}
vec4 shape(vec2 uv) {
  float side = sign(p_lean);
  float show = step(0.10, abs(p_lean)) * step(0.0, uv.x * side);
  vec2 p = vec2(abs(uv.x), uv.y);
  float bow = 0.04 * p_lean;
  float d1 = swayTick(p, 0.58 + 0.16 * p.y * p.y + bow, -0.05, 0.34, 0.028);
  float d2 = swayTick(p, 0.69 + 0.13 * p.y * p.y + bow, -0.01, 0.27, 0.023);
  float d3 = swayTick(p, 0.79 + 0.10 * p.y * p.y + bow,  0.03, 0.20, 0.018);
  float d = min(d1, min(d2, d3));
  vec3 rgb = mix(c0, c1, clamp((p.x - 0.56) / 0.28, 0.0, 1.0));
  return vec4(rgb, fillw(d, 0.06) * show);
}`,
});
