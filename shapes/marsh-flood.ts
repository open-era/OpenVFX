import { defineShape } from '../core/define.ts';

// A stand of cattails drawn in the shared scene frame: the water and its crests use the same uv
// window, so the waterline and its light bands stay in register with the stalks.

export const marshReeds = defineShape({
  name: 'marsh-reeds',
  about: 'Cattail stalks with velvet seed heads and arching blade leaves swaying in a marsh.',
  params: { count: 5, height: 1.41, spread: 1, sway: 0.065, plume: 1, leaf: 1, flow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float best = 1e9;
  vec3 col = c0;
  float time = T * p_flow;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, p_count);
    float r1 = hash21(vec2(fi + 1.7, PLAY * 9.3 + 0.4));
    float r2 = hash21(vec2(fi + 5.1, PLAY * 4.7 + 7.2));
    float r3 = hash21(vec2(fi + 9.4, PLAY * 12.9 + 3.8));
    float frac = (fi + 0.5) / max(p_count, 1.0);
    float x0 = (frac * 2.0 - 1.0) * 0.50 * p_spread + (r1 - 0.5) * 0.07;
    float h = p_height * mix(0.66, 1.0, r2);
    float top = -0.78 + h;
    float s = clamp((uv.y + 0.78) / max(h, 0.001), 0.0, 1.0);
    float phase = r1 * 6.2832 + fi * 1.31;
    float bend = (r3 - 0.5) * 0.16 + p_sway * sin(time * 1.55 + phase) * (0.55 + 0.75 * r2);
    float xc = x0 + bend * s * s;
    float ws = (0.021 + 0.009 * r3) * (1.12 - 0.66 * s);
    float ds = max(abs(uv.x - xc) - ws, max(-0.78 - uv.y, uv.y - top));
    float dr = ds;
    vec3 cr = mix(c1, c0, 0.30 + 0.55 * r2);

    // Velvet seed head around the upper stalk.
    float headY = -0.78 + h * (0.62 + 0.14 * r1);
    float headL = 0.120 + 0.022 * r3;
    float headR = (0.053 + 0.013 * r2) * p_plume;
    float hy = clamp((uv.y - headY) / headL, -1.0, 1.0);
    float hw = headR * sqrt(max(0.0, 1.0 - hy * hy));
    float dh = max(abs(uv.x - xc) - hw, abs(uv.y - headY) - headL);
    if (dh < dr) {
      dr = dh;
      float side = (uv.x - xc) / max(hw, 0.0001);
      cr = mix(c2 * 0.62, mix(c2, c0, 0.48), smoothstep(-0.85, 0.55, side)) * (0.72 + 0.28 * (1.0 - hy * hy));
    }

    // Two long blades arch out from the base of each reed.
    for (int k = 0; k < 2; k++) {
      float dir = float(k) * 2.0 - 1.0;
      float lr = k == 0 ? r1 : r2;
      float reach = (0.125 + 0.065 * r3) * p_leaf * (0.82 + 0.30 * lr);
      float y0 = -0.78 + h * (0.05 + 0.12 * lr);
      float rise = h * (0.52 + 0.24 * r3);
      float droop = h * (0.26 + 0.20 * r1);
      float xr = (uv.x - (x0 + dir * 0.015)) * dir;
      float t = clamp(xr / max(reach, 0.001), 0.0, 1.0);
      float yc = y0 + rise * t - droop * t * t;
      float slope = (rise - 2.0 * droop * t) / max(reach, 0.001);
      float dist = abs(uv.y - yc) / sqrt(1.0 + slope * slope);
      float wl = (0.036 + 0.016 * lr) * sin(3.14159 * t);
      float dl = max(dist - wl, max(-xr, xr - reach));
      if (dl < dr) {
        dr = dl;
        cr = mix(c1, c0, 0.15 + 0.62 * t + 0.15 * float(k));
      }
    }
    if (on > 0.5 && dr < best) {
      best = dr;
      col = cr;
    }
  }
  if (EDGE < 0.2) {
    float rim = fillw(best - 0.010, 0.05);
    float core = fillw(best, 0.05);
    vec3 dark = mix(c1, c0, 0.25) * 0.38;
    return vec4(mix(dark, col, core), max(rim, core));
  }
  return vec4(col, fillw(best, 0.035));
}`,
});

export const marshWater = defineShape({
  name: 'marsh-water',
  about: 'Rising marsh water with a rolling surface, depth bands, bright caustic streaks and a foamy lip.',
  params: { level: 0.79, swell: 0.032, waves: 3.2, phase: 0, flow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ph = p_phase + T * p_flow * 2.6;
  float k = p_waves * 1.5707963;
  float w1 = sin(uv.x * k + ph);
  float w2 = sin(uv.x * k * 2.13 - ph * 1.31 + 0.9);
  float w3 = sin(uv.x * k * 3.7 - ph * 0.82 + 1.7);
  float surf = p_level + p_swell * (w1 + 0.30 * w2 + 0.16 * w3);
  float bedY = -0.80 + 0.022 * sin(uv.x * 4.4 + 0.7) + 0.015 * cos(uv.x * 9.1 + PLAY * 3.0);
  float shore = 0.825 - 0.200 * (1.0 - smoothstep(-0.86, -0.15, uv.y)) + 0.020 * sin(uv.y * 6.3 + 1.1);
  float d = max(max(uv.y - surf, bedY - uv.y), abs(uv.x) - shore);
  float depth = max(0.0, surf - uv.y);
  float light = exp(-depth * 1.9);
  vec3 body = mix(c0 * 0.58, c1, 0.12 + 0.86 * light);
  float bands = sin((uv.y - surf) * 13.0 + sin(uv.x * 4.5 + ph) * 1.6 + ph * 1.8);
  float caust = smoothstep(0.42, 0.92, bands) * light;
  body = mix(body, c2, 0.45 * caust);
  float refl = smoothstep(0.55, 0.95, sin(uv.x * 9.0 + (uv.y - surf) * 5.0 + ph * 0.7));
  body = mix(body, c2, 0.24 * refl * light);
  float lip = 0.022 + 0.012 * sin(uv.x * 7.0 - ph * 1.4);
  float foam = fillw(depth - lip, 0.12);
  body = mix(body, mix(c2, c1, 0.18), foam);
  if (EDGE < 0.2) {
    return vec4(inked(body, d * 1.4), fillw(d, 0.12));
  }
  return vec4(body, fillw(d, 0.35) * (0.76 + 0.18 * light));
}`,
});

