// Shapes for the candle-halos-at-sunrise effect: a row of pillar candles, their flames, the glowing halos round
// the flames that shrink as day breaks, and the rising sun with its dawn glow.
import { defineShape } from '../core/define.ts';

/** A row of short pillar candles with a melt pool, a single drip and a wick. c0 lit wax, c1 shaded side, c2 melt/wick. */
export const shrinkingCandleWax = defineShape({
  name: 'shrinking-candle-wax',
  about: 'A row of short pillar candles with melt pools, a drip and wicks.',
  params: { n: 1, row: 0.3, jit: 0.08, seed: 0.3, vary: 0.14, hw: 0.2, hh: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float count = max(1.0, floor(p_n + 0.5));
  float hH = max(p_hh, 1e-4);
  float hW = max(p_hw, 1e-4);
  vec3 acc = vec3(0.0);
  float cover = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float on = step(fi, count - 0.5);
    float t = count > 1.5 ? (fi / (count - 1.0) * 2.0 - 1.0) : 0.0;
    float hk = 1.0 + p_vary * (hash21(vec2(fi + 1.0, p_seed)) - 0.5);
    float cx = (t + p_jit * (hash21(vec2(fi + 7.0, p_seed)) - 0.5)) * p_row;
    float hw = hW * (0.94 + 0.12 * hash21(vec2(fi + 3.0, p_seed)));
    float top = -hH + 2.0 * hH * hk;
    float bot = -hH;
    float midY = 0.5 * (top + bot);
    float halfH = max(0.5 * (top - bot), 1e-4);
    vec2 q = vec2(uv.x - cx, uv.y - midY);
    float r = min(hw, halfH) * 0.35;
    vec2 qb = abs(q) - vec2(hw, halfH) + r;
    float d = length(max(qb, 0.0)) + min(max(qb.x, qb.y), 0.0) - r;
    float side = smoothstep(-hw, hw, q.x);
    vec3 col = mix(c0, c1, side * 0.85);
    col = mix(col, c2, 0.20 * smoothstep(top - 0.4, top, uv.y) * (1.0 - side * 0.45));
    // Melt pool at the top.
    float pr = max(hw * 0.82, 1e-4);
    float ph = max(hw * 0.42, 1e-4);
    vec2 mq = vec2((uv.x - cx) / pr, (uv.y - top + ph * 0.35) / ph);
    float poolD = (length(mq) - 1.0) * min(pr, ph);
    col = mix(col, c2, fillw(poolD * 1.8, 0.25) * 0.88);
    // One drip down the lit side.
    float y0 = top - 0.02;
    float y1 = max(top - hw * 1.25, bot + 0.06);
    float dy = uv.y - clamp(uv.y, min(y0, y1), max(y0, y1));
    float dripD = length(vec2(uv.x - (cx - hw * 0.42), dy)) - hw * 0.18;
    col = mix(col, mix(c2, c0, 0.35), fillw(dripD, 0.25));
    // Wick above the melt.
    float wh = hw * 0.42;
    float wickD = max(abs(uv.x - cx) - hw * 0.09, max(uv.y - (top + wh), top - 0.03 - uv.y));
    float wick = fill(wickD);
    col = mix(col, c2 * 0.38, wick);
    float a = max(fillw(d, 0.45), wick);
    vec3 outCol = inked(col, d);
    float vis = a * on * step(0.004, hW * hH);
    acc = outCol * vis + acc * (1.0 - vis);
    cover = vis + cover * (1.0 - vis);
  }
  return vec4(acc / max(cover, 1e-4), cover);
}`,
});

/** A teardrop flame with a hot heart that sways and flickers, several copies across the quad. c0 rim, c1 body, c2 heart. */
export const shrinkingCandleFlame = defineShape({
  name: 'shrinking-candle-flame',
  about: 'A row of teardrop flames with hot hearts that sway and flicker.',
  params: { n: 1, row: 0.3, jit: 0.08, seed: 0.3, vary: 0.14, s0: 1.8, len: 0.8, wid: 0.19, flicker: 1 },
  glsl: `float flameD(vec2 uv, float cx, float baseY, float len, float wid, float bend) {
  float t = (uv.y - baseY) / max(len, 1e-4);
  float tc = clamp(t, 0.0, 1.0);
  float xoff = bend * tc * tc;
  float w = wid * pow(max(sin(3.141593 * pow(tc, 0.72)), 0.0), 0.9);
  float slope = 2.0 * bend * tc / max(len, 1e-4);
  float dx = (abs(uv.x - cx - xoff) - w) / sqrt(1.0 + slope * slope);
  float dy = max(-t, t - 1.0) * len;
  return length(vec2(max(dx, 0.0), max(dy, 0.0))) + min(max(dx, dy), 0.0);
}
vec4 shape(vec2 uv) {
  float count = max(1.0, floor(p_n + 0.5));
  vec3 acc = vec3(0.0);
  float cover = 0.0;
  float live = step(0.003, p_len * p_wid);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float on = step(fi, count - 0.5);
    float t = count > 1.5 ? (fi / (count - 1.0) * 2.0 - 1.0) : 0.0;
    float hk = 1.0 + p_vary * (hash21(vec2(fi + 1.0, p_seed)) - 0.5);
    float cx = (t + p_jit * (hash21(vec2(fi + 7.0, p_seed)) - 0.5)) * p_row;
    float baseY = (0.62 * hk - 0.825) * p_s0;
    float len = max(p_len * hk, 1e-4);
    float wid = max(p_wid * sqrt(hk), 1e-4);
    float ph = hash21(vec2(fi + 11.0, p_seed)) * 6.283 + PLAY * 6.283;
    float lean = (hash21(vec2(fi + 13.0, p_seed)) - 0.5) * 0.30;
    float bounce = 0.8 * sin(T * 6.2 + ph) + 0.45 * sin(T * 10.7 + ph * 1.7 + 1.3);
    float bend = len * (lean + p_flicker * 0.085 * bounce);
    float dO = flameD(uv, cx, baseY, len, wid, bend);
    float dM = flameD(uv, cx, baseY, len * 0.74, wid * 0.64, bend * 0.74);
    float dC = flameD(uv, cx, baseY, len * 0.38, wid * 0.36, bend * 0.38);
    vec3 col = mix(c0, c1, fillw(dM + 0.01, 0.3));
    col = mix(col, c2, fillw(dC + 0.008, 0.2));
    float a = max(fillw(dO, 0.42), EDGE * 0.30 * halo(max(dO, 0.0), 0.14));
    a *= live * on;
    vec3 ocol = inked(col, dO);
    acc = ocol * a + acc * (1.0 - a);
    cover = a + cover * (1.0 - a);
  }
  return vec4(acc / max(cover, 1e-4), cover);
}`,
});

/** A row of glowing halo rings around the candle flames: bright ring, warm inner glow and soft outer bloom. */
export const shrinkingCandleHalo = defineShape({
  name: 'shrinking-candle-halo',
  about: 'A row of candlelight halo rings that contract, with an inner glow and outer bloom.',
  params: { n: 1, row: 0.3, jit: 0.08, seed: 0.3, vary: 0.14, r: 0.5, thick: 0.09, cy: 0.6, flicker: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float count = max(1.0, floor(p_n + 0.5));
  vec3 acc = vec3(0.0);
  float cover = 0.0;
  float live = step(0.003, p_r) * step(0.0005, p_thick);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float on = step(fi, count - 0.5);
    float t = count > 1.5 ? (fi / (count - 1.0) * 2.0 - 1.0) : 0.0;
    float hk = 1.0 + p_vary * (hash21(vec2(fi + 1.0, p_seed)) - 0.5);
    float cx = (t + p_jit * (hash21(vec2(fi + 7.0, p_seed)) - 0.5)) * p_row;
    float cy = p_cy * (hk - 1.0);
    vec2 dq = uv - vec2(cx, cy);
    float d = length(dq);
    float ph = hash21(vec2(fi + 11.0, p_seed)) * 6.283 + PLAY * 6.283;
    float ang = atan(dq.y, dq.x);
    float wob = 1.0 + p_flicker * 0.03 * sin(T * 8.2 + ph + ang * 3.0);
    float rr = p_r * wob;
    float w = p_thick * 0.5 * wob;
    float sd = d - rr;
    float dd = abs(sd) - w;
    float ring = stroke(sd, w);
    float outer = halo(max(dd, 0.0), max(p_r * 0.42, 0.002));
    float inner = halo(max((rr - w) - d, 0.0), max(p_r * 0.36, 0.002)) * step(d, rr - w);
    float pool = halo(d, max(rr - w, 0.02));
    float along = clamp((d - (rr - w)) / max(2.0 * w, 1e-3), 0.0, 1.0);
    vec3 ringCol = mix(mix(c1, c0, smoothstep(0.0, 0.35, along)), c2, smoothstep(0.62, 1.0, along));
    vec3 outerCol = mix(c2, ringCol, smoothstep(0.0, 0.7, outer));
    vec3 innerCol = mix(c1, ringCol, smoothstep(0.0, 0.7, inner));
    vec3 glowCol = d < rr ? innerCol : outerCol;
    vec3 poolCol = mix(c2, c1, clamp(pool, 0.0, 1.0));
    float ringA = ring;
    float glowA = 0.0;
    float poolA = 0.0;
    if (EDGE > 0.2) {
      glowA = EDGE * 0.62 * max(outer, inner);
      poolA = EDGE * 0.14 * pool;
    } else {
      ringA = step(0.01, ring);
    }
    float total = ringA + glowA + poolA;
    vec3 ci = (ringCol * ringA + glowCol * glowA + poolCol * poolA) / max(total, 1e-3);
    float fl = EDGE > 0.2 ? (1.0 + p_flicker * 0.10 * sin(T * 11.0 + ph)) : 1.0;
    float a = clamp(total * fl, 0.0, 1.0) * live * on;
    acc = ci * a + acc * (1.0 - a);
    cover = a + cover * (1.0 - a);
  }
  return vec4(acc / max(cover, 1e-4), cover);
}`,
});

