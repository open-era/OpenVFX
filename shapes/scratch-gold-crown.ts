// Shapes for reward.scratch-gold-crown: a scratch ticket lying on the floor with three round prize wells,
// three gold crown medallions under the foil, the foil sheet scraped away in ruled passes, and the upright
// crown silhouette that stands in for the 3D crown on hosts without meshes.
import { defineShape } from '../core/define.ts';

/** Scratch ticket face: rounded card, bright frame, rails and three round wells for the prize marks. */
export const scratchGoldCard = defineShape({
  name: 'scratch-gold-card',
  about: 'Rounded scratch card with a bright frame, top and bottom rails, three round prize wells and a sheen sweep.',
  params: { scale: 1, gleam: 0 },
  glsl: `float cardBox(vec2 p, vec2 h, float r) {
  vec2 d = abs(p) - (h - vec2(r));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 halfP = vec2(ASPECT * 0.95, 0.92);
  float dCard = cardBox(q, halfP, 0.14);
  float shade = clamp(0.55 + 0.35 * (q.y / 0.92), 0.0, 1.0);
  vec3 col = mix(c1 * 0.80, mix(c1, c0, 0.62), shade);
  float grain = vnoise(q * vec2(24.0, 20.0) + PLAY * 7.0);
  col = mix(col, c0, 0.07 * smoothstep(0.58, 0.88, grain));
  float dInner = cardBox(q, vec2(ASPECT * 0.87, 0.82), 0.10);
  col = mix(col, mix(c1, c0, 0.45), 0.28 * fillw(dInner, 0.4) * (0.5 + 0.5 * shade));
  col = mix(col, c2, 0.96 * stroke(dCard + 0.105, 0.058));
  col = mix(col, c2, 0.65 * stroke(dCard + 0.215, 0.014));
  float rail = abs(abs(q.y) - 0.72) - 0.017;
  col = mix(col, c2, 0.62 * fillw(rail, 0.08) * fillw(dCard + 0.26, 0.05));
  float spacing = ASPECT * 0.56;
  float R = max(min(0.30 * p_scale, spacing * 0.40), 0.05);
  float dWell = 1e3;
  for (int i = 0; i < 3; i++) {
    vec2 c = vec2(spacing * float(i - 1), 0.0);
    dWell = min(dWell, length(q - c) - R * 1.10);
  }
  col = mix(col, mix(c1, c0, 0.10) * 0.50, 0.85 * fillw(dWell, 0.14));
  col = mix(col, c2, 0.90 * stroke(dWell, 0.034));
  col = mix(col, c2, 0.55 * stroke(dWell + 0.09, 0.013));
  float gp = mix(-2.8, 2.8, p_gleam);
  float band = 1.0 - smoothstep(0.0, 0.30, abs((q.x * 0.85 + q.y * 0.5) - gp));
  col = mix(col, c2, 0.42 * band);
  return vec4(inked(col, dCard), fill(dCard));
}`,
});

