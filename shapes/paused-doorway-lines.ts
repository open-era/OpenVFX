// Shapes for a glowing doorway that holds still, then splits into vertical lines and a soft halo behind it.
import { defineShape } from '../core/define.ts';

const SD_DOOR = `
// Arched doorway silhouette: a rectangle with an elliptical cap of rise r on top. p is centred on the door,
// hw and hh are its half width and half height, r is in 0..hw (0 gives a flat-topped doorway).
float sdDoor(vec2 p, float hw, float hh, float r) {
  float sr = clamp(r, 0.0, hw);
  float shoulder = hh - sr;
  float dRect = max(abs(p.x) - hw, max(-hh - p.y, p.y - shoulder));
  vec2 q = vec2(p.x / max(hw, 1e-4), (p.y - shoulder) / max(sr, 1e-4));
  float dCap = (length(q) - 1.0) * min(hw, max(sr, 1e-4));
  return min(dRect, dCap);
}`;

/**
 * The doorway interior: a smooth arched panel shaded as packed vertical strips. It narrows from a slit as `open`
 * grows 0..1, rises with `tall`, and its band brightness follows the same seed as doorLines so the two hand over
 * cleanly when the doorway splits.
 */
export const doorPanel = defineShape({
  name: 'door-panel',
  about: 'Glowing arched doorway interior shaded as packed vertical strips: primary at the top falling to a hot accent foot.',
  params: { halfW: 0.55, halfH: 1.1, arch: 0.45, open: 1, tall: 1, count: 5, seed: 0.5, bloom: 1 },
  glsl: `${SD_DOOR}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float hw = max(p_halfW * p_open, 1e-4);
  float hh = max(p_halfH * p_tall, 1e-4);
  float sr = clamp(p_arch, 0.0, 1.0) * hw;
  float px = PIXEL > 0.0 ? PIXEL : 0.7071 * length(fwidth(uv));
  float shown = step(0.5 * px * SIZE.y, hw) * step(0.5 * px * SIZE.y, hh);
  float dW = sdDoor(p, hw, hh, sr);
  float sNorm = max(SIZE.y, 1e-4);
  float d = dW / sNorm;
  float detail = max(2.0 * min(hw, hh) / sNorm, 0.08);
  float body = fillw(d, detail);
  float edgeFade = (1.0 - smoothstep(0.86, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.86, 1.0, abs(uv.y)));
  float glowA = EDGE * p_bloom * 0.45 * halo(max(d, 0.0), 0.16) * edgeFade;
  float n = max(floor(p_count + 0.5), 1.0);
  float t = clamp((p.x / hw * 0.5 + 0.5) * n, 0.0, n - 0.0005);
  float idx = floor(t);
  float f = t - idx;
  float pitch = 2.0 * hw / n;
  float lx = (f - 0.5) * pitch;
  float beat = hash21(vec2(idx + 0.5, p_seed * 53.0 + 7.0));
  float seam = smoothstep(0.0, 0.10, min(f, 1.0 - f));
  float vert = clamp((hh - p.y) / max(2.0 * hh, 1e-4), 0.0, 1.0);
  float hot = clamp(0.28 + 0.42 * vert + 0.24 * (beat - 0.5), 0.0, 1.0);
  vec3 col = mix(c0, c2, hot);
  col = mix(c1, col, 0.45 + 0.55 * seam);
  float side = clamp(abs(lx) / max(0.5 * pitch, 1e-4), 0.0, 1.0);
  col = mix(col, c1, smoothstep(0.55, 1.0, side) * 0.35);
  return vec4(col, max(body, glowA) * shown);
}`,
});

/**
 * The vertical lines of the doorway. At gap 1 and thickness equal to the band pitch they pack into the door and
 * hand over from doorPanel; as gap grows the lines slide apart, thin, pick up an ink outline in flat styles and fade.
 * Each line keeps the arched top height of its slice of the doorway.
 */
