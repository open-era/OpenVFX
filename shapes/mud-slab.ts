import { defineShape } from '../core/define.ts';

// One cohesive slab of wet mud drawn in the layer's own (isotropic) uv units. It tips as a rigid body
// about `turn`; on landing a jagged seam opens and the two halves shift, hop and tilt apart as `gap`,
// `sx`, `sy`, `ra` and `rb` move, then `erode` crumbles both away.
export const mudSlab = defineShape({
  name: 'mud-slab',
  about: 'A thick slab of wet mud with a ragged crumbly edge and a chipped bevel; it tips, then splits along a jagged break into two halves.',
  params: { len: 0.8, wid: 0.27, bev: 0.1, rough: 0.6, wet: 0.5, turn: 0, cx: 0, cy: 0, gap: 0, sx: 0, sy: 0, ra: 0, rb: 0, erode: 0 },
  glsl: `vec2 rot(vec2 v, float a) {
  float c = cos(a), s = sin(a);
  return vec2(v.x * c - v.y * s, v.x * s + v.y * c);
}

float seamAt(float x) {
  float s = PLAY * 19.0;
  float wave = vnoise(vec2(x * 10.0 + s, 2.4)) - 0.5;
  float zig = abs(fract(x * 7.0 + s * 0.37) - 0.5) * 2.0 - 0.5;
  return p_rough * (p_len * 0.16 * wave + p_len * 0.075 * zig);
}

float slabSdf(vec2 p) {
  vec2 h = vec2(p_wid * 0.5 + p_bev * 0.5, p_len * 0.5 + p_bev * 0.5);
  vec2 c = vec2(p_bev * 0.5, p_bev * 0.5);
  float r = min(h.x, h.y) * 0.2;
  vec2 d = abs(p - c) - h + vec2(r);
  float box = length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
  float lumps = vnoise(p * vec2(22.0, 18.0) + PLAY * 31.0) - 0.5;
  float crumb = vnoise(p * vec2(56.0, 44.0) + PLAY * 11.0) - 0.5;
  return box + p_rough * (0.04 * lumps + 0.018 * crumb);
}

vec3 mudColor(vec2 p, float cut) {
  float s = PLAY * 13.0;
  float n1 = vnoise(p * vec2(15.0, 11.0) + s);
  float n2 = vnoise(p * vec2(38.0, 30.0) + s * 1.7);
  float n3 = vnoise(p * vec2(92.0, 74.0) + s * 0.6);
  float grad = clamp((p.y + p_len * 0.5) / max(p_len, 0.01), 0.0, 1.0);
  vec3 body = mix(c1, c0, clamp(0.24 + 0.46 * grad + 0.5 * (n1 - 0.5), 0.0, 1.0));
  body = mix(body, c1, 0.42 * smoothstep(0.5, 0.86, n2));
  float lumps = vnoise(vec2(p.x * 11.0, p.y * 8.0) + s * 0.7);
  body *= 0.86 + 0.28 * lumps;
  float sheen = smoothstep(0.54, 0.94, vnoise(p * vec2(18.0, 14.0) + s * 2.3));
  body = mix(body, c2, p_wet * (0.24 * sheen + 0.26 * smoothstep(0.76, 0.97, n3)));
  float gloss = smoothstep(0.62, 0.92, vnoise(vec2(p.x * 24.0, p.y * 13.0) + s * 1.9));
  body = mix(body, c2, p_wet * 0.28 * gloss);
  float crak = abs(vnoise(p * vec2(13.0, 17.0) + s * 2.2) - 0.5);
  float worn = smoothstep(0.36, 0.7, vnoise(p * vec2(8.0, 9.0) + s * 3.1));
  body *= 1.0 - 0.22 * (1.0 - smoothstep(0.0, 0.018, crak)) * worn;
  vec2 pc = p * vec2(46.0, 40.0);
  vec2 cell = floor(pc);
  vec2 pf = fract(pc) - 0.5 + (vec2(hash21(cell), hash21(cell + 3.7)) - 0.5) * 0.45;
  float pebble = (1.0 - smoothstep(0.14, 0.4, length(pf))) * step(0.68, hash21(cell + 9.1));
  body = mix(body, mix(c0, c2, 0.6), pebble * 0.55);
  body *= 1.0 - 0.22 * pebble * step(0.55, n3);
  float topF = smoothstep(-0.022, 0.022, p.y - p_len * 0.5 + 0.02 * p_rough * (n2 - 0.5));
  float sideF = smoothstep(-0.022, 0.022, p.x - p_wid * 0.5 + 0.02 * p_rough * (n1 - 0.5));
  vec3 topCol = mix(c0, c2, 0.5 + 0.3 * n2);
  vec3 sideCol = mix(c1, c0, 0.12 + 0.18 * n1) * 0.82;
  vec3 bevel = mix(sideCol, topCol, topF);
  body = mix(body, bevel, max(topF, sideF) * 0.94);
  body *= 0.94 + 0.12 * n3;
  body = mix(body, mix(c1, c0, 0.2) * 0.7, cut * 0.7);
  body = mix(body, c2, cut * 0.22 * p_wet * (0.4 + 0.6 * n3));
  return body;
}

vec4 shape(vec2 uv) {
  vec2 lp = rot(uv - vec2(p_cx, p_cy), p_turn);
  vec2 cA = vec2(p_bev * 0.4, -p_len * 0.25);
  vec2 cB = vec2(p_bev * 0.4, p_len * 0.25);
  vec2 sA = vec2(0.0, -0.32 * p_gap);
  vec2 sB = vec2(p_sx, 0.68 * p_gap + p_sy);
  vec2 pA = cA + rot(lp - cA - sA, -p_ra);
  vec2 pB = cB + rot(lp - cB - sB, -p_rb);
  float dFull = slabSdf(lp);
  float dFA = slabSdf(pA);
  float dFB = slabSdf(pB);
  float regA = pA.y - seamAt(pA.x);
  float regB = seamAt(pB.x) - pB.y;
  float dA = max(dFA, regA);
  float dB = max(dFB, regB);
  float ero = p_erode * (0.58 + 0.22 * vnoise(lp * vec2(18.0, 14.0) + PLAY * 7.0));
  dA += ero;
  dB += ero;
  float dClosed = dFull + ero;
  float open = smoothstep(0.0, 0.006, p_gap);
  float cutA = 1.0 - smoothstep(0.0, 0.055, -regA);
  float cutB = 1.0 - smoothstep(0.0, 0.055, -regB);
  vec3 colA = mudColor(pA, cutA * open);
  vec3 colB = mudColor(pB, cutB * open);
  float covA = fillw(dA, 0.24);
  float covB = fillw(dB, 0.24);
  float covOpen = max(covA, covB);
  float cov = mix(fillw(dClosed, 0.24), covOpen, open);
  vec3 col = (colA * (1.0 - open) + (colA * covA + colB * covB) / max(covA + covB, 1e-4) * open);
  float dInk = mix(dClosed, min(dA, dB), open);
  col = inked(col, dInk * 1.7);
  return vec4(col, cov);
}`,
});