/** Three crown medallions printed on the card; the foil's holes uncover them, then they pop and gleam. */
export const scratchGoldMarks = defineShape({
  name: 'scratch-gold-marks',
  about: 'Three round gold medallions, each stamped with a small crown, with a passing gleam and soft reveal halo.',
  params: { scale: 1, gleam: 0, halo: 0 },
  glsl: `float crownGlyph(vec2 v) {
  float ax = abs(v.x);
  float top;
  float slope;
  if (ax < 0.22) {
    slope = (0.05 - 0.56) / 0.22;
    top = 0.56 + slope * ax;
  } else if (ax < 0.44) {
    slope = (0.34 - 0.05) / 0.22;
    top = 0.05 + slope * (ax - 0.22);
  } else {
    slope = (-0.08 - 0.34) / 0.16;
    top = 0.34 + slope * (ax - 0.44);
  }
  float dTop = (v.y - top) / sqrt(1.0 + slope * slope);
  float dBot = -0.44 - v.y;
  float dSide = ax - 0.60;
  return max(max(dTop, dBot), dSide);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float spacing = ASPECT * 0.56;
  float R = max(min(0.30 * p_scale, spacing * 0.40), 0.05);
  float rad = R * 0.90;
  float gp = mix(-3.0, 3.0, p_gleam);
  vec3 col = c2;
  float alpha = 0.0;
  float dAll = 1e3;
  for (int i = 0; i < 3; i++) {
    vec2 c = vec2(spacing * float(i - 1), 0.0);
    vec2 v = q - c;
    float r = length(v);
    float dm = r - rad;
    dAll = min(dAll, dm);
    float t = clamp(r / rad, 0.0, 1.0);
    vec3 face = mix(mix(c0, c1, 0.30), c0, smoothstep(0.25, 0.95, t));
    face = mix(face, c2, 0.36 * smoothstep(0.72, 1.0, t));
    float dGlyph = crownGlyph(v / rad) * rad;
    face = mix(face, c2, 0.88 * fillw(dGlyph - rad * 0.10, 0.22));
    face = mix(face, c2, 0.95 * fillw(dGlyph, 0.25));
    face = mix(face, c1, 0.75 * stroke(dm + rad * 0.13, rad * 0.12));
    face = mix(face, c0, 0.65 * stroke(dm, rad * 0.08));
    float gb = 1.0 - smoothstep(0.0, 0.26, abs((q.x * 0.82 + q.y * 0.57) - gp - c.x * 0.4));
    face = mix(face, c1, 0.55 * gb);
    float a = fillw(dm, 0.35);
    col = mix(col, face, a);
    alpha = max(alpha, a);
  }
  float soft = smoothstep(0.2, 0.5, EDGE);
  float edgeFade = (1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y))));
  float hl = soft * 0.5 * p_halo * halo(max(dAll, 0.0), rad * 1.5) * edgeFade;
  float aOut = max(alpha, hl);
  vec3 outc = mix(c1, col, fillw(dAll, 0.35));
  return vec4(inked(outc, dAll), aOut);
}`,
});

/** Foil sheet over the ticket; alternating wavy passes scrape it clear to uncover the prize marks. */
export const scratchGoldFoil = defineShape({
  name: 'scratch-gold-foil',
  about: 'Brushed metallic foil with crinkle facets, moving sheen and a bright lifted lip along scraped strokes.',
  params: { progress: 0, strokes: 3, width: 1.25, wobble: 0.35, sheen: 0, lip: 0.06 },
  glsl: `float foilBox(vec2 p, vec2 h, float r) {
  vec2 d = abs(p) - (h - vec2(r));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 halfP = vec2(ASPECT * 0.95, 0.92);
  float dPanel = foilBox(q, halfP, 0.12);
  float n = clamp(floor(p_strokes + 0.5), 2.0, 6.0);
  float rowH = 2.0 * halfP.y / n;
  float head = halfP.x + 0.14;
  float dScrape = 1e3;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float rowOn = step(fi, n - 0.5);
    float rowY = halfP.y - (fi + 0.5) * rowH;
    float wave = p_wobble * (0.11 * sin(q.x * 2.4 + fi * 2.1 + PLAY * 5.0) + 0.045 * sin(q.x * 6.1 - fi * 1.4 + PLAY * 3.0));
    float yc = rowY + wave;
    float edgeN = p_wobble * 0.045 * (vnoise(vec2(q.x * 6.5 + fi * 4.3, PLAY * 13.0)) * 2.0 - 1.0);
    float halfBand = rowH * 0.5 * p_width + p_wobble * 0.20 + edgeN;
    float dy = abs(q.y - yc) - halfBand;
    float raw = clamp(p_progress * n - fi, 0.0, 1.0);
    float dir = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
    float tip = dir > 0.0 ? mix(-head, head, raw) : mix(head, -head, raw);
    float along = mix(1e3, dir > 0.0 ? q.x - tip : tip - q.x, rowOn);
    dScrape = min(dScrape, max(dy, along));
  }
  float dFoil = max(dPanel, -dScrape);
  float a = fillw(dFoil, 0.18);
  float diag = q.x * 0.60 + q.y * 0.95;
  float band1 = 0.5 + 0.5 * sin(diag * 2.6 + p_sheen * 2.6 + PLAY * 2.0);
  float band2 = 0.5 + 0.5 * sin(diag * 6.4 - p_sheen * 3.4 + 1.3);
  float plate = smoothstep(0.44, 0.54, vnoise(q * vec2(2.6, 2.2) + vec2(PLAY * 6.0, 1.7)));
  float grainy = vnoise(vec2(q.x * 2.2 + PLAY * 4.0, q.y * 30.0));
  float lum = 0.28 + 0.46 * band1 + 0.16 * band2 + 0.18 * plate + 0.06 * grainy;
  vec3 col = mix(c1 * 0.72, c0, clamp(lum, 0.0, 1.0));
  float glare = 1.0 - smoothstep(0.0, 0.10, abs(diag * 0.42 - mix(-1.6, 1.6, fract(p_sheen * 0.37))));
  col = mix(col, c0, 0.65 * glare);
  float spec = smoothstep(0.83, 0.93, vnoise(q * vec2(16.0, 16.0) + PLAY * 9.0));
  col = mix(col, c2, 0.55 * spec);
  float lip = fillw(dScrape - p_lip, 0.16);
  float shadow = fillw(dScrape - p_lip * 2.2, 0.16) * (1.0 - lip);
  col = mix(col, c1 * 0.45, 0.42 * shadow);
  col = mix(col, mix(c0, c2, 0.65), 0.88 * lip);
  return vec4(inked(col, dPanel), a);
}`,
});

