// A painted wreath of two-tone leaves around a base ring that opens from a tight bud to a spread circle.
import { defineShape } from '../core/define.ts';

/**
 * Leaves around a ring at base radius `baseR`, each with a two-tone painted face, a lighter glint band and a midrib.
 * `open` 0 folds the blades tight and short against the ring, 1 spreads them outward; `phase` shifts the leaves by a
 * share of one leaf spacing (0.5 interleaves a second, larger ring); `seed` varies leaf size and angle per play.
 */
export const paintedLeafRing = defineShape({
  name: 'painted-leaf-ring',
  about: 'A painted wreath of two-tone leaves around a base ring that unfolds from a tight bud into an open circle.',
  params: { count: 12, baseR: 0.32, length: 0.5, breadth: 0.15, curl: 0.24, open: 1, phase: 0, seed: 0 },
  glsl: `vec4 leafAt(vec2 P, float k, float N) {
  float ps = floor(PLAY * 97.0) + p_seed;
  float h1 = hash21(vec2(k * 1.71 + p_phase * 5.13 + ps, 0.37 + p_phase * 2.1));
  float h2 = hash21(vec2(k * 2.93 + p_phase * 3.71 + ps, 7.13));
  float h3 = hash21(vec2(k * 4.19 + p_phase * 9.03 + ps, 3.29));
  float ang = 6.2831853 * (k + 0.5 + p_phase) / N;
  vec2 rad = vec2(cos(ang), sin(ang));
  float tilt = (1.0 - p_open) * 1.38 + (h1 - 0.5) * 0.26 * p_open;
  vec2 dir = vec2(cos(ang + tilt), sin(ang + tilt));
  vec2 nrm = vec2(-dir.y, dir.x);
  float rb = p_baseR * (0.58 + 0.42 * p_open) * (0.94 + 0.12 * h2);
  float len = p_length * (0.16 + 0.84 * p_open) * (0.82 + 0.36 * h2);
  float wid = p_breadth * (0.48 + 0.52 * p_open) * (0.82 + 0.36 * h3);
  float bend = p_curl * len * (0.35 + 0.65 * p_open) * (0.72 + 0.56 * h3);
  vec2 d = P - rad * rb;
  float ly = dot(d, dir);
  float lx = dot(d, nrm);
  float tc = clamp(ly / max(len, 1e-4), 0.0, 1.0);
  float prof = 4.0 * tc * (1.0 - tc) * (0.78 + 0.42 * tc);
  float halfw = wid * prof;
  float xc = bend * tc * tc;
  float dx = lx - xc;
  float sd = max(abs(dx) - halfw, max(-ly, ly - len));
  float flip = mod(k, 2.0) < 0.5 ? 1.0 : -1.0;
  vec3 col = mix(c0, c1, smoothstep(-0.014, 0.014, dx * flip));
  float glint = 1.0 - smoothstep(0.0, max(halfw * 0.45, 1e-4), abs(dx * flip - halfw * 0.55));
  col = mix(col, c2, glint * 0.22);
  // Midrib and two pairs of painted side veins.
  float rib = stroke(dx, max(0.020, wid * 0.115));
  col = mix(col, c2, rib * 0.92);
  float v1 = tc - 0.3;
  float v2 = tc - 0.56;
  float s1 = abs(abs(dx) - 1.25 * len * v1) * 0.62;
  float s2 = abs(abs(dx) - 1.25 * len * v2) * 0.62;
  float ve1 = max(s1, max(-v1, v1 - 0.21) * len);
  float ve2 = max(s2, max(-v2, v2 - 0.18) * len);
  float vein = stroke(min(ve1, ve2), max(0.008, wid * 0.045));
  col = mix(col, c2, vein * 0.8);
  return vec4(col, sd);
}

vec4 shape(vec2 uv) {
  float N = max(floor(p_count + 0.5), 1.0);
  float ang = atan(uv.y, uv.x + 1e-6);
  float k0 = floor(ang / 6.2831853 * N);
  vec4 best = leafAt(uv, k0 - 1.0, N);
  vec4 b = leafAt(uv, k0, N);
  if (b.a < best.a) best = b;
  vec4 c = leafAt(uv, k0 + 1.0, N);
  if (c.a < best.a) best = c;
  return vec4(inked(best.rgb, best.a), fillw(best.a, 0.32));
}`,
});
