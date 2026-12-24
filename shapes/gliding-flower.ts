import { defineShape } from '../core/define.ts';

/**
 * A strip of square floor tiles viewed on the ground plane. Tiles near the gliding point's ground position
 * brighten, with a bright core just under it and a decaying wake behind it.
 */
export const tileFloor = defineShape({
  name: 'tile-floor',
  about: 'A grid of square floor tiles that light up under a point gliding across them, with a fading wake.',
  params: {
    nx: 7, ny: 2, tw: 0.77, th: 0.82, sw: 2.9, sh: 0.82, headX: 0, headY: 0, reach: 1.02, wake: 1.15, lit: 1, gap: 0.05, asp: 3.08,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Coordinates are world units divided by the quad's half-height, so uv.y spans -1..1.
  vec2 fp = vec2(uv.x * p_asp, uv.y);
  vec2 size = vec2(p_tw, p_th);
  vec2 halfField = vec2(p_sw, p_sh);
  vec2 p = (fp + halfField) / size;
  vec2 cell = floor(p);
  vec2 q = (fract(p) - 0.5) * size;
  vec2 centre = (cell + 0.5) * size - halfField;
  float field = max(abs(fp.x) - p_sw, abs(fp.y) - p_sh);
  float dx = centre.x - p_headX;
  float dy = centre.y - p_headY;
  float ahead = exp(-max(dx, 0.0) * max(dx, 0.0) / max(p_reach * p_reach, 1e-4));
  float behind = dx <= 0.0 ? exp(dx / max(p_wake, 1e-3)) : 0.0;
  float across = exp(-dy * dy / max(p_reach * p_reach * 1.5, 1e-4));
  float lit = clamp(max(ahead * 0.8, behind) * across * p_lit, 0.0, 1.35);
  float grain = hash21(cell + 4.7);
  float minSide = min(p_tw, p_th);
  float gap = p_gap * minSide;
  float d = max(max(abs(q.x) - (p_tw * 0.5 - gap), abs(q.y) - (p_th * 0.5 - gap)), field);
  float shade = clamp(0.14 + 0.10 * grain + 0.58 * lit, 0.0, 1.0);
  vec3 rgb = mix(c0, c1, shade);
  float rim = stroke(d + 0.1 * minSide, 0.045 * minSide);
  rgb = mix(rgb, mix(c1, c2, 0.7), rim * (0.14 + 0.62 * clamp(lit, 0.0, 1.0)));
  float core = exp(-(dx * dx + dy * dy) / max(p_reach * p_reach * 0.3, 1e-4));
  rgb = mix(rgb, c2, clamp(0.68 * core * p_lit, 0.0, 0.85));
  float a = max(fillw(d, 0.3), EDGE * 0.42 * clamp(lit, 0.0, 1.0) * halo(max(d, 0.0), 0.12));
  return vec4(inked(rgb, d), a);
}`,
});

/**
 * A round blossom seen face on: a ring of oval petals around a smaller inner ring and a round heart.
 * `inner` at 0 draws the outer petal ring alone (a back layer behind the front bloom).
 */
export const blossom = defineShape({
  name: 'blossom',
  about: 'A round blossom of radiating petals around an inner ring and a heart, with an option for outer petals alone.',
  params: { petals: 6, open: 0.68, radius: 1, twist: 0, inner: 1, heart: 0.24 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv) / max(p_radius, 1e-3);
  float a = atan(uv.y, uv.x) + p_twist;
  float slice = 6.2831853 / max(p_petals, 1.0);
  // outer ring of petals
  float ang = mod(a + 0.5 * slice, slice) - 0.5 * slice;
  vec2 q = vec2(cos(ang), sin(ang)) * r;
  float c = p_open * 0.52;
  float L = p_open * 0.42;
  float W = 0.265 * slice + 0.055;
  vec2 pq = vec2((q.x - c) / L, q.y / W);
  float d = (length(pq) - 1.0) * min(L, W);
  float along = clamp((q.x - (c - L)) / (2.0 * L), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, smoothstep(0.04, 0.4, along));
  rgb = mix(rgb, c2, 0.58 * smoothstep(0.58, 1.0, along));
  rgb = mix(rgb, c1, 0.45 * (1.0 - smoothstep(0.0, 0.03, abs(q.y))) * fillw(d, 0.18));
  rgb = mix(rgb, c1, 0.38 * stroke(d + 0.045, 0.022));
  // inner ring of petals, rotated half a slice
  float angI = mod(a, slice) - 0.5 * slice;
  vec2 qi = vec2(cos(angI), sin(angI)) * r;
  float cI = p_open * 0.30;
  float LI = p_open * 0.27;
  float WI = 0.235 * slice + 0.04;
  float dIn = (length(vec2((qi.x - cI) / LI, qi.y / WI)) - 1.0) * min(LI, WI);
  float alongI = clamp((qi.x - (cI - LI)) / (2.0 * LI), 0.0, 1.0);
  vec3 rgbI = mix(c1, mix(c0, c2, 0.38), smoothstep(0.05, 0.45, alongI));
  rgbI = mix(rgbI, c2, 0.42 * smoothstep(0.62, 1.0, alongI));
  rgbI = mix(rgbI, c1, 0.45 * (1.0 - smoothstep(0.0, 0.026, abs(qi.y))) * fillw(dIn, 0.16));
  rgbI = mix(rgbI, c2, 0.4 * stroke(dIn + 0.04, 0.02));
  // heart
  float dHt = r - p_heart;
  vec3 rgbH = mix(c1, c2, 0.68);
  rgbH = mix(rgbH, c1, 0.75 * stroke(dHt + 0.045, 0.03));
  rgbH = mix(rgbH, mix(c1, c2, 0.3), fillw(r - p_heart * 0.42, 0.12));
  float show = step(0.5, p_inner);
  float dI = mix(9.0, dIn, show);
  float dH = mix(9.0, dHt, show);
  float dAll = min(min(d, dI), dH);
  vec3 col = rgb;
  col = mix(col, rgbI, fillw(dI, 0.16));
  col = mix(col, rgbH, fillw(dH, 0.12));
  float cov = max(max(fillw(d, 0.3), fillw(dI, 0.16)), fillw(dH, 0.12));
  return vec4(inked(col, dAll), cov);
}`,
});

