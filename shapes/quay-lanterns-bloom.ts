import { defineShape } from '../core/define.ts';

/** Geometry and ignition helpers shared by the multi-lantern shapes; all lanterns are drawn in one quad. */
const ROW_PARAMS = {
  count: 5, span: 2.3, recede: 0.68, size: 0.62, bloom: 1.9, sway: 0.5, calm: 0,
} as const;

const ROW_HELPERS = `
float rowHash(float a, float b) { return hash21(vec2(a * 1.37 + 2.31, b * 9.17 + 3.13)); }
vec4 rowPlace(float i) {
  float q = i / max(1.0, p_count - 1.0);
  float farScale = 1.0 - 0.78 * p_recede;
  float z = 1.0 + q * (1.0 / farScale - 1.0);
  float s = 1.0 / z;
  float p = (1.0 - s) / (1.0 - farScale);
  float jit = 0.94 + 0.12 * rowHash(i + 1.0, SEED * 31.0);
  float sz = p_size * s * jit;
  float x = -p_span + 2.0 * p_span * p;
  float copeY = -0.95 + 1.5 * p;
  return vec4(x, copeY, sz, q);
}
float rowLit(float t) {
  if (t <= 0.0) return 0.0;
  float r = 1.0 - pow(1.0 - clamp(t / 0.55, 0.0, 1.0), 3.0);
  if (p_calm > 0.5) return r;
  float over = 0.26 * sin(3.14159265 * min(1.0, t / 0.935)) * min(1.0, t / 0.275);
  return r * (1.0 + over);
}
`;

