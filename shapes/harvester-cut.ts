import { defineShape } from '../core/define.ts';

/**
 * A row of standing ripe wheat stalks, drawn upright in space. Each stalk has a tapering stem, an arching leaf
 * blade, a kernel-chequered ear and three bristle awns. Once the cutter's sweep passes a stalk's root (p_cut, in
 * the same local x units as the quad), the stalk is clipped at p_stub and only its short stubble remains.
 * Horizontal sizes scale with the quad's half-width, so nothing touches the card's side border.
 * c0 = stalk body, c1 = deep shade and stem shadow, c2 = ear kernels and awns.
 */
export const wheatRow = defineShape({
  name: 'wheat-row',
  about: 'A row of ripe wheat stalks with chequered ears, awns and leaves that clips down to bare stubble as a cutter passes.',
  params: { cut: -2, stub: 0.32, sway: 0.04, lean: 0, salt: 1 },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b, float w0, float w1) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  return length(p - (a + ab * t)) - mix(w0, w1, t);
}
void paint(inout vec3 col, inout float a, vec3 c, float cov) {
  cov = clamp(cov, 0.0, 1.0);
  float na = cov + a * (1.0 - cov);
  if (na > 1e-4) col = (c * cov + col * a * (1.0 - cov)) / na;
  a = na;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float X = max(SIZE.x, 0.001);
  float H = max(2.0 * SIZE.y, 0.001);
  float y = (q.y + SIZE.y) - H * 0.04;
  float x = q.x;
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float h1 = hash21(vec2(fi * 3.7 + PLAY * 41.0 + p_salt * 7.3, 1.7));
    float h2 = hash21(vec2(fi * 5.1 + PLAY * 29.0 + p_salt * 4.1, 4.3));
    float h3 = hash21(vec2(fi * 2.3 + PLAY * 53.0 + p_salt * 9.7, 8.9));
    float bx = X * (-0.76 + 1.52 * ((fi + 0.5 + (h1 - 0.5) * 0.5) / 6.0));
    float top = H * (0.54 + 0.20 * h2);
    float bend = X * ((h3 - 0.5) * 0.10 + p_lean * 0.55 + p_sway * (0.55 + 0.45 * h1) * sin(T * 2.4 + h2 * 6.283));
    float cutFlag = step(bx, p_cut);
    float cutY = p_stub + 0.016 * sin(x * 58.0 / max(X, 0.4) + h1 * 9.0);
    float keep = mix(1.0, fillw(y - cutY, 0.05), cutFlag);
    float alive = 1.0 - cutFlag;
    float above = fillw(-y, 0.02);
    // Stem: a tapering curve from the soil up to the ear.
    float s = clamp(y / max(top, 0.001), 0.0, 1.0);
    float cx = bx + bend * s * s;
    float stemW = X * mix(0.053, 0.030, s);
    float dStem = abs(x - cx) - stemW;
    float stemCov = fillw(dStem, X * 0.05) * fillw(y - top, 0.05) * keep * above;
    float lit = 0.5 + 0.5 * clamp((x - cx) / max(stemW, 0.001), -1.0, 1.0);
    paint(col, alpha, mix(c1, c0, 0.35 + 0.65 * lit), stemCov);
    // Long leaf blade arching out from the lower stalk.
    float side = mod(fi, 2.0) < 0.5 ? -1.0 : 1.0;
    vec2 lb = vec2(bx + bend * 0.09, top * 0.30);
    vec2 lm = lb + vec2(side * 0.13 * X, top * 0.17);
    vec2 lt = lb + vec2(side * 0.17 * X, top * 0.37);
    float dLeaf = min(segDist(q, lb, lm, X * 0.038, X * 0.026), segDist(q, lm, lt, X * 0.026, X * 0.005));
    paint(col, alpha, mix(c0, c1, 0.35 + 0.25 * (0.5 - 0.5 * side)), fillw(dLeaf, X * 0.05) * alive * above);
    // Ear: a plump spindle above the stem with chevron kernel rows.
    float earBase = top * 0.56;
    float earLen = max(top - earBase, 0.001);
    float te = (y - earBase) / earLen;
    float tc = clamp(te, 0.0, 1.0);
    float ew = X * 0.085 * pow(max(sin(3.1415927 * tc), 0.0), 0.60) * (1.0 - 0.16 * tc);
    float dEar = abs(x - cx) - ew;
    float earCov = fillw(dEar, X * 0.12) * fillw(-te * earLen, 0.08) * fillw((te - 1.0) * earLen, 0.08) * alive;
    float chev = sin(tc * 25.0 - abs(x - cx) / X * 34.0 + h3 * 6.283);
    float kn = smoothstep(0.05, 0.80, chev);
    vec3 earCol = mix(mix(c1, c0, 0.50), c2, 0.22 + 0.72 * kn);
    earCol = mix(earCol, c1, smoothstep(-0.02 * X, 0.0, dEar) * 0.45);
    paint(col, alpha, earCol, earCov);
    // Three bristle awns fanning up from the ear tip.
    vec2 tip = vec2(cx, top);
    float aw = min(segDist(q, tip, tip + vec2(0.022 * X, 0.115 * H), X * 0.010, X * 0.003),
              min(segDist(q, tip, tip + vec2(-0.075 * X, 0.10 * H), X * 0.010, X * 0.003),
                  segDist(q, tip, tip + vec2(0.07 * X, 0.09 * H), X * 0.010, X * 0.003)));
    paint(col, alpha, mix(c0, c2, 0.45), fillw(aw, X * 0.025) * alive);
  }
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`,
});

/**
 * The cut swath left on the floor behind the cutter: a pale chaff-strewn strip, speckles of loose husk, short
 * stubble tufts standing where the stalks were cut, and the bright fresh cut edge trailing the blade.
 * p_cut is the blade tip position in the quad's local x units (0 at the row centre). Nothing is drawn at the
 * quad's border.
 * c0 = trodden swath shade, c1 = fresh straw, c2 = bright chaff and cut edge.
 */
export const cutSwath = defineShape({
  name: 'cut-swath',
  about: 'The freshly cut swath on the floor: a chaff-strewn pale strip, stubble tufts and the bright cut edge trailing the blade.',
  params: { cut: -3, chaff: 1, tuft: 1 },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b, float w0, float w1) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  return length(p - (a + ab * t)) - mix(w0, w1, t);
}
void paint(inout vec3 col, inout float a, vec3 c, float cov) {
  cov = clamp(cov, 0.0, 1.0);
  float na = cov + a * (1.0 - cov);
  if (na > 1e-4) col = (c * cov + col * a * (1.0 - cov)) / na;
  a = na;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float X = max(SIZE.x, 0.001);
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  float softMix = smoothstep(0.15, 0.35, EDGE);
  float xKeep = mix(step(-X * 0.90, q.x) * step(q.x, X * 0.90), fillw(-q.x - X * 0.90, 0.12) * fillw(q.x - X * 0.90, 0.12), softMix);
  float passed = mix(step(q.x, p_cut), fillw(q.x - p_cut, 0.12), softMix) * xKeep;
  // A loose chaff-strewn strip on the floor where the cut stalks lay; its edges wander with the scatter.
  float sp = vnoise(q * vec2(6.5, 9.5) + vec2(PLAY * 13.0, 4.2));
  float sp2 = vnoise(q * vec2(13.0, 21.0) + vec2(PLAY * 7.0, 21.3));
  float dStrip = abs(q.y) - SIZE.y * (0.26 + 0.22 * sp + 0.09 * sp2);
  float stripCov = mix(step(dStrip, 0.0), 1.0 - smoothstep(-0.22, 0.02, dStrip), softMix);
  paint(col, alpha, mix(c0, c1, 0.06 + 0.30 * sp), stripCov * passed);
  // Loose pale husk flecks scattered across the strip.
  float sn = vnoise(q * vec2(17.0, 14.0) + vec2(5.3, PLAY * 19.0)) * 0.62 + vnoise(q * vec2(35.0, 31.0) + vec2(2.7, PLAY * 7.0)) * 0.38;
  float speckMask = mix(step(0.70, sn), smoothstep(0.60, 0.86, sn), softMix) * step(abs(q.y) - SIZE.y * 0.54, 0.0);
  paint(col, alpha, c2, speckMask * p_chaff * passed);
  // Little stubble tufts on the middle row's root positions.
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float h1 = hash21(vec2(fi * 3.7 + PLAY * 41.0 + 14.6, 1.7));
    float h2 = hash21(vec2(fi * 5.1 + PLAY * 29.0 + 8.2, 4.3));
    float rx = X * (-0.76 + 1.52 * ((fi + 0.5 + (h1 - 0.5) * 0.5) / 6.0));
    vec2 rp = vec2(rx, 0.0);
    float reach = 0.07 + 0.045 * h2;
    float a0 = h2 * 6.283;
    vec2 d0 = vec2(cos(a0), sin(a0));
    vec2 d1 = vec2(cos(a0 + 2.094), sin(a0 + 2.094));
    vec2 d2 = vec2(cos(a0 + 4.189), sin(a0 + 4.189));
    float dT = min(segDist(q, rp, rp + d0 * reach, 0.017, 0.007),
               min(segDist(q, rp, rp + d1 * reach * (0.7 + 0.3 * h1), 0.017, 0.007),
                   segDist(q, rp, rp + d2 * reach * (0.8 + 0.2 * h1), 0.017, 0.007)));
    paint(col, alpha, mix(c0, c1, 0.55), fillw(dT, 0.05) * p_tuft * passed);
  }
  // Fresh bright cut edge just behind the blade.
  float eBand = fillw(abs(q.y) - SIZE.y * 0.52, 0.35);
  float eLine = mix(step(abs(q.x - (p_cut - 0.08)), 0.055), 1.0 - smoothstep(0.01, 0.09, abs(q.x - (p_cut - 0.08))), softMix);
  paint(col, alpha, mix(c2, c1, 0.35), eBand * eLine * xKeep);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`,
});
