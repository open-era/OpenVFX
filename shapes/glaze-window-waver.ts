import { defineShape } from '../core/define.ts';

// Shared wavy surface field: a travelling swell in the thick glaze, periodic in U so a loop closes seamlessly.
const WAVES = `
float glazeWave(vec2 q, float t, float freq, float seed) {
  float a = sin(q.y * freq * 2.7 + q.x * 1.05 + 2.0 * t + seed);
  float b = sin(q.x * freq * 2.3 - q.y * 0.95 - t + 1.7 + seed * 0.7);
  float c = sin((q.y * 1.35 + q.x * 0.55) * freq * 3.6 + 3.0 * t + 0.6);
  return 0.54 * a + 0.34 * b + 0.18 * c;
}
vec2 glazeShift(vec2 q, float t, float freq, float seed) {
  float sy = q.y * freq * 2.7 + q.x * 1.05 + 2.0 * t + seed;
  float sx = q.x * freq * 2.3 - q.y * 0.95 - t + 1.7 + seed * 0.7;
  float d2 = sin((q.y * 1.35 + q.x * 0.55) * freq * 3.6 + 3.0 * t + 0.6);
  return vec2(0.72 * sin(sy) + 0.30 * d2, 0.70 * sin(sx) + 0.26 * sin(sy * 1.6));
}
float slabEdge(vec2 uv) {
  vec2 q = abs(uv);
  return pow(pow(q.x, 2.8) + pow(q.y, 2.8), 0.3571429) - 0.93;
}
`;

export const glazeSlab = defineShape({
  name: 'glaze-slab',
  about: 'A thick convex slab of glossy ceramic glaze with swelling waves, fine pinpricks and a lit glossy lip.',
  params: { sheen: 0.9, ripples: 2.6, waver: 0.85 },
  glsl: `${WAVES}
vec4 shape(vec2 uv) {
  float t = U * 6.2831853;
  float seed = PLAY * 6.2831853;
  float d = slabEdge(uv);
  float cover = fill(d);
  if (cover < 0.002) return vec4(0.0);
  float hn = clamp(glazeWave(uv, t, p_ripples, seed), -1.0, 1.0);
  float lit = clamp(0.34 + 0.22 * (uv.y * 0.85 - uv.x * 0.50) + 0.30 * hn * p_waver, 0.0, 0.78);
  float top = clamp(0.5 - 0.5 * (uv.x * 0.5 + uv.y * 0.86), 0.0, 1.0);
  float crest = smoothstep(0.38, 0.80, hn);
  float trough = (1.0 - smoothstep(-0.55, 0.30, hn));
  float rim = 1.0 - smoothstep(0.0, 0.12, -d);
  float lip = smoothstep(0.0, 0.06, -d) * (1.0 - smoothstep(0.045, 0.12, -d));
  float speck = smoothstep(0.80, 0.93, vnoise(uv * 21.0 + seed * 3.0));
  vec3 col = mix(c1, c0, smoothstep(0.10, 0.95, lit));
  col = mix(col, c1, 0.44 * trough);
  col = mix(col, c2, 0.58 * crest * p_sheen);
  col = mix(col, c0, 0.30 * speck * p_sheen);
  col = mix(col, c1, 0.55 * rim * (1.0 - top));
  col = mix(col, mix(c2, c0, 0.35), 0.86 * lip * p_sheen * (0.3 + 0.7 * top));
  if (EDGE < 0.2 || PIXEL > 0.0) {
    col = mix(c1, c0, step(0.55, lit + 0.26 * crest * p_sheen));
    col = mix(col, c2, step(0.60, crest * p_sheen + 0.10 * top));
    col = mix(col, c0, step(0.86, speck * p_sheen));
    col = mix(col, c1, step(0.46, rim * (1.0 - top)));
    col = mix(col, mix(c2, c0, 0.35), step(0.52, lip * p_sheen * (0.35 + 0.65 * top)));
  }
  col = inked(col, d);
  return vec4(col, cover);
}`,
});

