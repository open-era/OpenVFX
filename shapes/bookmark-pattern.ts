import { defineShape } from '../core/define.ts';

// The open book object: a leather cover with gilt trim and corner gussets, a stacked page block and
// ruled pages split by a shaded gutter. The quad is square, so uv spans -1..1 on both axes.
export const openBook = defineShape({
  name: 'open-book',
  about: 'An open book seen from above: leather cover with gilded frame and corner gussets, a stacked page block, ruled pages and a shaded gutter.',
  params: { spread: 1, gilt: 1, rules: 4 },
  glsl: `
float obBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float sx = max(p_spread, 0.03);
  vec2 q = vec2(uv.x / sx, uv.y);
  float ax = abs(q.x);
  float softMode = smoothstep(0.15, 0.75, EDGE);

  float dCover = obBox(q, vec2(0.965, 0.675), 0.088);
  float dStack = obBox(q - vec2(0.0, -0.034), vec2(0.936, 0.606), 0.060);
  float dPage = obBox(q - vec2(0.0, 0.008), vec2(0.895, 0.572), 0.046);

  vec3 cover = mix(c1 * 0.72, c1, 0.30 + 0.70 * smoothstep(-0.68, 0.52, q.y));
  cover *= 0.88 + 0.12 * smoothstep(-0.95, 0.95, -q.x + 0.35 * q.y);
  cover *= mix(1.0, 0.72, softMode);

  float gilt = clamp(p_gilt, 0.0, 1.0);
  float dFrame = abs(dCover + 0.043) - 0.0085;
  float frameCov = fillw(dFrame, 0.15) * fill(-dStack);
  float cx = 0.965 - ax;
  float cy = 0.675 - abs(q.y);
  float dCorner = (cx + cy - 0.150) * 0.7071;
  float cornerCov = fillw(dCorner, 0.12) * fill(-dStack);
  vec3 gildCol = mix(c2 * 0.80, c2, 0.60);
  cover = mix(cover, gildCol, max(frameCov, cornerCov) * gilt);

  vec3 stack = mix(c0, c1, 0.58) * mix(1.0, 0.80, softMode);
  float leaf = max(stroke(abs(dStack + 0.020) - 0.008, 0.0045), stroke(abs(dStack + 0.041) - 0.008, 0.0045));
  stack = mix(stack, c1 * 0.74, 0.85 * leaf);

  vec3 page = mix(c0 * 0.84, c0, 0.30 + 0.70 * smoothstep(-0.574, 0.582, q.y));
  float gutter = exp(-(q.x * q.x) / 0.0070);
  page = mix(page, c1 * 0.60, 0.46 * gutter);
  float bow = exp(-pow(abs((ax - 0.44) / 0.23), 2.0));
  page = mix(page, mix(c0, c2, 0.20), 0.20 * bow);
  page = mix(page, c1 * 0.55, 0.26 * smoothstep(-0.085, 0.0, dPage));

  float rules = clamp(floor(p_rules + 0.5), 0.0, 6.0);
  if (rules > 0.5) {
    float spacing = 0.66 / rules;
    float rowD = abs(fract((q.y + 0.33) / spacing) - 0.5) * spacing;
    float lw = max(0.0065, 0.55 * PIXEL);
    float rowMask = step(-0.335, q.y) * step(q.y, 0.335) * step(0.155, ax) * step(ax, 0.792);
    page = mix(page, mix(c0, c1, 0.55), 0.72 * fillw(rowD - lw, 0.25) * rowMask);
  }
  float lumPage = dot(page, VFX_LUMA);
  page *= mix(1.0, mix(1.0, 0.62, smoothstep(0.42, 0.78, lumPage)), softMode);

  vec3 col = cover;
  col = mix(col, inked(stack, dStack), fill(dStack));
  col = mix(col, inked(page, dPage), fill(dPage));
  return vec4(inked(col, dCover), fill(dCover));
}`,
});

