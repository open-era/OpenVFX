import { defineShape } from '../core/define.ts';

// A ceramic side plate seen a little from above: squashed by 0.78, a recessed well, a beveled rim and a soft sheen.
export const ceramicPlate = defineShape({
  name: 'ceramic-plate',
  about: 'A glossy round ceramic plate with a recessed well, a beveled rim and a travelling glint.',
  params: { gloss: 0.72, sweep: -1.8 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, uv.y / 0.78);
  float e = length(p);
  float d = (e - 0.92) * 0.78;
  vec2 lp = normalize(p + vec2(1e-5, 0.0));
  vec2 ld = normalize(vec2(-0.55, 0.78));
  float lit = max(dot(lp, ld), 0.0);
  float far = max(dot(lp, -ld), 0.0);
  vec3 col = mix(c0, c1, 0.42 + 0.25 * smoothstep(0.25, 0.86, e));
  float wellEdge = smoothstep(0.57, 0.65, e) * (1.0 - smoothstep(0.65, 0.74, e));
  col = mix(col, c1, 0.42 * wellEdge);
  col = mix(col, c1, 0.52 * smoothstep(0.87, 0.92, e));
  col = mix(col, c1, 0.28 * far * (1.0 - smoothstep(0.68, 0.86, e)));
  float rimLight = smoothstep(0.80, 0.90, e) * (1.0 - smoothstep(0.90, 0.92, e)) * lit;
  col = mix(col, c2, clamp(p_gloss * (0.45 * rimLight + 0.62 * pow(lit, 4.0) * smoothstep(0.30, 0.88, e)), 0.0, 1.0));
  float sw = exp(-pow(abs((dot(p, vec2(0.72, 0.42)) - p_sweep) * 5.2), 2.0)) * (1.0 - smoothstep(0.84, 0.92, e)) * smoothstep(0.10, 0.45, e);
  col = mix(col, c2, clamp(0.55 * p_gloss * sw, 0.0, 1.0));
  return vec4(inked(col, d), fill(d));
}`,
});

// The accent band piped round a plate's rim, gently scalloped.
export const plateLace = defineShape({
  name: 'plate-lace',
  about: 'A scalloped decorative band around the plate rim with a soft sheen and a travelling glint.',
  params: { band: 0.045, sweep: -1.8 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, uv.y / 0.78);
  float e = length(p);
  float a = atan(p.y, p.x + 0.00001);
  float c = 0.86 + 0.012 * cos(a * 20.0);
  float d = (abs(e - c) - p_band) * 0.78;
  vec2 lp = normalize(p + vec2(1e-5, 0.0));
  float lit = max(dot(lp, normalize(vec2(-0.55, 0.78))), 0.0);
  vec3 col = mix(c1, c0, 0.42 + 0.58 * lit);
  float sw = exp(-pow(abs((dot(p, vec2(0.72, 0.42)) - p_sweep) * 5.2), 2.0));
  col = mix(col, c2, clamp(0.45 * lit * lit + 0.45 * sw, 0.0, 1.0));
  return vec4(col, fillw(d, 0.12));
}`,
});

