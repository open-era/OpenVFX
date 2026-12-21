import { defineShape } from '../core/define.ts';

/**
 * Shared procedural firefly layout for the blinkers above the bog and their mirrored flickers in the water.
 * Coordinates are design units `q = uv * 3.15` (the quad is a square of half-size 3.15), so every length below is
 * in effect units. Every motion term is an integer harmonic of the loop time U so the scene closes seamlessly.
 */
const FIREFLY_LIB = `
const float FTAU = 6.283185307;
float fflyHash(float idx, float ch) {
  return hash21(vec2(idx * 3.17 + ch * 1.91 + 0.5, ch * 7.31 + 2.7));
}
vec2 fflyAnchor(float idx, float seed) {
  float fi = idx + 1.0;
  float u = fract(0.5 + fi * 0.6180339887 + seed * 0.1371);
  float v = fract(0.5 + fi * 0.7548776662 + seed * 0.7319);
  return vec2(mix(-2.15, 2.15, u), mix(0.85, 2.02, v));
}
vec2 fflyHover(float idx, float seed, float u, float hover, float calm) {
  float h1 = fflyHash(idx, 11.0);
  float h2 = fflyHash(idx, 13.0);
  float amp = hover * (calm > 0.5 ? 0.28 : 1.0) * 0.17;
  return amp * vec2(
    0.65 * sin(FTAU * (u + h1)) + 0.35 * sin(FTAU * (2.0 * u + h2)),
    0.70 * sin(FTAU * (u + h2) + 1.1) + 0.30 * cos(FTAU * (2.0 * u + h1))
  );
}
float fflyBlink(float idx, float seed, float u, float rate, float calm) {
  float h = fflyHash(idx, 5.0);
  if (calm > 0.5) {
    float c = fract(u + h);
    return 0.40 + 0.60 * (0.5 - 0.5 * cos(FTAU * c));
  }
  float cyc = 1.0 + floor(h * max(rate, 1.0));
  float ph = fract(fflyHash(idx, 7.0) + 0.23);
  float c = fract(u * cyc + ph);
  return smoothstep(0.0, 0.07, c) * (1.0 - smoothstep(0.20, 0.58, c));
}
float fflySize(float idx) {
  return 0.78 + 0.44 * fflyHash(idx, 17.0);
}
float fflyShore(float x, float seed, float t, float horizon) {
  return horizon + 0.075 * sin(x * 0.85 + seed * 6.0 + t) + 0.032 * sin(x * 2.05 - seed * 3.0 + 2.0 * t);
}
/** Signed distance to the bog pool's rounded rim (negative inside), kept inside the quad on every side. */
float fflyBasin(vec2 q, float seed) {
  vec2 bc = vec2(abs(q.x) - 2.45, abs(q.y + 1.175) - 1.275);
  float bd = length(max(bc, vec2(0.0))) + min(max(bc.x, bc.y), 0.0) - 0.50;
  return bd + 0.035 * sin(q.x * 1.7 + seed * 5.0) * sin(q.y * 1.3 - seed * 3.0);
}`;

