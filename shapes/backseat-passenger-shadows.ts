import { defineShape } from '../core/define.ts';

// Shared layout of the seated passengers, so the upright riders and their cast shadows line up.
// Uses p_count, p_hw (half seat width in effect units) and p_seed from each shape.
const RIDER_LAYOUT = `float riderN() { return max(floor(p_count + 0.5), 1.0); }
float riderStep() {
  float n = riderN();
  return n > 1.5 ? 2.0 * p_hw * 0.66 / (n - 1.0) : 0.0;
}
float riderX(float i) {
  float n = riderN();
  float j = hash21(vec2(i + 1.7, p_seed)) - 0.5;
  return (i - (n - 1.0) * 0.5) * riderStep() + j * 0.07 * p_hw;
}
float riderScale(float i) { return 0.93 + 0.13 * hash21(vec2(i + 5.3, p_seed + 1.7)); }
float riderKind(float i) { return hash21(vec2(i + 9.1, p_seed + 4.3)); }`;

const SDF = `float smin2(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float sdBox(vec2 p, vec2 h, float r) {
  vec2 q = abs(p) - h + r;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float sdSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * t) - r;
}
float sdAxis(float a, float b, float a0, float a1, float r) {
  float t = clamp((a - a0) / max(a1 - a0, 1e-4), 0.0, 1.0);
  return length(vec2(a - mix(a0, a1, t), b)) - r;
}`;

// The padded bench cushion top that receives the window light and the cast shadows.
export const benchLeather = defineShape({
  name: 'backseat-bench',
  about: 'The padded vinyl cushion of a bus backseat, pleated into channels with seams, grain and a piped edge.',
  params: { hw: 1.8, hd: 0.52, k: 1, live: 1, channels: 6, grain: 7 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  float g = clamp(p_live, 0.0, 1.2);
  vec2 seat = vec2(uv.x * p_hw, uv.y * p_hd);
  vec2 he = vec2(p_hw - 0.05 * p_k, p_hd - 0.05 * p_k) * g;
  float rr = 0.09 * p_k * g;
  float d = sdBox(seat, max(he, vec2(0.001)), max(rr, 0.001));
  vec2 sp = seat / max(g, 0.05);
  float pw = 0.045 * p_k;
  float cx = (sp.x / p_hw * 0.5 + 0.5) * p_channels;
  float fx = fract(cx);
  float pe = min(fx, 1.0 - fx) * (2.0 * p_hw / p_channels);
  float seam = 1.0 - smoothstep(pw * 0.35, pw, pe);
  float backSeam = 1.0 - smoothstep(pw * 0.35, pw, abs(sp.y - (p_hd - 0.17 * p_k)));
  float frontSeam = 1.0 - smoothstep(pw * 0.35, pw, abs(sp.y + (p_hd - 0.11 * p_k)));
  seam = max(seam, max(backSeam, frontSeam));
  float n1 = vnoise(vec2(sp.x * (9.0 / p_k), sp.y * (9.0 / p_k)) + vec2(p_grain, p_grain * 0.7));
  float n2 = vnoise(vec2(sp.x * (26.0 / p_k), sp.y * (26.0 / p_k)) + vec2(3.1, p_grain * 0.3));
  float lit = clamp(0.46 + 0.26 * (sp.x / p_hw) - 0.24 * (sp.y / p_hd) + 0.12 * n1, 0.0, 1.0);
  vec3 base = mix(c0, c1, lit);
  base *= 0.90 + 0.16 * n1 + 0.05 * n2;
  base = mix(base, c0 * 0.42, 0.55 * seam);
  float crease = 1.0 - smoothstep(pw, pw * 2.9, pe);
  base = mix(base, c2, 0.48 * crease * (1.0 - seam));
  float rim = 1.0 - smoothstep(0.012 * p_k * g, 0.10 * p_k * g, -d);
  base = mix(base, c2, 0.78 * rim);
  float ds = d / max(0.5 * (p_hw + p_hd), 1e-3);
  return vec4(inked(base, ds), fillw(ds, 0.22));
}`,
});

// The warm light of the side windows sliding across the cushion as the bus rolls on and the sun sinks.
export const windowLight = defineShape({
  name: 'backseat-window-light',
  about: 'Two sunlit bus window panes with a sash bar sliding and shearing across the backseat cushion.',
  params: { hw: 1.8, hd: 0.52, k: 1, live: 1, panes: 2, pw: 0.58, gap: 0.17, ph: 0.37, py: 0.015, barY: 0.15, shift: 0.42, shear: 0.06, warm: 0, bright: 1 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  float g = clamp(p_live, 0.0, 1.2);
  vec2 seat = vec2(uv.x * p_hw, uv.y * p_hd);
  vec2 sp = seat / max(g, 0.05);
  vec2 w = vec2(sp.x - p_shift + p_shear * sp.y, sp.y);
  float pitch = p_pw + p_gap;
  float total = p_panes * p_pw + (p_panes - 1.0) * p_gap;
  float x0 = w.x + total * 0.5;
  float cell = floor(x0 / pitch);
  float band = step(-0.001, x0) * step(cell + 0.5, p_panes);
  float fx = x0 - cell * pitch - p_pw * 0.5;
  float pane = sdBox(vec2(fx, w.y - p_py), vec2(p_pw * 0.5, p_ph), 0.09 * p_k);
  float bar = sdBox(vec2(fx, w.y - p_barY), vec2(p_pw * 0.5 + 0.02 * p_k, 0.035 * p_k), 0.02 * p_k);
  pane = max(pane, -bar);
  pane = mix(200.0, pane, band);
  vec2 he = vec2(p_hw - 0.055 * p_k, p_hd - 0.055 * p_k) * g;
  float rr = 0.09 * p_k * g;
  float cd = sdBox(seat, max(he, vec2(0.001)), max(rr, 0.001));
  float softK = smoothstep(0.2, 0.6, EDGE);
  float pen = 0.042 * p_k * g;
  float clipSoft = 1.0 - smoothstep(-0.014 * p_k * g, 0.014 * p_k * g, cd);
  float clipHard = fillw(cd / max(0.5 * (p_hw + p_hd), 1e-3), 0.35);
  float clipA = mix(clipHard, clipSoft, softK);
  float dsh = max(pane, cd);
  float ds = dsh / max(0.5 * (p_hw + p_hd), 1e-3);
  float hard = fillw(ds, 0.3);
  float softA = 1.0 - smoothstep(-pen, pen, pane);
  float a = mix(hard, softA * clamp(0.5 + 0.42 * p_bright, 0.0, 0.96), softK) * clipA;
  float warm = clamp(p_warm, 0.0, 1.0);
  float inner = 1.0 - smoothstep(-0.26 * p_k, -0.02 * p_k, pane);
  vec3 hot = mix(c2, c0, clamp(0.22 + 0.55 * warm + 0.35 * inner, 0.0, 1.0));
  vec3 col = mix(c1, hot, 0.28 + 0.72 * inner);
  return vec4(col, a);
}`,
});

