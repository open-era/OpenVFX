import { defineShape } from '../core/define.ts';

// Work backwards from the bent picture to the straight room. The corners of
// the back wall move most; the far edges of the image stay registered.
const fold = `
vec2 buckling(vec2 q) {
  float x = abs(q.x);
  float side = sign(q.x);
  float phase = q.y * 5.6 + p_clock + side * 0.83 + p_salt;
  float flex = smoothstep(0.06, 0.39, x) * (1.0 - smoothstep(0.53, 0.93, x));
  flex *= 1.0 - smoothstep(0.49, 0.86, abs(q.y));
  return p_bend * flex * vec2(side * (0.28 + sin(phase)),
    0.47 * cos(phase * 0.73 + x * 7.0));
}
float ceiling(float x) { return max(0.32, x * 0.84); }
`;
const field = { bend: 0.1, clock: 0, salt: 1 };

export const wallBend = defineShape({
  name: 'ink-wall-bend', about: 'Two opposing walls buckle as the ink moves through them.', warp: true,
  params: { ...field, span: 2 },
  glsl: `${fold}
vec2 warp(vec2 uv) {
  float scale = max(0.00001, UNIT * p_span);
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / scale;
  return buckling(q) * scale * 0.5;
}`,
});

export const foldSheen = defineShape({
  name: 'ink-fold-sheen', about: 'Paired tapered reflections catch on the two bowed walls.',
  params: { ...field },
  glsl: `${fold}
vec4 shape(vec2 uv) {
  vec2 shift = buckling(uv);
  vec2 q = uv + shift;
  float y = q.y / ceiling(abs(q.x));
  float taper = max(0.0, 1.0 - y * y * 2.3);
  float x = abs(q.x) - 0.59 - 0.09 * y;
  float d = min(abs(x) - 0.031 * taper, abs(x - 0.082) - 0.012 * taper);
  d = max(d, abs(y) - 0.65);
  return vec4(mix(c0, c1, smoothstep(-0.1, 0.12, shift.x)), fillw(d, 0.04));
}`,
});

export const bentRoom = defineShape({
  name: 'ink-room-panels', about: 'Receding wall panels, skirting boards and the back of the room.',
  params: { ...field, trim: 0.014 },
  glsl: `${fold}
vec4 shape(vec2 uv) {
  vec2 q = uv + buckling(uv);
  float x = abs(q.x);
  float h = ceiling(x);
  float y = q.y / h;
  float seam = min(abs(x - 0.381), min(abs(x - 0.55), abs(x - 0.86)));
  float frame = min(abs(abs(q.y) - h), seam);
  float rail = min(abs(y + 0.81), abs(y + 0.32)) * h;
  float inset = abs(x - (x > 0.55 ? 0.705 : 0.465));
  float panel = max(inset - (x > 0.55 ? 0.094 : 0.045), (abs(y - 0.28) - 0.43) * h);
  float trim = min(frame - max(0.54 * PIXEL, p_trim), rail - p_trim * 0.72);
  if (PIXEL < 0.025) {
    trim = min(trim, max(abs(panel) - min(0.011, p_trim * 0.5), 0.4 - x));
  }
  float d = max(trim, max(abs(q.y) - h - p_trim, x - 0.86 - p_trim));
  vec3 paint = mix(c0, c1, smoothstep(0.38, 0.87, x));
  return vec4(inked(mix(paint, c2, 0.54 * step(rail, frame)), d * 6.0), fillw(d, 0.038));
}`,
});

export const inkRuns = defineShape({
  name: 'ink-wall-runs', about: 'Wet marbled ink hangs from the ceiling in uneven round-ended runs.',
  params: { ...field, reach: 1, runs: 12, film: 0.18 },
  glsl: `${fold}
vec4 shape(vec2 uv) {
  vec2 q = uv + buckling(uv);
  float x = abs(q.x);
  float h = ceiling(x);
  float depth = h - q.y;
  float lane = (q.x + 0.9) * p_runs / 1.8;
  float cell = floor(lane);
  float seed = hash21(vec2(cell, p_salt));
  float w = 1.8 / p_runs;
  float side = (fract(lane) - 0.5 + 0.11 * sin(seed * 19.0 + depth * 9.0)) * w;
  float r = w * (0.22 + 0.16 * seed);
  float spread = smoothstep(0.09, 0.57, x);
  float end = p_reach * h * (0.21 + spread * 0.47 + seed * 0.76);
  float ridge = depth - h * p_film * (1.2 + 0.24 * sin(q.x * 31.0 + p_salt));
  float tip = length(vec2(side, depth - end)) - r;
  float stalk = length(vec2(side, max(0.0, depth - end))) - r * 0.68;
  float k = 0.043;
  float join = max(k - abs(stalk - ridge), 0.0) / k;
  float d = min(tip, min(stalk, ridge) - join * join * k * 0.25);
  d = max(d, max(-depth - 0.024, x - 0.865));
  float vein = sin(48.0 * depth + 4.0 * sin(17.0 * q.x + depth * 7.0) + p_clock);
  vec3 dye = mix(c0, c1, 0.12 + 0.32 * smoothstep(0.27, 0.95, vein));
  dye = mix(dye, c1, 0.86 * smoothstep(-0.021, -0.009, d));
  float glint = length(vec2(side + 0.36 * r, depth - end + 0.25 * r)) - r * 0.26;
  dye = mix(dye, c2, fillw(glint, 0.015));
  return vec4(inked(dye, 5.0 * d), fillw(d, 0.065));
}`,
});

export const inkSill = defineShape({
  name: 'ink-wall-sill', about: 'Two advancing pools with bright menisci along the warped skirting boards.',
  params: { ...field, pool: 0.1 },
  glsl: `${fold}
vec4 shape(vec2 uv) {
  vec2 q = uv + buckling(uv);
  float x = abs(q.x);
  float ripple = sin(24.0 * x + p_clock + sign(q.x) * p_salt);
  float t = q.y + ceiling(x) + 0.02 * ripple;
  float rim = p_pool * (0.82 + 0.18 * ripple);
  float d = length(vec2(max(abs(x - 0.6) - 0.21, 0.0), t)) - rim;
  vec3 dye = mix(c0, c1, smoothstep(-0.85, 0.25, t / max(0.0001, rim)));
  dye = mix(dye, c2, stroke(t - rim * 0.51, 0.014));
  return vec4(inked(dye, d * 4.0), fillw(d, 0.06));
}`,
});
