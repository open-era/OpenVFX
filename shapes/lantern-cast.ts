import { defineShape } from '../core/define.ts';

/** The warm pool of lantern light on the floor, its rim breathing with the flame. */
export const lanternPool = defineShape({
  name: 'lantern-pool',
  about: 'A warm round pool of lantern light on the floor with a gently breathing rim.',
  params: { flick: 1, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = 0.85 * p_flick;
  float d = r - rad;
  float a = max(fill(d), EDGE * 0.42 * p_bloom * halo(max(d, 0.0), 0.12));
  vec3 col = mix(c1, c0, smoothstep(0.58, 0.66, r));
  col = mix(col, c2, smoothstep(0.75, 0.81, r));
  return vec4(col, a);
}`,
});

/** Three forked branch shadows rooted around a ring, their leaf clumps swaying over the light. */
export const branchCast = defineShape({
  name: 'branch-cast',
  about: 'Three forked branch silhouettes rooted around a ring, their leaf clumps swaying over the light.',
  params: { base: 0, swing: 0, bend: 0, gust: 0, rustle: 0, phase: 0, dark: 0.18, shade: 0.88 },
  glsl: `float limb(vec2 q, vec2 a, vec2 b, float w0, float w1) {
  vec2 v = b - a;
  float t = clamp(dot(q - a, v) / dot(v, v), 0.0, 1.0);
  return length(q - a - v * t) - mix(w0, w1, t);
}
float clump(vec2 p, vec2 c, float r, float s, float salt) {
  vec2 d = p - c;
  float n = vnoise(p * 11.0 + vec2(s * 7.0 + salt, p_rustle * 3.0)) * 0.5 + vnoise(p * 23.0 + s * 3.0) * 0.5;
  return length(d) - r * (0.52 + 0.78 * n);
}
vec2 bough(vec2 uv, float ang, float salt) {
  vec2 dir = vec2(cos(ang), sin(ang));
  vec2 perp = vec2(-dir.y, dir.x);
  vec2 rel = uv - dir * 0.84;
  vec2 local = vec2(dot(rel, perp), dot(rel, -dir));
  vec2 p = rot2(p_swing) * local;
  float h = clamp(p.y / 1.4, 0.0, 1.0);
  p.x += p_bend * h * h * 0.22 + p_gust * 0.10 * sin(p_phase + salt + h * 3.6) * h;
  float d = limb(p, vec2(0.0, 0.0), vec2(0.01, 0.3), 0.09, 0.062);
  d = min(d, limb(p, vec2(0.01, 0.3), vec2(-0.26, 0.62), 0.06, 0.034));
  d = min(d, limb(p, vec2(-0.26, 0.62), vec2(-0.40, 0.98), 0.034, 0.015));
  d = min(d, limb(p, vec2(-0.26, 0.62), vec2(-0.10, 0.92), 0.03, 0.013));
  d = min(d, limb(p, vec2(0.01, 0.3), vec2(0.30, 0.60), 0.056, 0.032));
  d = min(d, limb(p, vec2(0.30, 0.60), vec2(0.44, 0.96), 0.032, 0.014));
  d = min(d, limb(p, vec2(0.30, 0.60), vec2(0.16, 0.94), 0.028, 0.013));
  d = min(d, limb(p, vec2(0.0, 0.42), vec2(-0.16, 0.88), 0.034, 0.018));
  d = min(d, limb(p, vec2(-0.16, 0.88), vec2(-0.34, 1.32), 0.019, 0.009));
  d = min(d, limb(p, vec2(0.03, 0.42), vec2(0.18, 0.88), 0.034, 0.018));
  d = min(d, limb(p, vec2(0.18, 0.88), vec2(0.34, 1.28), 0.019, 0.009));
  float wood = d;
  float jig = p_rustle * 0.04;
  float ld = clump(p, vec2(-0.38 + jig * sin(p_phase + 1.0 + salt), 0.22), 0.125, 1.0, salt);
  ld = min(ld, clump(p, vec2(0.36 - jig * sin(p_phase + 2.0 + salt), 0.20), 0.115, 2.0, salt));
  ld = min(ld, clump(p, vec2(-0.14 + jig * sin(p_phase + 3.0 + salt), 0.32), 0.09, 3.0, salt));
  ld = min(ld, clump(p, vec2(-0.36 + jig * sin(p_phase + 5.0 + salt), 1.26), 0.125, 5.0, salt));
  ld = min(ld, clump(p, vec2(0.34 - jig * sin(p_phase + 6.0 + salt), 1.22), 0.115, 6.0, salt));
  ld = min(ld, clump(p, vec2(0.02 - jig * sin(p_phase + 7.0 + salt), 1.08), 0.10, 7.0, salt));
  return vec2(wood, ld);
}
vec4 shape(vec2 uv) {
  vec2 a = bough(uv, p_base, 0.0);
  vec2 b = bough(uv, p_base + 2.0943951, 2.1);
  vec2 c = bough(uv, p_base + 4.1887902, 4.3);
  float wood = min(a.x, min(b.x, c.x));
  float leaf = min(a.y, min(b.y, c.y));
  float body = min(wood, leaf);
  float leafMask = step(leaf, wood);
  vec3 base = mix(mix(c1, c0, 0.34), mix(c0, c2, 0.42), leafMask);
  vec3 shade = base * p_dark;
  return vec4(inked(shade, body), fillw(body, 0.5) * p_shade);
}`,
});

/** The wicker lantern's woven lattice shadow on the floor, sliding and turning as the lamp swings. */
export const wickerCast = defineShape({
  name: 'wicker-cast',
  about: 'A round woven lattice shadow of a wicker basket with a hoop rim, sliding as the lamp swings.',
  params: { ox: 0, oy: 0, turn: 0, weave: 4.8, thick: 0.42, rim: 0.84, dark: 0.16, phase: 0, shade: 0.92 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(-p_turn) * (uv - vec2(p_ox, p_oy));
  float r = length(q);
  float u1 = (q.x + q.y + 0.035 * sin(q.y * 7.0 + p_phase)) * p_weave;
  float u2 = (q.x - q.y + 0.035 * sin(q.x * 7.0 + p_phase)) * p_weave;
  float f1 = abs(fract(u1) - 0.5);
  float f2 = abs(fract(u2) - 0.5);
  float b1 = smoothstep(0.5 - p_thick, 0.5 - 0.62 * p_thick, f1);
  float b2 = smoothstep(0.5 - p_thick, 0.5 - 0.62 * p_thick, f2);
  float n1 = floor(u1 + 0.5);
  float n2 = floor(u2 + 0.5);
  float parity = mod(n1 + n2, 2.0);
  float a1 = b1 * mix(1.0, 1.0 - b2 * 0.62, parity);
  float a2 = b2 * mix(1.0, 1.0 - b1 * 0.62, 1.0 - parity);
  float weave = max(a1, a2);
  float edge = max(fill(r - p_rim), EDGE * 0.34 * halo(max(r - p_rim, 0.0), 0.17));
  float ring = stroke(r - (p_rim + 0.04), 0.05);
  float alpha = max(weave * edge, ring * 0.92);
  vec3 shade = mix(c1, c0, weave) * p_dark;
  shade = mix(shade, c2 * 0.26, ring);
  return vec4(inked(shade, r - p_rim), alpha * p_shade);
}`,
});

/** The bright heart of the lantern, a soft tongue of fire glimpsed through the wicker. */
export const lanternFlame = defineShape({
  name: 'lantern-flame',
  about: 'A bright soft heart with a flickering rim, for the light inside a lantern.',
  params: { flick: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / vec2(0.62, 0.82 * p_flick);
  float r = length(q);
  float d = r - 0.8 + 0.07 * (vnoise(uv * 5.0 + vec2(p_phase, U * 2.0)) - 0.5);
  float a = max(fillw(d, 0.7), EDGE * 0.22 * halo(max(d, 0.0), 0.34));
  float hot = (1.0 - smoothstep(0.06, 0.9, r));
  vec3 col = mix(c1, c0, hot);
  col = mix(col, c2, hot * hot * 0.85);
  return vec4(col, a);
}`,
});
