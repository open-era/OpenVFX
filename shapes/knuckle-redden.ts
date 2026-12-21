// Shapes for ambient.knuckle-redden: a bare clenched fist, the red flush that spreads over its four knuckles on
// every squeeze, a warm halo behind the knuckle row, and the pressure ring that closes in around the hand.
import { defineShape } from '../core/define.ts';

export const knuckleFist = defineShape({
  name: 'knuckle-fist',
  about: 'A bare clenched fist seen from the knuckle side, its four knuckles lifting and tightening on a squeeze.',
  params: { squeeze: 0, layer: -1 },
  glsl: `
float rbox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float capsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec4 shape(vec2 uv) {
  float sq = clamp(p_squeeze, 0.0, 1.0);
  bool digit = p_layer >= 0.0 && p_layer < 4.0;
  if (digit) uv *= vec2(0.78, 0.79);
  float narrow = 1.0 - 0.055 * sq;
  vec2 q = vec2(uv.x / narrow, uv.y);
  float dF = 1.0e3;
  float crease = 0.0;
  float shade = 0.0;
  float gloss = 0.0;
  float edgeDark = 0.0;
  if (digit) {
    float fi = p_layer;
    float x = fi - 1.5;
    float ax = abs(x);
    float cx = x * 0.34;
    float top = 0.625 - 0.058 * ax - 0.011 * x + sq * (0.075 - 0.02 * ax);
    float bot = -0.205 + 0.025 * sq;
    float w = 0.166 - 0.012 * ax;
    float cy = 0.5 * (top + bot);
    float hh = 0.5 * (top - bot);
    vec2 lp = q - vec2(cx, cy);
    float d = rbox(lp, vec2(w, hh), 0.135);
    if (d < dF) dF = d;
    float inside = step(d, 0.0);
    vec2 kq = (q - vec2(cx, top - 0.105)) / vec2(w * 0.88, 0.085 + 0.075 * sq);
    float kr = length(kq);
    float mound = 1.0 - smoothstep(0.72, 1.08, kr);
    float hi = clamp(1.0 - length(kq - vec2(-0.12, 0.34)) * 0.95, 0.0, 1.0);
    gloss = max(gloss, hi * hi * mound * inside);
    float curveY = top - 0.265 - 0.03 * sq - 0.035 * (lp.x / w) * (lp.x / w);
    float fold = 1.0 - smoothstep(0.010, 0.036, abs(q.y - curveY));
    crease = max(crease, fold * inside * (1.0 - smoothstep(0.80, 1.0, abs(lp.x) / w)));
    edgeDark = max(edgeDark, smoothstep(0.62, 0.98, abs(lp.x) / w) * inside);
    shade = max(shade, mound * inside);
  }
  float dPalm = rbox(q - vec2(0.0, -0.115), vec2(0.545, 0.165), 0.125);
  float dWrist = rbox(q - vec2(0.0, -0.405), vec2(0.345, 0.155), 0.07);
  float dWrap = rbox(q - vec2(0.0, -0.60), vec2(0.47, 0.125), 0.062);
  vec2 ta = vec2(-0.585, -0.055 + 0.02 * sq);
  vec2 tb = vec2(0.235, -0.155 + 0.025 * sq);
  float dThumb = capsule(q, ta, tb, 0.148);
  float dBody = min(min(dF, dPalm), dWrist);
  float d = digit ? dF : (p_layer > 3.5 ? dThumb : min(dBody, dWrap));
  float inThumb = step(3.5, p_layer);
  float inWrap = step(dWrap, 0.0) * step(dWrap, dBody) * (1.0 - inThumb);
  float light = clamp(0.46 + 0.46 * q.y + 0.16 * q.x, 0.0, 1.0);
  vec3 col = mix(c0 * 0.82, c0, smoothstep(0.15, 0.75, light));
  col = mix(col, c1, 0.95 * smoothstep(0.42, 0.92, light));
  col = mix(col, c1, 0.5 * gloss);
  col = mix(col, c1, 0.22 * shade);
  col *= 1.0 - 0.42 * crease;
  col *= 1.0 - 0.16 * edgeDark;
  col *= 1.0 - 0.16 * (1.0 - smoothstep(0.0, 0.10, abs(q.y + 0.02))) * step(q.y, 0.04) * step(-0.16, q.y);
  vec2 ba = tb - ta;
  float bh = clamp(dot(q - ta, ba) / dot(ba, ba), 0.0, 1.0);
  vec2 on = ta + ba * bh;
  vec2 nrm = normalize(vec2(-ba.y, ba.x));
  float side = dot(q - on, nrm);
  vec3 tc = mix(c0 * 0.66, c1, smoothstep(-0.13, 0.11, side));
  tc = mix(tc, c1, 0.75 * smoothstep(0.055, 0.115, side) * (1.0 - smoothstep(0.115, 0.150, side)));
  col = mix(col, tc, inThumb);
  col *= 1.0 - 0.38 * (1.0 - smoothstep(0.0, 0.036, abs(dThumb + 0.012))) * step(0.0, dThumb) * step(dBody, 0.05);
  vec3 wc = mix(c2 * 0.58, c2, smoothstep(-0.71, -0.5, q.y));
  float stitch = 1.0 - smoothstep(0.008, 0.022, min(abs(q.y + 0.552), abs(q.y + 0.648)));
  wc *= 1.0 - 0.34 * stitch;
  wc = mix(wc, c1, 0.30 * (1.0 - smoothstep(0.0, 0.05, abs(q.y + 0.49))));
  col = mix(col, wc, inWrap);
  col *= 1.0 - 0.25 * (1.0 - smoothstep(0.0, 0.03, abs(q.y + 0.47))) * step(q.y, -0.42) * (1.0 - inWrap) * (1.0 - inThumb);
  return vec4(inked(col, d), fill(d));
}`,
});

