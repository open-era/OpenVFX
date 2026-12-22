import { defineShape } from '../core/define.ts';

// Shapes for rain on a hanging loom warp: a water bead with its wet tail and a pursuing bead, the small lights
// that kindle along the dry threads, and the wet rings left on the floor where drops land.

export const loomDrop = defineShape({
  name: 'loom-drop',
  about:
    'A water bead clinging to a thread with a glossy highlight, a wet tapering tail climbing the thread above it, ' +
    'and optionally a smaller bead catching up from above (p_gap > 0).',
  params: { r: 0.14, gap: 0, trail: 0.6, stretch: 0.26, sheen: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = max(p_r, 0.0001);
  vec2 v = uv * SIZE;
  float elong = 1.0 + 0.38 * p_stretch;
  float rV = r * elong;
  float cy = -SIZE.y + 1.26 * rV;
  vec2 q = v - vec2(0.0, cy);
  float dB = length(vec2(q.x, q.y * r / rV)) - r;
  vec2 up = q / r;
  vec3 bead = mix(c0, c1, smoothstep(-0.95, 0.65, up.y));
  bead = mix(bead, c1, 0.30 * smoothstep(0.25, 1.0, length(up)));
  vec2 hq = v - vec2(-0.34 * r, cy + 0.44 * rV);
  float dH = length(vec2(hq.x, hq.y * r / rV)) - 0.24 * r * max(p_sheen, 0.0);
  bead = mix(bead, c2, 0.94 * fillw(dH * 0.35, 0.28));
  vec2 cq = v - vec2(0.22 * r, cy - 0.50 * rV);
  float dC = length(vec2(cq.x, cq.y * r / rV)) - 0.26 * r;
  bead = mix(bead, c1, 0.36 * fillw(dC * 0.35, 0.22));
  // A second, smaller bead above while it is still closing the gap.
  if (p_gap > 0.006) {
    vec2 gq = v - vec2(0.08 * r, cy + p_gap + 0.58 * r);
    float dG = length(vec2(gq.x, gq.y * 1.32)) - 0.56 * r;
    if (dG < dB) {
      dB = dG;
      vec2 gu = gq / (0.56 * r);
      bead = mix(c1, c0, smoothstep(-0.85, 0.6, gu.y));
      vec2 gh = gq - vec2(-0.17 * r, 0.23 * r);
      float dGh = length(vec2(gh.x, gh.y * 1.32)) - 0.12 * r;
      bead = mix(bead, c2, 0.85 * fillw(dGh * 0.35, 0.28));
    }
  }
  // Wet trace climbing the thread above the bead.
  float t0 = cy + 0.55 * r;
  float len = max(p_trail, 0.0);
  float tt = clamp((v.y - t0) / max(len, 0.001), 0.0, 1.0);
  float wt = r * 0.50 * (1.0 - tt) * (1.0 - 0.45 * tt);
  float dT = abs(v.x) - wt;
  float onT = step(0.002, len) * step(t0, v.y) * step(v.y, t0 + len);
  float ref = max(max(SIZE.x, SIZE.y) * 0.45, r);
  float aB = fillw(dB / ref, 0.42);
  float aT = 0.0;
  if (onT > 0.5) aT = fillw(dT / ref, 0.16);
  vec3 body = inked(bead, dB / ref);
  vec3 trailCol = mix(c1, c0, 0.25 + 0.35 * tt);
  float a = max(aB, aT);
  vec3 rgb = trailCol;
  if (aB >= aT) rgb = body;
  return vec4(rgb, a);
}`,
});

export const loomGlint = defineShape({
  name: 'loom-glint',
  about:
    'Small four-point lights kindling and fading at fixed spots along a vertical thread: a hot core in c0, ' +
    'rays in c1 and tapering tips in c2. They shimmer a little along the thread, never sliding down it.',
  params: { count: 4, phase: 0, rate: 1.15, size: 0.125, bend: 0.032, wob: 0.55, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = uv * SIZE;
  float n = clamp(floor(p_count + 0.5), 1.0, 6.0);
  float best = 1e3;
  float bestR = 0.001;
  vec3 col = c0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float on = step(fi, n - 0.5);
    float h1 = hash21(vec2(fi + 1.7, p_phase * 9.13 + 2.1));
    float h2 = hash21(vec2(fi * 3.1 + 4.3, p_phase * 5.37 + 7.9));
    float h3 = hash21(vec2(fi * 7.7 + 1.9, p_phase * 3.71 + 4.3));
    float tc = (fi + 0.5 + 0.36 * (h1 - 0.5)) / n;
    float sx = p_bend * sin(3.14159265 * tc) * sin(6.2831853 * (p_wob * U + p_phase));
    float q = fract(U * (p_rate * (0.82 + 0.36 * h3)) + h2);
    float tw = pow(max(sin(3.14159265 * q), 0.0), 2.4);
    tw = mix(tw, 0.58 + 0.42 * tw, p_calm);
    float rr = p_size * (0.72 + 0.5 * h3) * (0.14 + 0.86 * tw);
    vec2 c = vec2(sx, mix(-0.86, 0.86, tc) * SIZE.y);
    c.y += (q - 0.5) * SIZE.y * 0.04 * (1.0 - p_calm);
    vec2 dq = v - c;
    float disc = length(dq) - rr * 0.31;
    float rayX = max(abs(dq.x) - rr, abs(dq.y) - rr * 0.105);
    float rayY = max(abs(dq.y) - rr, abs(dq.x) - rr * 0.105);
    float ds = min(disc, min(rayX, rayY));
    float dm = mix(1e3, ds, on);
    if (dm < best) {
      best = dm;
      bestR = rr;
      float k = clamp(length(dq) / max(rr, 0.001), 0.0, 1.0);
      col = mix(c0, mix(c1, c2, smoothstep(0.45, 0.98, k)), smoothstep(0.08, 0.42, k));
    }
  }
  float duv = best / max(SIZE.y, 0.001);
  float s = max(bestR * 0.9 / max(SIZE.y, 0.001), 0.11);
  float body = fillw(duv, s);
  float glow = EDGE * 0.42 * halo(max(duv, 0.0), max(bestR * 1.45 / max(SIZE.y, 0.001), 0.05));
  return vec4(col, max(body, glow * step(duv, 0.14)));
}`,
});

