import { defineShape } from '../core/define.ts';

export const hydrometerJar = defineShape({
  name: 'hydrometer-bead-jar',
  about: 'Tall graduated glass cylinder with a rolled rim, tick marks, a thick base and window highlights.',
  params: {},
  glsl: `
float jarOuter(vec2 p) {
  float r = 0.17;
  vec2 d = abs(p - vec2(0.0, -0.06)) - vec2(1.04 - r, 2.24 - r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float ellipseSdf(vec2 p, vec2 r) {
  float e = length(p / r);
  float g = length(p / (r * r)) / max(e, 0.0001);
  return (e - 1.0) / max(g, 0.0001);
}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(1.28, 2.45);
  float k = 1.0 / 2.45;
  float px = PIXEL * 2.45;
  float outer = jarOuter(p);
  float wall = abs(outer + 0.0325) - 0.0325;
  float rim = abs(ellipseSdf(p - vec2(0.0, 2.18), vec2(1.10, 0.135))) - 0.048;
  float base = max(abs(p.y + 2.175) - 0.052, abs(p.x) - 0.80);
  float body = min(min(wall, rim), base);
  vec3 glass = mix(c1, c0, smoothstep(-0.7, 0.8, p.y * 0.45 + 0.1));
  glass = mix(glass, c2, 0.45 * smoothstep(0.15, 0.85, -p.x) * smoothstep(-2.0, -1.0, p.y) * (1.0 - smoothstep(0.4, 1.4, p.y)));
  glass = mix(glass, c2, 0.55 * fillw(base, 0.08));
  vec3 col = inked(glass, body * k * 2.6);
  float cov = fillw(body, 0.11);
  float gy = (p.y + 1.0) / 0.24;
  float idx = floor(gy);
  float fy = abs(fract(gy) - 0.5) * 0.24;
  float parity = idx - 2.0 * floor(idx * 0.5);
  float len = mix(0.17, 0.10, parity);
  float tx = abs(p.x - (0.955 - len * 0.5)) - len * 0.5;
  float th = max(0.017, px * 0.55);
  float tick = max(tx, fy - th);
  tick = mix(100.0, tick, step(-0.5, idx) * step(idx, 9.5));
  float covTick = fillw(tick, 0.05);
  col = mix(col, c2, covTick);
  vec2 hq = abs(p - vec2(-0.72, 0.12)) - vec2(0.030, 1.28);
  float hi = length(max(hq, 0.0)) + min(max(hq.x, hq.y), 0.0) - 0.030;
  vec2 hq2 = abs(p - vec2(0.790, 0.55)) - vec2(0.018, 0.62);
  float hi2 = length(max(hq2, 0.0)) + min(max(hq2.x, hq2.y), 0.0) - 0.018;
  float covHi = max(fillw(hi, 0.05) * 0.75, fillw(hi2, 0.04) * 0.65);
  col = mix(col, c2, covHi);
  return vec4(col, max(cov, max(covTick, covHi)));
}`,
});

export const hydrometerLiquid = defineShape({
  name: 'hydrometer-bead-liquid',
  about: 'Liquid filling the jar to a wavy surface, with drifting circulation streaks and a bright surface lip.',
  params: { level: 0.18, wave: 0.06, phase: 0, flow: 1, radius: 0.64, tilt: 0.34 },
  glsl: `
float jarInner(vec2 p) {
  float r = 0.105;
  vec2 d = abs(p - vec2(0.0, -0.0275)) - vec2(0.975 - r, 2.2075 - r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(1.28, 2.45);
  float k = 1.0 / 2.45;
  float t = T * p_flow;
  float damp = (1.0 - smoothstep(0.72, 0.975, abs(p.x)));
  float wv = p_wave * (0.62 * sin(p.x * 5.4 - 2.1 * t + p_phase) + 0.38 * sin(p.x * 10.2 + 1.4 * t + 1.7 * p_phase));
  float ys = p_level + wv * damp + 0.075 * smoothstep(0.78, 0.975, abs(p.x));
  float inner = jarInner(p);
  float body = max(inner, p.y - ys);
  float depth = max(ys - p.y, 0.0);
  vec3 fluid = mix(c0, c1, smoothstep(0.0, 1.9, depth));
  fluid = mix(fluid, c0, 0.35 * (1.0 - smoothstep(0.05, 0.75, depth)));
  fluid = mix(fluid, c1, 0.45 * (1.0 - smoothstep(-2.2, -1.5, p.y)));
  vec2 q = p - vec2(0.0, -0.82);
  float ty = max(p_tilt, 0.08);
  float ang = atan(q.y / ty, q.x);
  float r1 = max(0.20, p_radius * 0.58);
  float r2 = max(0.34, p_radius * 0.94);
  float e1 = length(vec2(q.x / r1, q.y / (r1 * ty)));
  float e2 = length(vec2(q.x / r2, q.y / (r2 * ty)));
  float d1 = abs(e1 - 1.0) * r1 * ty;
  float d2 = abs(e2 - 1.0) * r2 * ty;
  float da1 = fract(ang * 0.477465 + t * 0.45 + p_phase);
  float da2 = fract(ang * 0.477465 - t * 0.32 + p_phase * 1.7 + 0.5);
  float st1 = smoothstep(0.06, 0.17, da1) * (1.0 - smoothstep(0.56, 0.72, da1));
  float st2 = smoothstep(0.10, 0.22, da2) * (1.0 - smoothstep(0.50, 0.66, da2));
  float inside = fillw(body, 0.12);
  float streak = max(fillw(d1 - 0.016, 0.05) * st1, fillw(d2 - 0.013, 0.05) * st2) * inside;
  fluid = mix(fluid, c2, 0.42 * streak);
  float lip = abs(p.y - (ys - 0.055)) - 0.022;
  fluid = mix(fluid, c2, 0.8 * fillw(lip, 0.05));
  vec3 col = inked(fluid, body * k * 2.6);
  return vec4(col, fillw(body, 0.14));
}`,
});