/**
 * A curved stem carrying two oval leaves, drawn in an upright quad. The stem is anchored at the top centre of
 * the quad and its base bends along `bend`.
 */
export const stem = defineShape({
  name: 'flower-stem',
  about: 'A curved stem with two leaves, anchored at the top of its quad, bending by its base.',
  params: { bend: 0 },
  glsl: `float stemX(float y) {
  float t = clamp((y + 0.86) / 1.72, 0.0, 1.0);
  return p_bend * (1.0 - t) * (1.0 - t);
}
vec4 shape(vec2 uv) {
  float ty = clamp((uv.y + 0.86) / 1.72, 0.0, 1.0);
  float xs = stemX(uv.y);
  float dxs = uv.x - xs;
  float halfW = 0.13 + 0.02 * (1.0 - ty);
  float dS = abs(dxs) - halfW;
  dS = max(dS, max(-0.86 - uv.y, uv.y - 0.86));
  vec3 stemC = mix(c0, c1, clamp(0.12 + 0.34 * (dxs / halfW + 1.0) + 0.12 * ty, 0.0, 1.0));
  stemC = mix(stemC, c2, 0.35 * stroke(dxs - halfW * 0.4, 0.022));
  // leaf on the left
  float ca = 0.62;
  float len = 0.76;
  float wid = 0.5;
  vec2 b1 = vec2(stemX(-0.42), -0.42);
  vec2 r1 = uv - b1;
  float u1 = r1.x * (-cos(ca)) + r1.y * sin(ca);
  float v1 = r1.x * (-sin(ca)) - r1.y * cos(ca);
  vec2 lq1 = vec2((u1 - 0.5 * len) / (0.5 * len), v1 / (0.5 * wid));
  float e1 = length(lq1) - 1.0 + 0.2 * smoothstep(0.35, 1.0, lq1.x);
  float dL1 = e1 * (0.5 * wid);
  vec3 leaf1 = mix(c0, c1, clamp(0.12 + 0.42 * u1 / len, 0.0, 1.0));
  leaf1 = mix(leaf1, c1, 0.6 * (1.0 - smoothstep(0.0, 0.02, abs(v1))) * fillw(dL1, 0.15));
  leaf1 = mix(leaf1, c2, 0.5 * stroke(dL1 + 0.035, 0.022));
  // leaf on the right
  vec2 b2 = vec2(stemX(-0.66), -0.66);
  vec2 r2 = uv - b2;
  float u2 = r2.x * cos(ca) + r2.y * sin(ca);
  float v2 = r2.x * (-sin(ca)) + r2.y * cos(ca);
  vec2 lq2 = vec2((u2 - 0.5 * len) / (0.5 * len), v2 / (0.5 * wid));
  float e2 = length(lq2) - 1.0 + 0.2 * smoothstep(0.35, 1.0, lq2.x);
  float dL2 = e2 * (0.5 * wid);
  vec3 leaf2 = mix(c0, c1, clamp(0.12 + 0.42 * u2 / len, 0.0, 1.0));
  leaf2 = mix(leaf2, c1, 0.6 * (1.0 - smoothstep(0.0, 0.02, abs(v2))) * fillw(dL2, 0.15));
  leaf2 = mix(leaf2, c2, 0.5 * stroke(dL2 + 0.035, 0.022));
  vec3 leafCol = mix(leaf2, leaf1, step(dL1, dL2));
  float dL = min(dL1, dL2);
  vec3 col = mix(stemC, leafCol, fillw(dL, 0.15));
  float a = max(fillw(dS, 0.16), fillw(dL, 0.15));
  return vec4(inked(col, min(dS, dL)), a);
}`,
});
