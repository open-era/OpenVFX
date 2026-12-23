import { defineShape } from '../core/define.ts';

// One quad in canvas-normalised units: half-width 1, half-height p_aspect, quad half-size 1.1.
// layer 0 canvas, 1 painted squares, 2 numerals, 3 press rings.
export const numberedCanvas = defineShape({
  name: 'numbered-canvas',
  about: 'A stretched canvas whose numbered squares pop onto it one after another, with press rings and woven fabric.',
  params: {
    layer: 0, count: 6, cols: 3, start: 1, gap: 0.14, bevel: 0.09, glyph: 0.86,
    sequence: 0.95, weave: 0.55, lead: 0.22, appear: 0.26, aspect: 0.72,
  },
  glsl: `
float ncBox(vec2 a, float hs, float cut) {
  return max(max(a.x, a.y) - hs, (a.x + a.y - 2.0 * hs + cut) * 0.70710678);
}
float ncSeg(vec2 v, vec2 a, vec2 b) {
  vec2 pa = v - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
float ncDigit(vec2 v, float n, float thick) {
  float d = 10.0;
  if (n != 1.0 && n != 4.0) d = min(d, ncSeg(v, vec2(-0.32, 0.64), vec2(0.32, 0.64)));
  if (n != 5.0 && n != 6.0) d = min(d, ncSeg(v, vec2(0.45, 0.58), vec2(0.45, 0.16)));
  if (n != 2.0) d = min(d, ncSeg(v, vec2(0.45, -0.16), vec2(0.45, -0.58)));
  if (n != 1.0 && n != 4.0 && n != 7.0) d = min(d, ncSeg(v, vec2(-0.32, -0.64), vec2(0.32, -0.64)));
  if (n != 3.0 && n != 4.0 && n != 5.0 && n != 7.0 && n != 9.0) d = min(d, ncSeg(v, vec2(-0.45, -0.16), vec2(-0.45, -0.58)));
  if (n != 1.0 && n != 2.0 && n != 3.0 && n != 7.0) d = min(d, ncSeg(v, vec2(-0.45, 0.58), vec2(-0.45, 0.16)));
  if (n != 0.0 && n != 1.0 && n != 7.0) d = min(d, ncSeg(v, vec2(-0.32, 0.0), vec2(0.32, 0.0)));
  return d - thick;
}
float ncBack(float x) {
  float b1 = 1.70158;
  float b3 = b1 + 1.0;
  float y = x - 1.0;
  return 1.0 + b3 * y * y * y + b1 * y * y;
}
float ncCanvasEdge(vec2 v) {
  vec2 ac = abs(v);
  return max(max(ac.x - 1.0, ac.y - p_aspect), (ac.x + ac.y - (1.0 + p_aspect - 0.06)) * 0.70710678);
}
// xy: cell centre, z: cell index, w: pitch (0 when outside the grid). Row 0 is the top row.
vec4 ncCell(vec2 v) {
  float rows = ceil(p_count / p_cols);
  float pitch = 2.0 * min(0.905 / p_cols, (p_aspect - 0.08) / rows);
  float gridH = rows * pitch;
  if (v.y < -gridH * 0.5 || v.y >= gridH * 0.5) return vec4(0.0, 0.0, -1.0, 0.0);
  float row = clamp(floor((gridH * 0.5 - v.y) / pitch), 0.0, rows - 1.0);
  float cells = min(p_cols, p_count - row * p_cols);
  float rowW = cells * pitch;
  if (v.x < -rowW * 0.5 || v.x >= rowW * 0.5) return vec4(0.0, 0.0, -1.0, 0.0);
  float col = clamp(floor((v.x + rowW * 0.5) / pitch), 0.0, cells - 1.0);
  vec2 c = vec2((col + 0.5 - cells * 0.5) * pitch, (rows * 0.5 - row - 0.5) * pitch);
  return vec4(c, row * p_cols + col, pitch);
}
vec4 shape(vec2 uv) {
  vec2 v = uv * 1.1;
  if (p_layer < 0.5) {
    float dC = ncCanvasEdge(v);
    vec2 sd = abs(v - vec2(0.055, -0.07));
    float dSh = max(max(sd.x - 1.0, sd.y - p_aspect), (sd.x + sd.y - (1.0 + p_aspect - 0.06)) * 0.70710678);
    if (dC > 0.0) {
      float aSh = fillw(dSh / 1.1, 0.12);
      float shA = mix(1.0, 0.42, smoothstep(0.2, 0.8, EDGE));
      return vec4(c0 * 0.32, aSh * shA);
    }
    float fr = 0.082;
    float frame = fillw((abs(dC + fr * 0.5) - fr * 0.5) / 1.1, 0.08);
    // Woven fabric inside the stretcher bars: crossed warp and weft threads plus soft grain.
    vec2 wp = v * vec2(76.0, 76.0) + vec2(PLAY * 31.0, PLAY * 17.0);
    float tx = 0.5 + 0.5 * sin(wp.x + 0.55 * sin(wp.y * 0.22));
    float ty = 0.5 + 0.5 * sin(wp.y + 0.55 * sin(wp.x * 0.22));
    float weave = tx * ty;
    float grain = vnoise(v * 21.0 + vec2(PLAY * 7.0, PLAY * 13.0));
    vec3 fabric = mix(c0 * 0.72, c1, p_weave * (0.04 + 0.30 * weave + 0.10 * grain));
    fabric *= 0.84 + 0.20 * clamp(1.0 - length((v - vec2(-0.2, 0.18)) * vec2(0.55, 0.72)), 0.0, 1.0);
    float lip = smoothstep(-fr - 0.085, -fr - 0.005, dC);
    fabric *= 1.0 - 0.44 * lip;
    vec3 bar = mix(c0 * 0.62, c1, 0.18 + 0.34 * clamp(v.y / p_aspect * 0.5 + 0.5, 0.0, 1.0));
    bar *= 1.0 - 0.34 * smoothstep(-0.02, 0.0, dC);
    vec3 rgb = mix(fabric, bar, frame);
    // Four corner tacks holding the canvas to its frame.
    vec2 pa = abs(v) - vec2(0.955, p_aspect - 0.042);
    float dp = length(pa) - 0.024;
    vec3 pin = mix(c2, c1, 0.22 + 0.42 * fillw(length(pa - vec2(-0.006, 0.007)) - 0.010, 0.04));
    rgb = mix(rgb, pin, fillw(dp, 0.05));
    return vec4(inked(rgb, dC / 1.1), fillw(dC / 1.1, 0.10));
  }
  vec4 cell = ncCell(v);
  if (cell.w < 0.01) return vec4(c0, 0.0);
  float pitch = cell.w;
  float hs = pitch * 0.5 * (1.0 - p_gap);
  float idx = cell.z;
  float span = max(p_count - 1.0, 1.0);
  float t0 = p_lead + idx * (p_sequence / span);
  float age = T - t0;
  float cut = p_bevel * hs;
  if (p_layer < 1.5) {
    if (age < 0.0) return vec4(c0, 0.0);
    float grow = ncBack(clamp(age / p_appear, 0.0, 1.0));
    vec2 q = (v - cell.xy) / max(grow, 0.001);
    float dSq = ncBox(abs(q), hs, cut);
    float drop = 0.095 * hs;
    float dSh = ncBox(abs(q - vec2(drop, -drop * 1.3)), hs, cut);
    float aBody = fillw(dSq / 1.1, 0.09);
    float flash = exp(-max(age - 0.01, 0.0) * 4.6);
    float inC = step(abs(v.x), 1.0) * step(abs(v.y), p_aspect);
    float haloA = EDGE * 0.44 * flash * halo(max(dSq, 0.0), 0.17 * hs) * (1.0 - aBody) * inC;
    if (aBody > 0.01) {
      float shade = clamp(0.5 - q.y / (2.0 * hs), 0.0, 1.0);
      vec3 body = mix(c0, c1, 0.08 + 0.46 * shade);
      float brush = vnoise(q * (22.0 / hs) + vec2(idx * 5.3, PLAY * 19.0));
      body *= 0.92 + 0.16 * brush;
      float sheen = (1.0 - smoothstep(0.0, 0.30, abs((q.x + q.y * 0.45) / hs - 0.50 + 0.24 * sin(PLAY * 5.0))));
      body = mix(body, mix(c0, c1, 0.02), 0.26 * sheen);
      body = mix(body, mix(c0, c2, 0.30), 0.28 * smoothstep(0.45 * hs, 0.95 * hs, q.y) * (1.0 - smoothstep(0.95 * hs, 1.05 * hs, abs(q.x))));
      // Dark inset panel behind the numeral.
      float dPl = ncBox(abs(q), hs * 0.72, cut * 0.55);
      vec3 plate = mix(c1, c2, 0.46) * (0.40 + 0.08 * brush);
      plate *= 1.0 - 0.30 * smoothstep(-0.07 * hs, 0.0, dPl);
      body = mix(body, plate, fillw(dPl / 1.1, 0.08));
      body = mix(body, mix(c0, c2, 0.74), 0.70 * flash);
      float bw = 0.22 * hs;
      float band = fillw((abs(dSq + bw * 0.5) - bw * 0.5) / 1.1, 0.06);
      vec3 trim = mix(c2, c0, 0.10 + 0.28 * flash);
      vec3 rgb = mix(body, trim, band * 0.90);
      return vec4(inked(rgb, dSq / 1.1), max(aBody, haloA));
    }
    float aSh = fillw(dSh / 1.1, 0.10);
    if (aSh > 0.01) return vec4(c1 * 0.34, aSh * mix(1.0, 0.42, smoothstep(0.2, 0.8, EDGE)));
    if (haloA > 0.004) return vec4(mix(c0, c2, 0.8), haloA);
    return vec4(c0, 0.0);
  }
  if (p_layer < 2.5) {
    float nAge = age - 0.05;
    if (nAge < 0.0) return vec4(c0, 0.0);
    float grow = ncBack(clamp(nAge / (p_appear * 0.92), 0.0, 1.0));
    vec2 q = (v - cell.xy) / max(grow, 0.001);
    float unit = hs * p_glyph * 0.88;
    float thick = max(0.125, 1.35 * PIXEL * 1.1 / max(unit, 1e-4));
    float d = ncDigit(q / unit, mod(idx + p_start, 10.0), thick) * unit;
    float a = fillw(d / 1.1, 0.05);
    float g = EDGE * 0.45 * halo(max(d / 1.1, 0.0), 0.30) * step(abs(v.x), 1.0) * step(abs(v.y), p_aspect);
    vec3 rgb = mix(c0, c2, 0.16 * clamp(q.y / max(hs, 1e-4), 0.0, 1.0));
    return vec4(rgb, max(a, g));
  }
  // Press ring: a chamfered square outline that expands and thins away.
  float rAge = age - 0.02;
  if (rAge < 0.0 || rAge > 0.42) return vec4(c0, 0.0);
  float rp = rAge / 0.42;
  float rad = hs * (1.02 + 0.40 * rp);
  float wdt = hs * 0.20 * (1.0 - pow(rp, 1.5));
  if (wdt < 0.004) return vec4(c0, 0.0);
  float dR = ncBox(abs(v - cell.xy), rad, cut * 0.8);
  float rd = abs(dR) - wdt * 0.5;
  float inC = fillw(max(max(abs(v.x) - 1.0, abs(v.y) - p_aspect), 0.0) / 1.1, 0.03);
  float a = fillw(rd / 1.1, 0.07) * inC;
  float g = EDGE * 0.5 * (1.0 - rp) * halo(max(rd / 1.1, 0.0), 0.16) * inC;
  vec3 rgb = mix(c0, c1, clamp(rp * 1.15, 0.0, 1.0));
  return vec4(mix(rgb, c2, 0.30 * rp), max(a, g));
}`,
});