/** The paper lanterns of the receding row: pleated barrels with caps, tassels and a hot core that blooms. */
export const quayLanterns = defineShape({
  name: 'quay-paper-lanterns',
  about: 'A receding row of pleated paper lanterns with dark caps, tassels and hot cores that bloom in sequence.',
  params: { ...ROW_PARAMS, halfW: 4, halfH: 4 },
  glsl: `${ROW_HELPERS}
vec4 shape(vec2 uv) {
  float wx = uv.x * p_halfW;
  float wy = uv.y * p_halfH;
  int n = int(p_count + 0.5);
  vec3 prem = vec3(0.0);
  float a = 0.0;
  for (int k = 0; k < 8; k++) {
    float fi = max(0.0, float(n - 1 - k));
    float live = step(float(k), float(n) - 0.5);
    vec4 pl = rowPlace(fi);
    float x = pl.x;
    float sz = pl.z;
    float q = pl.w;
    float cy = pl.y + 1.16 * sz;
    vec2 off = vec2(wx - x, wy - cy);
    float ph = rowHash(fi + 2.0, SEED * 7.0) * 6.2831853;
    float amp = (0.03 + 0.12 * p_sway) * (p_calm > 0.5 ? 0.25 : 1.0);
    float swing = amp * sin(ph + 6.2831853 * (0.42 + 0.28 * p_sway) * U);
    float cs = cos(swing), sn = sin(swing);
    vec2 lu = vec2((cs * off.x + sn * off.y) / sz, (-sn * off.x + cs * off.y) / sz);
    float heat = clamp(rowLit(U * 4.8 - (0.25 + q * p_bloom)), 0.0, 1.35);
    float y = lu.y;
    // Barrel paper shade, a little wider across the middle.
    float rx = 0.655 - 0.075 * y * y;
    float dBody = (length(vec2(lu.x / rx, (y - 0.03) / 0.68)) - 1.0) * 0.52;
    // Rolled top and bottom caps.
    float dTop = max(abs(lu.x) - 0.30, abs(y - 0.735) - 0.075);
    float dBot = max(abs(lu.x) - 0.27, abs(y + 0.70) - 0.07);
    // Hanging loop above and a short tassel below.
    float dKnob = length(vec2(lu.x * 1.4, y - 0.845)) - 0.055;
    float dTassel = max(abs(lu.x) - 0.022, abs(y + 0.855) - 0.085);
    float dKnot = length(vec2(lu.x * 1.35, y + 0.95)) - 0.045;
    float d = min(min(dBody, min(dTop, dBot)), min(min(dKnob, dTassel), dKnot));
    float mask = fillw(d, 0.65) * live;
    // The paper glows hottest at the heart and cools to the rim.
    vec2 cq = vec2(lu.x / 0.62, (y - 0.02) / 0.66);
    float core = clamp(1.0 - length(cq), 0.0, 1.0);
    float lit = clamp(heat, 0.0, 1.0);
    float flare = clamp(heat - 1.0, 0.0, 0.45);
    vec3 unlit = mix(c1, c0, 0.18);
    vec3 hot = mix(c0, c2, smoothstep(0.12, 0.86, core));
    vec3 paper = mix(c1, hot, 0.14 + 0.86 * smoothstep(0.0, 0.42, core));
    vec3 rgb = mix(unlit, paper, lit);
    rgb = mix(rgb, c2, flare * (0.4 + 0.5 * core));
    // Horizontal bamboo ribs and two faint panel seams.
    float rib = abs(fract((y - 0.03) * 4.4 + 0.5) - 0.5);
    float ribLine = 1.0 - smoothstep(0.02, 0.11, rib);
    float seam = 1.0 - smoothstep(0.008, 0.03, abs(abs(lu.x) - 0.23));
    float bodyMask = fillw(dBody, 0.55);
    rgb = mix(rgb, c1, ribLine * (0.34 + 0.26 * lit) * bodyMask);
    rgb = mix(rgb, c1, seam * 0.34 * bodyMask);
    // Caps, knob and tassel in the dark trim with a warm glint when lit.
    vec3 trim = mix(c1, c2, 0.12 + 0.28 * lit);
    float caps = max(fillw(dTop, 0.2), fillw(dBot, 0.2));
    caps = max(caps, max(fillw(dKnob, 0.12), fillw(dKnot, 0.12)));
    rgb = mix(rgb, trim, caps);
    rgb = mix(rgb, trim, fillw(dTassel, 0.1) * 0.9);
    vec3 col = inked(rgb, d);
    prem = prem * (1.0 - mask) + col * mask;
    a = a + mask * (1.0 - a);
  }
  return vec4(a > 1e-4 ? prem / a : vec3(0.0), a);
}`,
});

/** The flat-theme halos: rounded petal blooms of light behind each lantern. */
export const quayHaloBloom = defineShape({
  name: 'quay-lantern-halo-bloom',
  about: 'Rounded petal blooms of light behind each lantern in flat styles.',
  params: { ...ROW_PARAMS, halo: 1.7, halfW: 4, halfH: 4 },
  glsl: `${ROW_HELPERS}
vec4 shape(vec2 uv) {
  float wx = uv.x * p_halfW;
  float wy = uv.y * p_halfH;
  int n = int(p_count + 0.5);
  vec3 prem = vec3(0.0);
  float a = 0.0;
  for (int k = 0; k < 8; k++) {
    float fi = max(0.0, float(n - 1 - k));
    float live = step(float(k), float(n) - 0.5);
    vec4 pl = rowPlace(fi);
    float x = pl.x;
    float sz = pl.z;
    float q = pl.w;
    float cy = pl.y + 1.16 * sz;
    float raw = rowLit(U * 4.8 - (0.25 + q * p_bloom));
    float grow = 0.78 + 0.28 * min(raw, 1.3);
    float gate = sqrt(clamp(raw / 0.3, 0.0, 1.0));
    float szH = sz * p_halo * grow * gate;
    float on = step(0.002, szH) * live;
    vec2 lu = vec2((wx - x) / max(szH, 1e-4), (wy - cy) / max(szH, 1e-4));
    float rr = length(lu);
    float ang = atan(lu.y, lu.x);
    float phase = rowHash(fi + 6.0, SEED * 11.0);
    float petal = 0.54 + 0.30 * pow(abs(cos(ang * 4.0 + phase * 0.35)), 6.0);
    float d = rr - petal;
    float dCore = rr - 0.40;
    vec3 col = mix(c0, c1, clamp(1.0 - rr / 0.64, 0.0, 1.0));
    col = mix(col, c1, fillw(dCore, 0.22));
    col = inked(col, d);
    float alpha = fillw(d, 0.5) * on;
    prem = prem * (1.0 - alpha) + col * alpha;
    a = a + alpha * (1.0 - a);
  }
  return vec4(a > 1e-4 ? prem / a : vec3(0.0), a);
}`,
});

