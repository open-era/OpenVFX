import { defineShape } from '../core/define.ts';

export const billboardFace = defineShape({
  name: 'billboard-face',
  about: 'A wide digital billboard on two posts, its pixel face flickering and losing square blocks as it disintegrates. c0 primary blocks, c1 secondary frame and stand, c2 accent highlights.',
  params: {
    w: 1.7, h: 0.82, legs: 0.56, cols: 8, rows: 4, block: 0.145,
    fill: 0.7, shed: 0.9, start: 0.1, collapseAt: 0.82, collapseDur: 0.46, seed: 1, glitch: 0.8,
  },
  glsl: `float bbHash(int a, int b, int s) {
  uint h = uint(a) * 374761393u ^ uint(b) * 668265263u ^ uint(s) * 1442695041u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  h ^= h >> 16u;
  return float(h) / 4294967296.0;
}
float bbBox(vec2 q, vec2 b, float r) {
  vec2 d = abs(q) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 bbOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * SIZE.x, uv.y * SIZE.y - 0.5 * p_legs);
  float w = max(p_w, 0.2);
  float h = max(p_h, 0.2);
  float legs = max(p_legs, 0.05);
  int cols = int(clamp(floor(p_cols + 0.5), 2.0, 12.0));
  int rows = int(clamp(floor(p_rows + 0.5), 2.0, 8.0));
  int si = int(p_seed);
  float colsF = float(cols);
  float rowsF = float(rows);
  float prog = clamp((T - p_start) / max(p_shed, 0.05), 0.0, 1.0);
  float collapse = clamp((T - p_collapseAt) / max(p_collapseDur, 0.05), 0.0, 1.0);
  if (collapse >= 0.999) return vec4(0.0);

  // The whole sign breaks into small square cells and vanishes as the effect ends.
  vec2 kc = floor(p / 0.14);
  float keep = step(bbHash(int(kc.x) + 41, int(kc.y) + 67, si + 23), 1.02 - collapse * 1.06);
  if (keep < 0.5) return vec4(0.0);

  vec4 outCol = vec4(0.0);

  // Two posts, feet and a crossbar hold the sign up.
  float legX = 0.56 * w;
  float legHW = 0.045 * w + 0.012;
  float legBot = -h - legs;
  float legTop = -h + 0.04;
  float legMid = 0.5 * (legBot + legTop);
  float legHalf = 0.5 * (legTop - legBot);
  float dPost = bbBox(vec2(abs(p.x) - legX, p.y - legMid), vec2(legHW, legHalf), 0.012);
  float dFoot = bbBox(vec2(abs(p.x) - legX, p.y - (legBot + 0.035)), vec2(legHW * 2.1, 0.035), 0.01);
  float dBar = bbBox(vec2(p.x, p.y - (legBot + 0.46 * legs)), vec2(legX, 0.03 * h + 0.008), 0.008);
  float dLegs = max(min(min(dPost, dFoot), dBar), p.y - legTop);
  vec3 legCol = mix(c1, c2, 0.22 + 0.18 * step(0.0, p.x));
  outCol = bbOver(vec4(inked(legCol, dLegs), fillw(dLegs, 0.12)), outCol);

  // Panel bezel and dark face.
  float rad = 0.05 * h + 0.015;
  float dPanel = bbBox(p, vec2(w, h), rad);
  float fw = clamp(0.055 * h + 0.02, 0.035, 0.09);
  float dFace = bbBox(p, vec2(w - fw, h - fw), max(0.015, rad - fw * 0.5));
  vec3 bezelCol = mix(c1, c2, 0.28) * 0.95;
  outCol = bbOver(vec4(inked(bezelCol, dPanel), fillw(dPanel, 0.1)), outCol);
  vec3 faceCol = mix(c1, c2, 0.16) * 0.36;
  outCol = bbOver(vec4(faceCol, fillw(dFace, 0.1)), outCol);

  // Pixel grid on the face: lit square cells, flickering glitches, and holes where blocks detach.
  float inset = 0.11 * h + 0.01;
  float gx = max(0.05, w - inset);
  float gy = max(0.05, h - inset);
  float cw = 2.0 * gx / colsF;
  float ch = 2.0 * gy / rowsF;
  float s = clamp(p_block, 0.04, min(cw, ch) * 0.45);
  if (abs(p.x) < gx && abs(p.y) < gy) {
    vec2 g = vec2((p.x + gx) / cw, (p.y + gy) / ch);
    int ci = int(floor(g.x));
    int ri = int(floor(g.y));
    vec2 lc = vec2((fract(g.x) - 0.5) * cw, (fract(g.y) - 0.5) * ch);
    float hSel = bbHash(ci, ri, si + 1);
    float hTime = bbHash(ci, ri, si + 2);
    float hTone = bbHash(ci, ri, si + 3);
    float hKind = bbHash(ci, ri, si + 4);
    float hColl = bbHash(ci, ri, si + 5);
    float wave = 1.0 - (float(ri) + 0.5) / rowsF;
    float dT = 0.06 + 0.72 * clamp(0.72 * wave + 0.28 * hTime, 0.0, 1.0);
    bool selected = hSel < p_fill;
    float gone = selected ? step(dT, prog) : 0.0;
    float goneColl = step(0.04 + 0.86 * hColl, collapse);
    if (gone + goneColl < 0.5) {
      float pre = selected ? smoothstep(dT - 0.16, dT, prog) * (1.0 - step(dT, prog)) : 0.0;
      float tick = floor(T * 14.0 + hTone * 9.0);
      float flick = bbHash(ci + int(tick) * 17, ri, si + 31);
      float flash = step(1.0 - 0.15 * p_glitch, flick) + pre * (0.45 + 0.55 * step(0.5, fract(T * 15.0 + hTone * 6.0)));
      vec2 jit = vec2(bbHash(ci, ri, si + 32 + int(tick)), bbHash(ci + 3, ri + 5, si + 32 + int(tick))) - 0.5;
      lc -= jit * cw * p_glitch * (0.3 + 0.7 * pre);
      float dSq = max(abs(lc.x), abs(lc.y)) - s;
      float lit = 0.72 + 0.28 * step(0.32, hTone);
      vec3 base = hKind < 0.38 ? c0 : (hKind < 0.62 ? c2 : mix(c0, c2, 0.5));
      float band = 0.5 + 0.5 * sin(float(ci) * 0.85 + float(ri) * 0.7 - T * 1.6);
      base = mix(base, c1, 0.28 * (1.0 - band));
      vec3 colSq = mix(base * lit, c2, clamp(flash * 0.7 + pre * 0.5, 0.0, 0.9));
      colSq *= 0.84 + 0.16 * smoothstep(-s, s, lc.y);
      outCol = bbOver(vec4(inked(colSq, dSq), fillw(dSq, 0.08)), outCol);
    }
  }
  return outCol;
}`,
});