// Piped sugar lettering "YUM". Coordinates are isotropic lettering units: q = vec2(uv.x * ASPECT, uv.y).
// Each segment is revealed by p_progress in order, stroked like a rope from a star nozzle.
export const pipedLettering = defineShape({
  name: 'piped-lettering',
  about: 'Piped icing lettering revealed stroke by stroke, with glossy rounded rope shading and star-nozzle ridges.',
  params: { progress: 0, thick: 1, ridges: 0.55, gloss: 0.72, wobble: 0.4, glint: -3.4 },
  glsl: `float rev(float p, float t0, float t1) {
  return clamp((p - t0) / max(t1 - t0, 1e-5), 0.0, 1.0);
}
float segTo(vec2 q, vec2 a, vec2 b, float r, float s0, float len, out float sOut, out vec2 side) {
  if (r <= 0.0) { sOut = 0.0; side = vec2(0.0, 1.0); return 100.0; }
  vec2 ab = (b - a) * r;
  vec2 pa = q - a;
  float t = clamp(dot(pa, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
  vec2 v = pa - ab * t;
  float l = length(v);
  side = v / max(l, 1e-4);
  sOut = s0 + t * len * r;
  return l;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  q += p_wobble * 0.085 * vec2(sin(q.y * 2.7 + PLAY * 8.0), sin(q.x * 2.3 + PLAY * 5.0));
  float p = p_progress;
  float d = 100.0;
  float s = 0.0;
  vec2 side = vec2(0.0, 1.0);
  float sf;
  vec2 sd;
  float dd;
  dd = segTo(q, vec2(-1.860, 0.620), vec2(-1.640, 0.330), rev(p, 0.0000, 0.0346), 0.0000, 0.3640, sf, sd);
  if (dd < d) { d = dd; s = sf; side = sd; }
  dd = segTo(q, vec2(-1.640, 0.330), vec2(-1.440, 0.080), rev(p, 0.0346, 0.0650), 0.3640, 0.3202, sf, sd);
  if (dd < d) { d = dd; s = sf; side = sd; }
  dd = segTo(q, vec2(-1.440, 0.080), vec2(-1.440, -0.640), rev(p, 0.0650, 0.1334), 0.6842, 0.7200, sf, sd);
  if (dd < d) { d = dd; s = sf; side = sd; }
  dd = segTo(q, vec2(-1.020, 0.620), vec2(-1.240, 0.330), rev(p, 0.1784, 0.2130), 1.4042, 0.3640, sf, sd);
  if (dd < d) { d = dd; s = sf; side = sd; }
  dd = segTo(q, vec2(-1.240, 0.330), vec2(-1.440, 0.080), rev(p, 0.2130, 0.2434), 1.7682, 0.3202, sf, sd);
  if (dd < d) { d = dd; s = sf; side = sd; }
  dd = segTo(q, vec2(-0.420, 0.620), vec2(-0.420, -0.160), rev(p, 0.2884, 0.3625), 2.0883, 0.7800, sf, sd);
  if (dd < d) { d = dd; s = sf; side = sd; }
  dd = segTo(q, vec2(-0.420, -0.160), vec2(-0.364, -0.370), rev(p, 0.3625, 0.3831), 2.8683, 0.2173, sf, sd);
  if (dd < d) { d = dd; s = sf; side = sd; }
  dd = segTo(q, vec2(-0.364, -0.370), vec2(-0.210, -0.524), rev(p, 0.3831, 0.4038), 3.0857, 0.2178, sf, sd);
  if (dd < d) { d = dd; s = sf; side = sd; }
  dd = segTo(q, vec2(-0.210, -0.524), vec2(0.000, -0.580), rev(p, 0.4038, 0.4245), 3.3035, 0.2173, sf, sd);
  if (dd < d) { d = dd; s = sf; side = sd; }
  dd = segTo(q, vec2(0.000, -0.580), vec2(0.210, -0.524), rev(p, 0.4245, 0.4451), 3.5208, 0.2173, sf, sd);
  if (dd < d) { d = dd; s = sf; side = sd; }
  dd = segTo(q, vec2(0.210, -0.524), vec2(0.364, -0.370), rev(p, 0.4451, 0.4658), 3.7381, 0.2178, sf, sd);
  if (dd < d) { d = dd; s = sf; side = sd; }
  dd = segTo(q, vec2(0.364, -0.370), vec2(0.420, -0.160), rev(p, 0.4658, 0.4864), 3.9559, 0.2173, sf, sd);
  if (dd < d) { d = dd; s = sf; side = sd; }
  dd = segTo(q, vec2(0.420, -0.160), vec2(0.420, 0.620), rev(p, 0.4864, 0.5605), 4.1733, 0.7800, sf, sd);
  if (dd < d) { d = dd; s = sf; side = sd; }
  dd = segTo(q, vec2(1.020, -0.640), vec2(1.020, 0.620), rev(p, 0.6055, 0.7252), 4.9533, 1.2600, sf, sd);
  if (dd < d) { d = dd; s = sf; side = sd; }
  dd = segTo(q, vec2(1.020, 0.620), vec2(1.440, -0.080), rev(p, 0.7252, 0.8028), 6.2133, 0.8163, sf, sd);
  if (dd < d) { d = dd; s = sf; side = sd; }
  dd = segTo(q, vec2(1.440, -0.080), vec2(1.860, 0.620), rev(p, 0.8028, 0.8803), 7.0296, 0.8163, sf, sd);
  if (dd < d) { d = dd; s = sf; side = sd; }
  dd = segTo(q, vec2(1.860, 0.620), vec2(1.860, -0.640), rev(p, 0.8803, 1.0000), 7.8459, 1.2600, sf, sd);
  if (dd < d) { d = dd; s = sf; side = sd; }
  float wave = 0.5 + 0.5 * cos(s * 11.0 + p_wobble * 1.2 * sin(s * 1.9 + PLAY * 6.283));
  float rad = 0.21 * p_thick * (1.0 + 0.14 * p_ridges * (wave - 0.5) * 2.0 + p_wobble * 0.07 * sin(s * 2.3 + PLAY * 5.0));
  float h = clamp(1.0 - d / max(rad, 1e-4), 0.0, 1.0);
  float edgeD = d - rad;
  vec3 n = vec3(side * (1.0 - h), sqrt(max(2.0 * h - h * h, 0.0)));
  vec3 L = normalize(vec3(-0.35, 0.48, 0.80));
  vec3 H = normalize(L + vec3(0.0, 0.0, 2.0));
  float diff = max(dot(n, L), 0.0);
  vec3 col = mix(c1, c0, clamp(0.24 + 0.82 * diff, 0.0, 1.0));
  float groove = mix(1.0, 0.62 + 0.38 * wave, p_ridges);
  col = mix(col, c1, (1.0 - groove) * 0.75);
  float spec = pow(max(dot(n, H), 0.0), 20.0) * smoothstep(0.10, 0.50, h);
  col = mix(col, c2, clamp(p_gloss * 1.5 * spec, 0.0, 1.0));
  float sw = exp(-pow(abs((q.x + 0.45 * q.y - p_glint) * 2.3), 2.0));
  col = mix(col, c2, clamp(p_gloss * 0.85 * sw * smoothstep(0.05, 0.55, h), 0.0, 1.0));
  return vec4(inked(col, edgeD * 0.8), fill(edgeD));
}`,
});

