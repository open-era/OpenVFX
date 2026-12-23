import { defineShape } from '../core/index.ts';

// Shared lower-body silhouette of one striding crew member in profile, facing +x, about 1.02 units tall,
// standing with the feet at y = 0. The shadow shapes reuse the same silhouette flattened along a ground ray,
// so a walker and the long shadow behind it keep the same stride.
const FIGURE = `
float sdSeg(vec2 pt, vec2 a, vec2 b, float r) {
  vec2 pa = pt - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float figureJit(float i) {
  return hash21(vec2(i * 3.71 + 1.3, floor(PLAY * 89.0) + 2.0));
}

float figurePhase(float i, float ph0, float jit) {
  return ph0 + (jit - 0.5) * 1.9 + i * 0.42;
}

// Foot point on the walk line: the line compresses and bows as bend rises.
vec2 figureFoot(float i, float N, float cx, float cy, float spacing, float bend) {
  float k = i - 0.5 * (N - 1.0);
  float sp = spacing * (1.0 - 0.24 * bend);
  float halfSpan = max(0.5 * (N - 1.0), 1.0);
  float arc = max(0.0, 1.0 - (k / halfSpan) * (k / halfSpan));
  return vec2(cx + k * sp, cy + bend * 0.58 * arc);
}

float figureSdf(vec2 f, float ph, float sw) {
  float s = sin(ph);
  float c = cos(ph);
  float L = 0.47;
  vec2 hip = vec2(0.0, 0.455);
  float aF = sw * s + 0.05;
  float aB = -sw * s - 0.05;
  vec2 footF = hip + L * vec2(sin(aF), -cos(aF)) + vec2(0.0, max(0.0, 0.045 * c));
  vec2 footB = hip + L * vec2(sin(aB), -cos(aB)) + vec2(0.0, max(0.0, -0.045 * c));
  vec2 kneeF = 0.5 * (hip + footF) + vec2(0.03 + 0.035 * max(0.0, s), 0.0);
  vec2 kneeB = 0.5 * (hip + footB) + vec2(0.03 + 0.035 * max(0.0, -s), 0.0);
  float d = min(sdSeg(f, hip, kneeF, 0.058), sdSeg(f, kneeF, footF, 0.048));
  d = min(d, min(sdSeg(f, hip, kneeB, 0.058), sdSeg(f, kneeB, footB, 0.048)));
  d = min(d, min(sdSeg(f, footF, footF + vec2(0.095, 0.014), 0.044), sdSeg(f, footB, footB + vec2(0.095, 0.014), 0.044)));
  // torso and shoulders, leaning a hair forward
  vec2 shoulder = vec2(0.034, 0.80);
  d = min(d, sdSeg(f, hip + vec2(0.0, 0.02), shoulder, 0.106));
  d = min(d, sdSeg(f, shoulder + vec2(-0.055, -0.02), shoulder + vec2(0.08, -0.01), 0.064));
  // arms swing opposite the legs
  float aa = -sw * 0.95 * s;
  vec2 elF = shoulder + vec2(0.015, -0.015) + 0.17 * vec2(sin(aa), -cos(aa));
  vec2 haF = elF + 0.16 * vec2(sin(aa + 0.45), -cos(aa + 0.45));
  vec2 elB = shoulder + vec2(-0.01, -0.015) + 0.17 * vec2(sin(aa + 0.35), -cos(aa + 0.35));
  vec2 haB = elB + 0.16 * vec2(sin(aa + 0.8), -cos(aa + 0.8));
  d = min(d, sdSeg(f, shoulder, elF, 0.039));
  d = min(d, sdSeg(f, elF, haF, 0.034));
  d = min(d, sdSeg(f, shoulder + vec2(-0.03, 0.0), elB, 0.039));
  d = min(d, sdSeg(f, elB, haB, 0.034));
  // head with a short cap peak
  vec2 head = vec2(0.06 + 0.008 * s, 0.925);
  d = min(d, length(f - head) - 0.108);
  d = min(d, sdSeg(f, head + vec2(0.03, 0.04), head + vec2(0.195, 0.036), 0.026));
  return d;
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

// A smooth, connected silhouette for the cast shadow: one body with a head lobe and two striding leg
// prongs at the near end, so the long low-sun shadow reads as a single walking person.
float shadowFigure(vec2 f, float ph, float sw) {
  float s = sin(ph);
  float c = cos(ph);
  float L = 0.47;
  vec2 hip = vec2(0.0, 0.45);
  float aF = sw * s + 0.04;
  float aB = -sw * s - 0.04;
  vec2 footF = hip + L * vec2(sin(aF), -cos(aF)) + vec2(0.0, max(0.0, 0.04 * c));
  vec2 footB = hip + L * vec2(sin(aB), -cos(aB)) + vec2(0.0, max(0.0, -0.04 * c));
  vec2 kneeF = 0.5 * (hip + footF) + vec2(0.035, 0.0);
  vec2 kneeB = 0.5 * (hip + footB) + vec2(0.035, 0.0);
  float legF = min(sdSeg(f, hip, kneeF, 0.086), sdSeg(f, kneeF, footF, 0.072));
  float legB = min(sdSeg(f, hip, kneeB, 0.086), sdSeg(f, kneeB, footB, 0.072));
  float d = smin(legF, legB, 0.05);
  d = min(d, smin(sdSeg(f, footF, footF + vec2(0.11, 0.015), 0.066), sdSeg(f, footB, footB + vec2(0.11, 0.015), 0.066), 0.04));
  vec2 shoulder = vec2(0.03, 0.78);
  float torso = sdSeg(f, hip + vec2(0.0, 0.04), shoulder, 0.145);
  torso = smin(torso, sdSeg(f, shoulder + vec2(-0.07, -0.02), shoulder + vec2(0.08, -0.01), 0.09), 0.05);
  d = smin(d, torso, 0.07);
  vec2 head = vec2(0.055 + 0.008 * s, 0.925);
  d = smin(d, length(f - head) - 0.12, 0.05);
  return d;
}
`;