/** The sunrise: a rising sun cut by the horizon, wrapped in broad dawn light and soft rays. c0 outer sky glow, c1 inner glow and sun body, c2 hot sun core. */
export const shrinkingDawnLight = defineShape({
  name: 'shrinking-dawn-light',
  about: 'A rising sun cut by the horizon inside a broad warm dawn glow with rays.',
  params: { sun: 0.26, rise: 0.64, glow: 1.2, rays: 0.6, hor: -0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y - p_hor);
  vec2 c = vec2(0.0, p_rise);
  vec2 dq = q - c;
  float rSun = length(dq);
  float sunR = max(p_sun, 1e-4);
  float dSun = max(rSun - sunR, -q.y * 3.0);
  float rGlow = length(q);
  float gR = max(p_glow, 0.01);
  float ang = atan(abs(dq.x), dq.y);
  float ray = pow(max(0.5 + 0.5 * cos(ang * 11.0 + 0.6 * sin(ang * 5.0 + PLAY * 6.283)), 0.0), 2.5);
  if (EDGE > 0.2) {
    float above = smoothstep(-0.035, 0.03, q.y);
    float dome = halo(rGlow, gR);
    float band = halo(q.y, gR * 0.30) * halo(abs(q.x), gR * 0.85);
    float gA = clamp(max(dome * 1.25, 0.62 * band), 0.0, 1.0) * above;
    float rayW = smoothstep(sunR * 0.7, max(sunR * 1.9, sunR + 0.05), rSun) * (1.0 - smoothstep(gR * 0.5, gR, rSun));
    float gA2 = clamp(gA * (1.0 + p_rays * 0.7 * ray * (0.35 + rayW)), 0.0, 1.0);
    vec3 gCol = mix(c0, c1, clamp(dome * 1.45 + band * 0.35, 0.0, 1.0));
    float sunA = fillw(dSun, 0.4);
    vec3 sunCol = mix(c1, c2, smoothstep(sunR, sunR * 0.22, rSun));
    float a = sunA + gA2 * (1.0 - sunA);
    vec3 col = (sunCol * sunA + gCol * gA2 * (1.0 - sunA)) / max(a, 1e-3);
    return vec4(col, clamp(a, 0.0, 1.0));
  }
  float sky = step(0.0, q.y);
  float dd = rGlow - gR;
  float domeA = fillw(dd, 0.7) * sky;
  vec3 domeCol = mix(c0, c1, smoothstep(gR, 0.0, rGlow));
  float wedge = smoothstep(gR * 0.16, gR * 0.72, rGlow);
  domeCol = mix(domeCol, c1, clamp(p_rays * 0.5 * ray * wedge, 0.0, 1.0));
  float arcD = abs(rGlow - gR * 0.7) - 0.022;
  float arcA = fillw(arcD, 0.3) * domeA;
  vec3 col = mix(domeCol, c2, arcA * 0.75);
  float cutSun = max(rSun - sunR, -q.y);
  float sunA = fillw(cutSun, 0.45) * sky;
  vec3 sunCol = mix(c1, c2, smoothstep(sunR, sunR * 0.15, rSun));
  col = mix(col, inked(sunCol, cutSun * 1.4), sunA);
  return vec4(col, clamp(max(domeA, sunA), 0.0, 1.0));
}`,
});
