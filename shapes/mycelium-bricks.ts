import { defineShape } from '../core/index.ts';

// Running-bond clay paving seen from above: the flat projection of the solid brick relief, used by flat hosts.
export const brickFloor = defineShape({
  name: 'brick-floor',
  about: 'A running-bond patch of clay bricks with recessed mortar joints, chipped joints and worn faces.',
  params: { courses: 4, cols: 5, gap: 0.024, grain: 0.62, salt: 1, wear: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  vec2 w = q * SIZE;
  float ch = 2.0 / max(p_courses, 1.0);
  float bw = 2.0 / max(p_cols, 1.0);
  float jxw = p_gap / max(SIZE.x, 1e-3);
  float jyw = p_gap / max(SIZE.y, 1e-3);
  float v = (q.y + 1.0) / ch;
  float row = floor(v);
  float fy = fract(v);
  float off = 0.5 * mod(row, 2.0);
  float u = (q.x + 1.0) / bw + off;
  float col = floor(u);
  float fx = fract(u);
  float jx = min(fx, 1.0 - fx) * bw;
  float jy = min(fy, 1.0 - fy) * ch;
  vec2 key = vec2(p_salt, 3.7 + p_salt * 0.31);
  float grit = vnoise(w * 21.0 + key);
  float clump = vnoise(w * 5.2 - key);
  float chip = (grit - 0.5) + 1.35 * (clump - 0.5);
  // Signed distance to the mortar edge: positive on the brick face, negative in the joint.
  float jd = min(jx - jxw, jy - jyw) + p_grain * 0.02 * chip;
  float face = fillw(-jd, 0.16);
  float frame = max(abs(q.x) - 0.992, abs(q.y) - 0.992);
  float mask = fillw(frame, 0.12);
  float clay = hash21(vec2(col, row) + key);
  vec3 base = mix(c1, c0, 0.22 + 0.56 * clay);
  base = mix(base, c2, 0.24 * clamp(grit * 0.55 + clump * 0.6 - 0.4, 0.0, 1.0));
  float bevel = smoothstep(0.0, 0.05, jd);
  float side = 0.9 + 0.16 * (0.5 - fx) + 0.12 * (0.5 - fy);
  base *= mix(0.5, 1.12, bevel) * side * (0.86 + 0.24 * clay);
  vec3 mortar = mix(c1 * 0.36, c2 * 0.5, 0.35 + 0.35 * vnoise(w * 29.0 + key));
  mortar *= 0.72 + 0.4 * grit;
  vec3 rgb = mix(mortar, base, face);
  rgb = mix(rgb, c2, 0.3 * face * (1.0 - smoothstep(0.0, 0.024, jd)) * (0.45 + 0.55 * p_wear));
  return vec4(inked(rgb, frame), mask);
}`,
});

// The glowing mycelium itself: branched hyphal cords creeping out from a seed across the paving, a bright
// advancing rim with leafy lobes, a hot seed knot and fine bright knots along the web, pulsing outward.
export const myceliumCreep = defineShape({
  name: 'mycelium-creep',
  about: 'A glowing fungal web of branched hyphae creeping outward from a seed, with a bright advancing rim.',
  params: { front: 0, seed: 1, lobe: 0.8, thick: 0.05, lines: 5, pulse: 1, pw: 1, ph: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  vec2 w = q + 0.13 * vec2(vnoise(q * 2.4 + p_seed), vnoise(q * 2.4 - p_seed + 4.3));
  float r = length(q);
  // Organic spreading front: broad lobes with a ragged fringe.
  float lobes = 0.62 + p_lobe * (0.48 * vnoise(q * 1.9 + p_seed) + 0.26 * vnoise(q * 4.6 - p_seed));
  float fringe = 0.035 * (vnoise(q * 19.0 + p_seed) - 0.5);
  float d = r - p_front * lobes + fringe;
  // Hyphae: bold contour ridges of three warped noise fields, main cords, forks and fine hairs.
  // Art-pixel styles keep only the bold main network (pixel widening would merge the fine layers into a mat).
  float px = PIXEL * min(SIZE.x, SIZE.y);
  float fine = 1.0 - step(0.0001, px);
  float dense = clamp((p_lines - 1.0) / 6.0, 0.0, 1.0);
  float hair = clamp((p_lines - 2.0) / 5.0, 0.0, 1.0);
  vec2 wa = rot2(0.35) * w;
  float r1 = abs(vnoise(wa * 1.55 + vec2(p_seed, 0.0)) - 0.5) - p_thick * 0.6;
  vec2 w2 = rot2(1.25) * w + vec2(2.3, 1.1);
  float r2 = abs(vnoise(w2 * 3.3 + vec2(0.0, p_seed)) - 0.5) - (p_thick * (0.32 + 0.36 * dense) * fine + 0.0008);
  vec2 w3 = rot2(-0.7) * w + vec2(-3.1, 4.2);
  float r3 = abs(vnoise(w3 * 6.6 - vec2(p_seed, 0.0)) - 0.5) - (p_thick * 0.8 * hair * fine + 0.0008);
  float lineD = min(r1 / 2.3, min(r2 / 5.0, r3 / 9.8 + 0.03 * (1.0 - hair)));
  lineD = max(lineD, d);
  // Bright advancing rim and a hot knot at the seed.
  float rimW = 0.016 + 0.26 * p_thick;
  float rimD = abs(d + rimW * 0.7) - rimW * 0.85;
  float nodeR = 0.085 + 0.05 * vnoise(q * 14.0 + p_seed);
  float nodeD = max(r - nodeR, d);
  float coverD = min(lineD, min(rimD, nodeD));
  coverD = max(coverD, d - rimW * 0.35);
  // Patch boundary in world units; the quad is larger than the patch so nothing reaches its edge.
  float frame = max(abs(q.x) - p_pw * 0.993, abs(q.y) - p_ph * 0.993);
  coverD = max(coverD, frame);
  float inside = fillw(frame, 0.05);
  // Keep the main threads about an art pixel wide in pixel styles.
  float a = fillw(coverD - 0.2 * px, 0.07);
  // Soft light bloom around the threads only where the style is soft; flat styles keep hard edges.
  float soft = step(0.2, EDGE);
  float fresh = 1.0 - smoothstep(0.0, 0.2, max(0.0, -d));
  float knot = smoothstep(0.54, 0.76, vnoise(w * 4.4 + p_seed * 3.1));
  a = max(a, inside * soft * EDGE * 0.45 * halo(max(coverD, 0.0), 0.05 + 0.05 * p_thick) * (0.3 + 0.4 * knot + 0.3 * fresh));
  a = max(a, inside * soft * EDGE * 0.16 * halo(max(d, 0.0), 0.16) * fresh * (0.3 + 0.4 * knot));
  // Colours: c0 accent threads, c1 secondary deep mat, c2 core hot rim, knots and seed.
  float edgeBand = 1.0 - smoothstep(0.0, rimW * 1.2, abs(d + rimW * 0.7));
  float nodeBand = 1.0 - smoothstep(0.0, nodeR * 1.2, r);
  float pulse = 0.86 + 0.14 * sin(T * 5.2 * p_pulse - r * 7.0 + p_seed * 2.0);
  vec3 mat = mix(c1, c0, clamp(0.35 + 0.35 * vnoise(w * 5.5 - p_seed) + 0.25 * fresh, 0.0, 1.0));
  vec3 vein = mix(c0, c2, clamp(0.18 + 0.25 * fresh + 0.5 * knot, 0.0, 1.0));
  vec3 rgb = mix(mat, vein, clamp(0.5 + 0.35 * fresh + 0.3 * knot, 0.0, 1.0));
  rgb = mix(rgb, c2, clamp(0.95 * edgeBand + 0.92 * nodeBand, 0.0, 1.0));
  rgb *= (0.86 + 0.2 * pulse) * (0.9 + 0.15 * fresh + 0.2 * edgeBand);
  return vec4(rgb, a);
}`,
});