/** A worn concrete apron slab: bay joints, aggregate grit, scuffs, a painted hatch box and a guide line. */
export const tarmacPlate = defineShape({
  name: 'tarmac-apron-plate',
  about: 'A worn concrete tarmac apron with bay joints, aggregate grit, scuffs and a weathered guide line.',
  params: { bays: 4, paint: 0.18, wear: 0.55, pathY: -0.55, pathArc: 0.32, pathX: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float E = max(min(SIZE.x, SIZE.y), 1e-4);
  float px = step(0.5, PIXEL);
  float fq = mix(1.0, 0.28, px);
  float pw = PIXEL * E;
  float seed = floor(PLAY * 53.0);
  // plate boundary, slightly chipped along an irregular inset
  float S = 4.4;
  float dPlate = max(abs(q.x) - (S - 0.09), abs(q.y) - (S - 0.09));
  dPlate += 0.032 * (vnoise(q * 2.4 + seed) - 0.5);
  // concrete bays
  float cellX = 2.0 * E / max(p_bays, 1.0);
  float jx = abs(fract(q.x / cellX + 0.5) - 0.5) * cellX;
  float cellY = 2.2;
  float jy = abs(fract(q.y / cellY + 0.5) - 0.5) * cellY;
  float seam = min(jx, jy);
  float grooveW = max(0.011, 0.38 * pw);
  float groove = fillw((seam - grooveW) / E, 0.07);
  float bevel = fillw((seam - 2.2 * grooveW) / E, 0.07) * (1.0 - groove);
  float bayId = hash21(floor(vec2(q.x / cellX, q.y / cellY)) + seed);
  // mottled concrete with low-sun warmth in the lighter patches
  float mott = vnoise(q * (1.45 * fq) + seed * 3.1);
  float grit = vnoise(q * (7.0 * fq) + seed * 5.7 + 4.0);
  float fine = vnoise(q * (17.0 * fq) + seed * 7.3 + 9.0);
  vec3 base = mix(c1, c0, 0.12 + 0.18 * bayId + 0.16 * mott);
  base *= 0.66 + 0.14 * grit + 0.08 * fine;
  float sheen = clamp(0.5 + 0.42 * q.x / E + 0.22 * q.y / E, 0.0, 1.0);
  base *= 0.78 + 0.30 * sheen;
  float warmN = vnoise(q * (2.3 * fq) + seed * 2.3 + 5.0);
  float warm = smoothstep(0.44, 0.8, warmN) * (0.38 + 0.42 * p_wear);
  base = mix(base, mix(c2, c1, 0.35) * 0.96, warm * 0.48);
  // tar stains and light scuffs
  float stainM = smoothstep(0.6, 0.82, vnoise(q * 1.7 + seed * 1.7 + 3.0));
  base = mix(base, base * 0.72, stainM * (0.34 + 0.3 * p_wear));
  float scuffM = smoothstep(0.6, 0.82, vnoise(q * 1.12 + seed * 2.9 + 11.0));
  base = mix(base, mix(c0, c2, 0.55) * 0.96, scuffM * 0.26 * p_wear);
  // bright aggregate grains
  float speck = step(0.91, fine * (0.55 + 0.45 * grit));
  base = mix(base, mix(c2, c1, 0.25), speck * 0.45);
  // joints
  base = mix(base, mix(c1, c0, 0.18) * 0.62, groove * 0.8);
  base = mix(base, mix(c0, c2, 0.35) * 1.02, bevel * 0.2);
  // weathered painted hatch box in the lower left
  vec2 hb = q - vec2(-2.85, -1.55);
  float boxD = max(abs(hb.x) - 0.82, abs(hb.y) - 0.4);
  float frame = abs(boxD + 0.04) - max(0.028, 0.45 * pw);
  float diag = abs(fract((hb.x - hb.y) * 2.4) - 0.5) * 0.83 - max(0.09, 0.75 * pw);
  float hatch = max(min(frame, max(diag, boxD + 0.02)), boxD);
  float hatchMask = fillw(hatch / E, 0.08);
  float paintWear = smoothstep(0.24, 0.5, vnoise(q * vec2(1.4, 2.6) + seed * 4.3 + 7.0));
  base = mix(base, mix(c2, c1, 0.28 + 0.2 * paintWear) * 0.94, hatchMask * 0.84 * paintWear * (0.5 + 0.5 * p_wear));
  // painted apron guide line that follows the crew's bowed path
  float xN = clamp((q.x - p_pathX) / 3.2, -1.0, 1.0);
  float yLine = p_pathY + p_pathArc * max(0.0, 1.0 - xN * xN);
  float lineHalf = max(p_paint * 0.5, 0.55 * pw);
  float lineD = abs(q.y - yLine) - lineHalf;
  float lineMask = fillw(lineD / E, 0.09);
  lineMask *= smoothstep(0.16, 0.4, vnoise(q * vec2(1.1, 3.2) + seed * 4.3 + 3.0) * 0.75 + vnoise(vec2(q.x * 0.85, 3.3) + seed) * 0.35);
  vec3 paintCol = mix(c2, c1, 0.2 + 0.18 * paintWear) * (0.88 + 0.18 * grit);
  base = mix(base, paintCol, lineMask * 0.9);
  // soft sunlit edge along the plate rim
  float edgeRim = fillw((0.024 - abs(dPlate + 0.02)) / E, 0.08);
  base = mix(base, mix(c2, c0, 0.6), edgeRim * 0.22);
  return vec4(base, fillw(dPlate / E, 0.6));
}`,
});

/** The crew silhouettes, upright in profile, rim-lit from the upper right. */
export const tarmacCrew = defineShape({
  name: 'tarmac-crew-walkers',
  about: 'A line of walking crew silhouettes in profile, rim-lit by a low sun.',
  params: { count: 4, cx: 0, cy: -0.55, spacing: 1.15, bend: 0.5, phase: 0, stride: 0.42, size: 1.22 },
  glsl: `${FIGURE}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float E = max(min(SIZE.x, SIZE.y), 1e-4);
  float pw = PIXEL * E;
  float N = clamp(floor(p_count + 0.5), 2.0, 5.0);
  float best = 1e9;
  vec2 bestF = vec2(0.0);
  float found = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < N) {
      float jit = figureJit(fi);
      float sz = p_size * (0.94 + 0.12 * jit);
      vec2 foot = figureFoot(fi, N, p_cx, p_cy, p_spacing, p_bend);
      vec2 f = (q - foot) / sz;
      float ph = figurePhase(fi, p_phase, jit);
      float d = figureSdf(f, ph, p_stride) * sz - 0.5 * pw;
      if (d < best) { best = d; bestF = f; found = 1.0; }
    }
  }
  if (found < 0.5 || best > 0.55) return vec4(0.0);
  float e = best / E;
  vec2 n = normalize(vec2(dFdx(best), -dFdy(best)) + vec2(1e-5, 0.0));
  float sun = clamp(dot(n, normalize(vec2(0.78, 0.62))), 0.0, 1.0);
  float lit = clamp(0.14 + 0.3 * bestF.y + 0.36 * sun, 0.0, 1.0);
  vec3 col = mix(c1, c0, lit);
  float low = (1.0 - smoothstep(0.06, 0.34, bestF.y));
  col *= 1.0 - 0.24 * low;
  float rim = smoothstep(-0.095, -0.004, best) * smoothstep(0.05, 0.6, sun);
  rim *= 0.6 + 0.4 * smoothstep(0.3, 0.95, bestF.y);
  col = mix(col, c2, rim * 0.95);
  return vec4(col, fillw(e, 0.16));
}`,
});

/** The deep umbra of each walker's long cast shadow, stretched along the low sun's ground ray. */
export const longShadows = defineShape({
  name: 'tarmac-long-shadows',
  about: 'Long stretched footprints of striding walkers lying across the tarmac.',
  params: { count: 4, cx: 0, cy: -0.55, spacing: 1.45, bend: 0.5, phase: 0, stride: 0.42, size: 1.55, stretch: 2.6, slant: 0.42, bias: 0 },
  glsl: `${FIGURE}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float E = max(min(SIZE.x, SIZE.y), 1e-4);
  float pw = PIXEL * E;
  float N = clamp(floor(p_count + 0.5), 2.0, 5.0);
  vec2 sdir = vec2(-cos(p_slant), sin(p_slant));
  vec2 sperp = vec2(sin(p_slant), cos(p_slant));
  float best = 1e9;
  float bestY = 0.0;
  float found = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < N) {
      float jit = figureJit(fi);
      float sz = p_size * (0.94 + 0.12 * jit);
      vec2 r = q - figureFoot(fi, N, p_cx, p_cy, p_spacing, p_bend);
      vec2 f = vec2(dot(r, sperp) / (sz * 0.92), dot(r, sdir) / (sz * p_stretch));
      float ph = figurePhase(fi, p_phase, jit);
      float d = shadowFigure(f, ph, p_stride);
      if (d < best) { best = d; bestY = f.y; found = 1.0; }
    }
  }
  if (found < 0.5) return vec4(0.0);
  float S = 4.4;
  float seed = floor(PLAY * 53.0);
  float dPlate = max(abs(q.x) - (S - 0.09), abs(q.y) - (S - 0.09));
  dPlate += 0.032 * (vnoise(q * 2.4 + seed) - 0.5);
  float plateMask = fillw(dPlate / E, 0.6);
  float pxLocal = 0.5 * pw / max(p_size * 0.92, 0.05);
  float dUse = best - pxLocal - p_bias;
  vec3 deep = mix(c0, c1, 0.22) * 0.52;
  vec3 edgeTone = mix(c0, c1, 0.35) * 0.62;
  float inner = smoothstep(-0.12, 0.0, dUse);
  vec3 col = mix(deep, edgeTone, inner * 0.5);
  col *= 0.86 + 0.16 * (1.0 - smoothstep(0.15, 0.95, bestY));
  return vec4(col, fillw(dUse, 0.16) * plateMask);
}`,
});

/** The soft, lighter penumbra around each long shadow, drawn underneath it. */
export const shadowPenumbra = defineShape({
  name: 'tarmac-shadow-penumbra',
  about: 'A soft low-sun penumbra fringe widening the long shadows on the tarmac.',
  params: { count: 4, cx: 0, cy: -0.55, spacing: 1.45, bend: 0.5, phase: 0, stride: 0.42, size: 1.55, stretch: 2.6, slant: 0.42, bias: 0.055 },
  glsl: `${FIGURE}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float E = max(min(SIZE.x, SIZE.y), 1e-4);
  float pw = PIXEL * E;
  float N = clamp(floor(p_count + 0.5), 2.0, 5.0);
  vec2 sdir = vec2(-cos(p_slant), sin(p_slant));
  vec2 sperp = vec2(sin(p_slant), cos(p_slant));
  float best = 1e9;
  float bestY = 0.0;
  float found = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < N) {
      float jit = figureJit(fi);
      float sz = p_size * (0.94 + 0.12 * jit);
      vec2 r = q - figureFoot(fi, N, p_cx, p_cy, p_spacing, p_bend);
      vec2 f = vec2(dot(r, sperp) / (sz * 0.92), dot(r, sdir) / (sz * p_stretch));
      float ph = figurePhase(fi, p_phase, jit);
      float d = shadowFigure(f, ph, p_stride);
      if (d < best) { best = d; bestY = f.y; found = 1.0; }
    }
  }
  if (found < 0.5) return vec4(0.0);
  float S = 4.4;
  float seed = floor(PLAY * 53.0);
  float dPlate = max(abs(q.x) - (S - 0.09), abs(q.y) - (S - 0.09));
  dPlate += 0.032 * (vnoise(q * 2.4 + seed) - 0.5);
  float plateMask = fillw(dPlate / E, 0.6);
  float pxLocal = 0.5 * pw / max(p_size * 0.92, 0.05);
  float dUse = best - pxLocal - p_bias;
  float outer = smoothstep(-0.14, 0.0, dUse);
  vec3 col = mix(c1, c0, 0.4 + 0.6 * outer);
  col = mix(col, c2, 0.25 * (1.0 - outer));
  col *= 0.88 + 0.12 * (1.0 - smoothstep(0.1, 0.95, bestY));
  return vec4(col, fillw(dUse, 0.62) * plateMask);
}`,
});