// The seated passengers of the backseat, drawn upright in space as backlit silhouettes.
export const seatedRiders = defineShape({
  name: 'backseat-riders',
  about: 'Seated bus passengers in silhouette with rim light from the window side, some capped or carrying bags.',
  params: { count: 3, hw: 1.8, hh: 0.56, k: 1, breadth: 1, seed: 3, live: 1, tone: 0.11 },
  glsl: `${SDF}
${RIDER_LAYOUT}
vec4 shape(vec2 uv) {
  float g = clamp(p_live, 0.0, 1.2);
  vec2 rp = vec2(uv.x * p_hw * g, (uv.y + 1.0) * p_hh * g);
  float d = 60.0;
  float rim = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, riderN());
    float sc = riderScale(fi);
    float w = max(p_breadth * sc * g, 1e-3);
    float hs = max(p_k * sc * g, 1e-3);
    vec2 rel = vec2(rp.x - riderX(fi) * g, rp.y);
    float kind = riderKind(fi);
    float hx = (hash21(vec2(fi + 2.9, p_seed + 6.1)) - 0.5) * 0.12 * w;
    float s = sdBox(vec2(rel.x, rel.y - 0.10 * hs), vec2(0.33 * w, 0.115 * hs), 0.075 * w);
    s = smin2(s, sdBox(vec2(rel.x, rel.y - 0.295 * hs), vec2(0.26 * w, 0.14 * hs), 0.095 * w), 0.07 * w);
    s = smin2(s, sdSeg(rel, vec2(-0.275 * w, 0.465 * hs), vec2(0.275 * w, 0.465 * hs), 0.10 * w), 0.07 * w);
    s = smin2(s, sdSeg(rel, vec2(0.0, 0.55 * hs), vec2(hx, 0.65 * hs), 0.07 * w), 0.04 * w);
    s = smin2(s, length(rel - vec2(hx, 0.79 * hs)) - 0.15 * w, 0.04 * w);
    s = smin2(s, sdSeg(rel, vec2(-0.305 * w, 0.44 * hs), vec2(-0.225 * w, 0.16 * hs), 0.065 * w), 0.05 * w);
    s = smin2(s, sdSeg(rel, vec2(0.305 * w, 0.44 * hs), vec2(0.225 * w, 0.16 * hs), 0.065 * w), 0.05 * w);
    s = smin2(s, sdSeg(rel, vec2(-0.19 * w, 0.13 * hs), vec2(0.15 * w, 0.115 * hs), 0.06 * w), 0.05 * w);
    float extra = 60.0;
    if (kind < 0.34) {
      extra = sdSeg(rel, vec2(hx - 0.05 * w, 0.855 * hs), vec2(hx + 0.24 * w, 0.845 * hs), 0.03 * w);
      extra = min(extra, length(rel - vec2(hx, 0.84 * hs)) - 0.148 * w);
    } else if (kind < 0.67) {
      extra = length(rel - vec2(hx, 0.925 * hs)) - 0.08 * w;
      extra = min(extra, length(rel - vec2(hx - 0.10 * w, 0.80 * hs)) - 0.085 * w);
    } else {
      extra = length(rel - vec2(-0.40 * w, 0.23 * hs)) - 0.10 * w;
      extra = min(extra, sdSeg(rel, vec2(-0.30 * w, 0.43 * hs), vec2(-0.37 * w, 0.28 * hs), 0.03 * w));
    }
    s = smin2(s, extra, 0.05 * w);
    float softK = smoothstep(0.2, 0.6, EDGE);
    float side = clamp(0.5 - 0.5 * rel.x / max(0.36 * w, 1e-3), 0.0, 1.0);
    float up = clamp((rel.y / hs - 0.52) / 0.45, 0.0, 1.0);
    float band = step(s, 0.0) * (1.0 - smoothstep(0.0, mix(0.02, 0.06, softK) * w, -s));
    float f = band * (0.72 * side + 0.28 * up);
    d = min(d, mix(60.0, s, on));
    rim = max(rim, f * on);
  }
  float ds = d / max(0.5 * (p_hw + p_hh), 1e-3);
  float softR = smoothstep(0.2, 0.6, EDGE);
  vec3 body = c0 * p_tone * (0.84 + 0.16 * clamp(rp.y / max(p_hh, 1e-3), 0.0, 1.2));
  vec3 col = mix(body, c1 * 0.95, clamp(rim, 0.0, 1.0) * mix(0.34, 0.6, softR));
  return vec4(inked(col, ds), fillw(ds, 0.35));
}`,
});

