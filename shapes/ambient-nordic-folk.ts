// Shapes for a midsummer pole dance, seen from the side: the birch pole with its flower wreath, and the ring of dancers
// with the meadow grass they dance on. Each shape draws two parts of the scene, chosen by `part`, so each part is a
// layer of its own that a game can recolour, resize or switch off.
import { defineShape } from '../core/define.ts';

/**
 * A birch pole standing on y = 0 (`part` 0: white trunk c0 with dark bark marks c1) and the wreath of leaves and
 * flowers round its top (`part` 1: leaves c0, flowers c1 and c2 in turn). The quad is `hw` wide either side and `hh`
 * high either side of a centre `cy` above the ground, and the pole is `h` tall.
 */
export const birchPole = defineShape({
  name: 'birch-pole',
  about: 'A birch pole with bark marks, and the wreath of leaves and flowers round its top, seen from the side.',
  params: { part: 0, hw: 0.75, hh: 2, cy: 1.5, h: 3, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = vec2(uv.x * p_hw, uv.y * p_hh + p_cy);
  if (p_part < 0.5) {
    float hwid = 0.075 - 0.018 * clamp(w.y / p_h, 0.0, 1.0);
    float dT = max(abs(w.x) - hwid, max(-w.y, w.y - p_h)) / p_hw;
    float cell = floor(w.y * 7.0);
    float r1 = hash21(vec2(cell, 3.0 + floor(PLAY * 17.0)));
    float r2 = hash21(vec2(cell, 9.0 + floor(PLAY * 17.0)));
    float dM = max(abs(fract(w.y * 7.0) - 0.5) / 7.0 - 0.014, abs(w.x + (r2 - 0.5) * 0.05) - 0.035 * (0.5 + r1));
    float mark = fillw(mix(1.0, dM, step(0.5, r1)) / p_hw, 0.04);
    vec3 col = mix(c0, c1, mark * step(dT, 0.0));
    col = inked(col, dT * 2.0);
    float body = fillw(dT, hwid / p_hw);
    return vec4(col, max(body, EDGE * 0.25 * p_bloom * halo(max(dT, 0.0), 0.12)));
  }
  vec2 q = w - vec2(0.0, p_h + 0.04);
  float ang = atan(q.y, q.x);
  float r = length(q / vec2(0.4, 0.2));
  float dRing = (abs(r - 1.0) - 0.3 + 0.11 * sin(ang * 9.0)) * 0.12;
  float cellA = floor(ang / 6.2831853 * 7.0 + 0.5);
  float fa = cellA / 7.0 * 6.2831853;
  float dFlower = length(q - vec2(0.4 * cos(fa), 0.2 * sin(fa))) - 0.065;
  float aLeaf = fillw(dRing / p_hw, 0.06);
  float aFlower = fillw(dFlower / p_hw, 0.05);
  vec3 flower = mix(c1, c2, step(0.5, mod(cellA + 7.0, 2.0)));
  vec3 col = mix(c0, flower, step(aLeaf, aFlower) * step(0.01, aFlower));
  col = inked(col, min(dRing, dFlower) * 3.0 / p_hw * 0.35);
  float bloom = EDGE * 0.3 * p_bloom * halo(max(dRing, 0.0), 0.08);
  return vec4(col, max(max(aLeaf, aFlower), bloom));
}`,
});

/**
 * A ring of `n` dancers (up to 8) round a pole at x = 0, seen from the side, turning one way `turns` whole times in
 * the layer's period and hopping `hops` times: dancer i stands at angle 2 pi (i / n + turns U) on a circle of radius
 * `rho`, the near ones larger and lower. Dress i is c0, c1 or c2 in turn, and `size` scales the dancers. `part` 1
 * draws the meadow grass strip under them (c0 grass, c1 its deep shade) instead. The quad is `qx` wide either side
 * and `qy` high either side of a centre `cy` above the ground.
 */
export const folkDancers = defineShape({
  name: 'folk-dancers',
  about: 'A ring of folk dancers circling a pole, seen from the side, each in one of three colours; or the strip of meadow grass they dance on.',
  params: { part: 0, n: 6, turns: 2, hops: 12, rho: 1.4, size: 1, phase: 0, qx: 2, qy: 0.8, cy: 0.2, bloom: 1 },
  glsl: `float dnEll(vec2 p, vec2 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}
float dnSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  vec2 w = vec2(uv.x * p_qx, uv.y * p_qy + p_cy);
  if (p_part > 0.5) {
    float gx = w.x * 8.0;
    float h = 0.06 + 0.07 * hash21(vec2(floor(gx), 5.0));
    float top = -0.12 + h * (1.0 - abs(2.0 * fract(gx) - 1.0));
    float d = max(max(w.y - top, -0.4 - w.y), abs(w.x) - (p_qx - 0.08)) / p_qx;
    vec3 col = mix(c0, c1, (1.0 - smoothstep(-0.4, -0.12, w.y)));
    return vec4(inked(col, d * 3.0), fillw(d, 0.14 / p_qx));
  }
  vec3 backCol = c0;
  float backAcc = 0.0;
  vec3 frontCol = c0;
  float frontAcc = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, p_n);
    float ang = 6.2831853 * (fi / max(p_n, 1.0) + p_turns * U) + p_phase;
    float z = sin(ang);
    float sc = (1.0 + 0.18 * z) * p_size;
    vec2 base = vec2(p_rho * cos(ang), -0.08 * p_rho * z);
    float hop = 0.07 * abs(sin(6.2831853 * (U * p_hops + fi * 0.37))) * step(0.5, p_hops);
    vec2 f = (w - base - vec2(0.0, hop)) / sc;
    float dSkirt = dnEll(f - vec2(0.0, 0.16), vec2(0.13, 0.17));
    float dTorso = dnEll(f - vec2(0.0, 0.30), vec2(0.088, 0.115));
    float dHead = length(f - vec2(0.0, 0.455)) - 0.082;
    float d = dnSmin(dnSmin(dSkirt, dTorso, 0.025), dHead, 0.015) * sc;
    float k = mod(fi, 3.0);
    vec3 dress = mix(mix(c0, c1, step(0.5, k)), c2, step(1.5, k));
    float cov = fillw(d / p_qx, 0.1 * sc / p_qx) * on;
    vec3 shaded = inked(dress, d * 1.75);
    float isFront = step(0.0, z);
    float cBack = cov * (1.0 - isFront);
    float cFront = cov * isFront;
    backCol = mix(backCol, shaded, cBack);
    backAcc = backAcc + cBack * (1.0 - backAcc);
    frontCol = mix(frontCol, shaded, cFront);
    frontAcc = frontAcc + cFront * (1.0 - frontAcc);
  }
  vec3 col = mix(backCol, frontCol, frontAcc);
  float acc = frontAcc + backAcc * (1.0 - frontAcc);
  return vec4(col, acc);
}`,
});