/** The soft-theme halos: warm radial glow behind each lantern. */
export const quayHaloGlow = defineShape({
  name: 'quay-lantern-halo-glow',
  about: 'Soft warm halos blooming around each lantern in soft styles.',
  params: { ...ROW_PARAMS, halo: 1.7, halfW: 4, halfH: 4 },
  glsl: `${ROW_HELPERS}
vec4 shape(vec2 uv) {
  float wx = uv.x * p_halfW;
  float wy = uv.y * p_halfH;
  int n = int(p_count + 0.5);
  vec3 prem = vec3(0.0);
  float a = 0.0;
  for (int k = 0; k < 8; k++) {
    float fi = max(0.0, float(n - 1 - k));
    float live = step(float(k), float(n) - 0.5);
    vec4 pl = rowPlace(fi);
    float x = pl.x;
    float sz = pl.z;
    float q = pl.w;
    float cy = pl.y + 1.16 * sz;
    float raw = rowLit(U * 4.8 - (0.25 + q * p_bloom));
    float grow = 0.62 + 0.42 * min(raw, 1.3);
    float gate = sqrt(clamp(raw / 0.3, 0.0, 1.0));
    float szH = sz * p_halo * grow * gate;
    float on = step(0.002, szH) * live;
    vec2 lu = vec2((wx - x) / max(szH, 1e-4), (wy - cy) / max(szH, 1e-4));
    float rr = length(lu);
    float xv = clamp(1.0 - rr, 0.0, 1.0);
    float alpha = pow(xv, 2.2) * clamp(raw * 1.6, 0.0, 1.0) * on;
    vec3 col = mix(c0, c1, xv * xv);
    prem = prem * (1.0 - alpha) + col * alpha;
    a = a + alpha * (1.0 - a);
  }
  return vec4(a > 1e-4 ? prem / a : vec3(0.0), a);
}`,
});

