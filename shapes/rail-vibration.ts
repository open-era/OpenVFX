import { defineShape } from '../core/define.ts';

// Shapes for the rail vibration: a warm pool on the ground under the hot strip of a metal rail, the hot contact streak
// shivering in place with its cooling tail, bright highlight streaks racing ahead along the rail's foot, and flat
// stand-ins for the two rail meshes on hosts without 3D geometry.

export const railPool = defineShape({
  name: 'rail-pool',
  about: 'A warm pool on the ground around the hot strip of a vibrating metal rail whose hot end chases along the rail, a cooling trail behind it and a shivering ragged edge.',
  params: { half: 2.6, depth: 1.05, rail: 2.2, front: 0, span: 0.7, tail: 1.4, heat: 1, shiver: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * p_half;
  float y = uv.y * p_depth;
  float dx = x - p_front;
  float heat = clamp(p_heat, 0.0, 2.0);
  float sh = p_shiver;
  // Hot zone around the strip (dx = 0 at its centre): a rounded leading edge and a long cooling trail behind it.
  float ahead = 1.0 - smoothstep(p_span * 0.4, p_span * 1.55, dx);
  float behind = exp(-max(-dx, 0.0) / max(p_tail, 0.05));
  float ends = smoothstep(p_rail + 0.22, p_rail - 0.12, abs(x));
  float hot = clamp(ahead * behind * ends * heat, 0.0, 1.5);
  float grow = clamp(hot, 0.0, 1.0);
  // Trembling in place: fast per-spot jitter at fixed positions, never a travelling wave.
  float quiver = (vnoise(vec2(x * 15.0 + PLAY * 19.0, p_phase * 29.0)) - 0.5) * sh;
  float rx = dx > 0.0 ? dx / max(p_span * 1.5, 0.05) : -dx / max(p_tail + p_span * 0.55, 0.05);
  float ry = y / max(p_depth * 0.8, 0.05);
  float rr = length(vec2(rx, ry));
  float R = max(0.16 + 0.84 * grow, 0.001);
  float rn = rr / R;
  float dPool = (rr - R + 0.05 * quiver) * p_depth * 0.8;
  float du = dPool / max(p_depth, 0.05);
  // Inner primary, a secondary body, an accent outer band.
  vec3 poolCol = mix(c0, c1, smoothstep(0.18, 0.32, rn));
  poolCol = mix(poolCol, c2, smoothstep(0.62, 0.8, rn));
  poolCol *= 0.66 + 0.34 * grow;
  float body = fillw(du, 0.6);
  float border = (1.0 - smoothstep(0.72, 0.94, abs(uv.x))) * (1.0 - smoothstep(0.72, 0.94, abs(uv.y)));
  float haloA = step(0.2, EDGE) * 0.5 * halo(max(dPool, 0.0), 0.32) * grow * border;
  vec3 rgb = mix(c1, inked(poolCol, du), body);
  return vec4(rgb, clamp(max(body, haloA), 0.0, 1.0));
}`,
});

export const railStreak = defineShape({
  name: 'rail-streak',
  about: 'The hot contact streak under a vibrating metal strip, white-hot in the middle with a trembling edge and soft bloom.',
  params: { half: 0.85, depth: 0.32, span: 0.66, heat: 1, shiver: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * p_half;
  float y = uv.y * p_depth;
  float sh = p_shiver;
  float heat = clamp(p_heat, 0.0, 2.0);
  float quiver = (vnoise(vec2(x * 15.0 + PLAY * 19.0, p_phase * 29.0)) - 0.5) * sh;
  float quiver2 = (vnoise(vec2(x * 9.0 - PLAY * 11.0, p_phase * 43.0 + 2.0)) - 0.5) * sh;
  float grow = clamp(heat, 0.0, 1.5) / 1.5;
  float yy = y - 0.085 * quiver;
  float wLine = (0.075 + 0.13 * grow) * (1.0 + 0.22 * quiver2);
  float dLine = abs(yy) - wLine;
  dLine = max(dLine, abs(x) - max(p_span, 0.05));
  float du = dLine / max(p_depth, 0.05);
  float t = clamp(abs(yy) / max(wLine, 0.008), 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.18, 0.48, t));
  col = mix(col, c2, smoothstep(0.52, 0.9, t));
  col *= 0.86 + 0.14 * clamp(quiver2 + 0.5, 0.0, 1.0);
  float body = fillw(du, 0.35);
  float border = (1.0 - smoothstep(0.72, 0.94, abs(uv.x))) * (1.0 - smoothstep(0.72, 0.94, abs(uv.y)));
  float haloA = step(0.2, EDGE) * 0.5 * halo(max(dLine, 0.0), 0.22 * (p_depth / 0.32)) * grow * border;
  vec3 rgb = mix(c2, inked(col, du), body);
  return vec4(rgb, clamp(max(body, haloA), 0.0, 1.0));
}`,
});

