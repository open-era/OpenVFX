// Shapes for a high-altitude red sprite: a luminous vertical column, dangling filaments, forking arms and the
// storm cloud bank below it. All four share one centreline so the filaments and arms stay rooted on the column.
import { defineShape } from '../core/define.ts';

/** Jagged centreline and width profile shared by the column, its filaments and its arms. */
const CORE = `
float spKink(float x, float s) {
  float i = floor(x);
  return mix(hash21(vec2(i, s)), hash21(vec2(i + 1.0, s)), x - i) * 2.0 - 1.0;
}
// Sideways offset of the column axis at t (0 at its foot, 1 at its top). Depends only on PLAY, so every layer agrees.
float spAxis(float t, float jag, float lean, float play) {
  float pin = min(1.0, t * 5.0) * min(1.0, (1.0 - t) * 5.0);
  return lean * (t - 0.5) + jag * pin * spKink(t * 3.0 + 0.37, 3.0 + play * 97.0);
}
// Half-width profile along the column: pointed at both ends, widest a little above the middle.
float spProf(float t) {
  float c = clamp(t, 0.0, 1.0);
  float s = max(sin(3.14159265 * c), 0.0);
  return pow(s, 0.78) * (0.58 + 0.42 * smoothstep(0.05, 0.7, c));
}
`;

/**
 * The vertical luminous column of a sprite: pointed tips, a bright core around its upper third, uneven bulges
 * along its height and a soft halo (a solid band in flat themes). `c0` is the hot core, `c1` the body, `c2` the
 * rim, halo and cooled afterglow. `width` is its half-width at the widest point, so a flat theme's alpha fade
 * thins it cleanly to nothing.
 */
