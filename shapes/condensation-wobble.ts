import { defineShape } from '../core/define.ts';

/**
 * A soft pool of light diffused through a fogged, beaded surface, with a gently wobbling rim.
 * Soft styles draw it as a luminous falloff; flat styles draw it as three crisp stepped zones so no
 * half-transparent ghost or checker dither appears. c0: shaded rim (secondary), c1: lit body (primary),
 * c2: hot centre (core).
 */
export const condensationHaze = defineShape({
  name: 'condensation-haze',
  about: 'A softly wobbling pool of light diffused through condensation: luminous falloff in soft styles, crisp stepped zones in flat ones.',
  params: { radius: 0.74, wobble: 0.5, glow: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = step(0.2, EDGE);
  float wv = clamp(p_wobble, 0.0, 2.0);
  float Rbase = clamp(p_radius, 0.2, 0.9);
  float t = U * 6.2831853;
  float sp = PLAY * 6.2831853;
  float breath = 0.5 + 0.5 * sin(t + sp);
  // Organic lobed outline shared by the three shapes (angular harmonics, rotated per play).
  vec2 dir = uv / max(length(uv), 1e-4);
  float s2h = 2.0 * dir.x * dir.y;
  float c2h = dir.x * dir.x - dir.y * dir.y;
  float s3h = 3.0 * dir.y - 4.0 * dir.y * dir.y * dir.y;
  float c3h = 4.0 * dir.x * dir.x * dir.x - 3.0 * dir.x;
  float ph2 = sp * 1.7 + 1.1;
  float blob = 0.55 * (s3h * cos(sp) + c3h * sin(sp)) + 0.45 * (s2h * cos(ph2) + c2h * sin(ph2));
  // Wobbling rim: radius swells and sags unevenly over time, periodic in U and unique per play.
  float rim = sin(uv.x * 4.1 + t + sp) * 0.5 + sin(uv.y * 3.6 - t + sp * 0.7 + 1.3) * 0.5;
  float R = Rbase * (1.0 + 0.16 * blob + 0.06 * wv * rim + 0.02 * (breath - 0.5));
  R = min(R, 0.80);
  float r = length(uv);
  float mx = max(abs(uv.x), abs(uv.y));
  vec3 col;
  float a;
  if (soft > 0.5) {
    float x = clamp(1.0 - r / R, 0.0, 1.0);
    float pool = pow(x, 1.55) * (0.70 + 0.10 * breath) * clamp(p_glow, 0.0, 1.4);
    col = mix(c0, c1, smoothstep(0.12, 0.66, x));
    col = mix(col, c2, smoothstep(0.68, 0.98, x));
    float edge = 1.0 - smoothstep(0.70, 0.86, mx);
    a = clamp(pool * edge, 0.0, 1.0);
  } else {
    // Flat styles: a deep secondary pool with a brighter primary centre, cut cleanly inside the quad.
    float d = max(r - R, mx - 0.86);
    float z1 = 1.0 - smoothstep(-0.018, 0.018, r - R * 0.52);
    col = mix(c0, c1, z1);
    a = fill(d);
  }
  return vec4(col, a);
}`,
});

/**
 * Wobbling bands of refracted light seen through condensation: wavy stripes that swell, pinch and drift
 * across an oval pool. Soft styles draw glowing three-tone bands; flat styles draw crisp stepped bands
 * clipped to the oval. c0: secondary rim zone, c1: primary band, c2: hot core of each band.
 */
export const condensationBands = defineShape({
  name: 'condensation-bands',
  about: 'Wavy bands of light wobbling across an oval area, with three tones per band and crisp steps in flat styles.',
  params: { bands: 4, thickness: 0.75, wobble: 0.8, rate: 1, glow: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = step(0.2, EDGE);
  float wv = clamp(p_wobble, 0.0, 2.0);
  float n = clamp(p_bands, 2.0, 9.0);
  float th = clamp(p_thickness, 0.15, 1.6);
  float rate = max(1.0, floor(p_rate + 0.5));
  float t = U * rate * 6.2831853;
  float sp = PLAY * 6.2831853;
  float mx = max(abs(uv.x), abs(uv.y));
  float orad = length(uv * vec2(1.0, 1.06));
  vec2 dir = uv / max(length(uv), 1e-4);
  float s2h = 2.0 * dir.x * dir.y;
  float c2h = dir.x * dir.x - dir.y * dir.y;
  float s3h = 3.0 * dir.y - 4.0 * dir.y * dir.y * dir.y;
  float c3h = 4.0 * dir.x * dir.x * dir.x - 3.0 * dir.x;
  float ph2 = sp * 1.7 + 1.1;
  float blob = 0.55 * (s3h * cos(sp) + c3h * sin(sp)) + 0.45 * (s2h * cos(ph2) + c2h * sin(ph2));
  float er = 0.74 * (1.0 + 0.14 * blob);
  // Undulating refraction warp, periodic in U.
  float warp = sin(uv.x * 2.4 + t + sp) * 0.65 + sin(uv.x * 4.3 - 2.0 * t + 1.1 + sp * 1.3) * 0.35;
  float bend = uv.y - 0.16 * wv * warp + 0.05 * wv * sin(uv.x * 1.3 - t + 2.0 + sp * 0.7);
  // Wavy bands, gently broken along x so they do not read as ruler-straight stripes.
  float bp = bend * n * 0.62 + 0.5 + 0.055 * sin(uv.x * 1.9 + t + sp);
  float f = abs(fract(bp) - 0.5) * 2.0;
  // Bands swell and pinch along their length.
  float swell = 0.78 + 0.22 * sin(uv.x * 3.1 - t + uv.y * 1.7 + sp);
  float w = th * 0.34 * swell;
  float toUv = 1.0 / (2.0 * n * 0.62 + 0.001);
  float dOut = (f - w * 2.0) * toUv;
  float dMid = (f - w * 1.25) * toUv;
  float dCore = (f - w * 0.7) * toUv;
  vec3 col = c0;
  if (soft > 0.5) {
    col = mix(col, c1, 1.0 - smoothstep(-0.03, 0.025, dMid));
    col = mix(col, c2, 1.0 - smoothstep(-0.026, 0.02, dCore));
  } else {
    col = mix(col, c1, 1.0 - smoothstep(-0.012, 0.012, dMid));
    col = mix(col, c2, 1.0 - smoothstep(-0.012, 0.012, dCore));
  }
  float a;
  if (soft > 0.5) {
    float aa = 0.055 + 0.07 * clamp(EDGE, 0.2, 1.0);
    float cov = 1.0 - smoothstep(-aa, aa * 0.45, dOut);
    float haloA = clamp(EDGE, 0.0, 1.0) * clamp(p_glow, 0.0, 1.4) * 0.38 * halo(max(dOut, 0.0), 0.13 + 0.08 * th);
    float qr = orad / max(er, 0.2);
    float env = (1.0 - smoothstep(0.58, 0.98, qr)) * (1.0 - smoothstep(0.74, 0.88, mx));
    a = clamp(max(cov, haloA) * env, 0.0, 1.0);
  } else {
    a = fill(max(max(dOut, (orad - er) * 2.0), mx - 0.86));
  }
  return vec4(col, a);
}`,
});