/** The slim posts with bracket arms, braces and hook rings that carry the row. */
export const quayPosts = defineShape({
  name: 'quay-lantern-posts',
  about: 'Slim quay posts with bracket arms, braces and hook rings that catch each lantern warm light.',
  params: { ...ROW_PARAMS, halfW: 4, halfH: 4 },
  glsl: `${ROW_HELPERS}
float qbox(vec2 p, vec2 b) { vec2 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
vec4 shape(vec2 uv) {
  float wx = uv.x * p_halfW;
  float wy = uv.y * p_halfH;
  int n = int(p_count + 0.5);
  vec3 prem = vec3(0.0);
  float a = 0.0;
  for (int k = 0; k < 8; k++) {
    float fi = max(0.0, float(n - 1 - k));
    float live = step(float(k), float(n) - 0.5);
    vec4 pl = rowPlace(fi);
    float x = pl.x;
    float sz = pl.z;
    float q = pl.w;
    float cy = pl.y + 1.16 * sz;
    vec2 off = vec2(wx - x, wy - cy);
    vec2 lu = vec2(off.x / (0.95 * sz), off.y / (1.15 * sz));
    float heat = clamp(rowLit(U * 4.8 - (0.25 + q * p_bloom)), 0.0, 1.35);
    float post = qbox(vec2(lu.x + 0.62, lu.y + 0.03), vec2(0.085, 0.96));
    float arm = qbox(vec2(lu.x + 0.30, lu.y - 0.82), vec2(0.335, 0.05));
    float foot = qbox(vec2(lu.x + 0.62, lu.y + 0.93), vec2(0.16, 0.07));
    vec2 pa = vec2(lu.x + 0.55, lu.y - 0.56);
    vec2 ba = vec2(0.24, 0.24);
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    float brace = length(pa - ba * h) - 0.04;
    float ring = abs(length(vec2(lu.x * 1.15, lu.y - 0.78)) - 0.085) - 0.032;
    float d = min(min(post, arm), min(min(foot, brace), ring));
    float mask = fillw(d, 0.5) * live;
    float warm = heat * smoothstep(-0.45, 0.9, lu.x + 0.62) * smoothstep(-0.95, 0.85, lu.y);
    vec3 wood = mix(c0, c1, 0.1 + 0.55 * warm);
    float nearHook = exp(-length(vec2(lu.x * 0.8, lu.y - 0.8)) * 2.4);
    wood = mix(wood, c2, heat * 0.55 * nearHook);
    float rim = (1.0 - smoothstep(0.0, 0.05, abs(lu.x + 0.535))) * heat * 0.55;
    wood = mix(wood, c2, rim);
    vec3 col = inked(wood, d);
    prem = prem * (1.0 - mask) + col * mask;
    a = a + mask * (1.0 - a);
  }
  return vec4(a > 1e-4 ? prem / a : vec3(0.0), a);
}`,
});

/** Broken columns of light rippling down the dark water beneath the lanterns. */
export const quayReflections = defineShape({
  name: 'quay-water-reflections',
  about: 'Broken columns of light rippling down the dark water beneath a row of lanterns.',
  params: { ...ROW_PARAMS, reflection: 1.35, halfW: 4, halfH: 4 },
  glsl: `${ROW_HELPERS}
vec4 shape(vec2 uv) {
  float wx = uv.x * p_halfW;
  float wy = uv.y * p_halfH;
  int n = int(p_count + 0.5);
  vec3 prem = vec3(0.0);
  float a = 0.0;
  for (int k = 0; k < 8; k++) {
    float fi = max(0.0, float(n - 1 - k));
    float live = step(float(k), float(n) - 0.5);
    vec4 pl = rowPlace(fi);
    float x = pl.x;
    float sz = pl.z;
    float q = pl.w;
    float raw = rowLit(U * 4.8 - (0.25 + q * p_bloom));
    float grow = clamp(raw * 1.1, 0.0, 1.0);
    float on = step(0.004, grow) * live;
    float waterY = pl.y - 0.26;
    float len = p_reflection * 1.9 * sz * grow;
    float z = (waterY - wy) / max(0.001, len);
    float ux = (wx - x) / max(0.001, sz * 1.15 * grow);
    float inBox = step(0.0, z) * step(z, 1.0) * step(abs(ux), 1.0);
    float zc = clamp(z, 0.0, 1.0);
    float uxc = clamp(ux, -1.0, 1.0);
    float phase = rowHash(fi + 4.0, SEED * 13.0) * 6.2831853;
    float travel = (0.7 + 2.6 * p_sway) * (p_calm > 0.5 ? 0.35 : 1.0) * U * 1.7;
    float rows = 11.0;
    float reach = mix(0.24, 1.0, smoothstep(0.0, 0.78, grow));
    float row = zc * rows - travel;
    float cell = floor(row);
    float f = fract(row);
    float r1 = hash21(vec2(cell + 7.0, SEED * 17.0 + phase));
    float r2 = hash21(vec2(cell * 1.7 + 3.0, SEED * 5.0 - phase * 0.7));
    float growW = 0.5 + 0.5 * grow;
    float w = max(0.02, (0.60 - 0.32 * zc) * (0.32 + 0.44 * r1) * growW);
    float th = max(0.02, (0.075 - 0.032 * zc) * (0.55 + 0.45 * growW));
    float cx = (r2 - 0.5) * 0.36 + 0.07 * sin(cell * 2.3 + U * 6.0 + phase);
    float lx = uxc - cx;
    float yc = -2.0 * (f - 0.5) / rows;
    float e = length(vec2(lx / w, yc / th)) - 1.0;
    float d = e * min(w, th);
    d = max(d, (zc - reach) * 2.0);
    d = max(d, abs(uxc) - 0.95);
    float streak = fillw(d, 0.35);
    vec3 col = mix(c1, c0, smoothstep(0.05, 0.62, 1.0 - zc));
    col = mix(col, c2, smoothstep(0.15, 0.75, 1.0 - zc) * 0.65 * (0.5 + 0.5 * r2));
    float wash = EDGE * 0.34 * halo(max(d, 0.0), 0.22) * (1.0 - 0.55 * zc);
    vec3 crest = mix(c0, col, streak);
    float edge = smoothstep(0.0, 0.08, zc) * (1.0 - smoothstep(0.9, 1.0, zc)) * (1.0 - smoothstep(0.84, 1.0, abs(uxc)));
    float alpha = max(streak, wash * (1.0 - 0.4 * streak)) * edge * inBox * on * clamp(raw * 1.4, 0.0, 1.0);
    prem = prem * (1.0 - alpha) + crest * alpha;
    a = a + alpha * (1.0 - a);
  }
  return vec4(a > 1e-4 ? prem / a : vec3(0.0), a);
}`,
});

