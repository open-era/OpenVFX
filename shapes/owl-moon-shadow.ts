import { defineShape } from '../core/index.ts';

// A pool of cold moonlight on the ground under the owl.
export const moonlitClearing = defineShape({
  name: 'owl-moon-clearing',
  about: 'An irregular pool of moonlit ground broken by grass shadows and frost.',
  params: { radius: 0.98, grain: 9 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / vec2(p_radius, p_radius * 0.66);
  float g1 = vnoise(q * vec2(3.0, 6.0) + PLAY * 8.0);
  float g2 = vnoise(q * vec2(7.0, 13.0) + PLAY * 5.0);
  float d = (length(q) - 0.90 + (g1 - 0.5) * 0.16 + (g2 - 0.5) * 0.06) * 0.60;
  float wSide = clamp(0.50 - 0.44 * q.x - 0.16 * q.y, 0.0, 1.0);
  vec3 base = mix(c1, c0, wSide);
  float blade = smoothstep(0.56, 0.70, vnoise(q * vec2(p_grain, p_grain * 2.2) + PLAY * 3.0));
  float frost = smoothstep(0.62, 0.76, vnoise(q * vec2(2.2, 4.2) + PLAY * 11.0 + 4.0));
  float rimA = 1.0 - smoothstep(0.04, 0.28, -d);
  float aMix = clamp(0.82 * blade + 0.55 * frost + 0.55 * rimA, 0.0, 0.86);
  vec3 earth = mix(base, c2, aMix);
  earth *= 0.62 + 0.36 * smoothstep(0.0, 0.55, -d);
  return vec4(inked(earth, d), fillw(d, 0.74));
}`,
});

// The owl's cast shadow on the floor, stretched along its length like a low moon lengthens a silhouette.
export const owlShadow = defineShape({
  name: 'owl-moon-shadow',
  about: "An owl's cast shadow if it were stretched flat across moonlit ground.",
  params: { reach: 0.96, width: 0.12, lean: 0.22, softness: 0.04, tuft: 0.65, wing: 0.55 },
  glsl: `float owEll(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float owSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
vec4 shape(vec2 uv) {
  vec2 foot = vec2(-0.42, 0.06);
  vec2 dir = normalize(vec2(1.0, p_lean));
  vec2 perp = vec2(-dir.y, dir.x);
  vec2 v = uv - foot;
  float along = dot(v, dir);
  float across = dot(v, perp);
  float reach = max(p_reach, 0.02);
  float t = along / reach;
  float s = across / max(p_width, 0.005);
  vec2 q = vec2(t, s);
  // Foot and short tail at the owl's talons, then body, broad head and ear tufts at the stretched tip.
  float d = owEll(q, vec2(0.06, 0.0), vec2(0.09, 0.36));
  d = min(d, owEll(q, vec2(0.32, 0.0), vec2(0.27, 0.72)));
  d = min(d, owEll(q, vec2(0.64, 0.0), vec2(0.22, 0.52)));
  float w = p_wing;
  d = min(d, owEll(q, vec2(0.34, 0.60 + 0.20 * w), vec2(0.25, 0.20 + 0.22 * w)));
  d = min(d, owEll(q, vec2(0.34, -0.60 - 0.20 * w), vec2(0.25, 0.20 + 0.22 * w)));
  d = min(d, owEll(q, vec2(0.14, 0.78 + 0.28 * w), vec2(0.19, 0.16 + 0.16 * w)));
  d = min(d, owEll(q, vec2(0.14, -0.78 - 0.28 * w), vec2(0.19, 0.16 + 0.16 * w)));
  float tuftLen = 0.22 + 0.30 * p_tuft;
  d = min(d, owSeg(q, vec2(0.80, 0.28), vec2(0.97, 0.28 + tuftLen), 0.11, 0.014));
  d = min(d, owSeg(q, vec2(0.80, -0.28), vec2(0.97, -0.28 - tuftLen), 0.11, 0.014));
  float dUv = d * 0.5 * (p_width + reach);
  float alongT = clamp(t, 0.0, 1.15);
  float blur = p_softness * (0.18 + 0.85 * alongT * alongT);
  float rim = smoothstep(-blur, blur, dUv);
  float a = EDGE > 0.2 ? 1.0 - rim : fillw(dUv, 0.11);
  vec3 shade = mix(c1, c0, 0.30 + 0.40 * clamp(alongT, 0.0, 1.0));
  shade = mix(shade, c2, clamp(0.10 + 0.65 * rim + 0.24 * alongT, 0.0, 0.82));
  float dark = 0.16 + 0.15 * clamp(alongT, 0.0, 1.0) + 0.20 * rim;
  return vec4(inked(shade * dark, dUv * 1.6), a);
}`,
});

// The perched owl itself, an upright moonlit silhouette with bright eyes.
export const perchedOwl = defineShape({
  name: 'owl-moon-perch',
  about: 'A round perched owl in silhouette with ear tufts, moonlit rim and glowing eyes.',
  params: { tuft: 0.65 },
  glsl: `float owEll(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float owSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
vec4 shape(vec2 uv) {
  // Owl silhouette: round body, broad head, tail, talons, and ear tufts whose length is p_tuft.
  float dOwl = owEll(uv, vec2(0.0, 0.30), vec2(0.52, 0.44));
  dOwl = min(dOwl, owEll(uv, vec2(0.0, -0.14), vec2(0.54, 0.62)));
  dOwl = min(dOwl, owEll(uv, vec2(0.0, -0.64), vec2(0.25, 0.20)));
  float tl = 0.10 + 0.26 * p_tuft;
  dOwl = min(dOwl, owSeg(uv, vec2(0.37, 0.55), vec2(0.42 + 0.10 * p_tuft, 0.55 + tl), 0.095, 0.012));
  dOwl = min(dOwl, owSeg(uv, vec2(-0.37, 0.55), vec2(-0.42 - 0.10 * p_tuft, 0.55 + tl), 0.095, 0.012));
  dOwl = min(dOwl, owSeg(uv, vec2(0.17, -0.68), vec2(0.17, -0.80), 0.045, 0.028));
  dOwl = min(dOwl, owSeg(uv, vec2(-0.17, -0.68), vec2(-0.17, -0.80), 0.045, 0.028));
  // The short broken branch it grips.
  float dBranch = min(owEll(uv, vec2(0.0, -0.82), vec2(0.52, 0.10)), owEll(uv, vec2(0.0, -0.88), vec2(0.15, 0.04)));

  float mOwl = fillw(dOwl, 0.5);
  float mBranch = fillw(dBranch, 0.4);

  vec3 wood = mix(c1, c0, 0.24 + 0.30 * smoothstep(-0.6, 0.5, uv.x)) * 0.36;
  wood *= 0.78 + 0.42 * vnoise(vec2(uv.x * 4.0, uv.y * 20.0) + PLAY * 8.0);
  float woodRim = smoothstep(-0.07, -0.01, dBranch) * (1.0 - smoothstep(-0.5, 0.5, uv.x));
  wood = mix(wood, mix(c2, c1, 0.3), 0.70 * woodRim);
  vec3 rgb = wood;
  float mask = mBranch;

  float feather = vnoise(vec2(uv.x * 15.0 + uv.y * 5.0, uv.y * 7.0) + PLAY * 5.0);
  float moonSide = clamp((1.0 - smoothstep(-0.62, 0.30, uv.x)) * (0.42 + 0.58 * smoothstep(-0.6, 0.65, uv.y)), 0.0, 1.0);
  vec3 body = mix(c1, c0, 0.26) * 0.40;
  body *= 0.82 + 0.34 * feather;
  float rim = smoothstep(-0.15, -0.018, dOwl) * (0.30 + 0.70 * moonSide);
  body = mix(body, mix(c2, c1, 0.16), 0.90 * rim);
  float fleck = smoothstep(0.58, 0.80, vnoise(vec2(uv.x * 13.0, uv.y * 6.5) + PLAY * 4.0));
  body = mix(body, c2, 0.50 * fleck * (0.35 + 0.65 * moonSide) * (1.0 - smoothstep(-0.30, 0.10, uv.y)));
  float brow = (1.0 - smoothstep(0.0, 0.045, abs(length((uv - vec2(0.0, 0.34)) * vec2(1.0, 1.12)) - 0.33))) * smoothstep(0.30, 0.42, uv.y);
  body = mix(body, mix(c2, c1, 0.35), 0.36 * brow * (0.35 + 0.65 * moonSide));
  float seam = abs(abs(uv.x) - (0.26 + 0.10 * (uv.y + 0.10))) - 0.022;
  float seamM = (1.0 - smoothstep(0.0, 0.03, seam)) * (1.0 - smoothstep(-0.30, 0.20, uv.y)) * step(uv.y, 0.14);
  body = mix(body, mix(c1, c0, 0.4) * 0.28, 0.75 * seamM);
  // Eyes: pale discs with a dark slit pupil and a small glint.
  float de = min(length(uv - vec2(0.20, 0.34)), length(uv - vec2(-0.20, 0.34)));
  float eye = fillw(de - 0.118, 0.32);
  float dp = min(length((uv - vec2(0.20, 0.34)) / vec2(0.55, 1.25)),
                 length((uv - vec2(-0.20, 0.34)) / vec2(0.55, 1.25))) - 0.056;
  float pupil = fillw(dp * 1.15, 0.22);
  body = mix(body, c2, 0.94 * eye);
  body = mix(body, mix(c1, c0, 0.1) * 0.16, 0.95 * pupil * eye);
  float gl = min(length(uv - vec2(0.165, 0.385)), length(uv - vec2(-0.235, 0.385)));
  body = mix(body, mix(c2, c1, 0.55), 0.95 * fillw(gl - 0.026, 0.1));
  float beak = owSeg(uv, vec2(0.0, 0.26), vec2(0.0, 0.11), 0.060, 0.008);
  body = mix(body, mix(c2, c1, 0.35), 0.85 * fillw(beak, 0.16));

  rgb = mix(rgb, body, mOwl);
  mask = max(mask, mOwl);
  float dAll = min(dOwl, dBranch);
  return vec4(inked(rgb, dAll * 1.6), mask);
}`,
});

// The moon hanging in the night behind the owl, its light going out over the shadow.
export const nightMoon = defineShape({
  name: 'owl-moon-disc',
  about: 'A pale mottled full moon with a soft halo.',
  params: { halo: 0.62 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = (r - 0.5) * 1.7;
  float body = fillw(d, 0.72);
  float ring = EDGE > 0.2 ? halo(max(r - 0.46, 0.0), p_halo) * 0.68 : 0.0;
  float maria = vnoise(uv * 3.2 + PLAY * 6.0);
  float mott = smoothstep(0.42, 0.68, maria);
  vec3 face = mix(c1, c0, 0.55 + 0.35 * (1.0 - smoothstep(0.05, 0.62, r)));
  face = mix(face, c2, clamp(0.10 + 0.55 * mott + 0.60 * smoothstep(0.28, 0.48, r), 0.0, 0.85));
  vec3 rgb = mix(c2, face, body);
  rgb = inked(rgb, d);
  return vec4(rgb, max(body, ring * (1.0 - body)));
}`,
});