/**
 * A field of condensation beads: jittered droplets with a lit body, a refracted bright rim and a
 * specular highlight; they jiggle slightly as the light wobbles. Flat styles draw crisp solid beads.
 * c0: shaded bead base, c1: lit bead body, c2: specular highlight and refracted rim.
 */
export const condensationBeads = defineShape({
  name: 'condensation-beads',
  about: 'Jittered beads of condensation across a surface, each with a shaded body, bright rim and specular glint.',
  params: { beads: 7, beadSize: 0.55, wobble: 0.8, rate: 1, glow: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = step(0.2, EDGE);
  float n = clamp(p_beads, 2.0, 14.0);
  float sizeP = clamp(p_beadSize, 0.1, 1.0);
  float wv = clamp(p_wobble, 0.0, 2.0);
  float rate = max(1.0, floor(p_rate + 0.5));
  float t = U * rate * 6.2831853;
  float sp = PLAY * 6.2831853;
  float mx = max(abs(uv.x), abs(uv.y));
  float orad = length(uv * vec2(1.0, 1.06));
  vec2 dir = uv / max(length(uv), 1e-4);
  float s2h = 2.0 * dir.x * dir.y;
  float c2h = dir.x * dir.x - dir.y * dir.y;
  float s3h = 3.0 * dir.y - 4.0 * dir.y * dir.y * dir.y;
  float c3h = 4.0 * dir.x * dir.x * dir.x - 3.0 * dir.x;
  float ph2 = sp * 1.7 + 1.1;
  float blob = 0.55 * (s3h * cos(sp) + c3h * sin(sp)) + 0.45 * (s2h * cos(ph2) + c2h * sin(ph2));
  float er = 0.76 * (1.0 + 0.12 * blob);
  float fadeR = 1.0 - smoothstep(er * 0.76, er, orad);
  vec2 g = (uv * 0.5 + 0.5) * n;
  vec2 cell = floor(g);
  vec2 lc = fract(g) - 0.5;
  float h1 = hash21(cell + vec2(1.7 + PLAY * 13.0, 2.3));
  float h2 = hash21(cell + vec2(5.3, 0.9 + PLAY * 17.0));
  float h3 = hash21(cell + vec2(9.1 + PLAY * 7.0, 4.7));
  float present = step(0.16, h1);
  float rCell = min(0.44, sizeP * (0.26 + 0.22 * h2)) * fadeR;
  vec2 jit = (vec2(h2, h3) - 0.5) * 2.0 * max(0.0, 0.5 - rCell) * 0.82;
  jit += vec2(sin(t + h1 * 6.2831853), cos(t + h3 * 6.2831853 + sp)) * 0.03 * wv;
  vec2 d2 = lc - jit;
  float uvPerCell = 2.0 / n;
  float radUv = max(rCell * uvPerCell, PIXEL * 0.85);
  float dUv = length(d2) * uvPerCell - radUv;
  vec2 pn = d2 / max(rCell, 1e-3);
  float lit = clamp(0.68 - 0.46 * pn.y + 0.22 * pn.x, 0.0, 1.0);
  vec3 col = mix(c0, c1, lit);
  float dH = length(d2 - vec2(-0.30, 0.36) * rCell) * uvPerCell - radUv * 0.32;
  float hi;
  if (soft > 0.5) {
    float aa2 = max(fwidth(dH) * 0.8 + 0.002, 0.008);
    hi = 1.0 - smoothstep(-aa2, aa2, dH);
  } else {
    hi = step(dH, 0.0);
  }
  col = mix(col, c2, hi);
  float dRim = abs(dUv + radUv * 0.22) - max(radUv * 0.16, 0.004);
  float rim = 1.0 - smoothstep(-0.01, 0.01, dRim);
  col = mix(col, c2, rim * 0.55);
  float a;
  if (soft > 0.5) {
    float aa = max(fwidth(dUv) * 0.8 + 0.002, 0.012);
    float cov = 1.0 - smoothstep(-aa, aa, dUv);
    float haloA = clamp(EDGE, 0.0, 1.0) * clamp(p_glow, 0.0, 1.4) * 0.28 * halo(max(dUv, 0.0), radUv * 2.4 + 0.035);
    float env = (1.0 - smoothstep(0.74, 0.88, mx)) * fadeR;
    a = clamp(max(cov, haloA) * env * present, 0.0, 1.0);
  } else {
    float cov = fill(max(max(dUv, (orad - er) * 2.0), mx - 0.86));
    col = inked(col, dUv * (0.13 / max(radUv, 0.006)));
    a = cov * present;
  }
  return vec4(col, a);
}`,
});
