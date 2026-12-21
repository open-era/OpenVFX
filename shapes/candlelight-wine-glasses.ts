import { defineShape } from '../core/define.ts';

// One layout in quad uv (-1..1), with the quad half-size Q = 2.4 effect units. Both glasses stand on the same
// table line and the candle sits to their right, so its light reaches the candle-facing side of every bowl.
const core = `
const float WL_TABLE = -0.44;
const float WL_CANDLE_X = 0.52;
const float WL_KB = 0.80;
vec2 wlGlassX(float spread) {
  return vec2(-0.23 - 0.23 * spread, -0.23 + 0.23 * spread);
}
float wlEl(vec2 p, vec2 ab) {
  float k0 = length(p / ab);
  float k1 = length(p / (ab * ab));
  return (k0 - 1.0) * max(k0, 1e-4) / max(k1, 1e-5);
}
float wlBowlSd(vec2 l, float k, float bowl) {
  float H = 0.46 * k;
  vec2 c = vec2(0.0, 0.28 * k + 0.55 * H);
  vec2 rr = vec2(bowl * 0.195 * k, 0.58 * H);
  return max(wlEl(l - c, rr), l.y - 0.74 * k);
}
float wlRimW(float k, float bowl) {
  return 0.631 * bowl * 0.195 * k;
}
vec4 wlGlass(vec2 q, float cx, float k, float bowl) {
  vec2 l = q - vec2(cx, WL_TABLE);
  float bowlD = wlBowlSd(l, k, bowl);
  float rimD = wlEl(l - vec2(0.0, 0.74 * k), vec2(wlRimW(k, bowl), 0.038 * k));
  float stemHw = k * mix(0.0115, 0.0075, clamp((l.y - 0.03 * k) / (0.30 * k), 0.0, 1.0));
  float stemD = max(abs(l.x) - stemHw, max(0.03 * k - l.y, l.y - 0.305 * k));
  float footD = wlEl(l - vec2(0.0, 0.016 * k), vec2(0.150 * k, 0.028 * k));
  return vec4(bowlD, rimD, stemD, footD);
}
float wlSoft() { return EDGE > 0.2 ? 1.0 : 0.0; }
vec4 wlOver(vec4 dst, vec3 src, float sa) {
  float oa = sa + dst.a * (1.0 - sa);
  vec3 c = oa > 1e-4 ? (src * sa + dst.rgb * dst.a * (1.0 - sa)) / oa : src;
  return vec4(c, oa);
}
`;