export const glazeWindow = defineShape({
  name: 'glaze-window',
  about: 'A reflected window of bright panes and dark mullions bent out of square by the swells of thick glaze.',
  params: { span: 0.62, panes: 3, rows: 2, waver: 0.85, ripples: 2.6, echo: 0.12, sheen: 0.9, ghost: 0, shiftX: 0, shiftY: 0 },
  glsl: `${WAVES}
vec4 shape(vec2 uv) {
  float t = U * 6.2831853;
  float seed = PLAY * 6.2831853;
  float d = slabEdge(uv);
  float slabMask = fillw(d + 0.06, 1.0);
  if (slabMask < 0.002) return vec4(0.0);
  float ghost = step(0.5, p_ghost);
  float hw = p_span * 0.88;
  float hh = hw * (0.44 + 0.15 * p_rows);
  vec2 ctr = vec2(p_shiftX, p_shiftY) + vec2(p_echo, -0.6 * p_echo) * ghost;
  vec2 q = uv - ctr;
  float amp = p_waver * (1.0 + 0.4 * ghost);
  q += glazeShift(q, t, p_ripples, seed) * amp * vec2(0.072, 0.094);
  q += vec2(0.028, 0.017) * amp * vec2(cos(t + seed), sin(2.0 * t + seed));
  float hn = clamp(glazeWave(q, t, p_ripples, seed), -1.0, 1.0);
  float winD = max(abs(q.x) - hw, abs(q.y) - hh);
  float winMask = fillw(winD, 0.2) * slabMask;
  if (winMask < 0.002) return vec4(0.0);
  float cols = max(1.0, floor(p_panes + 0.5));
  float rowsN = max(1.0, floor(p_rows + 0.5));
  float gx = (q.x / hw + 1.0) * 0.5 * cols;
  float gy = (q.y / hh + 1.0) * 0.5 * rowsN;
  float barX = abs(gx - floor(gx + 0.5)) * (2.0 * hw / cols);
  float barY = abs(gy - floor(gy + 0.5)) * (2.0 * hh / rowsN);
  float mullD = min(barX, barY);
  float mullW = 0.030;
  float frameW = 0.052;
  float frameD = max(abs(q.x) - (hw - frameW), abs(q.y) - (hh - frameW));
  float isFrame = smoothstep(-0.006, 0.006, frameD);
  float isMull = smoothstep(mullW + 0.006, mullW - 0.006, mullD);
  float bars = max(isFrame, isMull);
  float cx = floor(gx);
  float cy = floor(gy);
  float cellRnd = hash21(vec2(cx, cy) + 13.0 * floor(seed * 5.0));
  float px = fract(gx) - 0.5;
  float py = fract(gy) - 0.5;
  float spot = clamp(1.0 - 1.35 * (px * px + py * py), 0.0, 1.0);
  float glare = smoothstep(0.42, 0.96, 0.5 + 0.5 * sin((q.x * 1.4 - q.y * 1.0) * 4.0 + 2.0 * t + seed));
  float bright = clamp(0.22 + 0.40 * spot + 0.20 * glare * p_sheen + 0.12 * cellRnd + 0.20 * hn * p_waver, 0.0, 1.0);
  vec3 glass = mix(c1, c0, smoothstep(0.30, 0.95, bright));
  vec3 trim = mix(c2, c1, 0.16);
  if (EDGE < 0.2 || PIXEL > 0.0) {
    bars = max(step(0.0, frameD), step(mullD, mullW));
    glass = mix(c1, c0, step(0.44, bright));
    trim = c2;
  }
  vec3 col = mix(glass, trim, bars);
  return vec4(col, winMask);
}`,
});

export const glazeCrest = defineShape({
  name: 'glaze-crest',
  about: 'Thin glossy highlight lines sliding along the slopes of the swells in the glaze.',
  params: { sheen: 0.9, ripples: 2.6, waver: 0.85 },
  glsl: `${WAVES}
vec4 shape(vec2 uv) {
  float t = U * 6.2831853;
  float seed = PLAY * 6.2831853;
  float d = slabEdge(uv);
  float slabMask = fillw(d + 0.09, 1.0);
  if (slabMask < 0.002) return vec4(0.0);
  float hn = glazeWave(uv, t, p_ripples, seed);
  float e1 = abs(hn - 0.42);
  float e2 = abs(hn + 0.30);
  float dist = min(e1, e2);
  float ridge = 1.0 - smoothstep(0.015, 0.058, dist);
  float haloA = halo(max(dist - 0.03, 0.0), 0.22) * 0.26;
  float cover = clamp((ridge * 0.82 + haloA) * clamp(p_sheen, 0.15, 1.6), 0.0, 1.0) * slabMask;
  vec3 col = mix(c0, c1, ridge * ridge);
  if (EDGE < 0.2 || PIXEL > 0.0) {
    cover = step(dist, 0.05) * slabMask * step(0.2, p_sheen);
    col = mix(c0, c1, step(dist, 0.022));
  }
  return vec4(col, cover);
}`,
});