export const doorLines = defineShape({
  name: 'door-lines',
  about: 'Vertical light lines sliding apart from a packed arched doorway, thinning to hairlines and fading.',
  thin: 'thick',
  params: { halfW: 0.55, halfH: 1.1, arch: 0.45, gap: 1, thick: 0.12, count: 5, seed: 0.5, bloom: 1 },
  glsl: `${SD_DOOR}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float n = max(floor(p_count + 0.5), 1.0);
  float g = max(p_gap, 1e-4);
  float scaleW = max(p_halfW * g, 1e-4);
  float hh = max(p_halfH, 1e-4);
  float sr = clamp(p_arch, 0.0, 1.0) * p_halfW;
  float shoulder = hh - sr;
  float px = PIXEL > 0.0 ? PIXEL : 0.7071 * length(fwidth(uv));
  float halfT = max(p_thick * 0.5, 0.0);
  float effHalf = max(halfT, 0.62 * PIXEL * SIZE.y);
  float sNorm = max(SIZE.y, 1e-4);
  float t = (p.x / scaleW * 0.5 + 0.5) * n;
  float idx = floor(t);
  float f = t - idx;
  float inRange = step(-scaleW, p.x) * step(p.x, scaleW) * step(-0.5, idx) * step(idx, n - 0.5);
  float pitch = 2.0 * scaleW / n;
  float lx = (f - 0.5) * pitch;
  float xp = clamp((idx + 0.5) / n * 2.0 - 1.0, -1.0, 1.0);
  float arcTop = shoulder + sr * sqrt(max(1.0 - xp * xp, 0.0));
  float top = mix(hh, arcTop, step(1e-4, sr));
  float cy = 0.5 * (top - hh);
  float hy = 0.5 * (top + hh);
  float rr = min(effHalf, hy) * 0.18;
  vec2 q = vec2(abs(lx), abs(p.y - cy)) - vec2(max(effHalf - rr, 1e-4), max(hy - rr, 1e-4));
  float dW = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rr;
  float d = dW / sNorm;
  float detail = max(2.0 * min(effHalf, 0.5 * pitch) * 1.15 / sNorm, 0.05);
  float shown = step(0.35 * px * SIZE.y + 1e-5, halfT) * step(0.5 * px * SIZE.y, hy) * step(0.5 * px * SIZE.y, top + hh);
  float body = fillw(d, detail) * inRange;
  float edgeFade = (1.0 - smoothstep(0.86, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.86, 1.0, abs(uv.y)));
  float glowA = EDGE * p_bloom * 0.55 * halo(max(d, 0.0), detail * 1.7 + 0.05) * inRange * edgeFade;
  float beat = hash21(vec2(idx + 0.5, p_seed * 53.0 + 7.0));
  float seam = smoothstep(0.0, 0.10, min(f, 1.0 - f));
  float vert = clamp((hh - p.y) / max(2.0 * hh, 1e-4), 0.0, 1.0);
  float hot = clamp(0.28 + 0.42 * vert + 0.24 * (beat - 0.5), 0.0, 1.0);
  vec3 col = mix(c0, c2, hot);
  col = mix(c1, col, 0.45 + 0.55 * seam);
  float side = clamp(abs(lx) / max(effHalf, 1e-4), 0.0, 1.0);
  col = mix(col, c1, smoothstep(0.55, 1.0, side) * 0.35);
  float inkOn = smoothstep(1.02, 1.16, g);
  float inkD = d * max(1.0, 0.14 / max(halfT / sNorm, 1e-4));
  col = mix(col, inked(col, inkD), inkOn);
  return vec4(col, max(body, glowA) * shown * inRange);
}`,
});

/**
 * The bright arched outline of the doorway. At `open` 0 it is a vertical slit; it widens into the full frame, then
 * expands and thins away when the door splits.
 */
export const doorFrame = defineShape({
  name: 'door-frame',
  about: 'Bright arched outline of a doorway that widens from a vertical slit and thins away as the door splits.',
  thin: 'thick',
  params: { halfW: 0.55, halfH: 1.1, arch: 0.45, open: 1, thick: 0.1, bloom: 1 },
  glsl: `${SD_DOOR}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float hw = max(p_halfW * p_open, 1e-4);
  float hh = max(p_halfH, 1e-4);
  float sr = clamp(p_arch, 0.0, 1.0) * hw;
  float halfT = max(p_thick * 0.5, 0.0);
  float px = PIXEL > 0.0 ? PIXEL : 0.7071 * length(fwidth(uv));
  float effT = max(halfT, 0.7 * PIXEL * SIZE.y);
  float sNorm = max(SIZE.y, 1e-4);
  float dBox = sdDoor(p, hw, hh, sr);
  float d = (abs(dBox) - effT) / sNorm;
  float shown = step(0.35 * px * SIZE.y + 1e-5, halfT) * step(0.5 * px * SIZE.y, hw) * step(0.5 * px * SIZE.y, hh);
  float detail = max(2.0 * effT * 1.6 / sNorm, 0.045);
  float body = fillw(d, detail);
  float edgeFade = (1.0 - smoothstep(0.86, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.86, 1.0, abs(uv.y)));
  float glowA = EDGE * p_bloom * 0.85 * halo(max(d, 0.0), detail * 2.2 + 0.05) * edgeFade;
  float inner = clamp(0.5 - 0.5 * dBox / max(effT, 1e-4), 0.0, 1.0);
  vec3 col = mix(c0, c1, 0.05 + 0.4 * inner);
  float inkD = d * max(1.0, 0.14 / max(effT / sNorm, 1e-4));
  col = inked(col, inkD);
  return vec4(col, max(body, glowA) * shown);
}`,
});

/**
 * The halo behind the doorway: a broad soft falloff in soft styles, and a crisp rim hugging the doorway in flat
 * styles. The flat rim is hollow so the parting lines always slide over the backdrop, and its `pad` width is the
 * shape's thin parameter, so a fade in a flat style thins the rim away instead of shrinking its padded quad.
 */
export const doorGlow = defineShape({
  name: 'door-glow',
  about: 'Halo behind a doorway: a soft light falloff in soft styles and a crisp hollow rim in flat styles.',
  thin: 'pad',
  params: { halfW: 0.55, halfH: 1.1, arch: 0.45, fall: 0.7, power: 2.2, flat: 0, grow: 0, pad: 0.15 },
  glsl: `${SD_DOOR}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float sNorm = max(SIZE.y, 1e-4);
  float hw = max(p_halfW * (1.0 + p_grow), 1e-4);
  float hh = max(p_halfH * (1.0 + p_grow), 1e-4);
  float sr = clamp(p_arch, 0.0, 1.0) * hw;
  float dW = sdDoor(p, hw, hh, sr);
  float soft = pow(clamp(1.0 - max(dW, 0.0) / max(p_fall, 1e-4), 0.0, 1.0), p_power);
  float edgeFade = (1.0 - smoothstep(0.88, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.88, 1.0, abs(uv.y)));
  float pad = max(p_pad, 0.0);
  float dOut = sdDoor(p, hw + pad, hh + pad, sr + pad);
  float rim = fill(dOut / sNorm) * (1.0 - fill(dW / sNorm));
  float a = mix(soft * edgeFade, rim, p_flat);
  vec3 col = mix(c0, c1, mix(clamp(soft, 0.0, 1.0) * 0.7, 0.15, p_flat));
  return vec4(col, a);
}`,
});