// Shared per-glass lighting pass, drawn over the transparent glass body.
const lightBody = `
vec4 wlLightGlass(vec4 dst, vec2 q, float cx, float k, float bowl, float heat, float slide, float reach) {
  vec4 g = wlGlass(q, cx, k, bowl);
  float soft = wlSoft();
  float bw = max(bowl * 0.195 * k, 1e-3);
  float side = clamp((q.x - cx) / bw - slide, -1.0, 1.0);
  float below = 1.0 - smoothstep(WL_TABLE + 0.74 * k - 0.008, WL_TABLE + 0.74 * k + 0.002, q.y);
  // 1. Main crescent of candlelight on the bowl edge facing the candle, growing and thinning with the gust.
  float w = (0.050 + 0.032 * reach) * (0.68 + 0.40 * heat);
  float band = max(g.x, -w - g.x);
  float cres = fillw(band, 0.11) * smoothstep(0.08, 0.76, side) * below;
  vec3 hot = mix(c2, c1, smoothstep(0.08, 0.42, side));
  hot = mix(hot, c0, smoothstep(0.38, 0.88, side));
  float lit = cres * (soft > 0.5 ? clamp(0.25 + 0.85 * heat, 0.2, 1.0) : 1.0);
  dst = wlOver(dst, hot, lit);
  // 2. The flame mirrored in the curved bowl: a slim bright teardrop that leans and swells with the flame.
  vec2 fc = q - vec2(cx + (0.34 + 0.24 * slide) * bw, WL_TABLE + 0.533 * k + 0.045 * k);
  float fy = fc.y / (0.092 * k * (0.80 + 0.20 * heat));
  float fx = (fc.x - 0.022 * k * slide * fy) / (0.030 * k * (0.85 + 0.15 * heat));
  float fl = length(vec2(fx, fy));
  float flameGlint = fillw((fl - 1.0) * 0.030 * k, 0.07) * (1.0 - smoothstep(0.78, 1.0, fl));
  dst = wlOver(dst, mix(c1, c0, clamp(0.35 + 0.55 * heat, 0.0, 1.0)), flameGlint * (soft > 0.5 ? clamp(0.35 + 0.65 * heat, 0.0, 1.0) : 1.0));
  // A second, dimmer glint on the far wall.
  vec2 gc = q - vec2(cx - (0.42 + 0.12 * slide) * bw, WL_TABLE + 0.443 * k);
  float gl = length(gc / vec2(0.020 * k, 0.050 * k * (0.8 + 0.2 * heat)));
  float farGlint = fillw((gl - 1.0) * 0.020 * k, 0.06) * (1.0 - smoothstep(0.76, 1.0, gl));
  dst = wlOver(dst, mix(c2, c1, 0.55), farGlint * (soft > 0.5 ? 0.40 : 1.0));
  // 3. Bright arc on the rim where the candle's reflection slides around the mouth of the glass.
  vec2 rl = q - vec2(cx, WL_TABLE + 0.74 * k);
  vec2 rd = rl / vec2(wlRimW(k, bowl), 0.038 * k);
  rd = rd / max(length(rd), 1e-4);
  float a0 = -0.50 + 1.05 * slide;
  float spot = pow(max(dot(rd, vec2(cos(a0), sin(a0))), 0.0), 6.0);
  float back = pow(max(dot(rd, vec2(cos(a0 + 2.5), sin(a0 + 2.5))), 0.0), 10.0) * 0.35;
  float rimA = (spot + back) * clamp(0.5 + 0.5 * heat, 0.0, 1.0);
  vec3 rimCol = mix(c1, c0, clamp(spot * (0.6 + 0.4 * heat), 0.0, 1.0));
  dst = wlOver(dst, rimCol, stroke(g.y, 0.011) * (soft > 0.5 ? clamp((spot * 0.75 + back) * clamp(0.45 + 0.55 * heat, 0.0, 1.0), 0.0, 1.0) : step(0.34, rimA)));
  // 4. Thin refracted arcs inside the bowl, one on the far wall and one just inside the lit edge.
  float a2 = 0.118 + 0.050 * slide;
  float d2 = max(g.x + 0.088, -a2 - g.x);
  float arc2 = fillw(d2, 0.06) * smoothstep(-0.85, -0.35, side) * below;
  float b3 = 0.044 + 0.008 * heat;
  float a3 = 0.066 + 0.020 * heat;
  float d3 = max(g.x + b3, -a3 - g.x);
  float arc3 = fillw(d3, 0.06) * smoothstep(0.0, 0.5, side) * below;
  float inner = max(arc2, arc3);
  float innerA = (arc2 * 0.62 + arc3 * 0.46) * clamp(0.5 + 0.5 * heat, 0.0, 1.0);
  vec3 innerC = mix(c2, c1, 0.35 + 0.45 * clamp(heat, 0.0, 1.0));
  dst = wlOver(dst, innerC, soft > 0.5 ? clamp(innerA, 0.0, 1.0) : inner);
  return dst;
}
`;

const glassPaint = `
vec4 wlPaintGlass(vec4 dst, vec2 q, float cx, float k, float bowl) {
  vec4 g = wlGlass(q, cx, k, bowl);
  float soft = wlSoft();
  float side = clamp((q.x - cx) / max(bowl * 0.195 * k, 1e-3), -1.0, 1.0);
  float below = 1.0 - smoothstep(WL_TABLE + 0.74 * k - 0.008, WL_TABLE + 0.74 * k + 0.002, q.y);
  vec3 bodyC = mix(c1, c0, smoothstep(-0.85, 0.55, side));
  float lyr = q.y - (WL_TABLE + 0.74 * k);
  float front = 1.0 - smoothstep(-0.010 * k, 0.010 * k, lyr);
  vec3 rimC = mix(mix(c2, c1, 0.45), mix(c2, c0, 0.30 * smoothstep(-0.7, 0.7, side)), front);
  // A faint sheen inside the bowl in soft themes only.
  float inside = 1.0 - smoothstep(-0.025, 0.0, g.x);
  dst = wlOver(dst, mix(c1, c0, 0.4 + 0.3 * side), inside * 0.13 * soft);
  // Inner reflection sliver near the candle-facing edge.
  float band = max(g.x + 0.008, -0.040 - g.x);
  float sliver = fillw(band, 0.07) * smoothstep(0.12, 0.65, side) * below;
  dst = wlOver(dst, mix(c2, c0, 0.3 + 0.4 * smoothstep(0.25, 0.9, side)), sliver * (soft > 0.5 ? 0.78 : 1.0));
  // Bowl sides, then the open rim ellipse, then the stem and the foot.
  dst = wlOver(dst, bodyC, stroke(g.x, 0.0075) * below);
  dst = wlOver(dst, rimC, stroke(g.y, 0.0070));
  dst = wlOver(dst, mix(c1, c0, 0.42), fillw(g.z, 0.022));
  dst = wlOver(dst, mix(c1, c0, 0.5), stroke(g.w, 0.0080));
  dst = wlOver(dst, mix(c1, c2, 0.45), (1.0 - smoothstep(-0.008, 0.0, g.w)) * 0.32 * soft);
  return dst;
}
`;