// The satin bookmark ribbon: a swallowtail band lying in the gutter and hanging out below the book.
export const bookmarkRibbon = defineShape({
  name: 'bookmark-ribbon',
  about: 'A satin bookmark ribbon with a stitched hem, diamond buttons and an embroidered four-point star above its swallowtail end.',
  params: { drop: 1, sway: 0, wave: 0, phase: 0, glint: 1 },
  glsl: `vec4 shape(vec2 uv) {
  const float TOP = 0.655;
  const float HALF = 0.080;
  float bot = -0.675 - clamp(p_drop, 0.0, 1.2) * 0.26;
  float below = (1.0 - smoothstep(-1.02, -0.42, uv.y));
  float cx = p_sway * below + p_wave * sin(uv.y * 8.0 + p_phase) * below;
  float dx = uv.x - cx;
  float notch = 0.108 * clamp(0.32 + 0.68 * p_drop, 0.0, 1.0);
  float edge = clamp(abs(dx) / HALF, 0.0, 1.0);
  float bottom = bot + notch * (1.0 - edge);
  float dRib = max(abs(dx) - HALF, max(uv.y - TOP, bottom - uv.y));

  float t = clamp(dx / HALF, -1.0, 1.0);
  vec3 silk = mix(c0, c1, 0.34 * t * t + 0.16 * (1.0 - smoothstep(-0.66, 0.66, uv.y)));
  silk *= 0.93 + 0.07 * (1.0 - abs(t));
  silk = mix(silk, c2, 0.12 * exp(-(t * t) / 0.16));
  silk *= mix(1.0, 0.84, smoothstep(0.15, 0.75, EDGE));

  float hem = abs(dRib + 0.023) - 0.0050;
  silk = mix(silk, mix(c0, c2, 0.45), 0.80 * fillw(hem, 0.22));

  float starY = bot + 0.185 * clamp(p_drop + 0.35, 0.0, 1.0);
  vec2 sp = vec2(dx, uv.y - starY);
  float dStar = min(abs(sp.x) * 3.4 + abs(sp.y) - 0.064, abs(sp.x) + abs(sp.y) * 3.4 - 0.048);
  float starCov = fillw(dStar, 0.10) * step(abs(dx), HALF - 0.028);
  silk = mix(silk, mix(c2, c1, 0.35), starCov * clamp(p_glint, 0.0, 1.0));

  float cellY = abs(fract((uv.y + 0.531) / 0.30) - 0.5) * 0.30;
  float dBtn = abs(dx) * 2.4 + cellY - 0.036;
  float btnCov = fillw(dBtn, 0.10) * step(abs(dx), HALF - 0.036);
  silk = mix(silk, mix(c2, c0, 0.35), 0.50 * btnCov);

  return vec4(inked(silk, dRib * 0.85), fill(dRib));
}`,
});