// A pastry piping bag with its star nozzle tip at uv (0, 0), the cloth bag rising above.
export const pipingBag = defineShape({
  name: 'piping-bag',
  about: 'A cloth pastry piping bag with a metal star nozzle, folds and a glossy highlight, its tip at the origin.',
  params: { gloss: 0.62 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float mw = 0.030 + 0.36 * clamp(q.y, 0.0, 0.33);
  float nozzleD = max(abs(q.x) - mw, max(-q.y - 0.006, q.y - 0.33));
  float collarD = max(abs(q.x) - 0.155, max(0.30 - q.y, q.y - 0.38));
  float dMetal = min(nozzleD, collarD);
  float cy = q.y;
  float cx = 0.24 * max(cy - 0.30, 0.0);
  vec2 b = vec2(q.x - cx, cy);
  float w = mix(0.145, 0.425, smoothstep(0.34, 0.88, cy));
  float top = 0.935 + 0.022 * cos(b.x * 18.0);
  float dCloth = max(abs(b.x) - w, max(0.34 - cy, cy - top));
  float side = clamp(b.x / max(w, 0.01), -1.0, 1.0);
  float shade = clamp(0.5 + 0.5 * side, 0.0, 1.0);
  vec3 cloth = mix(c0, c1, 0.06 + 0.32 * shade);
  float fold1 = 1.0 - smoothstep(0.0, 0.07, abs(b.x - (cy - 0.36) * 0.55));
  float fold2 = 1.0 - smoothstep(0.0, 0.07, abs(b.x + (cy - 0.36) * 0.42));
  cloth = mix(cloth, c1, 0.28 * clamp(fold1 + fold2, 0.0, 1.0));
  float band = 1.0 - smoothstep(0.022, 0.042, abs(cy - 0.52));
  cloth = mix(cloth, c2, 0.72 * band);
  float cuff = smoothstep(0.84, 0.88, cy) * (1.0 - smoothstep(0.94, 0.96, cy));
  cloth = mix(cloth, c1, 0.30 * cuff);
  float spec = (1.0 - smoothstep(0.06, 0.24, abs(side + 0.48))) * smoothstep(0.38, 0.50, cy) * (1.0 - smoothstep(0.76, 0.90, cy));
  cloth = mix(cloth, c2, clamp(p_gloss * 1.15 * spec, 0.0, 1.0));
  float mx = clamp(q.x / max(mw + 0.03, 0.01), -1.0, 1.0);
  float mlit = clamp(0.58 - 0.58 * mx, 0.0, 1.0);
  vec3 metal = mix(c1, c2, clamp(mlit * mlit + 0.10, 0.0, 1.0));
  float collarMask = smoothstep(0.29, 0.31, q.y) * (1.0 - smoothstep(0.37, 0.39, q.y));
  metal = mix(metal, c1, 0.42 * collarMask * (0.5 + 0.5 * cos(q.x * 95.0)));
  float mCloth = 1.0 - smoothstep(-0.006, 0.006, dCloth - dMetal);
  vec3 col = mix(metal, cloth, mCloth);
  float dAll = min(dCloth, dMetal);
  return vec4(inked(col, dAll), fillw(dAll, 0.5));
}`,
});

// The stroke geometry of the piped word, shared with the effect so the bag's tip rides the reveal.
// Each segment is [ax, ay, bx, by] in lettering units; a stroke is a run of segments with one nozzle lift between strokes.
export type IcingSeg = readonly [number, number, number, number];
export const ICING_STROKES: readonly (readonly IcingSeg[])[] = [
  [
    [-1.86, 0.62, -1.64, 0.33],
    [-1.64, 0.33, -1.44, 0.08],
    [-1.44, 0.08, -1.44, -0.64],
  ],
  [
    [-1.02, 0.62, -1.24, 0.33],
    [-1.24, 0.33, -1.44, 0.08],
  ],
  [
    [-0.42, 0.62, -0.42, -0.16],
    [-0.42, -0.16, -0.364, -0.37],
    [-0.364, -0.37, -0.21, -0.524],
    [-0.21, -0.524, 0, -0.58],
    [0, -0.58, 0.21, -0.524],
    [0.21, -0.524, 0.364, -0.37],
    [0.364, -0.37, 0.42, -0.16],
    [0.42, -0.16, 0.42, 0.62],
  ],
  [
    [1.02, -0.64, 1.02, 0.62],
    [1.02, 0.62, 1.44, -0.08],
    [1.44, -0.08, 1.86, 0.62],
    [1.86, 0.62, 1.86, -0.64],
  ],
];
