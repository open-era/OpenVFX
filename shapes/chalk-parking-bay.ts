// Shapes for ambient.chalk-parking-bay: a hand-drawn chalk outline of a parallel parking bay traced on the
// ground, and the dashed reverse-curve guide marking the swing into the space. Distances are in effect units
// when p_quad equals the layer's size; the whole drawing scales with the quad.
import { defineShape } from '../core/define.ts';

const SEG_DIST = `
vec3 pbSegDist(vec2 a, vec2 b, vec2 q) {
  vec2 ab = b - a;
  vec2 aq = q - a;
  float h = clamp(dot(aq, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
  return vec3(length(aq - ab * h), h, 0.0);
}
`;

export const parkingBayLines = defineShape({
  name: 'parking-bay-lines',
  about: 'A chalk outline of a parallel parking bay on the ground, drawn in one stroke by a glowing chalk tip.',
  params: {
    quad: 2.15,
    hL: 1.3,
    hW: 0.65,
    width: 0.16,
    sweep: 1,
    grain: 0.55,
    head: 0.45,
    shoulder: 0.5,
  },
  thin: 'width',
  glsl: `${SEG_DIST}vec4 shape(vec2 uv) {
  if (p_width <= 0.0008) return vec4(0.0);
  float Q = max(p_quad, 0.1);
  vec2 w = uv * Q;
  float hw = p_width * 0.5;
  float grain = clamp(p_grain, 0.0, 1.0);
  float headAmt = clamp(p_head, 0.0, 1.0);
  float sweep = clamp(p_sweep, 0.0, 1.0);

  vec2 pA = vec2(-p_hL, p_hW);
  vec2 pB = vec2(-p_hL, -p_hW);
  vec2 pC = vec2(p_hL, -p_hW);
  vec2 pD = vec2(p_hL, p_hW);
  float lenA = max(2.0 * p_hW, 0.05);
  float lenB = max(2.0 * p_hL, 0.05);
  float lenC = lenA;
  float total = lenA + lenB + lenC;
  float headS = sweep * total;

  vec3 g1 = pbSegDist(pA, pB, w);
  vec3 g2 = pbSegDist(pB, pC, w);
  vec3 g3 = pbSegDist(pC, pD, w);
  float dBay = g1.x;
  float sArc = g1.y * lenA;
  if (g2.x < dBay) { dBay = g2.x; sArc = lenA + g2.y * lenB; }
  if (g3.x < dBay) { dBay = g3.x; sArc = lenA + lenB + g3.y * lenC; }

  float sd = fract(SEED) * 37.0;
  float nEdge = vnoise(w * 5.4 + vec2(sd * 0.31, 3.7));
  float nFine = vnoise(w * 15.0 + vec2(1.9, sd * 0.57));
  float nHole = vnoise(w * 12.0 + vec2(sd * 0.73, 8.3));
  float rough = (nEdge - 0.5) * 2.0 * hw * 0.7 * grain;
  float wander = (vnoise(vec2(sArc * 2.4, sd * 0.9)) - 0.5) * 0.10 * grain;
  float dLine = dBay - hw - rough - wander;

  float aa = max(0.010, PIXEL * Q * 0.5);
  float soft = smoothstep(0.15, 0.4, EDGE);
  float reveal = EDGE < 0.2 ? step(sArc, headS) : 1.0 - smoothstep(headS - aa, headS + aa, sArc);

  float detail = clamp(p_width / (2.0 * Q), 0.004, 0.5);
  float aLine = fillw(dLine, detail);
  float hole = step(0.95 - 0.10 * grain, nHole) * clamp(p_width / 0.12, 0.0, 1.0);
  aLine *= 1.0 - hole * 0.92;

  float shR = hw * (1.5 + 1.9 * grain);
  float sh = halo(max(dLine, 0.0), shR) * clamp(p_shoulder, 0.0, 1.0) * soft * 0.55 * (0.55 + 0.7 * nFine);

  float deep = clamp(-dLine / max(hw * 0.7, 1e-4), 0.0, 1.0);
  float bodyMix = smoothstep(0.0, 0.85, deep) * (0.35 + 0.65 * nFine);
  vec3 col = mix(c1, c0, bodyMix);
  float fresh = exp(-max(headS - sArc, 0.0) * 3.4) * smoothstep(0.0, 0.04, sweep);
  col = mix(col, c2, fresh * (0.18 + 0.62 * headAmt));

  float a = max(aLine, sh) * reveal;
  vec3 outCol = col;

  vec2 H = pA;
  if (headS <= lenA) {
    H = mix(pA, pB, clamp(headS / lenA, 0.0, 1.0));
  } else if (headS <= lenA + lenB) {
    H = mix(pB, pC, clamp((headS - lenA) / lenB, 0.0, 1.0));
  } else {
    H = mix(pC, pD, clamp((headS - lenA - lenB) / lenC, 0.0, 1.0));
  }
  float dh = length(w - H);
  float headR = hw * (1.4 + 1.1 * headAmt);
  float tipFill = fillw(dh - headR, detail * 2.2) * headAmt;
  float tipHalo = soft * halo(dh, headR * (2.8 + 1.6 * headAmt)) * headAmt * 0.75;
  vec3 tipCol = mix(c2, c0, 0.16);
  outCol = mix(outCol, tipCol, clamp(tipFill, 0.0, 1.0));
  a = max(a, tipFill);
  a = max(a, tipHalo);
  return vec4(outCol, clamp(a, 0.0, 1.0));
}`,
});