export const knuckleFlush = defineShape({
  name: 'knuckle-flush',
  about: 'Four red flush blooms over the knuckle crests that spread and warm to a hot centre with each squeeze.',
  params: { squeeze: 0, heat: 0, spread: 1, finger: 0 },
  glsl: `
vec4 shape(vec2 uv) {
  float sq = clamp(p_squeeze, 0.0, 1.0);
  uv *= vec2(0.78, 0.79);
  float narrow = 1.0 - 0.05 * sq;
  vec2 q = vec2(uv.x / narrow, uv.y);
  float hr = max(p_heat, 0.0);
  float hc = clamp(hr, 0.0, 1.0);
  float sp = max(p_spread, 0.2);
  float grow = smoothstep(0.0, 0.16, hr);
  float best = 1.0e3;
  float cov = 0.0;
  vec3 col = c0;
  {
    float fi = p_finger;
    float x = fi - 1.5;
    float ax = abs(x);
    float cx = x * 0.34;
    float top = 0.625 - 0.058 * ax - 0.011 * x + sq * (0.05 - 0.015 * ax);
    vec2 c = vec2(cx, top - 0.125);
    float rx = min(0.155, (0.082 + 0.048 * hr * sp) * grow);
    float ry = min(0.12, (0.058 + 0.04 * hr * sp) * grow);
    rx = max(rx, 1.0e-4);
    ry = max(ry, 1.0e-4);
    vec2 e = (q - c) / vec2(rx, ry);
    float ang = atan(e.y, e.x);
    float wob = 1.0 + 0.07 * sin(ang * 3.0 + PLAY * 6.2831853 + fi * 1.7) + 0.04 * sin(ang * 5.0 - PLAY * 3.1 + fi);
    float rd = length(e) / wob;
    float d = (rd - 1.0) * min(rx, ry);
    if (d < best) {
      best = d;
      cov = fillw(d, 0.36);
      float t = clamp(rd, 0.0, 1.0);
      vec3 pc = mix(c0 * 0.82, c1, 1.0 - smoothstep(0.62, 1.0, t));
      pc = mix(pc, c2, (1.0 - smoothstep(0.06, 0.36, t)) * (0.28 + 0.4 * hc));
      pc *= 1.0 - 0.16 * smoothstep(0.72, 0.93, t) * (1.0 - smoothstep(0.93, 1.02, t));
      col = pc;
    }
  }
  return vec4(col, cov);
}`,
});

