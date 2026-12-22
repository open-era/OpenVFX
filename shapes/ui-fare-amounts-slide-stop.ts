import { defineShape } from '../core/define.ts';

/** Rounded fare readout card with a lit beveled rim, recessed display face, header bar and corner ticks. */
export const farePanel = defineShape({
  name: 'fare-panel',
  about: 'A rounded fare display card: c0 the card shade, c1 the beveled rim, c2 the lamp glow, header bar and corner ticks.',
  params: { hx: 0.86, hy: 0.87, corner: 0.095, rim: 0.038, lamp: 0.5 },
  glsl: `float farePanelBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}
vec4 shape(vec2 uv) {
  vec2 hb = vec2(p_hx, p_hy);
  float rad = max(p_corner, 0.01);
  float dOut = farePanelBox(uv, hb, rad);
  float dRim = farePanelBox(uv, hb - vec2(p_rim), max(0.006, rad - p_rim * 0.7));
  float dFace = farePanelBox(uv, hb - vec2(p_rim * 2.5), max(0.004, rad - p_rim * 1.9));
  float g = clamp((uv.y + hb.y) / max(2.0 * hb.y, 1e-3), 0.0, 1.0);
  vec3 body = mix(c0, c1, 0.04 + 0.10 * g) * 0.82;
  vec3 rimCol = mix(c1, c2, 0.04 + 0.30 * p_lamp);
  vec3 face = mix(c0, c1, 0.03) * 0.62;
  float lampMask = halo(max(dFace, 0.0), 0.26) * (0.30 + 0.70 * p_lamp);
  face = mix(face, c2, 0.30 * lampMask * (1.0 - 0.45 * g));
  vec3 col = mix(body, rimCol, fill(dRim));
  col = mix(col, face, fill(dFace));
  float bevel = stroke(dFace + p_rim * 0.42, p_rim * 0.22) * smoothstep(-0.25, 0.75, uv.y / max(hb.y, 1e-3));
  col = mix(col, c2, bevel * (0.45 + 0.35 * p_lamp));
  vec2 barP = uv - vec2(0.0, hb.y - p_rim * 4.8);
  float dBar = farePanelBox(barP, vec2(hb.x * 0.33, p_rim * 1.0), p_rim * 1.0);
  col = mix(col, mix(c2, c1, 0.30 * (1.0 - p_lamp)), fill(dBar));
  vec2 dotP = vec2(abs(uv.x) - hb.x * 0.52, uv.y - (hb.y - p_rim * 4.8));
  float dDot = length(dotP) - p_rim * 1.25;
  col = mix(col, mix(c2, c1, 0.22 * (1.0 - p_lamp)), fill(dDot));
  vec2 cp = abs(uv) - (hb - vec2(p_rim * 5.4));
  float arm = p_rim * 5.0;
  float w2 = p_rim * 0.55 + 0.004;
  float dH = max(abs(cp.y) - w2, abs(cp.x + arm * 0.5) - arm * 0.5);
  float dV = max(abs(cp.x) - w2, abs(cp.y + arm * 0.5) - arm * 0.5);
  float dTick = min(dH, dV);
  col = mix(col, mix(c2, c1, 0.25), fill(dTick) * 0.9);
  return vec4(inked(col, dOut), fill(dOut));
}`,
});

/** Lit horizontal landing slot with a hot centre, a travelling glint, edge lines and bracket ends. */
export const fareSlot = defineShape({
  name: 'fare-slot',
  about: 'A lit horizontal fare row band: c0 the band shade, c1 the rim and brackets, c2 the hot core bloom and sliding glint.',
  params: { hx: 0.62, hy: 0.17, corner: 0.05, lock: 0.5, sweep: 0 },
  glsl: `float fareSlotBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}
vec4 shape(vec2 uv) {
  vec2 hb = vec2(p_hx, p_hy);
  float rad = max(p_corner, 0.008);
  float dOut = fareSlotBox(uv, hb, rad);
  float dIn = fareSlotBox(uv, hb - vec2(0.022), max(0.005, rad - 0.014));
  float gx = clamp(1.0 - abs(uv.x) / max(p_hx, 1e-3), 0.0, 1.0);
  float core = smoothstep(0.0, 0.55, gx);
  vec3 band = mix(c0, c1, 0.28 + 0.42 * core);
  band = mix(band, c2, core * (0.12 + 0.55 * p_lock));
  float sx = (p_sweep * 2.0 - 1.0) * p_hx * 1.12;
  float w = max(p_hx * 0.16, 1e-3);
  float e = (uv.x - sx) / w;
  float glint = exp(-e * e) * p_lock * (1.0 - smoothstep(0.82, 1.0, p_sweep));
  band = mix(band, c2, clamp(glint * 0.85, 0.0, 1.0));
  vec3 rimCol = mix(c0, c1, 0.45 + 0.35 * p_lock);
  vec3 col = mix(rimCol, band, fill(dIn));
  float edgeD = abs(abs(uv.y) - (p_hy - 0.026)) - 0.015;
  float edgeMask = fill(max(edgeD, dOut + 0.008));
  col = mix(col, c2, edgeMask * (0.35 + 0.40 * p_lock));
  float bx = abs(uv.x) - (p_hx - 0.058);
  float dBr = max(abs(bx) - 0.022, abs(uv.y) - p_hy * 0.60);
  col = mix(col, mix(c1, c2, 0.30 + 0.55 * p_lock), fill(dBr));
  return vec4(inked(col, dOut), fill(dOut));
}`,
});

/** Slim vertical fare scale with scrolling tick marks, a centre pin and a left-pointing caret. */
export const fareRail = defineShape({
  name: 'fare-rail',
  about: 'A slim vertical scale with scrolling ticks and a left-pointing caret: c0 the ticks, c1 the track, c2 the lit lock accent.',
  params: { hx: 0.2, hy: 0.94, ticks: 9, scroll: 0, lock: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float hx = max(p_hx, 1e-3);
  float hy = max(p_hy, 1e-3);
  float trackW = hx * 0.18;
  float dLine = max(abs(uv.x) - trackW, abs(uv.y) - hy);
  float n = max(p_ticks, 1.0);
  float pitch = (2.0 * hy) / n;
  float y = uv.y + p_scroll * pitch;
  float cell = floor(y / pitch + 0.5);
  float ty = y - cell * pitch;
  float f = fract(cell * 0.25);
  float m4 = min(f, 1.0 - f);
  float major = 1.0 - smoothstep(0.02, 0.07, m4);
  float edge = smoothstep(hy, hy * 0.70, abs(uv.y));
  float len = hx * (0.52 + 0.26 * major + 0.20 * edge);
  float cx = -(len * 0.5 - trackW * 0.5);
  float thick = hx * 0.16;
  float dTick = max(abs(uv.x - cx) - len * 0.5, abs(ty) - thick);
  dTick = max(dTick, abs(uv.y) - hy);
  float dPin = length(uv) - hx * 0.34;
  float dCar = max(max(-(uv.x + hx * 1.15), uv.x + hx * 0.18), abs(uv.y) - (uv.x + hx * 1.15) * 0.47);
  float dAll = min(min(dLine, dTick), min(dPin, dCar));
  vec3 col = mix(c0, c1, 0.55);
  col = mix(col, mix(c0, c1, 0.45 + 0.45 * major), fill(dTick));
  col = mix(col, mix(c1, c2, 0.35 + 0.65 * p_lock), fill(dPin));
  col = mix(col, mix(c1, c2, 0.30 + 0.70 * p_lock), fill(dCar));
  return vec4(inked(col, dAll), fill(dAll));
}`,
});
