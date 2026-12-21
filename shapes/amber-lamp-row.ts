import { defineShape } from '../core/index.ts';

// Shapes for light.amber-lamp-row: a row of standing lamps receding into depth on the ground.
// Each lamp's state comes from p_phase and its rank in the row: cool before, warm after, with a flare in between.
// Colours are only ever the layer's roles (c0, c1, c2). Loops run a fixed seven lamps and mask the unused ones
// with a 0/1 factor, so derivatives stay well-defined on every GPU.

/** Row layout shared by every shape: perspective layout, per-lamp timing, flicker and play-seed variation. */
const LAYOUT = `float lT(float fi) { return fi / max(p_count - 1.0, 1.0); }
float lS(float fi) { return 1.0 - 0.32 * lT(fi); }
float lX(float fi) { return (lT(fi) - 0.5) * p_spacing * (p_count - 1.0); }
float lY(float fi) { return p_baseY + lT(fi) * p_depth * 0.34; }
float lHead(float fi) { return lY(fi) + p_height * lS(fi) * (0.94 + 0.12 * hash21(vec2(fi + 1.0, fract(PLAY * 9.17)))); }
float lRank(float fi) { return mix(fi, p_count - 1.0 - fi, step(0.5, p_reverse)); }
float lProg(float fi) { return clamp((p_phase - lRank(fi)) / max(p_flip, 0.001), 0.0, 1.0); }
float lMix(float fi) { float q = lProg(fi); return q * q * (3.0 - 2.0 * q); }
float lFlick(float fi) { return 1.0 - p_flicker * (0.5 + 0.5 * sin(T * 19.0 + fi * 2.71 + PLAY * 6.28) * sin(T * 8.3 + fi * 1.93 + PLAY * 3.1)); }`;

const PARAMS = {
  count: 5, spacing: 0.9, depth: 1.2, height: 1.15, glowSize: 0.52,
  phase: -1, flip: 0.75, reverse: 0, flicker: 0.3,
  halfW: 2.8, halfH: 1.2, fade: 1, unit: 1, baseY: -0.8,
};

/** The standing lamp structures: plinth, tapered post, lantern cap and the glass globe at the top. */
export const lampRow = defineShape({
  name: 'amber-lamp-row',
  about: 'A row of standing lamp posts with glass globes that turn from a cool light to a warm one, each reflecting its own state.',
  params: PARAMS,
  glsl: `${LAYOUT}
vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(p_halfW, p_halfH);
  vec3 col = vec3(0.0);
  float cov = 0.0;
  float f = max(p_fade, 0.0001);
  float on = step(0.003, p_fade);
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float live = step(fi, p_count - 0.5);
    float s = lS(fi);
    float bx = lX(fi);
    float by = lY(fi);
    float hy = by + (lHead(fi) - by) * f;
    float sc = p_unit * s * f;
    float km = lMix(fi);
    float fl = lFlick(fi);
    vec3 state = mix(c0, c1, km) * fl;
    // Ground plinth.
    float plD = (length(vec2((w.x - bx) / (0.17 * sc), (w.y - by - 0.04 * sc) / (0.07 * sc))) - 1.0) * 0.07 * sc;
    // Tapered post from the plinth up toward the lantern.
    float pLo = by + 0.03 * sc;
    float pHi = max(hy - 0.05 * sc, pLo + 0.001);
    float ty = clamp((w.y - pLo) / (pHi - pLo), 0.0, 1.0);
    float hw = mix(0.066, 0.032, ty) * sc;
    float postD = max(abs(w.x - bx) - hw, max(pLo - w.y, w.y - pHi));
    // Lantern cap over the glass.
    float cy = w.y - hy;
    float capHalf = mix(0.085, 0.125, clamp((cy - 0.17 * sc) / max(0.09 * sc, 1e-4), 0.0, 1.0)) * sc;
    float capD = max(abs(w.x - bx) - capHalf, max(0.15 * sc - cy, cy - 0.27 * sc));
    float sd = min(min(plD, postD), capD);
    vec3 metal = mix(state * 0.28, state * 0.58, 0.5 + 0.45 * clamp((w.x - bx) / max(0.07 * sc, 1e-4), -1.0, 1.0)) + c2 * 0.04;
    metal = inked(metal, sd);
    float scov = fillw(sd, 0.07) * on * live;
    col = mix(col, metal, scov);
    cov = max(cov, scov);
    // Glass globe: hot toward its centre, shaded at the rim.
    float rH = 0.19 * sc;
    vec2 g = w - vec2(bx, hy);
    float rg = length(g);
    float bd = rg - rH;
    float rr = clamp(rg / max(rH, 1e-4), 0.0, 1.0);
    vec3 glass = mix(state, mix(state, c2, 0.7), 0.6 * (1.0 - rr) * (1.0 - rr));
    glass = mix(glass, state * 0.6, smoothstep(0.8, 1.0, rr));
    glass = inked(glass, bd);
    float gc = fillw(bd, 0.13) * on * live;
    col = mix(col, glass, gc);
    cov = max(cov, gc);
  }
  return vec4(col, cov);
}`,
});

