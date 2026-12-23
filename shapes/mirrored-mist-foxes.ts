import { defineShape } from '../core/index.ts';

// One silhouette serves three poses: a right-facing profile (mode 1), its mirror (mode -1), and the
// symmetrical front mask the pair fuses into (mode 0). The body is built from organic primitives and
// its edge and interior are chewed by scrolling noise so it reads as mist rather than solid fur.
export const mistFox = defineShape({
  name: 'mirrored-mist-fox',
  about: 'A mist fox in profile or a symmetrical front mask, with a bushy curled tail that dissolves into vapour.',
  params: { mode: 1, melt: 0, curl: 0.55, mark: 0, seed: 0 },
  glsl: `float cross2(vec2 a, vec2 b) { return a.x * b.y - a.y * b.x; }
float segDist(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.00001), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float ovalDist(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float triDist(vec2 p, vec2 a, vec2 b, vec2 c) {
  vec2 e0 = b - a, e1 = c - b, e2 = a - c;
  vec2 v0 = p - a, v1 = p - b, v2 = p - c;
  vec2 q0 = v0 - e0 * clamp(dot(v0, e0) / max(dot(e0, e0), 0.00001), 0.0, 1.0);
  vec2 q1 = v1 - e1 * clamp(dot(v1, e1) / max(dot(e1, e1), 0.00001), 0.0, 1.0);
  vec2 q2 = v2 - e2 * clamp(dot(v2, e2) / max(dot(e2, e2), 0.00001), 0.0, 1.0);
  float s = sign(cross2(e0, e2));
  float d = min(min(dot(q0, q0), dot(q1, q1)), dot(q2, q2));
  float i = min(min(s * cross2(v0, e0), s * cross2(v1, e1)), s * cross2(v2, e2));
  return -sqrt(d) * (i > 0.0 ? 1.0 : -1.0);
}
float tailDist(vec2 p, vec2 a, vec2 c, vec2 e) {
  vec2 prev = a;
  float d = 1e4;
  for (int i = 1; i <= 6; i++) {
    float t0 = float(i - 1) / 6.0;
    float t1 = float(i) / 6.0;
    vec2 pt = mix(mix(a, c, t1), mix(c, e, t1), t1);
    float r0 = 0.045 + 0.20 * sin(3.14159 * t0) * (1.0 - 0.5 * t0);
    float r1 = 0.045 + 0.20 * sin(3.14159 * t1) * (1.0 - 0.5 * t1);
    d = min(d, segDist(p, prev, pt, r0, r1));
    prev = pt;
  }
  return d;
}
vec4 shape(vec2 uv) {
  float curl = clamp(p_curl, 0.0, 1.0);
  bool front = abs(p_mode) < 0.5;
  vec2 q = front ? vec2(abs(uv.x), uv.y) : vec2(uv.x * sign(p_mode), uv.y);
  vec2 tip = front ? vec2(0.84, 0.12 + 0.62 * curl) : vec2(-0.64, 0.16 + 0.66 * curl);
  vec2 tailA = front ? vec2(0.20, -0.52) : vec2(-0.46, -0.20);
  vec2 tailC = front ? vec2(0.86, -0.92 + 0.55 * curl) : vec2(-0.82, -0.44 + 0.66 * curl);
  float tail = tailDist(q, tailA, tailC, tip);
  float sil;
  float eye = 1e4;
  float earIn = 1e4;
  float swirl = 1e4;
  float whisk = 1e4;
  float heart = 1e4;
  float fore = 1e4;
  float bridge = 1e4;
  float nose = 1e4;
  if (!front) {
    float torso = ovalDist(q, vec2(-0.16, -0.16), vec2(0.50, 0.40));
    float chest = ovalDist(q, vec2(0.24, -0.12), vec2(0.28, 0.34));
    float neck = segDist(q, vec2(0.34, 0.10), vec2(0.49, 0.32), 0.21, 0.18);
    float head = ovalDist(q, vec2(0.52, 0.34), vec2(0.25, 0.23));
    float snout = segDist(q, vec2(0.59, 0.30), vec2(0.91, 0.20), 0.145, 0.05);
    float earA = triDist(q, vec2(0.36, 0.48), vec2(0.58, 0.45), vec2(0.57, 0.90));
    float earB = triDist(q, vec2(0.26, 0.45), vec2(0.46, 0.49), vec2(0.32, 0.82));
    float frontLeg = segDist(q, vec2(0.32, -0.36), vec2(0.41, -0.74), 0.115, 0.082);
    float frontPaw = segDist(q, vec2(0.41, -0.74), vec2(0.56, -0.77), 0.080, 0.055);
    float haunch = ovalDist(q, vec2(-0.42, -0.30), vec2(0.29, 0.32));
    float hindLeg = segDist(q, vec2(-0.40, -0.44), vec2(-0.30, -0.76), 0.115, 0.078);
    float hindPaw = segDist(q, vec2(-0.30, -0.76), vec2(-0.14, -0.80), 0.078, 0.052);
    float d = min(min(torso, chest), min(neck, head));
    d = min(d, min(snout, min(earA, earB)));
    d = min(d, min(min(frontLeg, frontPaw), min(haunch, hindLeg)));
    sil = min(d, min(hindPaw, tail));

    eye = segDist(q, vec2(0.51, 0.385), vec2(0.615, 0.425), 0.030, 0.014);
    earIn = triDist(q, vec2(0.445, 0.545), vec2(0.545, 0.53), vec2(0.545, 0.79));
    swirl = max(abs(length(q - vec2(-0.10, -0.16)) - 0.29) - 0.026, -0.14 - q.y);
    float hip = max(abs(length(q - vec2(-0.40, -0.26)) - 0.20) - 0.022, q.x + 0.32);
    swirl = min(swirl, hip);
    whisk = segDist(q, vec2(0.44, 0.21), vec2(0.20, 0.10), 0.017, 0.007);
    heart = length(q - vec2(0.22, 0.02)) - 0.105;
  } else {
    float head = ovalDist(q, vec2(0.0, 0.08), vec2(0.42, 0.36));
    float earA = triDist(q, vec2(0.10, 0.38), vec2(0.44, 0.30), vec2(0.32, 0.93));
    float cheekA = triDist(q, vec2(0.28, 0.10), vec2(0.66, 0.12), vec2(0.36, -0.16));
    float cheekB = triDist(q, vec2(0.30, -0.06), vec2(0.58, -0.12), vec2(0.28, -0.30));
    float muzzle = segDist(q, vec2(0.0, -0.02), vec2(0.0, -0.46), 0.24, 0.085);
    float chest = ovalDist(q, vec2(0.0, -0.56), vec2(0.34, 0.24));
    float d = min(head, min(earA, min(cheekA, cheekB)));
    sil = min(d, min(min(muzzle, chest), tail));

    eye = segDist(q, vec2(0.12, 0.16), vec2(0.30, 0.225), 0.050, 0.018);
    fore = abs(q.x) * 1.35 + abs(q.y - 0.355) - 0.062;
    earIn = triDist(q, vec2(0.17, 0.42), vec2(0.37, 0.37), vec2(0.315, 0.81));
    bridge = segDist(q, vec2(0.0, -0.06), vec2(0.0, -0.36), 0.025, 0.011);
    float w1 = segDist(q, vec2(0.40, 0.02), vec2(0.60, 0.115), 0.018, 0.007);
    float w2 = segDist(q, vec2(0.36, -0.10), vec2(0.55, -0.145), 0.016, 0.007);
    whisk = min(w1, w2);
    nose = triDist(q, vec2(0.0, -0.365), vec2(0.085, -0.445), vec2(0.0, -0.50));
  }
  float nA = fbm(q * 2.6 + vec2(0.08 * T + p_seed, -0.34 * T));
  float nB = fbm(q * 5.4 + vec2(-0.14 * T, -0.61 * T) + p_seed * 1.7);
  float cloud = nA * 0.62 + nB * 0.38;
  float meltPow = p_melt * p_melt * (0.35 + 0.65 * p_melt);
  float erode = 0.065 * (cloud - 0.5) + meltPow * (0.72 + 0.35 * cloud + 0.15 * (0.35 - q.y));
  float d = sil + erode;
  if (p_melt >= 0.999) return vec4(0.0);
  float cov = fillw(d, 0.42);
  if (cov <= 0.0) return vec4(0.0);
  if (p_mark > 0.5) {
    float aEye = fillw(eye, 0.22);
    float aEar = fillw(earIn, 0.22);
    float aSwirl = fillw(swirl, 0.25);
    float aWhisk = fillw(whisk, 0.16);
    float aHeart = fillw(heart, 0.30);
    float aFore = fillw(fore, 0.22);
    float aBridge = fillw(bridge, 0.20);
    float aNose = fillw(nose, 0.20);
    float aM = max(max(max(aEye, aEar), max(aSwirl, aWhisk)), max(max(aHeart, aFore), max(aBridge, aNose)));
    vec3 m = c1;
    m = mix(m, c2, aWhisk * 0.9);
    m = mix(m, c1, max(aEar, aBridge));
    float heartCore = aHeart * (0.55 + 0.45 * (1.0 - smoothstep(0.0, 0.105, length(q - (front ? vec2(0.0, -0.20) : vec2(0.22, 0.02))))));
    m = mix(m, c0, max(max(aEye, max(aFore, aNose)), heartCore));
    return vec4(m, aM * cov);
  }
  float grad = smoothstep(-0.55, 0.55, q.y * 0.9 + q.x * 0.32 + (cloud - 0.5) * 0.6);
  vec3 col = mix(c1, c0, grad);
  float blotch = smoothstep(0.50, 0.80, nB * 0.55 + nA * 0.55);
  col = mix(col, c2, blotch * 0.62);
  float tipGlow = (1.0 - smoothstep(0.10, 0.42, length(q - tip)));
  col = mix(col, c2, tipGlow * 0.85);
  return vec4(inked(col, d * 1.1), cov);
}`,
});