/** A sloped stone quay wall with a lit coping lip, block joints and a wet waterline. */
export const quayEmbankment = defineShape({
  name: 'quay-stone-embankment',
  about: 'A sloped stone quay wall with a lit coping lip, block joints and a wet waterline.',
  params: { halfW: 3.2, halfH: 2.1, y0: -0.2, slope: 0.33, wall: 0.26, lip: 0.09, seed: 0, show: 1, heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float wx = uv.x * p_halfW;
  float wy = uv.y * p_halfH;
  float cope = p_y0 + p_slope * wx;
  float top = cope + p_lip;
  float bot = cope - p_wall;
  float cut = abs(uv.x) - 0.985 * p_show;
  float d = max(wy - top, bot - wy) / max(0.001, p_halfH);
  d = max(d, cut);
  // Stone courses and joints.
  float ux = (wx + p_seed) / 1.02;
  float joint = 1.0 - smoothstep(0.0, 0.03, abs(fract(ux) - 0.5));
  float blockShade = hash21(vec2(floor(ux), 7.0));
  float warm = clamp(p_heat, 0.0, 1.3);
  float bounce = smoothstep(0.0, 1.0, (wy - bot) / max(0.001, p_wall));
  vec3 stone = mix(c0, c1, 0.03 + 0.12 * blockShade + 0.16 * warm + 0.18 * bounce * warm);
  stone = mix(stone, INK, joint * 0.38);
  // Lit coping lip along the top of the wall.
  float dLip = max(wy - top, cope - wy) / max(0.001, p_halfH);
  float lipMask = fillw(max(dLip, cut), 0.1);
  vec3 lip = mix(c1, c2, 0.14 + 0.44 * warm + 0.2 * smoothstep(0.0, 0.4, abs(uv.x)));
  vec3 rgb = mix(stone, lip, lipMask);
  // A thin bright wet waterline at the foot of the wall.
  float waterLine = stroke((wy - bot) / max(0.001, p_halfH), 0.018) * (0.3 + 0.35 * warm);
  rgb = mix(rgb, c2, waterLine);
  float a = fillw(d, 0.5) * step(0.008, p_show);
  return vec4(inked(rgb, d), a);
}`,
});