// The passengers' cast shadows smeared across the cushion along the light as the sun lowers.
export const backseatShade = defineShape({
  name: 'backseat-shade',
  about: 'The soft cast shadows of seated passengers stretching across the backseat cushion as the low sun sinks.',
  params: { count: 3, hw: 1.8, hd: 0.52, k: 1, breadth: 1, seed: 3, live: 1, len: 0.82, hip: 0.29, lean: 0.22, soft: 0.6, shade: 1 },
  glsl: `${SDF}
${RIDER_LAYOUT}
vec4 shape(vec2 uv) {
  float g = clamp(p_live, 0.0, 1.2);
  vec2 seat = vec2(uv.x * p_hw, uv.y * p_hd);
  vec2 dir = vec2(sin(p_lean), -cos(p_lean));
  vec2 perp = vec2(-dir.y, dir.x);
  float d = 60.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, riderN());
    float sc = riderScale(fi);
    float w = max(p_breadth * sc * g, 1e-3);
    float L = max(p_len * sc * g, 0.02);
    vec2 rel = seat - vec2(riderX(fi), p_hip) * g;
    float a = dot(rel, dir);
    float b = dot(rel, perp);
    float s = sdAxis(a, b, -0.03 * L, 0.07 * L, 0.26 * w);
    s = smin2(s, sdAxis(a, b, 0.08 * L, 0.50 * L, 0.195 * w), 0.06 * w);
    s = smin2(s, sdAxis(a, b, 0.51 * L, 0.58 * L, 0.285 * w), 0.05 * w);
    s = smin2(s, sdAxis(a, b, 0.63 * L, 0.75 * L, 0.06 * w), 0.035 * w);
    s = smin2(s, sdAxis(a, b, 0.81 * L, 0.90 * L, 0.145 * w), 0.04 * w);
    float kind = riderKind(fi);
    float extra = 60.0;
    if (kind < 0.34) extra = sdAxis(a, b, 0.74 * L, 0.78 * L, 0.18 * w);
    else if (kind < 0.67) extra = length(vec2(a - 0.75 * L, b - 0.10 * w)) - 0.08 * w;
    else extra = sdAxis(a, b, 0.04 * L, 0.12 * L, 0.30 * w);
    s = smin2(s, extra, 0.05 * w);
    d = min(d, mix(60.0, s, on));
  }
  vec2 he = vec2(p_hw - 0.05 * p_k, p_hd - 0.05 * p_k) * g;
  float rr = 0.09 * p_k * g;
  float cd = sdBox(seat, max(he, vec2(0.001)), max(rr, 0.001));
  float softK = smoothstep(0.2, 0.6, EDGE);
  float pen = p_soft * p_k * (0.018 + 0.075 * clamp((p_hd - uv.y * p_hd) / max(2.0 * p_hd, 1e-3), 0.0, 1.0));
  float unit = max(0.5 * (p_hw + p_hd), 1e-3);
  float clipSoft = 1.0 - smoothstep(-0.012 * p_k * g, 0.012 * p_k * g, cd);
  float clipHard = fillw(cd / unit, 0.35);
  float clipA = mix(clipHard, clipSoft, softK);
  float hardS = fillw(d / unit, 0.4);
  float softS = (1.0 - smoothstep(-pen, pen, d)) * 0.86;
  float a = mix(hardS, softS, softK) * clipA;
  vec3 tone = mix(c1, c0, clamp(p_shade, 0.0, 1.0));
  return vec4(tone, a);
}`,
});