// The glowing bookmark pattern drawn on the open pages: a double bookmark sigil with a compass star and
// diamond chain, framed by illuminated page borders, corner and side diamonds, page lozenges and arcs.
export const bookmarkPattern = defineShape({
  name: 'bookmark-pattern',
  about: 'A glowing bookmark-shaped sigil over the gutter, with a compass star, diamond chain, mirrored page borders, corner diamonds and page lozenges; reveal draws it outward from the bookmark.',
  params: { reveal: 1, pulse: 1, seed: 0, detail: 1 },
  glsl: `
float bpBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float bpDiamond(vec2 p, float rx, float ry) {
  return (abs(p.x) / rx + abs(p.y) / ry - 1.0) * min(rx, ry);
}
float bpStar(vec2 p, float rs, float rl) {
  float a = abs(p.x) / rs + abs(p.y) / rl - 1.0;
  float b = abs(p.x) / rl + abs(p.y) / rs - 1.0;
  return min(a, b) * rs;
}
float bpVis(float t, float r, float flatMode) {
  return mix(smoothstep(t - 0.055, t + 0.065, r), step(t, r), flatMode);
}
float bpFront(float t, float r) {
  float d = (r - t) / 0.085;
  return exp(-d * d);
}

vec4 shape(vec2 uv) {
  float y = uv.y;
  float ax = abs(uv.x);
  float rev = clamp(p_reveal, 0.0, 1.0);
  float breath = clamp(p_pulse, 0.0, 1.5);
  float det = clamp(p_detail, 0.0, 1.0);
  float flatMode = EDGE < 0.2 ? 1.0 : 0.0;
  float k = (1.0 + 0.35 * flatMode) * (1.0 - 0.14 * flatMode * (1.0 - clamp(breath, 0.0, 1.0)));

  // Central bookmark silhouette with a gentle arch and a swallowtail cut.
  float Wb = 0.245;
  float kx = clamp(ax / Wb, 0.0, 1.0);
  float topY = 0.490 - 0.036 * kx * kx;
  float botY = -0.345 + 0.110 * (1.0 - kx);
  float dMark = max(ax - Wb, max(y - topY, botY - y));
  float vMark = bpVis(0.08, rev, flatMode);
  float fMark = bpFront(0.08, rev);

  float aOuter = stroke(dMark, 0.0125 * k * (1.0 + 0.18 * fMark)) * vMark;
  float aInner = stroke(dMark + 0.052, 0.0080 * k) * vMark;

  vec2 sp = rot2(p_seed * 1.5707963) * vec2(uv.x, y - 0.240);
  float dStar = bpStar(sp, 0.058, 0.128);
  float aStar = fillw(dStar, 0.09) * bpVis(0.18, rev, flatMode);

  float dBeadA = bpDiamond(vec2(uv.x, y - 0.035), 0.040, 0.058);
  float dBeadB = bpDiamond(vec2(uv.x, y + 0.155), 0.028, 0.042);
  float aChain = fillw(min(dBeadA, dBeadB), 0.08) * bpVis(0.26, rev, flatMode);

  // Mirrored page border and its corner and side diamonds.
  vec2 bq = vec2(ax - 0.470, y);
  float dBorder = bpBox(bq, vec2(0.360, 0.470), 0.090);
  float vBorder = bpVis(0.72, rev, flatMode);
  float fBorder = bpFront(0.72, rev);
  float aBorder = stroke(dBorder, 0.0100 * k * (1.0 + 0.15 * fBorder)) * vBorder;

  float detGate = mix(smoothstep(0.04, 0.38, det), step(0.08, det), flatMode);
  float vDetail = bpVis(0.44, rev, flatMode) * detGate;

  vec2 cc = abs(bq) - vec2(0.270, 0.380);
  float dCorners = bpDiamond(cc, 0.046, 0.058);
  float dSide = bpDiamond(vec2(ax - 0.820, y), 0.032, 0.050);
  float aNodes = fillw(min(dCorners, dSide), 0.08) * vBorder * detGate;

  // Each page holds a lozenge with a star, a lower arc and small bud diamonds.
  vec2 lq = vec2(ax - 0.500, y - 0.110);
  float loz = abs(lq.x) / 0.155 + abs(lq.y) / 0.230;
  float dLoz = (loz - 1.0) * 0.128;
  float aLoz = stroke(dLoz, 0.0085 * k) * vDetail;
  float dLozStar = bpStar(rot2(-p_seed * 0.7853982) * lq, 0.040, 0.088);
  float aLozStar = fillw(dLozStar, 0.09) * vDetail;

  vec2 aq = vec2(ax - 0.500, y + 0.075);
  float dArc = length(aq) - 0.140;
  float aArc = stroke(dArc, 0.0085 * k) * step(y, -0.085) * vDetail;

  float dBuds = bpDiamond(vec2(ax - 0.315, y - 0.110), 0.028, 0.042);
  float dBuds2 = bpDiamond(vec2(ax - 0.685, y - 0.110), 0.028, 0.042);
  float dBuds3 = bpDiamond(vec2(ax - 0.500, y - 0.405), 0.026, 0.038);
  float dBuds4 = bpDiamond(vec2(ax - 0.500, y + 0.298), 0.026, 0.038);
  float aBuds = fillw(min(min(dBuds, dBuds2), min(dBuds3, dBuds4)), 0.08) * vDetail;

  float front = max(max(fMark, fBorder), bpFront(0.44, rev));
  float pulseMix = clamp(0.35 + 0.45 * breath + 0.35 * front, 0.0, 1.4);
  float coreLum = dot(c1, VFX_LUMA);
  float lineMix = mix(0.06 + 0.16 * pulseMix, 0.12, flatMode) * mix(0.35, 1.0, smoothstep(0.20, 0.55, coreLum));
  vec3 lineCol = mix(c0, c1, clamp(lineMix, 0.0, 0.85));
  float hueSpread = max(abs(c0.r - c2.r), max(abs(c0.g - c2.g), abs(c0.b - c2.b)));
  float lowContrast = 1.0 - smoothstep(0.28, 0.55, hueSpread);
  lineCol = mix(lineCol, INK, flatMode * (0.14 + 0.34 * lowContrast));
  vec3 nodeCol = mix(c1, c0, mix(0.35, 0.60, flatMode));
  nodeCol = mix(nodeCol, INK, 0.25 * flatMode * (1.0 - clamp(breath, 0.0, 1.0)));

  float lineCov = max(max(aOuter, aInner * 0.9), max(max(aBorder, aLoz), aArc));
  float nodeCov = max(max(aStar, aChain), max(max(aLozStar, aNodes), aBuds));
  float a = max(lineCov, nodeCov);
  vec3 col = mix(lineCol, nodeCol, clamp(nodeCov / max(a, 1e-4), 0.0, 1.0));

  if (EDGE > 0.2) {
    float bloom = max(
      halo(max(dMark, 0.0), 0.080) * 0.46 * vMark,
      max(halo(max(dBorder, 0.0), 0.055) * 0.30 * vBorder, halo(abs(dLoz), 0.042) * 0.24 * vDetail)
    );
    float ba = EDGE * bloom * (0.45 + 0.55 * breath);
    col = mix(col, lineCol, clamp(ba / max(a + ba, 1e-4), 0.0, 1.0));
    a = max(a, ba);
  }
  return vec4(col, a);
}`,
});