export const parkingBayGuide = defineShape({
  name: 'parking-bay-guide',
  about: 'A dashed chalk reverse-curve guide with an arrowhead, marking the swing into a parallel parking bay.',
  params: {
    quad: 2.15,
    width: 0.12,
    sweep: 1,
    dash: 0.55,
    grain: 0.55,
    head: 0.45,
    shoulder: 0.5,
    c1x: 1.36,
    c1y: -0.455,
    r1: 0.559,
    r2: 0.559,
    tailX: -0.715,
    arrow: 0.2,
  },
  thin: 'width',
  glsl: `${SEG_DIST}vec4 shape(vec2 uv) {
  if (p_width <= 0.0008) return vec4(0.0);
  float Q = max(p_quad, 0.1);
  vec2 w = uv * Q;
  float hw = p_width * 0.5;
  float grain = clamp(p_grain, 0.0, 1.0);
  float headAmt = clamp(p_head, 0.0, 1.0);
  float sweep = clamp(p_sweep, 0.0, 1.0);
  float halfPi = 1.57079633;
  float tau = 6.28318531;

  vec2 cen1 = vec2(p_c1x, p_c1y);
  vec2 cen2 = vec2(p_c1x - p_r1 - p_r2, p_c1y);
  float r1 = max(p_r1, 0.05);
  float r2 = max(p_r2, 0.05);
  float len1 = r1 * halfPi;
  float len2 = r2 * halfPi;
  vec2 p2 = vec2(cen2.x, cen2.y + r2);
  float tieY = p2.y;
  float tailLen = max(cen2.x - p_tailX, 0.02);
  float lineLen = len1 + len2 + tailLen;

  // First arc turns right from heading -x to heading +y; second arc turns left to heading -x.
  vec2 q1 = w - cen1;
  float a1 = atan(q1.y, q1.x);
  float t1 = mod(-halfPi - a1, tau);
  float d1 = 9.0;
  float s1 = 0.0;
  if (t1 <= halfPi) {
    d1 = abs(length(q1) - r1);
    s1 = t1 * r1;
  } else {
    float da = length(w - vec2(cen1.x, cen1.y - r1));
    float db = length(w - vec2(cen1.x - r1, cen1.y));
    d1 = min(da, db);
    s1 = da < db ? 0.0 : len1;
  }
  vec2 q2 = w - cen2;
  float a2 = atan(q2.y, q2.x);
  float t2 = mod(a2, tau);
  float d2 = 9.0;
  float s2 = len1;
  if (t2 <= halfPi) {
    d2 = abs(length(q2) - r2);
    s2 = len1 + t2 * r2;
  } else {
    float da = length(w - vec2(cen2.x + r2, cen2.y));
    float db = length(w - p2);
    d2 = min(da, db);
    s2 = da < db ? len1 : len1 + len2;
  }
  float tx = clamp((cen2.x - w.x) / tailLen, 0.0, 1.0);
  vec2 tp = vec2(cen2.x - tx * tailLen, tieY);
  float d3 = length(w - tp);
  float s3 = len1 + len2 + tx * tailLen;

  float dG = d1;
  float sG = s1;
  if (d2 < dG) { dG = d2; sG = s2; }
  if (d3 < dG) { dG = d3; sG = s3; }

  float headS = sweep * lineLen;
  float sd = fract(SEED) * 29.0 + 5.0;
  float nEdge = vnoise(w * 6.2 + vec2(sd * 0.23, 2.9));
  float nFine = vnoise(w * 16.0 + vec2(3.3, sd * 0.41));
  float nHole = vnoise(w * 11.0 + vec2(sd * 0.63, 7.1));
  float rough = (nEdge - 0.5) * 2.0 * hw * 0.7 * grain;
  float wander = (vnoise(vec2(sG * 2.4, sd * 0.8)) - 0.5) * 0.10 * grain;
  float dLine = dG - hw - rough - wander;

  float aa = max(0.010, PIXEL * Q * 0.5);
  float soft = smoothstep(0.15, 0.4, EDGE);
  float reveal = EDGE < 0.2 ? step(sG, headS) : 1.0 - smoothstep(headS - aa, headS + aa, sG);

  float dAmt = clamp(p_dash, 0.0, 1.0);
  float period = 0.155 / pow(max(dAmt, 0.001), 1.25);
  float duty = 1.0 - 0.42 * dAmt;
  float dph = fract(sG / period);
  float dashMask = EDGE < 0.2 ? step(dph, duty) : 1.0 - smoothstep(duty - 0.04, duty + 0.04, dph);
  if (dAmt < 0.02) dashMask = 1.0;

  float detail = clamp(p_width / (2.0 * Q), 0.004, 0.5);
  float aLine = fillw(dLine, detail) * dashMask;
  float hole = step(0.95 - 0.10 * grain, nHole) * clamp(p_width / 0.11, 0.0, 1.0);
  aLine *= 1.0 - hole * 0.85;

  float shR = hw * (1.6 + 2.0 * grain);
  float sh = halo(max(dLine, 0.0), shR) * clamp(p_shoulder, 0.0, 1.0) * soft * 0.5 * dashMask * (0.55 + 0.7 * nFine);

  float deep = clamp(-dLine / max(hw * 0.7, 1e-4), 0.0, 1.0);
  float bodyMix = smoothstep(0.0, 0.85, deep) * (0.35 + 0.65 * nFine);
  vec3 col = mix(c1, c0, bodyMix);
  float fresh = exp(-max(headS - sG, 0.0) * 3.6) * smoothstep(0.0, 0.04, sweep);
  col = mix(col, c2, fresh * (0.18 + 0.62 * headAmt));

  float a = max(aLine, sh) * reveal;
  vec3 outCol = col;

  float arrowOn = EDGE < 0.2 ? step(0.965, sweep) : smoothstep(0.93, 0.99, sweep);
  vec2 tip = vec2(p_tailX, tieY);
  vec2 wa = tip + vec2(p_arrow, p_arrow * 0.5);
  vec2 wb = tip + vec2(p_arrow, -p_arrow * 0.5);
  vec3 e1 = pbSegDist(tip, wa, w);
  vec3 e2 = pbSegDist(tip, wb, w);
  float dArr = min(e1.x, e2.x);
  float dArrLine = dArr - hw * 1.02 - (nEdge - 0.5) * 2.0 * hw * 0.4 * grain;
  float aArrow = fillw(dArrLine, detail) * arrowOn;
  vec3 arrowCol = mix(c2, c0, 0.28);
  outCol = mix(outCol, arrowCol, clamp(aArrow, 0.0, 1.0));
  a = max(a, aArrow);
  float arrHalo = soft * halo(max(dArrLine, 0.0), hw * 2.4) * arrowOn * (0.25 + 0.42 * headAmt);
  a = max(a, arrHalo);

  vec2 H;
  if (headS <= len1) {
    float ph = -halfPi - headS / r1;
    H = cen1 + r1 * vec2(cos(ph), sin(ph));
  } else if (headS <= len1 + len2) {
    float ph = (headS - len1) / r2;
    H = cen2 + r2 * vec2(cos(ph), sin(ph));
  } else {
    H = vec2(cen2.x - (headS - len1 - len2), tieY);
  }
  float dh = length(w - H);
  float headR = hw * (1.35 + 1.05 * headAmt);
  float tipFill = fillw(dh - headR, detail * 2.2) * headAmt;
  float tipHalo = soft * halo(dh, headR * (2.8 + 1.6 * headAmt)) * headAmt * 0.7;
  vec3 tipCol = mix(c2, c0, 0.16);
  outCol = mix(outCol, tipCol, clamp(tipFill, 0.0, 1.0));
  a = max(a, tipFill);
  a = max(a, tipHalo);
  return vec4(outCol, clamp(a, 0.0, 1.0));
}`,
});