/** Dark, calm bog water filling the lower frame up to a wavy far shoreline, full-bleed to the edges. */
export const swampWater = defineShape({
  name: 'swamp-water',
  about: 'Dark rippling bog water with travelling wavelets, sparse crests and a bright far shoreline.',
  params: { horizon: 0.35, wave: 5, ripple: 0.9, calm: 0, seed: 0.5 },
  glsl: `${FIREFLY_LIB}
vec4 shape(vec2 uv) {
  vec2 q = uv * 3.15;
  float seed = p_seed;
  float t = U * FTAU * (p_calm > 0.5 ? 1.0 : 2.0);
  float shore = fflyShore(q.x, seed, t, p_horizon);
  float inside = fillw(max(fflyBasin(q, seed), q.y - shore), 1.4);
  if (inside <= 0.0) return vec4(0.0);
  float depthT = clamp((shore - q.y) / 3.15, 0.0, 1.0);
  float rip = 0.35 + 0.65 * clamp(p_ripple, 0.0, 1.6);
  float phase = depthT * (9.0 + 2.4 * p_wave) - t
    + (0.55 + 0.40 * rip) * sin(q.x * (0.45 + 0.06 * p_wave) + seed * 6.283 + t)
    + 0.50 * rip * sin(q.x * 1.15 - seed * 4.0 + 2.0 * t);
  float swell = sin(phase);
  float band = 0.5 + 0.5 * swell;
  float crest = smoothstep(0.62, 0.96, swell * (0.55 + 0.45 * rip) + 0.08 * rip);
  float glint = smoothstep(0.70, 0.98,
    sin(phase * 2.0 + 1.3 * sin(q.x * 0.9 + seed * 5.0 + 2.0 * t)) * (0.55 + 0.45 * rip));
  vec3 deep = c0 * 0.60;
  vec3 mid = c1 * 0.50;
  vec3 body = mix(mid, deep, smoothstep(0.0, 0.70, depthT));
  body *= 0.86 + 0.18 * band;
  body = mix(body, c2 * 0.92, clamp(crest * 0.42 + glint * 0.30, 0.0, 1.0));
  float rim = smoothstep(0.0, 1.0, 1.0 - abs(q.y - shore - 0.045) / 0.12);
  body = mix(body, mix(c2, c1, 0.45) * 0.85, rim * 0.5 * inside);
  float a = inside * (EDGE >= 0.2 ? 0.93 : 1.0);
  return vec4(body, clamp(a, 0.0, 1.0));
}`,
});