export const knuckleHeat = defineShape({
  name: 'knuckle-heat',
  about: 'A warm halo in soft styles and short comic heat rays in flat ones, flaring above the knuckles at peak squeeze.',
  params: { heat: 0, spread: 1 },
  glsl: `
vec4 shape(vec2 uv) {
  float hr = max(p_heat, 0.0);
  float hc = clamp(hr, 0.0, 1.0);
  float sp = max(p_spread, 0.2);
  float grow = smoothstep(0.0, 0.22, hr);
  if (EDGE > 0.2) {
    vec2 q = uv * vec2(1.0, 1.25);
    float ang = atan(q.y, q.x);
    float wob = 1.0 + 0.065 * sin(ang * 3.0 + PLAY * 6.2831853) + 0.04 * sin(ang * 5.0 - PLAY * 3.7);
    float r = length(q) / wob;
    float R = (0.34 + 0.30 * hc) * (0.72 + 0.28 * sp) * grow;
    float x = clamp(1.0 - r / max(R, 1.0e-3), 0.0, 1.0);
    float a = pow(x, 1.7) * (0.35 + 0.65 * hc);
    return vec4(mix(c0, c1, x * x), a);
  }
  float best = 1.0e3;
  vec3 col = c0;
  float a = 0.0;
  for (int i = 0; i < 5; i++) {
    float a0 = 1.5707963 + (float(i) - 2.0) * 0.38;
    vec2 dir = vec2(cos(a0), sin(a0));
    vec2 loc = vec2(dot(uv, dir), dot(uv, vec2(-dir.y, dir.x)));
    float r0 = 0.14 + 0.05 * hc + 0.02 * sin(float(i) * 2.1 + PLAY * 6.2831853);
    float len = (0.20 + 0.24 * hc) * (0.72 + 0.28 * sp);
    float t = clamp((loc.x - r0) / max(len, 1.0e-4), 0.0, 1.0);
    float halfw = (0.058 + 0.04 * hc) * (1.0 - 0.9 * t) * grow;
    float dt = max(abs(loc.y) - halfw, max(r0 - loc.x, loc.x - (r0 + len)));
    if (dt < best) {
      best = dt;
      col = mix(c0, c1, t * t);
      a = fillw(dt, 0.18);
    }
  }
  return vec4(col, a);
}`,
});

export const squeezeRing = defineShape({
  name: 'knuckle-squeeze-ring',
  about: 'A pressure ring closing in around the fist with four inward tension ticks.',
  params: { radius: 0.8, width: 0.1, squeeze: 0, aspect: 1.05, ticks: 1 },
  glsl: `
vec4 shape(vec2 uv) {
  if (p_width <= 0.002 || p_radius <= 0.02) return vec4(0.0);
  vec2 q = uv * vec2(1.0, 1.0 / max(p_aspect, 0.4));
  float r = length(q);
  float ang = atan(q.y, q.x);
  float wob = 1.0 + 0.028 * sin(ang * 3.0 + PLAY * 6.2831853) + 0.018 * cos(ang * 2.0 - PLAY * 4.0);
  float rr = r / wob;
  float d = abs(rr - p_radius) - p_width * 0.5;
  float a = fillw(d, max(p_width * 1.2, 0.05));
  vec3 col = mix(c0, c1, 1.0 - smoothstep(p_radius - p_width * 0.5, p_radius + p_width * 0.5, rr));
  if (p_ticks > 0.5) {
    float sq = clamp(p_squeeze, 0.0, 1.0);
    for (int i = 0; i < 4; i++) {
      float a0 = 0.7853982 + float(i) * 1.5707963;
      vec2 dir = vec2(cos(a0), sin(a0));
      vec2 loc = vec2(dot(q, dir), dot(q, vec2(-dir.y, dir.x)));
      float r0 = p_radius + p_width * 0.95;
      float len = p_width * (0.9 + 0.8 * sq);
      float t = clamp((loc.x - r0) / max(len, 1.0e-4), 0.0, 1.0);
      float halfw = p_width * 0.30 * (0.16 + 0.84 * t);
      float dt = max(abs(loc.y) - halfw, max(r0 - loc.x, loc.x - (r0 + len)));
      float ta = fillw(dt, max(len * 0.55, 0.02));
      if (ta > a) {
        a = ta;
        col = c1;
      }
    }
  }
  return vec4(col, a);
}`,
});