/** Upright crown for hosts without meshes: five points, a curved band with three jewels and a passing gleam. */
export const scratchGoldCrown = defineShape({
  name: 'scratch-gold-crown',
  about: 'Five-pointed crown silhouette with a curved band, three jewels, a passing gleam and soft halo.',
  params: { sweep: 0, bloom: 0.5 },
  glsl: `float crownRoof(float x) {
  float ax = abs(x);
  if (ax < 0.20) return mix(0.74, 0.20, ax / 0.20);
  if (ax < 0.42) return mix(0.20, 0.56, (ax - 0.20) / 0.22);
  if (ax < 0.62) return mix(0.56, 0.12, (ax - 0.42) / 0.20);
  if (ax < 0.84) return mix(0.12, 0.38, (ax - 0.62) / 0.22);
  return mix(0.38, -0.58, clamp((ax - 0.84) / 0.08, 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  float ax = abs(uv.x);
  float top = crownRoof(uv.x);
  float arch = 0.16 * ax * ax;
  float bottom = -0.58 + arch;
  float sd = max(uv.y - top, bottom - uv.y) * 0.82;
  float a = fillw(sd, 0.42);
  float shade = smoothstep(-0.58, 0.74, uv.y);
  vec3 col = mix(c1, c0, clamp(0.32 + 0.68 * shade + 0.16 * uv.x, 0.0, 1.0));
  float band = fillw(abs(uv.y - (-0.40 + arch)) - 0.13, 0.3) * fillw(ax - 0.72, 0.2);
  col = mix(col, mix(c0, c1, 0.45), 0.55 * band);
  col = mix(col, c2, 0.85 * fillw(abs(uv.y - (-0.26 + arch)) - 0.022, 0.1) * fillw(ax - 0.70, 0.12));
  col = mix(col, c2, 0.70 * fillw(abs(uv.y - (-0.54 + arch)) - 0.018, 0.1) * fillw(ax - 0.68, 0.12));
  float dj = 1e3;
  for (int i = 0; i < 3; i++) {
    float jx = 0.42 * float(i - 1);
    dj = min(dj, length(uv - vec2(jx, -0.40 + 0.16 * jx * jx)) - 0.075);
  }
  col = mix(col, c2, 0.92 * fillw(dj, 0.14));
  col = mix(col, c1, 0.7 * fillw(dj + 0.032, 0.08));
  float gp = mix(-1.8, 1.8, p_sweep);
  float gb = 1.0 - smoothstep(0.0, 0.22, abs((uv.x * 0.8 + uv.y * 0.5) - gp));
  col = mix(col, c2, 0.5 * gb);
  float soft = smoothstep(0.2, 0.5, EDGE);
  float edgeFade = (1.0 - smoothstep(0.82, 1.0, max(abs(uv.x), abs(uv.y))));
  float hl = soft * 0.55 * p_bloom * halo(max(sd, 0.0), 0.55) * edgeFade;
  float aOut = max(a, hl);
  vec3 outc = mix(c2, col, a);
  return vec4(inked(outc, sd), aOut);
}`,
});