/** Soft halos around each lamp head in soft themes; solid glowing discs with a hot centre in flat themes. */
export const lampGlow = defineShape({
  name: 'amber-lamp-glow',
  about: 'Glow halos around a row of lamp heads, each one cooling or warming with its lamp.',
  params: PARAMS,
  glsl: `${LAYOUT}
vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(p_halfW, p_halfH);
  vec3 col = vec3(0.0);
  float cov = 0.0;
  float asum = 0.0;
  vec3 csum = vec3(0.0);
  float best = 1e9;
  float f = max(p_fade, 0.0001);
  float on = step(0.003, p_fade);
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float live = step(fi, p_count - 0.5);
    float s = lS(fi);
    float bx = lX(fi);
    float by = lY(fi);
    float hy = by + (lHead(fi) - by) * f;
    float km = lMix(fi);
    float pr = lProg(fi);
    float pulse = 4.0 * pr * (1.0 - pr);
    float fl = lFlick(fi) * (1.0 + 0.45 * pulse);
    vec3 state = mix(c0, c1, km);
    float R = max(p_glowSize * s * f, 1e-4);
    vec2 g = w - vec2(bx, hy);
    float rr = length(g);
    if (EDGE > 0.2) {
      float inner = halo(rr, R * 0.62);
      float outer = halo(rr, R * 1.32);
      float a = (0.78 * outer + 0.55 * inner) * fl * p_fade * live;
      vec3 gc = mix(state, c2, clamp(0.45 * inner + 0.30 * pulse, 0.0, 1.0));
      csum += gc * a;
      asum += a;
    } else {
      float rd = rr - R * 0.82;
      float dc = fillw(rd, 0.3) * on * live;
      if (dc > 0.0 && rr / R < best) {
        best = rr / R;
        float inner = 1.0 - smoothstep(0.16, 0.7, rr / R);
        vec3 gc = mix(state, c2, 0.62 * inner);
        float rim = smoothstep(-0.055 * p_unit * s * f, -0.012 * p_unit * s * f, rd);
        gc = mix(gc, state * 0.62, rim);
        gc = inked(gc, rd);
        gc *= fl;
        col = gc;
        cov = dc;
      }
    }
  }
  if (EDGE > 0.2) {
    if (asum < 0.001) return vec4(col, 0.0);
    return vec4(csum / max(asum, 0.001), clamp(asum, 0.0, 1.0));
  }
  return vec4(col, cov);
}`,
});

/** Ground pools of light under the lamps: foreshortened ellipses that lie flat on the floor in 3D. */
export const lampPools = defineShape({
  name: 'amber-lamp-pools',
  about: 'Soft pools of light on the ground under a row of lamps, each pool the colour of the lamp above it.',
  params: PARAMS,
  glsl: `${LAYOUT}
vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(p_halfW, p_halfH);
  vec3 col = vec3(0.0);
  float cov = 0.0;
  float asum = 0.0;
  vec3 csum = vec3(0.0);
  float best = 1e9;
  float f = max(p_fade, 0.0001);
  float on = step(0.003, p_fade);
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float live = step(fi, p_count - 0.5);
    float s = lS(fi);
    float bx = lX(fi);
    float by = lY(fi);
    float km = lMix(fi);
    float fl = lFlick(fi);
    vec3 state = mix(c0, c1, km) * fl;
    float rx = max(p_glowSize * 0.88 * s * f, 1e-4);
    float ry = rx * 0.40;
    vec2 d = w - vec2(bx, by);
    float q = length(vec2(d.x / rx, d.y / ry));
    if (EDGE > 0.2) {
      float soft = halo(max(q - 0.06, 0.0) * ry, ry * 0.95);
      float core = halo(q, 0.72);
      float a = (0.62 * soft + 0.42 * core) * fl * p_fade * live;
      vec3 pc = mix(state, c2, clamp(0.40 * core, 0.0, 1.0));
      csum += pc * a;
      asum += a;
    } else {
      float gx = d.x / max(rx * rx, 1e-5);
      float gy = d.y / max(ry * ry, 1e-5);
      float grd = max(length(vec2(gx, gy)), 1e-3);
      float dd = (q - 1.0) / grd;
      float dc = fillw(dd, 0.4) * on * live;
      if (dc > 0.0 && q < best) {
        best = q;
        vec3 pc = mix(state, c2, 0.55 * (1.0 - smoothstep(0.14, 0.7, q)));
        pc = mix(pc, state * 0.62, smoothstep(0.74, 0.97, q));
        col = pc;
        cov = dc;
      }
    }
  }
  if (EDGE > 0.2) {
    if (asum < 0.001) return vec4(col, 0.0);
    return vec4(csum / max(asum, 0.001), clamp(asum, 0.0, 1.0));
  }
  return vec4(col, cov);
}`,
});