/** Mirrored flickers of the fireflies, rippling and breaking into shimmering streaks in the water. */
export const mirroredFlickers = defineShape({
  name: 'mirrored-flickers',
  about: 'Blinking firefly lights mirrored in water, wobbling and breaking into shimmering reflected streaks.',
  params: {
    horizon: 0.35, count: 6, size: 1, blinkRate: 2, hover: 0.55, calm: 0, seed: 0.5,
    wave: 5, ripple: 0.9, shimmer: 1, streak: 1,
  },
  glsl: `${FIREFLY_LIB}
vec4 shape(vec2 uv) {
  vec2 q = uv * 3.15;
  float seed = p_seed;
  float calm = p_calm;
  float t = U * FTAU * (calm > 0.5 ? 1.0 : 2.0);
  float shore = fflyShore(q.x, seed, t, p_horizon);
  float inWater = fillw(max(fflyBasin(q, seed), q.y - shore), 1.4);
  if (inWater <= 0.0) return vec4(0.0);
  float rip = clamp(p_ripple, 0.0, 1.6);
  if (EDGE >= 0.2) {
    vec3 acc = vec3(0.0);
    float alpha = 0.0;
    for (int i = 0; i < 8; i++) {
      float fi = float(i);
      if (fi < p_count - 0.5) {
        vec2 c = fflyAnchor(fi, seed) + fflyHover(fi, seed, U, p_hover, calm);
        float blink = fflyBlink(fi, seed, U, p_blinkRate, calm);
        float lit = smoothstep(0.06, 0.32, blink);
        float g = fflySize(fi) * p_size;
        float ry = 2.0 * p_horizon - c.y;
        float tail = (0.24 + 0.44 * p_streak) * (0.6 + 0.4 * g);
        float wob = rip * (
          0.050 * sin(q.y * (2.6 + 0.6 * p_wave) + fi * 1.9 + t)
          + 0.024 * sin(q.y * (5.4 + 1.2 * p_wave) - fi * 2.7 + 2.0 * t)
        );
        float mx = c.x + wob;
        float dy = ry - q.y;
        float v = clamp(dy / max(tail, 0.001), 0.0, 1.0);
        float vMask = smoothstep(-0.03, 0.07, dy) * (1.0 - smoothstep(tail * 0.8, tail * 1.05, dy));
        float wq = (0.055 + 0.045 * (1.0 - v)) * g * (0.85 + 0.30 * p_shimmer);
        float dx = abs(q.x - mx);
        float hx = max(0.0, 1.0 - dx / (wq * 2.6));
        hx = hx * hx * (3.0 - 2.0 * hx);
        float bph = q.y * (14.0 + 4.0 * p_wave) + t + 1.3 * sin(mx * 1.5 + fi * 1.7 + seed * 5.0);
        float bandMask = mix(0.22, 1.0, smoothstep(0.25, 0.80, 0.5 + 0.5 * sin(bph)));
        float fall = 0.20 + 0.80 * pow(1.0 - v, 1.35);
        float inten = lit * hx * vMask * fall * bandMask * (0.50 + 0.50 * p_shimmer);
        float a = clamp(inten, 0.0, 0.96);
        float topT = clamp(1.0 - v, 0.0, 1.0);
        vec3 fc = mix(c0, c1, topT * 0.55);
        fc = mix(c2, fc, clamp(hx * 2.0, 0.0, 1.0));
        float w = a * (1.0 - alpha);
        acc += fc * w;
        alpha += w;
      }
    }
    return vec4(acc / max(alpha, 0.0001), clamp(alpha * inWater, 0.0, 1.0));
  }
  vec3 acc = vec3(0.0);
  float alpha = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < p_count - 0.5) {
      vec2 c = fflyAnchor(fi, seed) + fflyHover(fi, seed, U, p_hover, calm);
      float blink = fflyBlink(fi, seed, U, p_blinkRate, calm);
      float gate = step(0.16, blink);
      float g = fflySize(fi) * p_size;
      float ry = 2.0 * p_horizon - c.y;
      float tail = (0.22 + 0.40 * p_streak) * (0.65 + 0.35 * g);
      float wob = rip * 0.060 * sin(q.y * (3.0 + 0.7 * p_wave) + fi * 1.9 + t);
      float mx = c.x + wob;
      float dy = ry - q.y;
      if (dy > -0.04 && dy < tail) {
        float bandH = tail / 3.0;
        float seg = floor(max(dy, 0.0) / bandH);
        float segY = dy - seg * bandH;
        float gap = bandH * 0.66;
        if (segY < gap) {
          float h = fflyHash(fi, 21.0 + seg);
          float wq = (0.062 - 0.015 * seg) * (0.65 + 0.45 * g) * (0.80 + 0.30 * p_shimmer);
          float cxs = mx + (h - 0.5) * 0.14 + rip * 0.035 * sin(segY * 12.0 + fi * 2.1 + t);
          float bar = fillw(abs(q.x - cxs) - wq, 0.30) * fillw(abs(segY - gap * 0.5) - gap * 0.42, 0.09);
          float cov = bar * gate;
          vec3 fc = mix(c0, c1, (1.0 - clamp(seg / 2.0, 0.0, 1.0)) * 0.45);
          fc = mix(c2, fc, 0.25 + 0.25 * h);
          float w = cov * (1.0 - alpha);
          acc += fc * w;
          alpha += w;
        }
      }
    }
  }
  return vec4(acc / max(alpha, 0.0001), clamp(alpha * inWater, 0.0, 1.0));
}`,
});