const rippleSlots = (() => {
  let body = '';
  for (let i = 0; i < 4; i++) {
    body += `
  {
    float ui = p_u${i};
    float on = step(ui, U) * step(ui, 1.5);
    float age = (U - ui) / max(p_life, 0.001);
    float alive = on * step(0.0, age) * step(age, 1.0);
    vec2 c = vec2(p_x${i}, p_y${i});
    vec2 rq = v - c;
    float cl = length(rq);
    float pop = smoothstep(0.0, 0.12, age);
    float shrink = sqrt(max(1.0 - smoothstep(0.6, 1.0, age), 0.0));
    float sr = p_r * 0.56 * (0.25 + 0.75 * pop) * shrink;
    float dSt = length(vec2(rq.x, rq.y * 1.35)) - sr;
    float covSt = fillw(dSt / S, 0.10) * alive;
    float a1 = clamp(age / 0.85, 0.0, 1.0);
    float rad1 = p_r * (0.20 + 0.80 * (1.0 - pow(1.0 - a1, 2.6)));
    float w1 = p_r * 0.16 * (1.0 - a1) * (1.0 - a1) + 0.005;
    float dR1 = abs(cl - rad1) - w1;
    float covR1 = fillw(dR1 / S, 0.08) * alive * step(age, 0.86);
    float a2 = clamp((age - 0.20) / 0.74, 0.0, 1.0);
    float rad2 = p_r * 0.64 * (0.20 + 0.80 * (1.0 - pow(1.0 - a2, 2.4)));
    float w2 = p_r * 0.12 * (1.0 - a2) * (1.0 - a2) + 0.004;
    float dR2 = abs(cl - rad2) - w2;
    float covR2 = fillw(dR2 / S, 0.07) * alive * step(0.20, age);
    aSt = max(aSt, covSt);
    aRg = max(aRg, max(covR1, covR2));
  }`;
  }
  return body;
})();

export const loomRipple = defineShape({
  name: 'loom-ripple',
  about:
    'Wet spots and expanding double rings on the floor beneath up to four drip points, each starting at its own ' +
    'moment p_u and fading by shrinking.',
  params: {
    x0: 0, x1: 0, x2: 0, x3: 0,
    y0: 0, y1: 0, y2: 0, y3: 0,
    u0: 9, u1: 9, u2: 9, u3: 9,
    r: 0.36, life: 0.16,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = uv * SIZE;
  float S = max(max(SIZE.x, SIZE.y), 0.001);
  float aSt = 0.0;
  float aRg = 0.0;
  ${rippleSlots}
  float a = max(aSt, aRg);
  vec3 stain = mix(c1, c0, 0.45);
  vec3 ring = mix(c0, c2, 0.65);
  vec3 rgb = stain;
  if (aRg >= aSt) rgb = ring;
  return vec4(rgb, a);
}`,
});