export const railGlint = defineShape({
  name: 'rail-glint',
  about: 'Bright highlight streaks racing ahead along the foot of a metal rail, shivering in place as they go.',
  params: { half: 2.55, depth: 0.42, rail: 2.2, front: 0, count: 4, rate: 2.4, heat: 1, shiver: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * p_half;
  float y = uv.y * p_depth;
  float sh = p_shiver;
  float heat = clamp(p_heat, 0.0, 2.0);
  float border = (1.0 - smoothstep(0.68, 0.9, abs(uv.x))) * (1.0 - smoothstep(0.68, 0.92, abs(uv.y)));
  vec3 col = vec3(0.0);
  float body = 0.0;
  float haloA = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float on = step(fi, p_count - 0.5);
    float r1 = hash21(vec2(fi + 1.0, PLAY * 7.0));
    float r2 = hash21(vec2(fi + 9.0, PLAY * 13.0));
    float sp = p_rate * (0.72 + 0.56 * r2);
    float s = fract(r1 + p_phase * sp);
    float xi = mix(-p_rail + 0.45, p_rail - 0.45, s);
    // Only ahead of the travelling strip: they fade in as they pass it and out before the rail's far end.
    float gate = smoothstep(p_front + 0.02, p_front + 0.35, xi) * (1.0 - smoothstep(p_rail - 0.55, p_rail - 0.28, xi));
    float g = gate * on * border;
    float j1 = (vnoise(vec2(fi * 3.1 + PLAY * 17.0, p_phase * 41.0)) - 0.5) * sh;
    float j2 = (vnoise(vec2(fi * 5.7, p_phase * 53.0 + 5.0)) - 0.5) * sh;
    float yi = 0.05 + (r1 - 0.5) * 0.14 + j1 * 0.045;
    float lg = (0.34 + 0.22 * r2) * (0.85 + 0.22 * heat) * (1.0 + 0.2 * j2);
    float wg = 0.07 + 0.055 * clamp(heat, 0.0, 1.6) + 0.012 * j1;
    vec2 e = vec2((x - xi) / max(lg, 0.05), (y - yi) / max(wg, 0.012));
    float rr = length(e);
    float d = (rr - 1.0) * wg * 0.6;
    float du = d / max(p_depth, 0.05);
    float outer = fillw(du - 0.14, 0.45) * g;
    float inner = fillw(du, 0.3) * g;
    float core = clamp(1.0 - rr * rr, 0.0, 1.0);
    vec3 gcol = mix(c1, c0, smoothstep(0.3, 0.78, core)) * (0.82 + 0.18 * clamp(heat, 0.0, 1.5));
    vec3 base = mix(c2, gcol, inner);
    vec3 rgbI = inked(base, du);
    float cov = max(outer, inner);
    if (cov > body) { body = cov; col = rgbI; }
    haloA = max(haloA, step(0.2, EDGE) * 0.55 * halo(max(d, 0.0), 0.2 * (0.7 + 0.5 * heat)) * g);
  }
  return vec4(mix(c2, col, body), clamp(max(body, haloA), 0.0, 1.0));
}`,
});

export const railBar = defineShape({
  name: 'rail-bar',
  about: 'A brushed steel rail segment with a pale bevelled top, used where solid rail meshes are not drawn.',
  params: { hlen: 2.2, hh: 0.36 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float hh = p_hh;
  float rc = min(hh * 0.55, 0.16);
  vec2 dd = abs(q) - vec2(max(p_hlen - rc, 0.0), max(hh - rc, 0.0));
  float d = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - rc;
  float face = smoothstep(-hh * 0.9, hh * 0.8, q.y);
  float brush = vnoise(vec2(q.x * 4.0 + PLAY * 3.0, q.y * 26.0 + PLAY * 7.0));
  float gloss = smoothstep(0.35, 0.9, brush + 0.45 * face);
  vec3 col = mix(c1 * 0.62, c0, 0.34 + 0.46 * face + 0.24 * gloss);
  col = mix(col, c2, stroke(q.y - (hh - 0.05), 0.028) * 0.5);
  float body = fillw(d, 0.5);
  return vec4(mix(c1, inked(col, d), body), body);
}`,
});

export const railHotBar = defineShape({
  name: 'rail-hot-bar',
  about: 'A glowing hot metal strip with a trembling face and soft bloom, used where the hot strip mesh is not drawn.',
  params: { hlen: 1.6, hh: 0.42, heat: 1, shiver: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float hh = p_hh;
  float j = (vnoise(vec2(q.x * 8.0 + PLAY * 9.0, p_phase * 31.0)) - 0.5) * p_shiver;
  float rc = min(hh * 0.58, 0.16);
  float sw = 1.0 + 0.08 * j;
  vec2 dd = abs(vec2(q.x, q.y - 0.05 * j)) - vec2(max(p_hlen - rc, 0.0), max(hh * sw - rc, 0.0));
  float d = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - rc;
  float face = smoothstep(-hh * 0.95, hh * 0.7, q.y);
  float heat = clamp(p_heat, 0.0, 2.0);
  float streak = 0.5 + 0.5 * sin(q.y * 15.0 + p_phase * 23.0 + q.x * 3.0);
  vec3 col = mix(c1, c0, clamp(face * 0.85 + 0.15 * streak * j, 0.0, 1.0));
  col = mix(c2, col, smoothstep(-hh, -hh * 0.35, q.y));
  col *= 0.82 + 0.22 * heat;
  float body = fillw(d, 0.45);
  float border = (1.0 - smoothstep(0.72, 0.94, abs(uv.x))) * (1.0 - smoothstep(0.72, 0.94, abs(uv.y)));
  float haloA = step(0.2, EDGE) * 0.6 * halo(max(d, 0.0), 0.36) * border;
  vec3 rgb = mix(c1, inked(col, d), body);
  return vec4(rgb, clamp(max(body, haloA), 0.0, 1.0));
}`,
});