export const spriteColumn = defineShape({
  name: 'sprite-column',
  about: 'A tapered, uneven vertical lightning column with a hot core, crackle, a soft halo and cooling.',
  params: {
    hw: 2.2, hh: 3.4, mid: 3.2, base: 1, len: 4.4, width: 0.42, jag: 0.16, lean: 0, grow: 1,
    crackle: 18, settle: 0.25, halo: 0.85, glow: 1, cool: 0,
  },
  glsl: `${CORE}
vec4 shape(vec2 uv) {
  if (p_width < 0.004 || p_grow < 0.01) return vec4(0.0);
  vec2 p = vec2(uv.x * p_hw, uv.y * p_hh + p_mid);
  float t = clamp((p.y - p_base) / max(p_len * p_grow, 1e-3), 0.0, 1.0);
  float pin = min(1.0, t * 5.0) * min(1.0, (1.0 - t) * 5.0);
  // Big sway holds still for the play; fine kinks re-roll at crackle Hz until settle.
  float s1 = 3.0 + PLAY * 97.0;
  float s2 = s1 + 41.0 + 7.0 * floor(min(T, p_settle) * p_crackle);
  float xc = spAxis(t, p_jag, p_lean, PLAY) + p_jag * 0.36 * pin * spKink(t * 8.0 + 0.11, s2);
  // Uneven bulges along the height: plasma pinches and swells instead of a clean leaf shape.
  float wn = 1.0 + 0.28 * spKink(t * 7.0 + 2.3, s1 + 19.0) + 0.13 * spKink(t * 17.0 + 0.7, s2);
  float prof = spProf(t) * clamp(wn, 0.4, 1.6);
  float w = p_width * prof;
  float dx = abs(p.x - xc);
  float up = t * p_grow;
  float ends = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.86, 1.0, t));
  float hq = (up - 0.66) / 0.24;
  float ch = exp(-hq * hq);
  float head = 0.58 + 0.42 * ch;
  float body = fill(dx - w);
  float inner = fill(dx - w * (0.60 + 0.14 * ch)) * head;
  float core = fill(dx - w * (0.26 + 0.22 * ch)) * head;
  float b = max(body, 1e-4);
  vec3 hot = mix(c2, mix(c1, c0, clamp(core / b, 0.0, 1.0)), clamp(inner / b, 0.0, 1.0));
  hot = mix(hot, mix(c2, c1, 0.35), p_cool);
  // Ink stays a share of the column width, so pointed tips never turn into solid ink.
  float inkS = max(1.0, 0.07 / max(w, 0.006));
  hot = inked(hot, (dx - w) * inkS);
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float glowA = halo(max(dx - w * 0.4, 0.0), p_halo) * ends * head;
  float soft = EDGE * glowA * p_glow;
  float bandW = p_width * 0.5 * p_glow * prof;
  float band = fill(dx - w - bandW) * hard * (1.0 - EDGE);
  float outA = max(soft, band);
  vec3 outRgb = mix(c2, c1, clamp(glowA * 1.5, 0.0, 1.0));
  float a = body + outA * (1.0 - body);
  vec3 rgb = (hot * body + outRgb * outA * (1.0 - body)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * Dangling filaments hanging from the lower half of the column: thin wavy strands that taper to a point, root
 * glowing hot and tips cooling. `count` strands (up to 16) are drawn in one pass; `grow` runs their length in.
 */
export const spriteTendrils = defineShape({
  name: 'sprite-tendrils',
  about: 'Wavy dangling filaments hanging beneath a lightning column, tapering and cooling to their tips.',
  params: {
    hw: 2.6, hh: 2.6, mid: 2.4, base: 1, colLen: 4.4, colW: 0.42, colLean: 0, colJag: 0.16,
    width: 0.05, count: 9, len: 1.7, splay: 0.45, jag: 0.16, grow: 1, motion: 1, glow: 1,
  },
  glsl: `${CORE}
float spTendril(vec2 p, float k, float seedB, out vec3 col, out float glow) {
  float h0 = hash21(vec2(k + 1.0, seedB + 1.3));
  float h1 = hash21(vec2(k + 1.0, seedB + 2.7));
  float h2 = hash21(vec2(k + 1.0, seedB + 3.9));
  float h3 = hash21(vec2(k + 1.0, seedB + 5.1));
  float h4 = hash21(vec2(k + 1.0, seedB + 6.5));
  float h5 = hash21(vec2(k + 1.0, seedB + 8.7));
  float rt = mix(0.08, 0.64, h0);
  float rootY = p_base + rt * p_colLen;
  float rootX = spAxis(rt, p_colJag, p_colLean, PLAY) + (h1 * 2.0 - 1.0) * p_colW * spProf(rt) * 0.72;
  float rawLen = p_len * mix(0.52, 1.06, h2);
  float L = min(rawLen, max(rootY - 0.14, 0.05));
  float tt = (rootY - p.y) / L;
  if (tt < 0.0 || tt > 1.0 || tt > p_grow) { col = c2; glow = 0.0; return 0.0; }
  float phase = h3 * 6.2831853;
  float freq = mix(3.4, 7.2, h4);
  float drift = p_splay * (h5 * 2.0 - 1.0) * (0.45 + 0.55 * L / max(p_len, 0.1));
  float wob = p_motion * 0.14 * sin(T * 11.0 + phase + tt * 5.0) * tt;
  float xc = rootX + drift * tt * tt
    + (p_jag * (0.62 * sin(tt * freq + phase) + 0.30 * sin(tt * freq * 2.3 + phase * 1.7)) + wob) * tt;
  float dx = abs(p.x - xc);
  // Close at the growth front over a short span, and taper smoothly to a point at the tip.
  float g0 = max(p_grow - 0.22, 0.0);
  float gf = 1.0 - smoothstep(g0, max(p_grow, 1e-3), tt);
  float tip = 1.0 - smoothstep(0.55, 1.0, tt);
  float w = p_width * (0.55 + 0.45 * (1.0 - tt)) * tip * gf;
  if (w < 0.002) { col = c2; glow = 0.0; return 0.0; }
  // Pixel art cannot draw a strand under one art pixel: keep it one block wide there.
  w = max(w, 0.5 * PIXEL * max(p_hw, p_hh));
  float cov = stroke(dx, w);
  float inkS = max(1.0, 0.06 / max(w, 0.004));
  vec3 base = mix(c2, c1, 1.0 - smoothstep(0.12, 1.0, tt));
  base = mix(base, c0, (1.0 - smoothstep(0.0, 0.28, tt)) * 0.75);
  col = inked(base, (dx - w) * inkS);
  glow = halo(max(dx - w, 0.0), max(p_width * 3.2, 0.12)) * tip * gf;
  return cov;
}
vec4 shape(vec2 uv) {
  if (p_width < 0.003 || p_grow < 0.02) return vec4(0.0);
  vec2 p = vec2(uv.x * p_hw, uv.y * p_hh + p_mid);
  float seedB = 7.0 + PLAY * 53.0;
  float best = 0.0;
  float glowMax = 0.0;
  vec3 colBest = c2;
  for (int ii = 0; ii < 8; ii++) {
    for (int jj = 0; jj < 2; jj++) {
      float k = float(ii + jj * 8);
      float live = k < p_count ? 1.0 : 0.0;
      vec3 cc;
      float gg;
      float cov = spTendril(p, k, seedB, cc, gg) * live;
      if (cov > best) { best = cov; colBest = cc; }
      glowMax = max(glowMax, gg * live);
    }
  }
  if (best <= 0.0 && glowMax <= 0.0) return vec4(0.0);
  float soft = EDGE * p_glow * glowMax * 0.85;
  float a = max(best, soft);
  vec3 rgb = mix(mix(c2, c1, 0.55), colBest, clamp(best / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * Forking arms that leave the upper column, arc outward and droop down, each a tapered crooked strand. `count`
 * arms (up to 5) are drawn in one pass; `grow` extends them from the column out to their tips.
 */
export const spriteArms = defineShape({
  name: 'sprite-arms',
  about: 'Forking lightning arms sprouting out from a column and drooping downward, growing from the root to a point.',
  params: {
    hw: 3.0, hh: 3.0, mid: 3.4, base: 1, colLen: 4.4, colW: 0.42, colLean: 0, colJag: 0.16,
    count: 2, reach: 1.3, width: 0.055, jag: 0.16, grow: 1, motion: 1, glow: 1,
  },
  glsl: `${CORE}
vec4 shape(vec2 uv) {
  if (p_width < 0.003 || p_grow < 0.02 || p_count < 0.5) return vec4(0.0);
  vec2 p = vec2(uv.x * p_hw, uv.y * p_hh + p_mid);
  float seedB = 13.0 + PLAY * 61.0;
  float kSeed = 17.0 + PLAY * 31.0;
  float best = 1e3;
  float bestS = 0.0;
  float bestW = 0.0;
  float glowMax = 0.0;
  float parity = mod(floor(PLAY * 7.0), 2.0);
  for (int k = 0; k < 5; k++) {
    float fk = float(k);
    float live = fk < p_count ? 1.0 : 0.0;
    float h0 = hash21(vec2(fk + 1.0, seedB + 1.1));
    float h1 = hash21(vec2(fk + 1.0, seedB + 2.5));
    float h2 = hash21(vec2(fk + 1.0, seedB + 3.9));
    float h3 = hash21(vec2(fk + 1.0, seedB + 5.3));
    float h4 = hash21(vec2(fk + 1.0, seedB + 6.7));
    float side = mod(fk + parity, 2.0) < 0.5 ? 1.0 : -1.0;
    float rt = mix(0.48, 0.86, h0);
    vec2 P0 = vec2(spAxis(rt, p_colJag, p_colLean, PLAY) + side * p_colW * spProf(rt) * 0.45,
      p_base + rt * p_colLen);
    float La = p_reach * mix(0.72, 1.12, h1);
    vec2 P1 = P0 + vec2(side * La * 0.74, La * (0.02 + 0.16 * h2));
    vec2 P2 = P0 + vec2(side * La * (0.92 + 0.18 * h3), -La * (0.2 + 0.36 * h4));
    float phase = h2 * 6.2831853;
    // Closest point on the crooked arm, sampled as five segments with sideways lightning kinks.
    float dBest = 1e3;
    float sBest = 0.0;
    vec2 a = P0;
    float ph = p_motion * sin(T * 9.0 + phase) * 0.4;
    for (int j = 1; j <= 5; j++) {
      float sj = float(j) * 0.2;
      float wj = 1.0 - sj;
      vec2 b = wj * wj * P0 + 2.0 * wj * sj * P1 + sj * sj * P2;
      b += vec2(side * 0.55, 0.40) * spKink(sj * 7.0 + phase, kSeed) * p_jag * (0.4 + 0.8 * sj + ph);
      vec2 pa = p - a;
      vec2 ba = b - a;
      float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
      float d = length(pa - ba * h);
      float ss = (float(j - 1) + h) * 0.2;
      if (d < dBest) { dBest = d; sBest = ss; }
      a = b;
    }
    float g0 = max(p_grow - 0.2, 0.0);
    float gf = 1.0 - smoothstep(g0, max(p_grow, 1e-3), sBest);
    float taper = (0.7 + 0.3 * (1.0 - sBest)) * (1.0 - smoothstep(0.62, 1.0, sBest))
      * smoothstep(0.0, 0.1, sBest + 0.05);
    float w = p_width * taper * gf;
    if (w > 0.002 && sBest <= p_grow && dBest < best) { best = dBest; bestS = sBest; bestW = w; }
    float armGlow = halo(max(dBest - 0.001, 0.0), max(p_width * 2.6, 0.12)) * gf * live;
    glowMax = max(glowMax, armGlow);
  }
  float cov = 0.0;
  vec3 col = c2;
  if (best < 1e2 && bestW > 0.002) {
    bestW = max(bestW, 0.5 * PIXEL * max(p_hw, p_hh));
    cov = stroke(best, bestW);
    float inkS = max(1.0, 0.06 / max(bestW, 0.004));
    vec3 base = mix(c2, c1, 1.0 - smoothstep(0.25, 1.0, bestS));
    base = mix(base, c0, (1.0 - smoothstep(0.0, 0.22, bestS)) * 0.8);
    col = inked(base, (best - bestW) * inkS);
  }
  if (cov <= 0.0 && glowMax <= 0.0) return vec4(0.0);
  float soft = EDGE * p_glow * glowMax * 0.85;
  float a = max(cov, soft);
  vec3 rgb = mix(mix(c2, c1, 0.55), col, clamp(cov / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * The storm cloud bank below the sprite: a low lumpy silhouette with rounded ends, rim-lit on top (`c0`) over a
 * darker body (`c1`), with a brief bright highlight (`c2`) while the sprite flashes (`lit` 0..1).
 */
export const stormBank = defineShape({
  name: 'storm-bank',
  about: 'A low lumpy thundercloud bank whose lit top edge brightens with a lightning flash above it.',
  params: { lit: 0.4, hump: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float hx = max(SIZE.x, 0.1);
  float hy = max(SIZE.y, 0.1);
  float seed = 5.0 + PLAY * 43.0;
  float x = p.x / hx;
  float xe = clamp(x, -1.0, 1.0);
  float ends = sqrt(max(1.0 - xe * xe, 0.0));
  // Four seeded round billows along the top edge, over a low base bank.
  float bumps = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float cx = -0.72 + 0.48 * fi + 0.18 * (hash21(vec2(fi + 1.0, seed)) - 0.5);
    float bw = 0.28 + 0.15 * hash21(vec2(fi + 1.0, seed + 3.1));
    float bh = (0.42 + 0.34 * hash21(vec2(fi + 1.0, seed + 5.7))) * p_hump * 1.4;
    float qx = (x - cx) / bw;
    bumps = max(bumps, bh * sqrt(max(1.0 - qx * qx, 0.0)));
  }
  float topY = hy * (ends * (0.10 + 0.22 * p_hump) + ends * bumps);
  float lb = vnoise(vec2(p.x * 2.30 - seed + 9.0, seed + 7.0));
  float botY = -hy * (0.08 + ends * (0.32 + 0.24 * lb));
  float side = (abs(x) - 0.97) * hy * 0.8;
  float d = max(max(p.y - topY, botY - p.y), side);
  float cov = fill(d);
  if (cov <= 0.0) return vec4(0.0);
  float span = max(topY - botY, 1e-3);
  float up = clamp((p.y - botY) / span, 0.0, 1.0);
  float rim = smoothstep(0.45, 0.98, up);
  vec3 col = mix(c1, c0, rim * (0.6 + 0.4 * p_hump));
  col = mix(col, c2, clamp(p_lit, 0.0, 1.0) * rim * rim * 0.85);
  return vec4(inked(col, d), cov);
}`,
});