export const hydrometerRipples = defineShape({
  name: 'hydrometer-bead-ripples',
  about: 'Three elliptical rings spreading out across the liquid surface around a floating stem.',
  params: { reach: 0.70, wave: 0.06, rate: 0.3333, phase: 0, flow: 1 },
  glsl: `
float ellipseSdf(vec2 p, vec2 r) {
  float e = length(p / r);
  float g = length(p / (r * r)) / max(e, 0.001);
  return (e - 1.0) / max(g, 0.001);
}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(0.90, 0.42);
  float k = 1.0 / 0.42;
  float t = T * p_flow;
  float best = 1000.0;
  float tone = 0.0;
  for (int i = 0; i < 3; i++) {
    float cyc = fract(t * p_rate + p_phase + float(i) / 3.0);
    float rx = mix(0.20, p_reach, cyc);
    float ry = rx * 0.24 + p_wave * 0.55;
    float sd = ellipseSdf(p, vec2(rx, ry));
    float w = mix(0.048, 0.014, cyc) * (0.62 + 0.38 * p_wave / 0.06);
    float ring = abs(sd) - w;
    if (ring < best) {
      best = ring;
      tone = cyc;
    }
  }
  vec3 col = mix(c0, c1, tone);
  col = inked(col, best * k * 1.8);
  return vec4(col, fillw(best, 0.05));
}`,
});