export const wineGlasses = defineShape({
  name: 'wine-glasses-line',
  about: 'Two stemmed wine glasses as clear line art: round bowls, open rims, thin stems and oval feet.',
  params: { bowl: 1, spread: 1 },
  glsl: `${core}${glassPaint}
vec4 shape(vec2 uv) {
  vec2 gx = wlGlassX(p_spread);
  vec4 o = vec4(0.0);
  o = wlPaintGlass(o, uv, gx.x, 1.0, p_bowl);
  o = wlPaintGlass(o, uv, gx.y, WL_KB, p_bowl);
  return o;
}`,
});

export const glassLight = defineShape({
  name: 'wine-glasses-light',
  about: 'Flickering candlelight: a bright crescent down each candle-facing bowl, a glint sliding around each rim and thin refracted arcs inside the glass.',
  params: { bowl: 1, spread: 1, heat: 1, slide: 0, reach: 1 },
  glsl: `${core}${lightBody}
vec4 shape(vec2 uv) {
  vec2 gx = wlGlassX(p_spread);
  vec4 o = vec4(0.0);
  o = wlLightGlass(o, uv, gx.x, 1.0, p_bowl, p_heat, p_slide, p_reach);
  o = wlLightGlass(o, uv, gx.y, WL_KB, p_bowl, p_heat, p_slide, p_reach);
  return o;
}`,
});

export const tableGlow = defineShape({
  name: 'wine-glasses-tableglow',
  about: 'A warm flickering pool of candlelight across the table, with a bright caustic ring under each glass.',
  params: { bowl: 1, spread: 1, heat: 1, slide: 0, reach: 1 },
  glsl: `${core}
vec4 wlCaustic(vec4 dst, vec2 q, float cx, float k, float bowl, float heat, float slide, float reach) {
  float soft = wlSoft();
  vec2 cc = vec2(cx + 0.02 + 0.045 * slide, WL_TABLE + 0.014);
  vec2 cr = vec2(0.160 * k * bowl * (0.90 + 0.10 * reach), 0.046);
  float cd = wlEl(q - cc, cr);
  float bank = smoothstep(-0.40, 0.75, (q.x - cc.x) / cr.x + 0.50 * slide);
  float ring = stroke(cd, 0.013) * (0.28 + 0.72 * bank);
  float fill = fillw(cd, 0.3) * 0.18 * soft;
  vec3 causC = mix(c1, c2, clamp(0.35 + 0.50 * heat, 0.0, 1.0));
  dst = wlOver(dst, causC, fill);
  dst = wlOver(dst, mix(c1, c2, clamp(0.40 + 0.45 * heat, 0.0, 1.0)), ring * (soft > 0.5 ? clamp(0.40 + 0.60 * heat, 0.0, 1.0) : 1.0));
  return dst;
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  vec2 gx = wlGlassX(p_spread);
  float soft = wlSoft();
  vec4 o = vec4(0.0);
  float heat = clamp(p_heat, 0.0, 1.6);
  // Broad warm pool on the table top, strongest toward the candle.
  vec2 pc = (q - vec2(0.04, WL_TABLE + 0.012)) / vec2(0.68 * p_reach, 0.066);
  float pr = length(pc);
  vec3 poolC = mix(c0, c1, 0.22 + 0.30 * smoothstep(-0.8, 0.8, pc.x));
  float poolA = soft > 0.5 ? (1.0 - smoothstep(0.30, 1.18, pr)) * clamp(0.18 + 0.16 * heat, 0.0, 1.0) : fillw((pr - 0.90) * 0.066, 0.2);
  o = wlOver(o, poolC, poolA);
  // Long light streak reaching from the candle across the table under the glasses.
  vec2 sc = (q - vec2(0.12 - 0.05 * p_slide, WL_TABLE + 0.008)) / vec2(0.52 * p_reach, 0.022);
  float sr = length(sc);
  float streakA = soft > 0.5 ? (1.0 - smoothstep(0.35, 1.12, sr)) * clamp(0.26 + 0.30 * heat, 0.0, 1.0) : fillw((sr - 0.92) * 0.022, 0.12);
  o = wlOver(o, mix(c1, c2, clamp(0.30 + 0.40 * heat, 0.0, 1.0)), streakA);
  // Caustic ring under each glass.
  o = wlCaustic(o, q, gx.x, 1.0, p_bowl, p_heat, p_slide, p_reach);
  o = wlCaustic(o, q, gx.y, WL_KB, p_bowl, p_heat, p_slide, p_reach);
  return o;
}`,
});

