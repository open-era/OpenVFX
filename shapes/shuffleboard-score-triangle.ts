// Shapes for light.shuffleboard-score-triangle: a triangular shuffleboard scoring area laid on the
// table, with three nested point zones, glowing boundary lines and a corner lamp that lights on score.
import { defineShape } from '../core/define.ts';

export const scoreTriangle = defineShape({
  name: 'shuffleboard-score-triangle',
  about: 'A nested equilateral scoring triangle with an ignition sweep from the centre, bright boundary lines and three corner lamps.',
  params: { outer: 0.40, width: 0.045, front: 1.5, zoneGlow: 1, chase: 0, lamp: 0.07 },
  thin: 'width',
  glsl: `float sdTri(vec2 p, float r) {
  float d0 = -p.y - r;
  float d1 = dot(p, vec2(0.8660254, 0.5)) - r;
  float d2 = dot(p, vec2(-0.8660254, 0.5)) - r;
  return max(max(d0, d1), d2);
}
vec4 over(vec4 dst, vec3 col, float cov) {
  float a = cov + dst.a * (1.0 - cov);
  vec3 rgb = (col * cov + dst.rgb * dst.a * (1.0 - cov)) / max(a, 1e-4);
  return vec4(rgb, a);
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float R = clamp(p_outer, 0.2, 0.85);
  float dO = sdTri(p, R);
  float dM = sdTri(p, R * 0.66);
  float dI = sdTri(p, R * 0.34);

  float r = length(p);
  float front = p_front;
  float lit = 1.0 - smoothstep(max(front - 0.20, -0.20), front + 0.02, r);
  float fg = clamp(p_zoneGlow, 0.0, 1.0);
  float isFlat = step(EDGE, 0.2);

  float zO = fill(max(dO, -dM));
  float zM = fill(max(dM, -dI));
  float zI = fill(dI);

  vec3 cO = mix(c1, c0, 0.15 + 0.35 * lit);
  vec3 cM = mix(c1, mix(c0, c2, 0.35), 0.25 + 0.45 * lit);
  vec3 cI = mix(c1, c2, 0.30 + 0.60 * lit);

  float softO = zO * (0.20 + 0.40 * lit * fg);
  float softM = zM * (0.26 + 0.46 * lit * fg);
  float softI = zI * (0.32 + 0.54 * lit * fg);
  float on = step(0.32, lit * fg);
  float flatO = zO * on;
  float flatM = zM * on;
  float flatI = zI * on;
  float aO = mix(softO, flatO, isFlat);
  float aM = mix(softM, flatM, isFlat);
  float aI = mix(softI, flatI, isFlat);

  cO = mix(cO, mix(c1 * 0.58, c0, 0.12 + 0.22 * lit), isFlat);
  cM = mix(cM, mix(c1 * 0.82, c0, 0.30 + 0.45 * lit), isFlat);
  cI = mix(cI, mix(c1, c2, 0.55 + 0.45 * lit), isFlat);

  float wv = clamp(1.0 - abs(r - front) / 0.15, 0.0, 1.0);
  float softWave = wv * wv * (3.0 - 2.0 * wv) * fg * fill(dO) * 0.55;
  float flatWave = fill(abs(r - front) - 0.030) * fg * fill(dO) * step(front, 1.1);
  float waveA = mix(softWave, flatWave, isFlat);
  vec3 waveCol = mix(c2, c0, 0.65);

  float a = aO + aM + aI + waveA;
  vec3 rgb = (cO * aO + cM * aM + cI * aI + waveCol * waveA) / max(a, 1e-4);
  vec4 acc = vec4(rgb, a);

  float lw = clamp(p_width, 0.01, 0.12);
  float lineO = stroke(dO, lw);
  float lineM = stroke(dM, lw * 0.72);
  float lineI = stroke(dI, lw * 0.72);
  float ang = atan(p.x, p.y) / 6.2831853 + 0.5;
  float sw = 0.5 + 0.5 * cos(6.2831853 * (3.0 * ang - p_chase));
  sw = sw * sw;
  vec3 colLineO = mix(c0, c2, clamp(0.20 + 0.62 * sw * (0.35 + 0.65 * lit), 0.0, 1.0));
  vec3 colLineM = mix(c1, mix(c0, c2, 0.40), 0.25 + 0.50 * lit);
  vec3 colLineI = mix(c1, c2, 0.40 + 0.50 * lit);
  acc = over(acc, colLineI, lineI);
  acc = over(acc, colLineM, lineM);
  acc = over(acc, colLineO, lineO);

  float lr = clamp(p_lamp, 0.04, 0.16);
  float lampLit = 1.0 - smoothstep(0.75, 1.0, front);
  float dA = length(p - vec2(0.0, 2.0 * R)) - lr;
  float dB = length(p - vec2(-1.7320508 * R, -R)) - lr;
  float dC = length(p - vec2(1.7320508 * R, -R)) - lr;

  float phA = fract(p_chase + 0.0 + PLAY * 0.17);
  float phB = fract(p_chase + 0.3333 + PLAY * 0.17);
  float phC = fract(p_chase + 0.6667 + PLAY * 0.17);
  float bA = 0.5 + 0.5 * sin(6.2831853 * phA);
  float bB = 0.5 + 0.5 * sin(6.2831853 * phB);
  float bC = 0.5 + 0.5 * sin(6.2831853 * phC);

  float gA = clamp((0.30 + 0.70 * bA) * (0.45 + 0.55 * lampLit), 0.0, 1.0);
  float gB = clamp((0.30 + 0.70 * bB) * (0.45 + 0.55 * lampLit), 0.0, 1.0);
  float gC = clamp((0.30 + 0.70 * bC) * (0.45 + 0.55 * lampLit), 0.0, 1.0);

  float hA = EDGE * 0.8 * halo(max(dA, 0.0), lr * 2.4) * gA;
  float hB = EDGE * 0.8 * halo(max(dB, 0.0), lr * 2.4) * gB;
  float hC = EDGE * 0.8 * halo(max(dC, 0.0), lr * 2.4) * gC;
  float cA = fillw(dA, 0.08);
  float cB = fillw(dB, 0.08);
  float cC = fillw(dC, 0.08);

  vec3 lampBase = mix(c2, c0, 0.42);
  acc = over(acc, mix(c1, lampBase, gA), cA + hA * (1.0 - cA));
  acc = over(acc, mix(c1, lampBase, gB), cB + hB * (1.0 - cB));
  acc = over(acc, mix(c1, lampBase, gC), cC + hC * (1.0 - cC));

  return vec4(acc.rgb, clamp(acc.a, 0.0, 1.0));
}`,
});