export const hydrometerFloat = defineShape({
  name: 'hydrometer-bead-float',
  about: 'Floating hydrometer with a weighted glass bulb, collar and a paper scale stem that gently bobs and rocks.',
  params: { bob: 0.10, sway: 0.045, phase: 0, level: 0.60 },
  glsl: `
float boxSdf(vec2 p, vec2 c, vec2 h, float r) {
  vec2 d = abs(p - c) - (h - vec2(r));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float capsuleY(vec2 p, float y0, float y1, float r) {
  float cy = 0.5 * (y0 + y1);
  float hy = 0.5 * (y1 - y0);
  return length(vec2(p.x, max(abs(p.y - cy) - hy, 0.0))) - r;
}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(0.78, 1.85);
  float k = 1.0 / 1.85;
  float px = PIXEL * 1.85;
  float ph = 2.0943951 * T + p_phase;
  p.y -= p_bob * sin(ph);
  vec2 piv = vec2(0.0, p_level);
  float a = p_sway * sin(ph + 0.9);
  vec2 rel = p - piv;
  float ca = cos(a);
  float sa = sin(a);
  p = piv + vec2(ca * rel.x - sa * rel.y, sa * rel.x + ca * rel.y);
  float stem = capsuleY(p, -0.82, 1.40, 0.105);
  float bulb = length(p - vec2(0.0, -1.13)) - 0.36;
  float body = min(stem, bulb);
  float cx = clamp(p.x / 0.105, -1.2, 1.2);
  vec3 stemCol = mix(c1, c0, (1.0 - smoothstep(-0.15, 0.95, cx)));
  stemCol = mix(stemCol, c2, 0.9 * (1.0 - smoothstep(0.06, 0.24, abs(cx + 0.46))));
  stemCol = mix(stemCol, c2, 0.45 * smoothstep(0.78, 0.98, cx));
  vec3 bulbCol = mix(c1, c0, smoothstep(-0.9, 0.85, (p.y + 1.13) * 2.2 - p.x * 0.9));
  bulbCol = mix(bulbCol, c0, 0.65 * smoothstep(-1.0, 0.25, (p.y + 1.13) * 2.6 - p.x * 1.3));
  float hb = length((p - vec2(-0.15, -0.98)) * vec2(0.72, 1.15)) - 0.090;
  bulbCol = mix(bulbCol, c2, 0.9 * fillw(hb, 0.07));
  float rimB = abs(length(p - vec2(0.0, -1.13)) - 0.330) - 0.026;
  bulbCol = mix(bulbCol, c2, 0.7 * fillw(rimB, 0.05));
  vec3 col = bulb < stem ? bulbCol : stemCol;
  float collar = boxSdf(p, vec2(0.0, -0.775), vec2(0.150, 0.048), 0.038);
  col = mix(col, c1, fillw(collar, 0.05));
  float ball = length(p - vec2(0.0, -1.175)) - 0.265;
  col = mix(col, c1, fillw(ball, 0.08));
  float pel = 100.0;
  pel = min(pel, length(p - vec2(-0.100, -1.120)) - 0.050);
  pel = min(pel, length(p - vec2(0.070, -1.080)) - 0.045);
  pel = min(pel, length(p - vec2(0.005, -1.225)) - 0.050);
  pel = min(pel, length(p - vec2(0.115, -1.235)) - 0.042);
  pel = min(pel, length(p - vec2(-0.120, -1.255)) - 0.040);
  col = mix(col, c0, 0.65 * fillw(pel, 0.05));
  float paper = boxSdf(p, vec2(0.0, 0.78), vec2(0.060, 0.64), 0.02);
  col = mix(col, c2, 0.95 * fillw(paper, 0.05));
  float ty = (p.y - 0.20) / 0.125;
  float idx = floor(ty);
  float fy = abs(fract(ty) - 0.5) * 0.125;
  float parity = idx - 2.0 * floor(idx * 0.5);
  float tc = 0.020 * parity;
  float tl = mix(0.046, 0.026, parity);
  float tx = abs(p.x - tc) - tl;
  float th = max(0.026, px * 0.65);
  float tick = max(tx, fy - th);
  float inY = step(-0.5, idx) * step(idx, 9.5);
  tick = mix(100.0, tick, inY);
  float covTick = fillw(tick, 0.04) * fillw(paper, 0.05);
  col = mix(col, c1, covTick);
  col = inked(col, body * k * 2.6);
  return vec4(col, fillw(body, 0.09));
}`,
});

export const glassBeads = defineShape({
  name: 'hydrometer-bead-orb',
  about: 'A ring of glossy glass beads orbiting an ellipse, half drawn behind the hydrometer and half in front.',
  params: { radius: 0.64, bead: 0.16, tilt: 0.34, count: 6, speed: 0.22, phase: 0, side: 1 },
  glsl: `
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(1.06, 0.66);
  float k = 1.0 / 0.66;
  float bestD = 1000.0;
  vec3 bestCol = c0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < p_count) {
      float a = p_phase + 6.2831853 * p_speed * T + 6.2831853 * fi / max(p_count, 1.0);
      float depth = sin(a);
      bool keep = p_side > 0.0 ? depth <= 0.0 : depth > 0.0;
      if (keep) {
        vec2 ctr = vec2(p_radius * cos(a), p_tilt * p_radius * depth);
        float sc = 1.0 - 0.16 * depth;
        float r = p_bead * sc;
        vec2 v = p - ctr;
        float sd = length(v) - r;
        if (sd < bestD) {
          vec2 n = v / max(r, 0.0001);
          vec3 col = mix(c1, c0, smoothstep(-0.75, 0.30, 0.50 * n.y - 0.45 * n.x + 0.22));
          col = mix(col, c1, 0.60 * smoothstep(0.78, 1.0, length(n)));
          col = mix(col, c2, 0.95 * (1.0 - smoothstep(0.15, 0.28, length(n - vec2(-0.32, 0.34)))));
          col = mix(col, c2, 0.70 * (1.0 - smoothstep(0.06, 0.15, length(n - vec2(0.30, -0.38)))));
          col = mix(col, c1, 0.18 * max(depth, 0.0));
          bestCol = col;
          bestD = sd;
        }
      }
    }
  }
  vec3 col = inked(bestCol, bestD * k * 2.2);
  return vec4(col, fillw(bestD, 0.10));
}`,
});