/** The flare at a lamp head as it changes colour: an expanding ring and a four-point sparkle. */
export const lampFlare = defineShape({
  name: 'amber-lamp-flare',
  about: 'A brief expanding ring and four-point sparkle at each lamp head as it flips colour.',
  params: PARAMS,
  glsl: `${LAYOUT}
vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(p_halfW, p_halfH);
  vec3 col = vec3(0.0);
  float cov = 0.0;
  float asum = 0.0;
  vec3 csum = vec3(0.0);
  float best = 1e9;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float live = step(fi, p_count - 0.5);
    float s = lS(fi);
    float bx = lX(fi);
    float hy = lHead(fi);
    float R = max(p_glowSize * s, 1e-4);
    float ww = (p_phase - lRank(fi)) / max(p_flip, 0.01);
    float ok = live * step(0.0001, ww) * (1.0 - step(1.899, ww));
    float q = clamp(ww / 1.9, 0.0, 1.0);
    vec2 g = w - vec2(bx, hy);
    float rr = length(g);
    float rad = mix(0.32, 1.40, pow(q, 0.62)) * R;
    vec2 gp = g / R;
    float st = 0.80 * (1.0 - q) * (1.0 - q * 0.25);
    float dia = min(abs(gp.x) * 0.66 + abs(gp.y), abs(gp.y) * 0.66 + abs(gp.x));
    float sd = (dia - st) * R * 0.85;
    if (EDGE > 0.2) {
      float tw = 0.10 * p_unit * s * (1.0 - q);
      float env = pow(1.0 - q, 1.5);
      float ar = (1.0 - smoothstep(0.0, tw * 1.7 + 0.02 * p_unit * s, abs(rr - rad))) * env * 0.9 * ok;
      float ast = fillw(sd, 0.3) * pow(1.0 - q, 1.2) * ok;
      csum += mix(c0, c1, 0.15) * ar + mix(c0, c1, 0.45) * ast;
      asum += ar + ast;
    } else {
      float tw = 0.13 * p_unit * s * pow(1.0 - q, 0.9);
      float pixW = PIXEL * p_halfH * 0.7;
      float wR = max(tw, pixW);
      float lifeR = pixW > 0.0 ? step(q, 0.72) : step(0.006 * p_unit * s, tw);
      float rc = fillw(abs(rr - rad) - wR, 0.08) * lifeR * ok;
      float sdc = fillw(sd, 0.14) * step(0.012, st) * ok;
      if ((rc > 0.0 || sdc > 0.0) && q < best) {
        best = q;
        if (rc >= sdc) { col = mix(c0, c1, 0.1); cov = rc; } else { col = mix(c0, c1, 0.3); cov = sdc; }
      }
    }
  }
  if (EDGE > 0.2) {
    if (asum < 0.001) return vec4(col, 0.0);
    return vec4(csum / max(asum, 0.001), clamp(asum, 0.0, 1.0));
  }
  return vec4(col, cov);
}`,
});

/** The ring that races outward across the floor under a lamp as it flips, lying flat on the ground in 3D. */
export const lampPulse = defineShape({
  name: 'amber-lamp-pulse',
  about: 'An expanding ring on the floor beneath each lamp as it changes colour.',
  params: PARAMS,
  glsl: `${LAYOUT}
vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(p_halfW, p_halfH);
  vec3 col = vec3(0.0);
  float cov = 0.0;
  float asum = 0.0;
  vec3 csum = vec3(0.0);
  float best = 1e9;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float live = step(fi, p_count - 0.5);
    float s = lS(fi);
    float bx = lX(fi);
    float by = lY(fi);
    float ww = (p_phase - lRank(fi)) / max(p_flip, 0.01);
    float ok = live * step(0.0001, ww) * (1.0 - step(2.399, ww));
    float q = clamp(ww / 2.4, 0.0, 1.0);
    float rx = max(p_glowSize * 0.88 * s, 1e-4);
    float ry = rx * 0.40;
    vec2 d = w - vec2(bx, by);
    float qq = length(vec2(d.x / rx, d.y / ry));
    float gx = d.x / max(rx * rx, 1e-5);
    float gy = d.y / max(ry * ry, 1e-5);
    float grd = max(length(vec2(gx, gy)), 1e-3);
    float rad = mix(0.45, 1.5, pow(q, 0.6));
    float ed = abs(qq - rad) / grd;
    if (EDGE > 0.2) {
      float tw = 0.085 * p_unit * s * (1.0 - q);
      float a = (1.0 - smoothstep(0.0, tw * 2.0 + 0.02 * p_unit * s, ed)) * pow(1.0 - q, 1.4) * 0.95 * ok;
      csum += mix(c0, c1, 0.12) * a;
      asum += a;
    } else {
      float tw = 0.11 * p_unit * s * pow(1.0 - q, 0.95);
      float pixW = PIXEL * p_halfH * 0.7;
      float wR = max(tw, pixW);
      float lifeR = pixW > 0.0 ? step(q, 0.74) : step(0.008 * p_unit * s, tw);
      float rc = fillw(ed - wR, 0.1) * lifeR * ok;
      if (rc > 0.0 && q < best) {
        best = q;
        col = mix(c0, c1, 0.1);
        cov = rc;
      }
    }
  }
  if (EDGE > 0.2) {
    if (asum < 0.001) return vec4(col, 0.0);
    return vec4(csum / max(asum, 0.001), clamp(asum, 0.0, 1.0));
  }
  return vec4(col, cov);
}`,
});
