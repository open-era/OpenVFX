import { defineShape } from '../core/define.ts';

// Shapes for the moonlit wheat field: the tilled soil bed, the pale sheen across its furrows, the standing wheat
// rows, the cast shadows lying on the soil, and the moon itself. Every shape works in its own quad coordinates, so
// the core's scale and the effect's own size curves reach them.

/** Tilled soil bed with furrowed ridges and clods, lit from the upper left by the moon. */
export const cropField = defineShape({
  name: 'moonlit-crop-field',
  about: 'A rounded patch of tilled soil with moonlit furrow ridges and clods.',
  params: { rows: 7, seed: 1, sheen: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 b = abs(uv) - vec2(0.80, 0.78);
  float bed = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.09;
  float lane = (uv.y * 0.5 + 0.5) * p_rows;
  float wav = 0.11 * sin(uv.x * 2.4 + p_seed * 3.1) + 0.045 * sin(uv.x * 5.7 + 2.0 + p_seed);
  float ridge = abs(fract(lane + wav * 0.38) - 0.5);
  float crest = 1.0 - smoothstep(0.08, 0.40, ridge);
  float trough = smoothstep(0.32, 0.50, ridge);
  float grain = hash21(floor(uv * vec2(74.0, 52.0)) + p_seed * 7.3);
  float fine = vnoise(uv * vec2(26.0, 18.0) + p_seed * 2.1);
  float faced = smoothstep(-0.65, 0.4, -uv.x + 0.42 * uv.y + 0.35 * (grain - 0.5));
  float lit = clamp(0.12 + 0.46 * crest * (0.25 + 0.75 * faced) + 0.20 * (grain - 0.5) + 0.14 * (fine - 0.5), 0.0, 1.0);
  vec3 soil = mix(c0, c1, lit) * (0.46 + 0.30 * lit);
  float glow = smoothstep(0.60, 0.96, crest * (0.2 + 0.8 * faced)) * (0.35 + 0.65 * grain) * p_sheen;
  soil = mix(soil, c2, clamp(glow * 0.80, 0.0, 1.0));
  soil = mix(soil, soil * 0.62, trough * 0.45);
  soil *= 1.0 - 0.32 * smoothstep(-0.12, -0.02, bed);
  return vec4(inked(soil, bed * 2.2), fillw(bed, 0.12));
}`,
});

/** Pale moonlit sheen bands and dew glints lying along the furrow crests. */
export const moonlitSheen = defineShape({
  name: 'moonlit-crop-sheen',
  about: 'Soft pale sheen on the moonward furrow crests with sparse dew glints.',
  params: { rows: 7, seed: 1, show: 1 },
  thin: 'show',
  glsl: `vec4 shape(vec2 uv) {
  float show = p_show;
  if (show < 0.02) return vec4(0.0);
  vec2 b = abs(uv) - vec2(0.80, 0.78);
  float bed = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.09;
  float lane = (uv.y * 0.5 + 0.5) * p_rows;
  float wav = 0.11 * sin(uv.x * 2.4 + p_seed * 3.1) + 0.045 * sin(uv.x * 5.7 + 2.0 + p_seed);
  float ridge = abs(fract(lane + wav * 0.38) - 0.5);
  float crest = 1.0 - smoothstep(0.08, 0.40, ridge);
  float grain = hash21(floor(uv * vec2(74.0, 52.0)) + p_seed * 7.3);
  float faced = smoothstep(-0.65, 0.4, -uv.x + 0.42 * uv.y + 0.35 * (grain - 0.5));
  float band = smoothstep(0.56, 0.96, crest * (0.2 + 0.8 * faced)) * (0.35 + 0.65 * grain) * show;
  vec2 cell = uv * vec2(13.0, 9.0);
  vec2 id = floor(cell);
  float gh = hash21(id + p_seed * 4.7 + 3.0);
  vec2 sub = fract(cell) - 0.5 - (vec2(hash21(id + 1.7), hash21(id + 5.3)) - 0.5) * 0.4;
  float glint = (1.0 - smoothstep(0.045, 0.17, length(sub))) * step(0.84, gh) * smoothstep(0.0, 0.4, show);
  float raw = clamp(band * 0.8 + glint * 1.3, 0.0, 1.0);
  float inside = fillw(bed, 0.12);
  float a = EDGE > 0.2 ? raw * 0.78 : step(0.32, raw);
  vec3 col = mix(c2, c0, clamp(band * 2.0, 0.0, 1.0));
  col = mix(col, c1, clamp(glint * 1.5, 0.0, 1.0));
  return vec4(col, a * inside);
}`,
});

/** One upright row of wheat: stems, two alternating leaves, a grain ear and two awns per plant. */
export const wheatRow = defineShape({
  name: 'moonlit-crop-row',
  about: 'A row of wheat stalks with bowed leaves and grain ears, growing up from the card base.',
  params: { plants: 4, seed: 1, sway: 0.12, show: 1, phase: 0 },
  glsl: `float segD(vec2 p, vec2 a, vec2 b, float wa, float wb) {
  vec2 ba = b - a;
  float h = clamp(dot(p - a, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(p - a - ba * h) - mix(wa, wb, h);
}
vec4 shape(vec2 uv) {
  float show = p_show;
  if (show < 0.015) return vec4(0.0);
  float hw = SIZE.x, hh = SIZE.y;
  float full = 2.0 * hh;
  float H = full * 0.78 * show;
  float X = uv.x * hw;
  float Y = (uv.y * 0.5 + 0.5) * full - 0.07 * full;
  float px = PIXEL * hw * 0.45;
  float xLim = 0.66 * hw;
  float cellW = 2.0 * xLim / max(p_plants, 1.0);
  float gust = sin(6.2831853 * (U + p_phase) + 0.7) * p_sway;
  float dmin = 1e5;
  vec3 col = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < p_plants) {
      vec2 hs = vec2(hash21(vec2(fi + 1.3, p_seed)), hash21(vec2(fi + 7.9, p_seed + 3.0)));
      float cx = -xLim + (fi + 0.5 + (hs.x - 0.5) * 0.62) * cellW;
      float top = H * (0.74 + 0.26 * hs.y);
      float bend = (hs.x - 0.5) * 0.10 + (p_sway * 0.35 + 0.03) * gust * (0.7 + 0.6 * hs.y);
      vec2 lp = vec2(X - cx, Y);
      float t = clamp(lp.y / max(top, 0.001), 0.0, 1.0);
      float xc = bend * hw * t * t;
      vec2 q = vec2(lp.x - xc, lp.y);
      float stemTop = top * 0.84;
      float stemW = max(mix(0.036, 0.015, t) * (0.65 + 0.55 * hs.y), px);
      float dStem = max(abs(q.x) - stemW, max(-q.y, q.y - stemTop));
      float lx = cellW * (0.42 + 0.14 * hs.y);
      float ly = top * 0.20;
      float y1 = top * (0.32 + 0.10 * hs.y);
      float y2 = top * (0.50 + 0.10 * hs.x);
      float side1 = hs.x > 0.5 ? 1.0 : -1.0;
      float side2 = -side1;
      float lw = max(0.050 * (0.7 + 0.6 * hs.y), px);
      float dLeaf1 = segD(q, vec2(side1 * 0.01, y1), vec2(side1 * lx, y1 + ly), lw, px * 0.8);
      float dLeaf2 = segD(q, vec2(side2 * 0.01, y2), vec2(side2 * lx * 0.85, y2 + ly * 0.85), lw * 0.9, px * 0.8);
      float earL = top * 0.19;
      float earW = max(0.040 * (0.72 + 0.55 * hs.y), px * 1.5);
      vec2 eq = rot2(-bend * 0.6) * (q - vec2(0.0, stemTop + earL * 0.9));
      float dEar = (length(eq / vec2(earW, earL)) - 1.0) * min(earW, earL);
      float tipY = stemTop + earL * 1.75;
      float dAwn1 = segD(q, vec2(0.0, stemTop + earL * 0.8), vec2(earW * 1.6, tipY), px * 0.75, px * 0.5);
      float dAwn2 = segD(q, vec2(0.0, stemTop + earL * 0.8), vec2(-earW * 1.6, tipY), px * 0.75, px * 0.5);
      float dStalk = min(dStem, min(dLeaf1, dLeaf2));
      float dAll = min(dStalk, min(dEar, min(dAwn1, dAwn2)));
      if (dAll < dmin) {
        dmin = dAll;
        float lightF = clamp(0.78 - 0.85 * (q.x / max(cellW, 0.001)) + 0.22 * (lp.y / max(top, 0.001)) - 0.18, 0.08, 1.0);
        vec3 leaf = mix(mix(c2, c0, clamp(lightF * 1.25, 0.0, 1.0)), c1, clamp(lightF - 0.52, 0.0, 1.0) * 1.5);
        vec3 earCol = mix(c1, c2, smoothstep(0.25, 1.0, abs(eq.y) / max(earL, 0.001)) * 0.42);
        vec3 awnCol = mix(c1, c0, 0.35);
        float dAwn = min(dAwn1, dAwn2);
        vec3 part = dEar <= dStalk ? earCol : leaf;
        if (dAwn < dEar && dAwn <= dStalk) part = awnCol;
        col = part;
      }
    }
  }
  return vec4(inked(col, dmin * 4.5), fillw(dmin, 0.12));
}`,
});

/** The cast shadows of the three wheat rows on the soil, shrinking back toward their roots. */
export const castShadows = defineShape({
  name: 'moonlit-crop-shadows',
  about: 'Tapered stem, leaf and ear shadows of every wheat plant cast across the soil.',
  params: {
    len: 1.16, angle: -0.34, plants: 4, tall: 1, sway: 0.12, phase: 0, seed: 1,
    gy0: 0.95, gy1: 0.59, gy2: 0.22, rowW: 0.905, roff: -0.978,
  },
  thin: 'len',
  glsl: `float segD(vec2 p, vec2 a, vec2 b, float wa, float wb) {
  vec2 ba = b - a;
  float h = clamp(dot(p - a, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(p - a - ba * h) - mix(wa, wb, h);
}
float shadowRow(vec2 p, float gy, float seed, float plants, float len, float tall,
             float angle, float sway, float rowW, float roff, float phase) {
  float drow = 1e5;
  float px = PIXEL;
  float xLim = 0.66 * rowW;
  float cellW = 2.0 * xLim / max(plants, 1.0);
  float gust = sin(6.2831853 * (U + phase) + 0.7);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < plants) {
      vec2 hs = vec2(hash21(vec2(fi + 1.3, seed)), hash21(vec2(fi + 7.9, seed + 3.0)));
      float cx = roff - xLim + (fi + 0.5 + (hs.x - 0.5) * 0.62) * cellW;
      float L = len * tall * (0.72 + 0.40 * hs.y);
      if (L > 0.004) {
        float ang = angle + (hs.x - 0.5) * 0.10 + (sway * 0.35 + 0.03) * gust * (0.7 + 0.6 * hs.y);
        vec2 D = vec2(cos(ang), sin(ang));
        vec2 P = vec2(-D.y, D.x);
        vec2 rel = p - vec2(cx, gy);
        float s = dot(rel, D);
        float l = dot(rel, P);
        float tt = clamp(s / L, 0.0, 1.0);
        float l0 = l - (hs.x - 0.5) * 0.06 * L * tt * tt;
        vec2 q = vec2(s, l0);
        float wStem = max(mix(0.062, 0.018, tt) * (0.7 + 0.5 * hs.y), px * 0.5);
        float dStem = max(abs(q.y) - wStem, max(-q.x, q.x - L * 0.86));
        float leafW = max(0.036 * (0.7 + 0.6 * hs.y), px * 0.45);
        float side = hs.x > 0.5 ? 1.0 : -1.0;
        float dLeaf1 = segD(q, vec2(L * 0.34, side * 0.02 * L), vec2(L * 0.48, side * 0.17 * L), leafW, px * 0.4);
        float dLeaf2 = segD(q, vec2(L * 0.52, -side * 0.015 * L), vec2(L * 0.64, -side * 0.14 * L), leafW * 0.9, px * 0.4);
        float earL = max(0.12 * L, 0.01);
        float earW = max(0.040 * (0.72 + 0.55 * hs.y), px * 0.55);
        float dEar = (length(vec2((q.x - L * 0.87) / earL, q.y / earW)) - 1.0) * min(earL, earW);
        float dRoot = (length(vec2((q.x - 0.02) / 0.11, q.y / 0.055)) - 1.0) * 0.055;
        float d = min(min(dStem, min(dLeaf1, dLeaf2)), min(dEar, dRoot));
        drow = min(drow, d);
      }
    }
  }
  return drow;
}
vec4 shape(vec2 uv) {
  float ar = SIZE.x / SIZE.y;
  vec2 p = vec2(uv.x * ar, uv.y);
  float d = min(
    min(shadowRow(p, p_gy0, p_seed, p_plants, p_len, p_tall, p_angle, p_sway, p_rowW, p_roff, p_phase),
        shadowRow(p, p_gy1, p_seed + 5.3, p_plants, p_len, p_tall, p_angle, p_sway, p_rowW, p_roff, p_phase)),
    shadowRow(p, p_gy2, p_seed + 10.6, p_plants, p_len, p_tall, p_angle, p_sway, p_rowW, p_roff, p_phase));
  float cover = EDGE > 0.2 ? (1.0 - smoothstep(-0.055, 0.02, d)) : step(d, 0.0);
  vec3 base = mix(c0, c1, 0.25) * 0.15;
  vec3 fringe = mix(c2, c0, 0.40) * 0.20;
  vec3 col = mix(base, fringe, clamp(smoothstep(-0.14, -0.01, d), 0.0, 1.0) * 0.5);
  float a = EDGE > 0.2 ? cover * 0.88 : cover;
  return vec4(col, a);
}`,
});

/** A crescent moon: bright limb, shaded body and a soft halo in soft styles. */
export const moonDisc = defineShape({
  name: 'moonlit-moon',
  about: 'A crescent moon with a bright upper limb, mottled dark side and soft halo.',
  params: { radius: 0.30, halo: 0.55, seed: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float r0 = p_radius;
  float dBody = r - r0;
  vec2 cut = vec2(0.13, -0.10) * (r0 / 0.30);
  float dCut = length(uv - cut) - r0 * 0.93;
  float dCres = max(dBody, -dCut);
  float aBody = fillw(dBody, 0.35);
  float aCres = fillw(dCres, 0.35);
  float n = vnoise(uv * 5.5 + p_seed * 7.1);
  vec3 body = mix(c1, c2, 0.35 + 0.35 * n) * (0.72 + 0.25 * smoothstep(r0, 0.0, r));
  vec3 lit = mix(c0, c1, 0.18 * smoothstep(r0 * 0.7, r0, r));
  vec3 col = mix(body, lit, aCres);
  float a = aBody;
  if (EDGE > 0.2) {
    float h = halo(max(dBody, 0.0), p_halo) * 0.55;
    vec3 hc = mix(c2, c1, 0.55);
    col = mix(hc, col, aBody);
    a = max(a, h);
  }
  return vec4(inked(col, dBody * 1.6), a);
}`,
});