export const candleWax = defineShape({
  name: 'candle-wax-body',
  about: 'A short wax candle on a shallow saucer with a wavy melted top, two wax drips and a curled wick.',
  params: { girth: 0.095 },
  glsl: `${core}
vec4 shape(vec2 uv) {
  vec2 l = uv - vec2(WL_CANDLE_X, WL_TABLE);
  float g = p_girth;
  float dish = wlEl(l - vec2(0.0, 0.028), vec2(0.165, 0.040));
  float hw = g * (0.92 + 0.22 * clamp((0.31 - l.y) / 0.29, 0.0, 1.0));
  float top = 0.30 - 0.014 * sin(l.x * 52.0 + PLAY * 6.2832) - 0.010 * cos(l.x * 84.0 + PLAY * 3.1);
  float body = max(abs(l.x) - hw, max(0.035 - l.y, l.y - top));
  float dripR = max(abs(l.x - 0.077) - 0.013, max(0.20 - l.y, l.y - 0.292));
  float dripL = max(abs(l.x + 0.080) - 0.011, max(0.23 - l.y, l.y - 0.285));
  float wax = min(body, min(dripR, dripL));
  float wick = max(abs(l.x + 0.010 * sin((l.y - 0.29) * 22.0)) - 0.006, max(0.285 - l.y, l.y - 0.345));
  vec3 waxCol = mix(c1, c0, 0.15 + 0.65 * smoothstep(-g, g, l.x));
  waxCol *= 0.84 + 0.16 * smoothstep(0.03, 0.20, l.y);
  waxCol = mix(waxCol, c2, 0.55 * smoothstep(0.255, 0.30, l.y));
  vec3 dishCol = mix(c1, c0, clamp(0.5 + l.x * 3.2, 0.0, 1.0));
  dishCol = mix(dishCol, c2, 0.32 * smoothstep(0.55, 0.95, length((l - vec2(0.0, 0.028)) / vec2(0.165, 0.040))));
  vec4 o = vec4(0.0);
  o = wlOver(o, inked(dishCol, dish * 2.4), fillw(dish, 0.20));
  o = wlOver(o, inked(waxCol, wax * 2.6), fillw(wax, 0.18));
  o = wlOver(o, mix(c1, c0, 0.1) * 0.28, fillw(wick, 0.04));
  return o;
}`,
});

export const candleFlame = defineShape({
  name: 'candle-flame-tongue',
  about: 'A teardrop candle flame with a hot heart, a swaying tip and a soft halo in light themes.',
  params: { height: 0.375, bend: 0, heat: 1, phase: 0 },
  glsl: `${core}
vec4 shape(vec2 uv) {
  vec2 l = uv - vec2(WL_CANDLE_X, WL_TABLE + 0.375);
  float Hf = max(p_height, 1e-3) * (0.92 + 0.08 * p_heat);
  float t = l.y / Hf;
  float tt = clamp(t, 0.0, 1.0);
  float x = l.x - p_bend * tt * tt;
  float w = 0.57 * Hf * pow(max(tt, 0.0), 0.45) * pow(max(1.0 - tt, 0.0), 0.9) * (0.82 + 0.18 * p_heat);
  float d = max(abs(x) - w, max(-tt, tt - 1.0) * Hf);
  vec2 hc = vec2(x * 1.9, (tt - 0.32) * 0.55 * Hf) / max(0.12 * Hf, 1e-3);
  float heart = length(hc);
  float body = smoothstep(0.0, 0.050, -d);
  vec3 fire = mix(c0, c2, body);
  fire = mix(fire, c1, 0.35 * body * (1.0 - smoothstep(0.0, 0.32, tt)));
  fire = mix(fire, c2, 1.0 - smoothstep(0.25, 1.0, heart));
  fire *= 0.86 + 0.22 * p_heat;
  float bodyA = fillw(d, 0.14);
  float soft = wlSoft();
  float bloom = soft * 0.42 * p_heat * halo(length(l - vec2(p_bend * 0.35, Hf * 0.36)), Hf * 0.95);
  vec3 col = bloom > bodyA ? mix(c0, c2, 0.45) : inked(fire, d * 3.2);
  return vec4(col, max(bodyA, bloom));
}`,
});