export const marshCrests = defineShape({
  name: 'marsh-crests',
  about: 'Broken light gleams and floating foam flecks riding the crests of the rising water surface.',
  params: { level: 0.79, swell: 0.032, waves: 3.2, phase: 0, flow: 1, sparkle: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ph = p_phase + T * p_flow * 2.6;
  float k = p_waves * 1.5707963;
  float w1 = sin(uv.x * k + ph);
  float w2 = sin(uv.x * k * 2.13 - ph * 1.31 + 0.9);
  float w3 = sin(uv.x * k * 3.7 - ph * 0.82 + 1.7);
  float surf = p_level + p_swell * (w1 + 0.30 * w2 + 0.16 * w3);
  float x = uv.x;
  float g = max(p_sparkle, 0.05);
  float wob = 0.008 * sin(x * 12.0 + ph * 1.7);
  float y1 = surf - 0.018 + wob;
  float w = (0.012 + 0.006 * g) * g;
  float dash1 = sin(x * (8.0 + p_waves * 1.7) + ph * 2.0 + 0.5);
  float crest1 = smoothstep(0.15, 0.85, w1);
  float d1 = max(abs(uv.y - y1) - w, max((0.05 - dash1) * 0.09, (0.10 - crest1) * 0.08));
  d1 = max(d1, abs(x) - 0.80);
  float y2 = surf - 0.058 - 0.012 * sin(x * 9.0 - ph * 1.3);
  float dash2 = sin(x * (5.5 + p_waves * 1.1) - ph * 1.4 + 2.1);
  float crest2 = smoothstep(0.10, 0.80, w2 + 0.35 * w1);
  float d2 = max(abs(uv.y - y2) - w * 0.75, max((0.05 - dash2) * 0.09, (0.05 - crest2) * 0.08));
  d2 = max(d2, abs(x) - 0.80);
  float best = d1;
  vec3 col = mix(c0, c2, 0.25);
  if (d2 < best) {
    best = d2;
    col = c1;
  }
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float rx = hash21(vec2(fi + 2.3, PLAY * 8.7 + 1.1));
    float rp = hash21(vec2(fi + 6.1, PLAY * 3.9 + 4.6));
    float px = (rx * 2.0 - 1.0) * 0.66;
    float psurf = p_level + p_swell * (sin(px * k + ph) + 0.30 * sin(px * k * 2.13 - ph * 1.31 + 0.9) + 0.16 * sin(px * k * 3.7 - ph * 0.82 + 1.7));
    float py = psurf - 0.016 - 0.014 * (0.5 + 0.5 * sin(ph * 1.4 + rp * 6.2832));
    float dd = length(vec2((x - px) * 0.5, uv.y - py)) - (0.011 + 0.007 * rp) * g;
    if (dd < best) {
      best = dd;
      col = mix(c0, c1, 0.25 + 0.5 * rp);
    }
  }
  if (EDGE < 0.2) return vec4(col, fillw(best, 0.04));
  float cov = fillw(best, 0.05) + 0.45 * halo(max(best, 0.0), 0.034 + 0.014 * g);
  cov *= (1.0 - smoothstep(0.86, 0.92, uv.y)) * (1.0 - smoothstep(0.82, 0.90, abs(x)));
  return vec4(col, clamp(cov, 0.0, 1.0));
}`,
});