/** The blinking fireflies hovering above the bog. */
export const swampFireflies = defineShape({
  name: 'swamp-fireflies',
  about: 'Blinking firefly lights hovering over a bog: soft halos in soft themes, crisp two-tone marks in flat ones.',
  params: { count: 6, size: 1, blinkRate: 2, hover: 0.55, glow: 1, calm: 0, seed: 0.5 },
  glsl: `${FIREFLY_LIB}
vec4 shape(vec2 uv) {
  vec2 q = uv * 3.15;
  float seed = p_seed;
  float calm = p_calm;
  if (EDGE >= 0.2) {
    vec3 acc = vec3(0.0);
    float alpha = 0.0;
    for (int i = 0; i < 8; i++) {
      float fi = float(i);
      if (fi < p_count - 0.5) {
        vec2 c = fflyAnchor(fi, seed) + fflyHover(fi, seed, U, p_hover, calm);
        float blink = fflyBlink(fi, seed, U, p_blinkRate, calm);
        float lit = smoothstep(0.06, 0.32, blink);
        float g = fflySize(fi) * p_size;
        float coreR = 0.120 * g * (0.72 + 0.28 * blink);
        float haloR = (0.175 + 0.120 * p_glow) * g * (0.5 + 0.5 * blink);
        float dist = length(q - c);
        float aCore = halo(dist, coreR) * lit;
        float aHalo = halo(dist, haloR) * lit * (0.45 + 0.55 * blink) * (0.65 + 0.35 * p_glow);
        vec3 fc = mix(c2, c0, clamp(aHalo * 2.0, 0.0, 1.0));
        fc = mix(fc, c1, clamp(aCore * 1.3, 0.0, 1.0));
        float a = clamp(max(aCore, aHalo), 0.0, 1.0);
        float w = a * (1.0 - alpha);
        acc += fc * w;
        alpha += w;
      }
    }
    return vec4(acc / max(alpha, 0.0001), clamp(alpha, 0.0, 1.0));
  }
  vec3 acc = vec3(0.0);
  float alpha = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < p_count - 0.5) {
      vec2 c = fflyAnchor(fi, seed) + fflyHover(fi, seed, U, p_hover, calm);
      float blink = fflyBlink(fi, seed, U, p_blinkRate, calm);
      float gate = step(0.16, blink);
      float g = fflySize(fi) * p_size;
      float R = 0.13 * g * (0.72 + 0.28 * blink);
      float haloR = R * (1.55 + 0.45 * p_glow + 0.45 * blink);
      float dist = length(q - c);
      float covH = fillw(dist - haloR, 0.6) * gate;
      float covC = fillw(dist - R, 0.25) * gate;
      float cov = max(covH, covC);
      vec3 fc = mix(c0, c1, covC);
      float w = cov * (1.0 - alpha);
      acc += fc * w;
      alpha += w;
    }
  }
  return vec4(acc / max(alpha, 0.0001), clamp(alpha, 0.0, 1.0));
}`,
});

/** Cattail reeds along the far shore (the scene's object part; 0 for none). */
export const swampReeds = defineShape({
  name: 'swamp-reeds',
  about: 'Cattail reeds standing in clumps along the far shore of a bog, swaying gently in the night air.',
  params: { horizon: 0.35, reeds: 1, calm: 0, seed: 0.5 },
  glsl: `${FIREFLY_LIB}
vec4 shape(vec2 uv) {
  vec2 q = uv * 3.15;
  if (p_reeds <= 0.01) return vec4(0.0);
  float seed = p_seed;
  float calm = p_calm;
  float t = U * FTAU * (calm > 0.5 ? 1.0 : 2.0);
  vec3 acc = vec3(0.0);
  float alpha = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float side = fi < 3.5 ? -1.0 : 1.0;
    float lane = fi < 3.5 ? fi : fi - 4.0;
    float h1 = fflyHash(fi, 31.0);
    float h2 = fflyHash(fi, 33.0);
    float h3 = fflyHash(fi, 35.0);
    float x0 = side * (1.55 + 0.36 * lane + 0.10 * h1);
    float H = (0.45 + 0.95 * h2) * p_reeds;
    float bend = side * (0.03 + 0.15 * h3);
    float sway = 0.07 * (calm > 0.5 ? 0.35 : 1.0) * sin(t + h1 * FTAU);
    float ty = (q.y - p_horizon) / max(H, 0.001);
    if (ty >= 0.0 && ty <= 1.0) {
      float curve = x0 + bend * pow(ty, 1.7) + sway * ty * ty;
      float dx = abs(q.x - curve);
      float hasHead = smoothstep(0.18, 0.42, h3);
      float head = smoothstep(0.56, 0.64, ty) * (1.0 - smoothstep(0.82, 0.90, ty)) * hasHead;
      float w = (0.058 + 0.024 * h1) * pow(1.0 - ty, 0.65) + 0.007 + 0.036 * head * (0.5 + 0.6 * h2);
      float cov = fillw(dx - w, 0.7);
      float edge = smoothstep(0.45 * w, w, dx);
      vec3 fc = mix(c0, c1, edge * 0.85);
      fc = mix(fc, c2, head * 0.72);
      float wgt = cov * (1.0 - alpha);
      acc += fc * wgt;
      alpha += wgt;
    }
  }
  return vec4(acc / max(alpha, 0.0001), clamp(alpha, 0.0, 1.0));
}`,
});
