// Shapes for a heavy tube monitor warming up: the plastic case, the glass with its swelling raster, and the rows of
// text that stand out on it. Colours are the layer's own (c0, c1, c2); nothing is written into the shaders.
import { defineShape } from '../core/define.ts';

// Half-size of the glass, and of the case round it, in the shapes' own coordinates (the quad is -1..1).
const GLASS = `float rbox(vec2 p, vec2 h, float r) {
  vec2 q = abs(p) - h + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
// The raster: a thin line that opens along the glass, then swells to fill it. s runs 0..1.
float rasterD(vec2 p, float s) {
  float e1 = smoothstep(0.0, 0.45, s);
  float e2 = smoothstep(0.3, 1.0, s);
  vec2 h = vec2(mix(0.05, 0.74, e1), mix(0.02, 0.56, e2));
  return max(rbox(p, h, min(0.1, h.y)), rbox(p, vec2(0.74, 0.56), 0.1));
}`;

/** The case: a rounded plastic shell round the glass, a little neck and foot, and a status lamp. */
export const crtCase = defineShape({
  name: 'crt-case',
  about: 'The body of a tube monitor with the glass cut out of it: c0 the upper plastic, c1 the lower plastic and stand, c2 the status lamp. led dims or lights the lamp.',
  params: { led: 1, shade: 0.5 },
  glsl: `${GLASS}
vec4 shape(vec2 uv) {
  float dOut = rbox(uv - vec2(0.0, 0.08), vec2(0.9, 0.7), 0.14);
  float dGlass = rbox(uv, vec2(0.78, 0.6), 0.11);
  float dBody = max(dOut, -dGlass);
  float dNeck = rbox(uv - vec2(0.0, -0.69), vec2(0.28, 0.07), 0.02);
  float dFoot = rbox(uv - vec2(0.0, -0.86), vec2(0.5, 0.07), 0.04);
  float d = min(dBody, min(dNeck, dFoot));
  // A lamp on the lower right edge of the case.
  float dLed = length(uv - vec2(0.64, -0.665)) - 0.034;
  float aLed = fill(dLed);
  float low = (1.0 - smoothstep(-0.1, 0.4, uv.y));
  vec3 shell = inked(mix(c0 * (0.7 + 0.4 * p_shade), c1 * (0.7 + 0.4 * p_shade), low), d);
  vec3 lamp = mix(c0 * 0.3, c2, p_led);
  float a = max(fillw(d, 0.35), aLed);
  return vec4(mix(shell, lamp, aLed), a);
}`,
});

/** The glass: dark when off, then the raster swells from a thin grey line into a lit, scanned phosphor screen. */
export const crtGlass = defineShape({
  name: 'crt-glass',
  about: 'The tube face of a monitor. swell (0..1) opens a thin grey line into a full raster; glow is the phosphor level; c0 phosphor, c1 the dim edge, c2 hot light.',
  params: { swell: 0, glow: 1, lines: 24, scan: 0.6, hot: 0 },
  glsl: `${GLASS}
vec4 shape(vec2 uv) {
  float dGlass = rbox(uv, vec2(0.78, 0.6), 0.11);
  float dR = rasterD(uv, p_swell);
  float inR = fillw(dR, 0.1);
  float colour = smoothstep(0.55, 1.0, p_swell);
  vec3 grey = mix(c0, c2, 0.5) * 0.55;
  vec3 phos = c0 * (0.28 + 0.3 * min(p_glow, 1.0));
  vec3 lit = mix(grey, phos, colour);
  // Scan lines: smooth in a soft style, plain alternate rows in a flat one.
  float rows = p_lines;
  float smoothScan = 0.5 + 0.5 * cos(uv.y * rows * 3.14159);
  float hardScan = step(0.5, fract(uv.y * rows * 0.5));
  float scan = 1.0 - p_scan * 0.5 * mix(1.0 - hardScan, 1.0 - smoothScan, EDGE);
  lit *= scan;
  // The centre of the tube is hottest and the edges fall away toward the dim colour.
  float r = length(uv / vec2(0.78, 0.6));
  lit += c2 * 0.1 * exp(-r * r * 2.5) * colour * clamp(p_glow, 0.0, 1.6);
  lit *= 1.0 - 0.5 * smoothstep(0.5, 1.05, r) * colour;
  lit = mix(lit, c1 * 0.5, smoothstep(0.8, 1.1, r) * 0.3 * colour);
  lit = mix(lit, c2 * 0.8, clamp(p_glow - 1.0, 0.0, 1.0) * 0.3 * colour * (1.0 - r * 0.5));
  lit = mix(lit, c2, p_hot);
  vec3 off = c0 * 0.34;
  vec3 col = mix(off, lit, inR);
  return vec4(inked(col, dGlass), fill(dGlass));
}`,
});

/** Rows of block characters, typed in along the first line and then the rest, only where the raster has reached. */
export const crtText = defineShape({
  name: 'crt-text',
  about: 'Rows of terminal text on the glass: the first line in c0 typed first, the rest in c1 catching up. first and rest run 0..1.',
  params: { swell: 0, first: 0, rest: 0, rows: 7 },
  glsl: `${GLASS}
vec4 shape(vec2 uv) {
  float cols = 15.0;
  float cw = 0.092;
  float rp = 0.14;
  vec2 o = vec2(-0.69, 0.5);
  vec2 q = uv - o;
  float ci = floor(q.x / cw);
  float ri = floor(-q.y / rp);
  vec2 f = vec2(fract(q.x / cw), fract(-q.y / rp)) - 0.5;
  float key = floor(PLAY * 40.0);
  float inGrid = step(0.0, ci) * step(ci, cols - 1.0) * step(0.0, ri) * step(ri, p_rows - 1.0);
  // How long each line is.
  float len = ri < 0.5 ? 12.0 : floor(cols * (0.3 + 0.62 * hash21(vec2(ri, key + 3.0))));
  float lastLen = floor(cols * 0.35);
  len = ri > p_rows - 1.5 ? lastLen : len;
  float word = step(0.24, hash21(vec2(ci, ri + key * 7.0)));
  float frac0 = ri < 0.5 ? p_first : clamp(p_rest * p_rows - (ri - 1.0), 0.0, 1.0);
  float shown = step(ci + 0.5, frac0 * len) * step(ci, len - 1.0) * word;
  // A block character: a box with a slot cut across or down it, or left solid.
  float h2 = hash21(vec2(ci + 3.0, ri + 5.0 + key));
  float d = max((abs(f.x) - 0.3) * cw, (abs(f.y) - 0.3) * rp);
  float slotH = -(abs(f.y) - 0.09) * rp;
  float slotV = -(abs(f.x) - 0.09) * cw;
  d = h2 < 0.3 ? max(d, slotH) : (h2 > 0.7 ? max(d, slotV) : d);
  // The cursor: a full block at the end of the first line while it waits.
  float blink = step(0.5, fract(T * 2.4));
  float cur = step(abs(ri), 0.0) * step(ci, floor(p_first * 12.0) + 0.0) * step(floor(p_first * 12.0), ci) * step(0.2, p_swell) * blink * step(p_rest, 0.05);
  float dCur = max((abs(f.x) - 0.38) * cw, (abs(f.y) - 0.42) * rp);
  float dd = mix(d, dCur, cur);
  float on = max(shown, cur) * inGrid;
  float visible = on * fillw(rasterD(uv, p_swell) + 0.03, 0.1);
  float a = fillw(dd, 0.06) * visible;
  vec3 col = mix(c1, c0, step(ri, 0.5));
  col = mix(col, c0, cur);
  return vec4(col, a);
}`,
});
