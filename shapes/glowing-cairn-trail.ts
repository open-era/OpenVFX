// Shapes for light.glowing-cairn-trail: the stacked-stone cairn silhouette used by the flat hosts (the 3D hosts
// draw the solid lathe cairns), the glowing crown light that flares over each cairn as the trail reaches it, and
// the soft pool of light that gathers on the floor around each cairn base.
// All three paint only with theme roles: c0 the shaded/outer stone or light, c1 the lit stone or hot core,
// c2 the accent the trail light catches. They read the theme's own numbers (EDGE for soft versus flat paint).
import { defineShape } from '../core/define.ts';

/**
 * The stacked-stone cairn as a flat silhouette, standing on the bottom of its quad and tapering to the top.
 * c0: shaded stone face, c1: lit stone face, c2: accent wash from the trail light passing the cairn.
 */
export const cairnStack = defineShape({
  name: 'cairn-stack',
  about: 'A tapering stack of rounded stones that lights up from the bottom as a glowing trail reaches it.',
  params: {
    /** Number of stone tiers (rounded, 2 to 6). */
    tiers: 4,
    /** How brightly the trail light washes the stones, 0 for none. */
    lit: 0.5,
    /** Size multiplier of the glowing crown cap on the top stone, 0 for none. */
    crown: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float n = clamp(floor(p_tiers + 0.5), 2.0, 6.0);
  float seed = floor(PLAY * 97.0);
  float nSt = max(1.0, n - 1.0);
  float lit = clamp(p_lit, 0.0, 1.4);
  float sumW = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi + 0.5 < n) sumW += 1.05 - 0.22 * fi / nSt;
  }
  float cumH = 0.0;
  vec3 col = c0;
  float cov = 0.0;
  float minD = 10.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi + 0.5 < n) {
      float t = fi / nSt;
      float wgt = 1.05 - 0.22 * t;
      float hi = 1.612 * wgt / sumW;
      float yc = -0.806 + cumH + hi * 0.5;
      cumH += hi;
      float h1 = hash21(vec2(fi * 2.7 + 1.3, seed + 0.5));
      float h2 = hash21(vec2(fi * 6.1 + 3.7, seed + 4.5));
      float h3 = hash21(vec2(fi * 4.3 + 5.1, seed + 8.5));
      float halfW = (0.88 - 0.44 * t) * (0.90 + 0.14 * h1);
      float cx = (h2 - 0.5) * 0.10 * (1.0 - 0.45 * t);
      float tilt = (h3 - 0.5) * 0.42 * (1.0 - 0.45 * t);
      float radY = hi * 0.52;
      vec2 d = uv - vec2(cx, yc);
      vec2 q = rot2(tilt) * vec2(d.x / max(halfW, 0.06), d.y / max(radY, 0.05));
      if (q.y < 0.0) q.y *= 1.08;
      float sd = (length(q) - 1.0) * min(halfW, radY);
      minD = min(minD, sd);
      float stoneCov = fillw(sd, 0.34);
      if (stoneCov > 0.001) {
        float ridge = q.y * 0.84 + q.x * 0.38 + 0.10 * sin(q.x * 3.0 + h1 * 6.0);
        float wash = lit * (0.20 + 0.55 * smoothstep(-0.55, 0.90, uv.y));
        vec3 stoneCol;
        if (EDGE <= 0.2) {
          stoneCol = mix(c0, c1, step(0.02, ridge));
          stoneCol = mix(stoneCol, c2, clamp(wash * 0.55 * step(-0.1, ridge), 0.0, 0.9));
        } else {
          stoneCol = mix(c0 * 0.55, c0, smoothstep(-0.95, -0.25, ridge));
          stoneCol = mix(stoneCol, c1, smoothstep(-0.62, 0.42, ridge) * (0.76 + 0.24 * h3));
          float rim = smoothstep(-0.25, 0.72, ridge);
          stoneCol = mix(stoneCol, c2, clamp(wash * rim * 0.72, 0.0, 0.85));
        }
        stoneCol = inked(stoneCol, sd);
        col = mix(col, stoneCol, stoneCov);
        cov = max(cov, stoneCov);
      }
    }
  }
  float edgeFade = (1.0 - smoothstep(0.88, 0.995, abs(uv.x))) * (1.0 - smoothstep(0.9, 0.995, abs(uv.y)));
  float haloA = EDGE > 0.2 ? EDGE * (0.15 + 0.34 * lit) * halo(max(minD, 0.0), 0.13) * edgeFade : 0.0;
  // The crown light: a bright cap on the top stone, swelling as the trail reaches the cairn.
  vec2 oc = vec2(0.0, 0.80);
  float crownR = (0.070 + 0.080 * min(lit, 1.0)) * clamp(p_crown, 0.0, 1.5);
  float od = length(uv - oc) - crownR;
  float oHalo = EDGE > 0.2 && crownR > 0.001 ? EDGE * (0.45 + 0.45 * min(lit, 1.0)) * halo(max(od, 0.0), max(0.19 - crownR, 0.03)) : 0.0;
  float oCov = max(fillw(od, 0.22), oHalo);
  vec3 oCol = mix(c2, c1, fillw(length(uv - oc) - crownR * 0.45, 0.18));
  if (EDGE <= 0.2) oCol = inked(oCol, od);
  col = mix(col, oCol, clamp(oCov, 0.0, 1.0));
  cov = max(cov, clamp(oCov, 0.0, 1.0));
  float cover = max(cov, haloA);
  vec3 rgb = mix(c2, col, clamp(cov / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * The crown light hovering over a cairn top: a bright core that flares as the trail arrives, with a soft halo
 * around it on soft themes and a solid inked disc on flat ones.
 * c0: halo body, c1: hot core, c2: spare glow tint.
 */
export const cairnLight = defineShape({
  name: 'cairn-light',
  about: 'A bright crown light that swells as a glowing trail reaches the cairn it marks.',
  params: {
    /** Radius of the lit core as a share of the quad half-size, 0 to 1. */
    radius: 0.58,
    /** How strongly the light is lit, 0 to 1.4; drives its size and halo. */
    lit: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float lit = clamp(p_lit, 0.0, 1.4);
  float rr = clamp(p_radius * (0.38 + 0.62 * min(lit, 1.0)), 0.05, 0.94);
  float d = r - rr;
  float coreD = r - rr * 0.42;
  if (EDGE <= 0.2) {
    float a = fillw(d, 0.75);
    vec3 rgb = mix(c0, c1, fillw(coreD, 0.36));
    return vec4(inked(rgb, d), a);
  }
  float disc = fillw(d, 0.75);
  float core = fillw(coreD, 0.38);
  float reach = max(1.0 - rr, 0.08);
  float glow = EDGE * (0.50 + 0.50 * min(lit, 1.0)) * halo(max(d, 0.0), reach);
  float a = clamp(max(max(disc, core), glow), 0.0, 1.0);
  float mid = 1.0 - smoothstep(0.0, max(rr, 0.02), r);
  vec3 rgb = mix(c0, c1, clamp(core * 0.95 + mid * 0.55 + glow * 0.35, 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * A pool of trail light lying on the floor about a cairn base, swelling as the light arrives.
 * c0: outer wash, c1: middle ring, c2: hot centre.
 */
export const cairnPool = defineShape({
  name: 'cairn-pool',
  about: 'An elliptical pool of warm light on the floor that swells as a glowing trail arrives.',
  params: {
    /** Radius of the pool as a share of the quad half-size, 0 to 1. */
    radius: 0.82,
    /** How strongly the pool is lit, 0 to 1.4. */
    lit: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float lit = clamp(p_lit, 0.0, 1.4);
  float outer = clamp(p_radius * (0.36 + 0.64 * min(lit, 1.0)), 0.08, 0.94);
  if (EDGE <= 0.2) {
    float inner = outer * 0.64;
    float core = outer * 0.32;
    float aOut = fillw(r - outer, 0.5);
    vec3 rgb = mix(c0, c1, fillw(r - inner, 0.36));
    rgb = mix(rgb, c2, fillw(r - core, 0.28));
    return vec4(rgb, aOut);
  }
  float aOut = halo(r, outer) * (0.42 + 0.42 * min(lit, 1.0));
  float aMid = halo(r, outer * 0.64) * (0.34 + 0.38 * min(lit, 1.0));
  float aCore = halo(r, outer * 0.32) * (0.38 + 0.40 * min(lit, 1.0));
  vec3 rgb = mix(c0, c1, clamp(aMid + aCore, 0.0, 1.0));
  rgb = mix(rgb, c2, clamp(aCore, 0.0, 1.0));
  return vec4(rgb, clamp(aOut + aMid * 0.5 + aCore * 0.45, 0.0, 1.0));
}`,
});