// The light wash cast on the pages by the sigil: soft glow and rays in soft themes, crisp radiance
// wedges and a bookmark aura ring in flat themes.
export const bookmarkWash = defineShape({
  name: 'bookmark-wash',
  about: 'Light radiating from the bookmark sigil over the pages: a soft bloom and rays in glowing styles, crisp radiance wedges and an aura ring in flat ones.',
  params: { reveal: 1, pulse: 1, aura: 1, seed: 0 },
  glsl: `
float bwBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float bwRay(vec2 p, vec2 a, vec2 b, float w0, float w1) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(w0, w1, h);
}
float bwVis(float t, float r, float flatMode) {
  return mix(smoothstep(t - 0.06, t + 0.08, r), step(t, r), flatMode);
}

vec4 shape(vec2 uv) {
  float y = uv.y;
  float ax = abs(uv.x);
  float rev = clamp(p_reveal, 0.0, 1.0);
  float aura = clamp(p_aura, 0.0, 2.0);
  float breath = clamp(p_pulse, 0.0, 1.5);
  float flatMode = EDGE < 0.2 ? 1.0 : 0.0;

  vec2 q = vec2(ax, y);
  float r1 = bwRay(q, vec2(0.245, 0.385), vec2(0.750, 0.445), 0.002, 0.048);
  float r2 = bwRay(q, vec2(0.255, 0.115), vec2(0.800, 0.130), 0.002, 0.056);
  float r3 = bwRay(q, vec2(0.240, -0.115), vec2(0.725, -0.330), 0.002, 0.046);
  float rayD = min(r1, min(r2, r3));
  float vRay = bwVis(0.56, rev, flatMode);

  float dPage = bwBox(uv, vec2(0.860, 0.545), 0.060);
  float pageMask = fill(dPage);

  float Wb = 0.245;
  float kx = clamp(ax / Wb, 0.0, 1.0);
  float topY = 0.490 - 0.036 * kx * kx;
  float botY = -0.345 + 0.110 * (1.0 - kx);
  float dMark = max(ax - Wb, max(y - topY, botY - y));

  if (flatMode > 0.5) {
    float pulse = clamp(breath, 0.0, 1.0);
    float auraK = clamp(aura / 1.6, 0.0, 1.0);
    float rayCov = fillw(rayD - 0.022 * auraK - 0.018 * (1.0 - pulse), 0.10) * pageMask * vRay;
    float auraCov = fillw(abs(dMark - 0.070 - 0.035 * auraK) - 0.008 - 0.010 * pulse, 0.10) * pageMask * vRay;
    float cov = max(rayCov, auraCov);
    float tip = clamp(1.0 - rayD / 0.04, 0.0, 1.0);
    vec3 col = mix(c1, c0, 0.08 + 0.30 * tip);
    col = mix(col, mix(c1, c0, 0.10), clamp(auraCov / max(cov, 1e-4), 0.0, 1.0));
    return vec4(col, cov);
  }

  float core = exp(-(pow(abs(uv.x / 0.30), 2.0) + pow(abs((y - 0.05) / 0.42), 2.0)));
  float haloMark = halo(max(dMark, 0.0), 0.115);
  float rayGlow = max(0.0, 1.0 - smoothstep(-0.025, 0.065, rayD));
  float glow = (0.42 * haloMark + 0.08 * core + 0.46 * rayGlow) * pageMask;
  float a = clamp(glow * (0.12 + 0.22 * aura) * vRay * (0.72 + 0.28 * breath), 0.0, 0.46);
  vec3 col = mix(c2, c1, smoothstep(0.0, 0.55, glow));
  col = mix(col, c0, clamp(haloMark * 0.42 + 0.08 * core, 0.0, 1.0));
  return vec4(col, a);
}`,
});
