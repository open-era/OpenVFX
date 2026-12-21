import { defineShape } from '../core/define.ts';

/**
 * A ragged cloth swatch torn along its right edge, the loose warp threads fraying out of it, and the backlight
 * halo that leaks around the ragged silhouette. Four passes share the same torn outline so the rim and the
 * threads sit exactly on the cloth edge: 0 backlight, 1 cloth, 2 rim, 3 threads.
 */
export const tornClothHalo = defineShape({
  name: 'backlit-torn-cloth',
  about: 'A torn cloth silhouette with a backlight halo, a bright rim tracing the tear and loose lit threads.',
  params: {
    seed: 0, phase: 0, tears: 5, rip: 0.62, halo: 0.85, rim: 0.02,
    threads: 42, threadLen: 0.30, flutter: 0.55, motion: 1, pass: 0,
  },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.00001), 0.0, 1.0);
  return length(pa - ba * h);
}
// Left-to-right signed distance of the torn edge at height y: a ragged noise boundary cut by deep tears.
float edgeX(float y) {
  float n1 = vnoise(vec2(y * 2.6 + p_seed * 11.0, p_seed * 5.0));
  float n2 = vnoise(vec2(y * 8.4 - p_seed * 7.0, 13.0 + p_seed * 3.0));
  float base = 0.20 + 0.16 * (n1 - 0.5) + 0.09 * (n2 - 0.5);
  float count = max(floor(p_tears + 0.5), 1.0);
  float cell = (y + 0.75) * (count / 1.5) + p_seed * 3.0;
  float i = floor(cell);
  float f = fract(cell);
  float h1 = hash21(vec2(i + 1.0, 3.0 + p_seed * 13.0));
  float h2 = hash21(vec2(i + 9.0, 7.0 + p_seed * 5.0));
  float h3 = hash21(vec2(i + 17.0, 2.0 + p_seed * 9.0));
  float apex = 0.12 + 0.76 * h1;
  float wdt = 0.10 + 0.20 * h2;
  float notch = max(0.0, 1.0 - abs(f - apex) / wdt);
  notch = notch * notch * (0.6 + 0.4 * h3);
  float depth = p_rip * (0.18 + 0.32 * h1);
  // Irregular ragged teeth, never a regular comb.
  float jag = vnoise(vec2(y * count * 4.2 + p_seed * 7.0, 9.0)) - 0.5;
  float jag2 = vnoise(vec2(y * count * 10.5 - p_seed * 5.0, 21.0)) - 0.5;
  float x = base - depth * notch;
  x += (0.075 * jag + 0.035 * jag2) * (0.45 + 0.55 * p_rip);
  x += 0.020 * (vnoise(vec2(y * 29.0 + p_seed * 9.0, 4.0)) - 0.5) * (0.45 + 0.55 * p_rip);
  x += 0.016 * p_motion * p_flutter * sin(p_phase + y * 3.1 + p_seed * 6.0);
  return x;
}
// Two worn small tears in the cloth near the ragged side.
float holeDist(vec2 p) {
  float y1 = -0.26 + 0.46 * hash21(vec2(2.0, p_seed * 9.0));
  float x1 = -0.04 + 0.14 * hash21(vec2(5.0, p_seed * 7.0));
  float l1 = 0.035 + 0.05 * p_rip;
  float d1 = segDist(p, vec2(x1 - l1, y1 + 0.018), vec2(x1 + l1, y1 - 0.018)) - (0.008 + 0.010 * p_rip);
  float y2 = -0.28 + 0.48 * hash21(vec2(11.0, p_seed * 3.0));
  float x2 = -0.26 + 0.10 * hash21(vec2(8.0, p_seed * 13.0));
  float l2 = 0.025 + 0.03 * p_rip;
  float d2 = segDist(p, vec2(x2 - l2, y2 + 0.022), vec2(x2 + l2, y2 - 0.010)) - (0.007 + 0.008 * p_rip);
  return min(d1, d2);
}
// Signed distance to the cloth: negative inside the fabric, positive past the ragged edge and holes.
float clothDist(vec2 p) {
  float yT = 0.60 - 0.058 * vnoise(vec2(p.x * 7.0 + p_seed * 5.0, 2.0))
    - 0.026 * vnoise(vec2(p.x * 19.0 - p_seed, 6.0));
  float yB = -0.60 + 0.058 * vnoise(vec2(p.x * 6.5 - p_seed * 7.0, 8.0))
    + 0.026 * vnoise(vec2(p.x * 17.0 + p_seed, 12.0));
  float xL = -0.60 + 0.055 * (vnoise(vec2(p.y * 4.5 + p_seed * 3.0, 5.0)) - 0.5)
    + 0.025 * (vnoise(vec2(p.y * 13.0 - p_seed * 5.0, 9.0)) - 0.5)
    + 0.014 * p_motion * p_flutter * sin(p_phase + p.y * 2.8);
  float dB = max(max(p.x - edgeX(p.y), xL - p.x), max(p.y - yT, yB - p.y));
  float h = holeDist(p);
  return max(dB, -h);
}
// One loose thread rooted in cell j of the torn edge. Returns (distance, s along the thread, height hash).
vec3 threadAt(vec2 p, float j, float cellH) {
  float h1 = hash21(vec2(j, 5.0 + p_seed * 11.0));
  float h2 = hash21(vec2(j + 3.0, 9.0 + p_seed * 7.0));
  float h3 = hash21(vec2(j + 7.0, 2.0 + p_seed * 5.0));
  float ry = (j - p_seed * 9.0 + 0.5 + 0.20 * (h1 - 0.5)) * cellH - 0.46;
  float rx = edgeX(ry) - 0.025;
  float len = p_threadLen * (0.62 + 0.38 * h2);
  float dx = p.x - rx;
  float s = clamp(dx / max(len, 0.02), 0.0, 1.0);
  // Keep the vertical drift inside one cell so checking the neighbouring cells never clips a thread.
  float cy = clamp(p_motion * p_flutter, 0.0, 1.0);
  float droop = (h3 - 0.45) * 0.9 * cellH * s * s * cy;
  float sway = 0.2 * cellH * cy * sin(p_phase * 2.0 + h1 * 6.2831853 + s * 4.5) * s;
  float ty = ry + droop + sway;
  float halfW = max(0.0062 + 0.0058 * h3, 0.5 * PIXEL) * (1.0 - 0.62 * s);
  float dY = abs(p.y - ty) - halfW;
  float dX = max(-dx, dx - len);
  float d = max(dY, dX);
  float outside = max(-0.47 - ry, ry - 0.47);
  if (outside > 0.0) d += 5.0;
  return vec3(d, s, h3);
}
vec4 shape(vec2 uv) {
  float isSoft = smoothstep(0.18, 0.35, EDGE);
  if (p_pass < 0.5) {
    float d = clothDist(uv);
    float outD = max(d, 0.0);
    float reach = 0.30 * p_halo;
    float sweep = 0.62 + 0.38 * cos(p_phase - uv.y * 2.2 + p_seed * 4.0);
    float strength = 0.74 + 0.26 * sweep;
    float torn = smoothstep(-0.35, 0.15, uv.x);
    float reachE = reach * (0.55 + 0.45 * torn) * (0.88 + 0.12 * sweep);
    float glow = halo(outD, reachE) * (0.45 + 0.55 * torn);
    float softA = glow * 0.98 * strength;
    vec3 softCol = mix(c1, c0, clamp(glow * 1.45, 0.0, 1.0));
    softCol = mix(softCol, c2, halo(outD, reachE * 0.55) * (0.30 + 0.70 * torn) * 0.60);
    float dOut = outD - reachE;
    float dMid = outD - reachE * 0.64;
    float dIn = outD - reachE * 0.30;
    float flatA = fillw(dOut, 0.30);
    vec3 flatCol = mix(c1, c0, fillw(dMid, 0.26));
    flatCol = mix(flatCol, c2, fillw(dIn, 0.22) * 0.55);
    return vec4(mix(flatCol, softCol, isSoft), mix(flatA, softA, isSoft));
  }
  if (p_pass < 1.5) {
    if (uv.x < -0.72 || uv.x > 0.45 || abs(uv.y) > 0.74) return vec4(0.0);
    float d = clothDist(uv);
    float inside = -d;
    float f1 = uv.x * 4.6 + uv.y * 1.1 + p_seed * 5.0;
    float wav = sin(f1 + 0.8 * sin(uv.y * 2.3 + p_phase * 0.5 + p_seed * 4.0)) + 0.4 * sin(f1 * 1.9 - p_phase * 0.7);
    float fold = clamp(0.5 + 0.31 * wav, 0.0, 1.0);
    float wr = vnoise(vec2(uv.x * 5.0 + p_seed * 7.0, uv.y * 3.2 - p_phase * 0.15));
    fold = clamp(0.72 * fold + 0.28 * wr, 0.0, 1.0);
    float tornW = smoothstep(-0.45, 0.0, uv.x);
    float leakW = 0.035 + 0.075 * p_halo;
    float leak = halo(max(inside, 0.0), leakW) * (0.28 + 0.72 * tornW);
    float weave = 0.5 + 0.5 * sin(uv.x * 190.0 + p_seed * 3.0) * sin(uv.y * 210.0);
    vec3 dye = mix(c0, c1, 0.06 + 0.54 * fold);
    dye *= 1.0 - 0.07 * EDGE * weave;
    dye = mix(dye, c2, leak * 0.56);
    vec3 flatDye = mix(c0, c1, 0.06 + 0.50 * step(0.5, fold));
    flatDye = mix(flatDye, c2, fillw(inside - leakW * (0.35 + 0.65 * tornW), 0.22) * 0.78);
    vec3 col = mix(flatDye, dye, isSoft);
    return vec4(inked(col, d), fillw(d, 0.35));
  }
  if (p_pass < 2.5) {
    if (uv.x < -0.78 || uv.x > 0.56 || abs(uv.y) > 0.80) return vec4(0.0);
    float d = clothDist(uv);
    float tornW = smoothstep(-0.55, -0.02, uv.x);
    float sweep = 0.55 + 0.45 * cos(p_phase - uv.y * 2.2 + p_seed * 4.0);
    float w = p_rim * (0.40 + 0.95 * tornW) * (0.72 + 0.40 * sweep);
    float line = stroke(d + 0.005, max(w, 0.35 * PIXEL));
    float outD = max(d, 0.0);
    float glow = EDGE * (0.22 + 0.78 * tornW) * halo(outD, w * 3.8 + 0.028);
    float inner = EDGE * tornW * 0.35 * halo(max(-d, 0.0), w * 3.0 + 0.018);
    vec3 softCol = mix(c2, c1, clamp(line * 0.85 + glow * 0.5, 0.0, 1.0));
    softCol = mix(softCol, c1, line * (1.0 - tornW) * 0.8);
    softCol = mix(softCol, c0, line * tornW * (0.6 + 0.4 * sweep));
    float softA = max(line, max(glow, inner));
    float bandW = w * 1.7;
    float band = fillw(abs(d - bandW * 0.6) - bandW * 0.6, max(bandW * 1.4, 0.2));
    float lineF = fillw(abs(d + 0.004) - max(w, 0.5 * PIXEL), max(w * 1.4, 0.2));
    vec3 flatCol = mix(c2, c1, band * (1.0 - lineF) * 0.55);
    flatCol = mix(flatCol, c1, lineF * (1.0 - tornW));
    flatCol = mix(flatCol, c0, lineF * tornW);
    float flatA = max(lineF, band);
    return vec4(mix(flatCol, softCol, isSoft), mix(flatA, softA, isSoft));
  }
  if (p_pass < 3.5) {
    if (uv.x < -0.55 || uv.x > 0.95 || abs(uv.y) > 0.70) return vec4(0.0);
    float n = max(floor(p_threads + 0.5), 2.0);
    float cellH = 0.92 / n;
    float j0 = floor((uv.y + 0.46) / cellH + p_seed * 9.0);
    vec3 best = threadAt(uv, j0 - 1.0, cellH);
    vec3 mid = threadAt(uv, j0, cellH);
    if (mid.x < best.x) best = mid;
    vec3 hi = threadAt(uv, j0 + 1.0, cellH);
    if (hi.x < best.x) best = hi;
    float d = best.x;
    float s = best.y;
    float h = best.z;
    if (d > 0.18) return vec4(0.0);
    float lit = 0.55 + 0.45 * sin(p_phase - uv.x * 5.0 + h * 6.2831853 + p_seed * 4.0);
    float tipHot = smoothstep(0.32, 1.0, s);
    float body = fillw(d, 0.12);
    vec3 col = mix(c0, c2, smoothstep(0.0, 0.55, s));
    col = mix(col, c1, tipHot * (0.45 + 0.55 * lit));
    float aura = isSoft * EDGE * (0.28 + 0.58 * lit) * halo(max(d, 0.0), 0.028 + 0.018 * p_halo);
    return vec4(col, max(body, aura * 0.85));
  }
  return vec4(0.0);
}`,
});
