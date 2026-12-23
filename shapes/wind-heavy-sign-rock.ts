import { defineShape } from '../core/define.ts';

// Three shapes share one world layout so the board, its chains and the bracket stay locked together.
// World units: ground at y = 0, post at x = -1.45, arm at y = 2.34, hanging ring at (0.22, 2.12).

export const signBoard = defineShape({
  name: 'wind-sign-board',
  about: 'A heavy plank board in an iron frame with corner rivets and a painted round medallion, twisting in depth.',
  params: { yaw: 0, aspect: 1.5, frame: 0.115, planks: 3, shine: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float K = 0.62;
  float X = uv.x / max(0.14, K - p_yaw * uv.x);
  float w = 1.0 + p_yaw * X;
  float Y = uv.y * w / K;
  float sc = K / max(w, 0.4);
  vec2 q = vec2(X * p_aspect, Y);
  float halfW = p_aspect;
  float rr = 0.12;
  vec2 e = abs(q) - vec2(halfW - rr, 1.0 - rr);
  float dBox = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - rr;

  // Weathered vertical planks.
  float cols = max(1.0, floor(p_planks + 0.5));
  float cell = (X * 0.5 + 0.5) * cols;
  float boardIdx = floor(clamp(cell, 0.0, cols - 0.001));
  float tone = hash21(vec2(boardIdx + 0.7, 4.3));
  float grain = fbm(vec2(q.x * 2.1 + boardIdx * 6.3, q.y * 7.5 + tone * 2.0));
  vec3 col = mix(c0, c1, 0.14 + 0.28 * tone + 0.26 * grain);
  col = mix(col, c1, 0.26 * (1.0 - smoothstep(-1.0, 0.25, Y)));
  float seamDist = (0.5 - abs(fract(cell) - 0.5)) * (2.0 * halfW / cols);
  col = mix(col, c1 * 0.5, 0.72 * (1.0 - smoothstep(0.0, 0.035, seamDist)));

  // Painted medallion: ring, inner ring and a diamond crest.
  vec2 m = q - vec2(0.0, -0.02);
  float r = length(m);
  col = mix(col, mix(c1, c0, 0.25), 0.62 * fillw((r - 0.58) * sc, 0.25));
  col = mix(col, c2, 0.96 * fillw((abs(r - 0.58) - 0.048) * sc, 0.18));
  col = mix(col, c2, 0.9 * fillw((abs(r - 0.40) - 0.026) * sc, 0.14));
  vec2 am = abs(m);
  float dia = am.x + am.y;
  col = mix(col, c2, 0.94 * fillw((dia - 0.30) * sc, 0.22));
  col = mix(col, mix(c0, c1, 0.18), 0.94 * fillw((dia - 0.165) * sc, 0.2));
  col = mix(col, c2, 0.9 * fillw((r - 0.055) * sc, 0.12));

  // Iron frame, bevel line and corner rivets.
  float fr = p_frame;
  float dBand = abs(dBox + fr * 0.5) - fr * 0.5;
  vec3 iron = mix(c2, mix(c2, c0, 0.55), (1.0 - smoothstep(-0.6, 0.4, Y + 0.35 * X)));
  col = mix(col, iron, 0.97 * fillw(dBand * sc, 0.3));
  float bevel = abs(dBox + fr + 0.018) - 0.018;
  col = mix(col, mix(c2, c0, 0.45), 0.55 * fillw(bevel * sc, 0.2));
  vec2 rq = abs(q) - vec2(halfW - fr * 0.9, 1.0 - fr * 0.9);
  col = mix(col, mix(c0, c1, 0.15), fillw((length(rq) - 0.062) * sc, 0.25));
  col = mix(col, c2, 0.8 * fillw((length(rq + vec2(0.018, -0.018)) - 0.026) * sc, 0.15));

  // Top iron straps with hanging eyes for the chains.
  for (int i = 0; i < 2; i++) {
    float sgn = i == 0 ? -1.0 : 1.0;
    vec2 sq = q - vec2(sgn * 0.72 * halfW, 0.80);
    vec2 se = abs(sq) - vec2(0.06, 0.20);
    float sd = length(max(se, 0.0)) + min(max(se.x, se.y), 0.0) - 0.03;
    col = mix(col, mix(c2, c0, 0.35), 0.96 * fillw(sd * sc, 0.25));
    vec2 a = vec2(sgn * 0.72 * halfW, 0.93);
    col = mix(col, mix(c2, c1, 0.25), 0.97 * fillw((abs(length(q - a) - 0.095) - 0.03) * sc, 0.25));
    col = mix(col, c1 * 0.55, 0.85 * fillw((length(q - a) - 0.065) * sc, 0.22));
  }

  // A slow sheen from the passing light.
  float sheen = 1.0 - smoothstep(0.0, 0.16, abs(q.x * 0.6 + q.y * 0.55 - (p_shine - 0.5) * 2.8));
  col = mix(col, mix(c0, c1, 0.35), 0.16 * sheen);

  float du = dBox * sc;
  return vec4(inked(col, du), fillw(du, 0.16));
}`,
});

export const signBracket = defineShape({
  name: 'wind-sign-bracket',
  about: 'A stout iron post with a bracket arm, diagonal brace, collar bands and a hanging ring.',
  params: { cx: -0.22, cy: 1.42, hw: 1.5, hh: 1.5 },
  glsl: `float boxD(vec2 p, vec2 c, vec2 h, float r) {
  vec2 q = abs(p - c) - (h - vec2(r));
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float segD(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec3 ironCol(float t) {
  vec3 c = mix(c0 * 0.55, c1, smoothstep(0.0, 0.6, t));
  c = mix(c, c0 * 0.72, smoothstep(0.76, 1.0, t));
  c = mix(c, c2, 0.85 * smoothstep(0.16, 0.32, t) * (1.0 - smoothstep(0.44, 0.6, t)));
  return c;
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(p_cx, p_cy) + uv * vec2(p_hw, p_hh);
  float sc = 1.0 / min(p_hw, p_hh);
  float d = 50.0;
  vec3 col = c0;
  // Post
  vec2 postC = vec2(-1.45, 1.33);
  float dPost = boxD(p, postC, vec2(0.085, 1.29), 0.02);
  float tPost = clamp((p.x - (postC.x - 0.085)) / 0.17, 0.0, 1.0);
  col = mix(col, ironCol(tPost), fillw(dPost * sc, 0.22));
  d = min(d, dPost);
  // Base plinth
  float dBase = boxD(p, vec2(-1.45, 0.24), vec2(0.155, 0.20), 0.035);
  float tBase = clamp((p.x + 1.605) / 0.31, 0.0, 1.0);
  col = mix(col, mix(ironCol(tBase), c0 * 0.6, 0.25), fillw(dBase * sc, 0.22));
  d = min(d, dBase);
  // Neck and finial
  float dNeck = boxD(p, vec2(-1.45, 2.585), vec2(0.06, 0.08), 0.015);
  col = mix(col, ironCol(0.45), fillw(dNeck * sc, 0.2));
  d = min(d, dNeck);
  float dFin = length(p - vec2(-1.45, 2.70)) - 0.115;
  float tFin = clamp(0.55 - (p.x + 1.45) * 2.4 + (p.y - 2.70) * 2.2, 0.0, 1.0);
  col = mix(col, ironCol(tFin), fillw(dFin * sc, 0.25));
  d = min(d, dFin);
  // Arm
  float dArm = boxD(p, vec2(-0.25, 2.34), vec2(1.20, 0.052), 0.05);
  float tArm = clamp((p.y - 2.288) / 0.104, 0.0, 1.0);
  col = mix(col, ironCol(tArm), fillw(dArm * sc, 0.18));
  d = min(d, dArm);
  // Scroll ring and knob at the arm end
  vec2 scc = vec2(0.95, 2.20);
  float dScroll = abs(length(p - scc) - 0.14) - 0.019;
  col = mix(col, ironCol(clamp(0.5 + (p.y - scc.y) * 3.0, 0.0, 1.0)), fillw(dScroll * sc, 0.15));
  d = min(d, dScroll);
  float dKnob = length(p - scc) - 0.058;
  col = mix(col, ironCol(clamp(0.62 + (p.y - scc.y) * 3.5 - (p.x - scc.x) * 3.0, 0.0, 1.0)), fillw(dKnob * sc, 0.2));
  d = min(d, dKnob);
  // Diagonal brace
  float dBr = segD(p, vec2(-1.42, 1.58), vec2(-0.30, 2.33), 0.037);
  float tBr = clamp((p.y - 1.58) / 0.75 * 0.75 + (p.x + 1.42) / 1.12 * 0.25, 0.0, 1.0);
  col = mix(col, ironCol(tBr), fillw(dBr * sc, 0.16));
  d = min(d, dBr);
  float dBall = length(p - vec2(-0.26, 2.325)) - 0.056;
  col = mix(col, ironCol(0.55), fillw(dBall * sc, 0.2));
  d = min(d, dBall);
  // Collar bands on the post
  for (int i = 0; i < 3; i++) {
    float yb = i == 0 ? 0.72 : (i == 1 ? 1.52 : 2.05);
    float dB = boxD(p, vec2(-1.45, yb), vec2(0.112, 0.045), 0.02);
    float tb = clamp(0.5 + (p.y - yb) / 0.09, 0.0, 1.0);
    vec3 bc = mix(c1, c2, clamp(0.25 + (p.y - yb) / 0.07, 0.0, 1.0));
    bc = mix(bc, c0 * 0.7, smoothstep(0.55, 1.0, tb) * 0.4);
    col = mix(col, bc, fillw(dB * sc, 0.2));
    d = min(d, dB);
  }
  // Hanger block and ring
  float dHang = boxD(p, vec2(0.22, 2.235), vec2(0.042, 0.065), 0.018);
  col = mix(col, ironCol(clamp((p.x - 0.178) / 0.084, 0.0, 1.0)), fillw(dHang * sc, 0.16));
  d = min(d, dHang);
  vec2 hookC = vec2(0.22, 2.12);
  float dRing = abs(length(p - hookC) - 0.085) - 0.016;
  col = mix(col, ironCol(clamp(0.65 + (p.y - hookC.y) * 2.0, 0.0, 1.0)), fillw(dRing * sc, 0.15));
  d = min(d, dRing);
  return vec4(inked(col, d * sc), fillw(d * sc, 0.12));
}`,
});

export const signChain = defineShape({
  name: 'wind-sign-chain',
  about: 'A run of alternating heavy iron chain links: broad oval links and solid edge-on bars.',
  params: { links: 4, cell: 0.16, len: 0.7, halfLen: 0.39, halfW: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  float cells = max(1.0, floor(p_links + 0.5));
  float ua = uv.x * p_halfLen;
  float t = (ua + 0.5 * p_len) / max(p_cell, 0.001);
  float inside = step(0.0, t) * step(t, cells);
  float cellIdx = clamp(floor(t), 0.0, cells - 1.0);
  float f = fract(t);
  float lx = (f - 0.5) * p_cell;
  float cross = uv.y * p_halfW;
  float s = max(p_halfW, 0.02);
  float r = p_halfW * 0.80;
  float a = max(0.0, 0.5 * p_cell * 0.84 - r);
  float dOut = length(vec2(max(abs(lx) - a, 0.0), cross)) - r;
  float dIn = length(vec2(max(abs(lx) - a, 0.0), cross)) - r * 0.42;
  float mEven = fillw(dOut / s, 0.5) * (1.0 - fillw(dIn / s, 0.5));
  float rOdd = p_halfW * 0.34;
  float aOdd = max(0.0, 0.5 * p_cell * 0.84 - rOdd);
  float dOdd = length(vec2(max(abs(lx) - aOdd, 0.0), cross)) - rOdd;
  float mOdd = fillw(dOdd / s, 0.5);
  float odd = mod(cellIdx, 2.0);
  float m = mix(mEven, mOdd, odd) * inside;
  vec3 col = mix(c2, c0, smoothstep(-0.8, 0.1, uv.y));
  col = mix(col, c1, 0.62 * smoothstep(0.1, 0.8, uv.y) * (1.0 - 0.35 * odd));
  return vec4(inked(col, dOut / s), m);
}`,
});

export const signShadow = defineShape({
  name: 'wind-sign-shadow',
  about: 'A soft sheared ground shadow cast by the swinging board.',
  params: { skew: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x -= p_skew * uv.y * 0.9;
  q.y -= p_skew * 0.22 * uv.x;
  float d = length(q * vec2(0.96, 1.08)) - 0.84;
  float soft = smoothstep(-0.8, 0.12, d);
  vec3 col = c0 * mix(0.34, 0.78, soft);
  col = mix(col, c1 * 0.5, 0.25 * (1.0 - soft));
  return vec4(col, fillw(d, 0.6));
}`,
});
