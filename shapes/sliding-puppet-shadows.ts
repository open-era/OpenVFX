import { defineShape } from '../core/define.ts';

// Shared signed-distance helpers for the paper-cut shadow silhouettes. Distances are in quad uv units
// (-1..1). Coverage is turned into pixels only with fillw/fill so flat themes stay hard-edged, and the
// soft penumbra is painted only where the style is soft (EDGE > 0.2).
const SDF = `
float segD(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float capD(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float leafD(vec2 p, vec2 a, vec2 b, float w) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - w * pow(max(sin(h * 3.14159265), 0.0), 0.72);
}
float ovalD(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float poolEdge(vec2 q, float seed) {
  return length(q) - 0.84 + (vnoise(q * 3.2 + seed) - 0.5) * 0.13 + (vnoise(q * 8.0 + seed * 2.3) - 0.5) * 0.05;
}
vec4 shadowInk(vec2 q, float seed, float d, float soft, float shade) {
  float pool = fillw(poolEdge(q, seed), 0.85);
  float cov = fillw(d, 0.52);
  float s = EDGE > 0.2 ? soft : 0.0;
  float pen = s > 0.0 ? halo(max(d + 0.004, 0.0), 0.055 + 0.16 * s) * (0.14 + 0.34 * s) : 0.0;
  float body = (1.0 - smoothstep(-0.10, 0.04, d));
  float tone = 1.0 - 0.68 * shade * body;
  vec3 umbra = mix(c0, c1, 0.08 + 0.22 * (1.0 - body)) * tone;
  float softA = max(cov, pen) * pool;
  float hardA = cov * pool;
  float a = mix(softA, hardA, step(EDGE, 0.2));
  return vec4(inked(umbra, d), a);
}
`;

/** A ragged oval pool of lamplight lying on the floor, hot at the heart and streaked with light rays. */
export const litFloorPool = defineShape({
  name: 'lit-floor-pool',
  about: 'A ragged oval pool of warm lamplight on the floor with a woven screen grain and light rays.',
  params: { seed: 1, grain: 0.6, rays: 0.7 },
  glsl: SDF + `vec4 shape(vec2 uv) {
  float e = poolEdge(uv, p_seed);
  float cov = fillw(e, 0.85);
  float r = length(uv);
  float heart = clamp(1.0 - r / 0.9, 0.0, 1.0);
  float n1 = vnoise(uv * 3.2 + p_seed);
  float n2 = vnoise(uv * 8.0 + p_seed * 2.3);
  float weave = 0.5 + 0.5 * sin(uv.x * 46.0 + n1 * 2.4) * sin(uv.y * 40.0 + n2 * 2.4);
  float ang = atan(uv.y, uv.x);
  float rays = 0.5 + 0.5 * sin(ang * 9.0 + p_seed * 5.0 + n2 * 1.6);
  vec3 col = mix(c1, c0, smoothstep(0.05, 0.22, heart));
  col = mix(col, c2, smoothstep(0.50, 0.72, heart) * 0.95);
  col *= 0.82 + 0.22 * weave * p_grain + 0.14 * (n1 - 0.45);
  col *= 1.0 + 0.2 * rays * smoothstep(0.12, 0.8, heart) * p_rays;
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float haloA = soft * halo(max(e, 0.0), 0.075) * 0.45 * (0.55 + 0.45 * heart);
  float level = mix(1.0, 0.93 + 0.07 * heart, soft);
  float a = max(cov * level, haloA);
  return vec4(inked(col, e), a);
}`,
});

/** The hot heart of the lamplight, a small ragged oval laid over the middle of the pool. */
export const lampHeart = defineShape({
  name: 'lamp-heart',
  about: 'The hot ragged centre of the lamplight, pale in the middle with a glowing fringe.',
  params: { seed: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float q = length(uv);
  float e = q - 0.72 + (vnoise(uv * 4.0 + p_seed) - 0.5) * 0.12;
  float cov = fillw(e, 0.7);
  float k = clamp(1.0 - q * 0.95, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.05, 0.6, k)) * (0.92 + 0.14 * vnoise(uv * 9.0 + p_seed));
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float haloA = soft * halo(max(e, 0.0), 0.12) * 0.5;
  return vec4(col, max(cov * mix(1.0, 0.94, soft), haloA));
}`,
});

/** A jointed paper puppet in profile, cut with a pointed cap, a walking scissor stride and a control rod. */
export const walkingPuppet = defineShape({
  name: 'walking-puppet',
  about: 'A jointed paper puppet silhouette in profile, striding with its arms swinging and a control rod.',
  params: { seed: 1, soft: 0.55, shade: 0.8, qx: 0, qy: 0, prx: 2, pry: 1.2, stride: 0, arm: 0, lean: 0 },
  glsl: SDF + `vec4 shape(vec2 uv) {
  vec2 w = uv + (vec2(vnoise(uv * 5.0 + p_seed), vnoise(uv * 5.0 + p_seed + 7.7)) - 0.5) * 0.035;
  float c = cos(p_lean), s = sin(p_lean);
  vec2 hip = vec2(0.0, -0.05);
  vec2 q = hip + vec2(c * (w.x - hip.x) + s * (w.y - hip.y), -s * (w.x - hip.x) + c * (w.y - hip.y));
  float d = 1e4;
  // head, pointed cap and profile nose
  d = min(d, length(q - vec2(0.05, 0.68)) - 0.155);
  d = min(d, capD(q, vec2(0.02, 0.78), vec2(0.16, 0.96), 0.075, 0.0));
  d = min(d, capD(q, vec2(0.16, 0.68), vec2(0.36, 0.62), 0.055, 0.0));
  // neck and flared paper body
  d = min(d, capD(q, vec2(0.03, 0.54), vec2(0.0, 0.42), 0.055, 0.085));
  d = min(d, capD(q, vec2(0.0, 0.42), vec2(-0.01, 0.06), 0.115, 0.16));
  d = min(d, capD(q, vec2(-0.01, 0.08), vec2(-0.02, -0.10), 0.17, 0.20));
  // control rod under the body
  d = min(d, capD(q, vec2(-0.04, -0.06), vec2(-0.15, -0.98), 0.026, 0.018));
  // legs scissor with the stride
  {
    float a = p_stride;
    vec2 h0 = vec2(0.09, -0.12);
    vec2 kn = h0 + vec2(sin(a) * 0.34, -cos(a) * 0.34);
    float bend = a - max(0.0, sin(a)) * 0.6;
    vec2 ft = kn + vec2(sin(bend) * 0.30, -cos(bend) * 0.30);
    d = min(d, capD(q, h0, kn, 0.078, 0.062));
    d = min(d, capD(q, kn, ft, 0.062, 0.048));
    d = min(d, capD(q, ft, ft + vec2(0.13, -0.02), 0.052, 0.032));
  }
  {
    float a = -p_stride;
    vec2 h0 = vec2(-0.09, -0.12);
    vec2 kn = h0 + vec2(sin(a) * 0.34, -cos(a) * 0.34);
    float bend = a - max(0.0, sin(a)) * 0.6;
    vec2 ft = kn + vec2(sin(bend) * 0.30, -cos(bend) * 0.30);
    d = min(d, capD(q, h0, kn, 0.078, 0.062));
    d = min(d, capD(q, kn, ft, 0.062, 0.048));
    d = min(d, capD(q, ft, ft + vec2(0.13, -0.02), 0.052, 0.032));
  }
  // arms swing opposite the legs, the leading arm reaching forward
  {
    float a = p_arm * 1.15;
    vec2 sh = vec2(0.02, 0.44);
    vec2 el = sh + vec2(sin(a) * 0.24 - 0.02, -cos(a) * 0.24);
    vec2 hd = el + vec2(sin(a * 1.25 + 0.35) * 0.23, -cos(a * 1.25 + 0.35) * 0.23);
    d = min(d, capD(q, sh, el, 0.062, 0.05));
    d = min(d, capD(q, el, hd, 0.05, 0.04));
    d = min(d, length(hd - q) - 0.055);
  }
  {
    float a = -p_arm * 0.9 + 0.25;
    vec2 sh = vec2(-0.03, 0.43);
    vec2 el = sh + vec2(sin(a) * 0.23, -cos(a) * 0.23);
    vec2 hd = el + vec2(sin(a * 1.2 + 0.2) * 0.22, -cos(a * 1.2 + 0.2) * 0.22);
    d = min(d, capD(q, sh, el, 0.06, 0.05));
    d = min(d, capD(q, el, hd, 0.05, 0.038));
    d = min(d, length(hd - q) - 0.05);
  }
  vec2 pq = (uv - vec2(p_qx, p_qy)) / vec2(p_prx, p_pry);
  return shadowInk(pq, p_seed, d, p_soft, p_shade);
}`,
});

/** A long-necked bird puppet silhouette on a control rod, stepping with a bobbing head and long beak. */
export const birdPuppet = defineShape({
  name: 'bird-puppet',
  about: 'A long-necked bird shadow puppet with a crest, a long beak, two stepping legs and a control rod.',
  params: { seed: 1, soft: 0.55, shade: 0.8, qx: 0, qy: 0, prx: 2, pry: 1.2, step: 0, sway: 0, lean: 0 },
  glsl: SDF + `vec4 shape(vec2 uv) {
  vec2 w = uv + (vec2(vnoise(uv * 5.5 + p_seed), vnoise(uv * 5.5 + p_seed + 5.3)) - 0.5) * 0.03;
  float c = cos(p_lean), s = sin(p_lean);
  vec2 p = vec2(c * w.x + s * w.y, -s * w.x + c * w.y);
  float d = 1e4;
  // body, tail plume
  d = min(d, ovalD(p, vec2(0.0, 0.06), vec2(0.27, 0.16)));
  d = min(d, capD(p, vec2(-0.20, 0.10), vec2(-0.52, 0.02), 0.06, 0.0));
  d = min(d, capD(p, vec2(-0.20, 0.04), vec2(-0.46, 0.18), 0.05, 0.0));
  // S-curved neck
  vec2 n1 = vec2(0.16, 0.14);
  vec2 n2 = vec2(0.27, 0.36);
  vec2 n3 = vec2(0.25 + p_sway * 0.05, 0.58);
  d = min(d, capD(p, n1, n2, 0.07, 0.045));
  d = min(d, capD(p, n2, n3, 0.045, 0.06));
  // head, crest and long beak
  float hx = 0.25 + p_sway * 0.06;
  d = min(d, length(p - vec2(hx, 0.64)) - 0.078);
  d = min(d, capD(p, vec2(hx - 0.05, 0.70), vec2(hx - 0.13, 0.83), 0.04, 0.0));
  d = min(d, capD(p, vec2(hx + 0.06, 0.65), vec2(hx + 0.37, 0.57), 0.042, 0.0));
  // stepping legs
  {
    float a = p_step * 0.5;
    vec2 h0 = vec2(0.05, -0.04);
    vec2 kn = h0 + vec2(sin(a) * 0.27, -cos(a) * 0.27);
    vec2 ft = kn + vec2(-sin(a) * 0.05, -0.30);
    d = min(d, capD(p, h0, kn, 0.035, 0.026));
    d = min(d, capD(p, kn, ft, 0.026, 0.02));
    d = min(d, capD(p, ft, ft + vec2(0.16, 0.0), 0.03, 0.014));
  }
  {
    float a = -p_step * 0.5 + 0.15;
    vec2 h0 = vec2(-0.08, -0.04);
    vec2 kn = h0 + vec2(sin(a) * 0.27, -cos(a) * 0.27);
    vec2 ft = kn + vec2(-sin(a) * 0.05, -0.30);
    d = min(d, capD(p, h0, kn, 0.035, 0.026));
    d = min(d, capD(p, kn, ft, 0.026, 0.02));
    d = min(d, capD(p, ft, ft + vec2(0.16, 0.0), 0.03, 0.014));
  }
  // control rod
  d = min(d, capD(p, vec2(-0.04, -0.05), vec2(0.13, -0.90), 0.022, 0.016));
  vec2 pq = (uv - vec2(p_qx, p_qy)) / vec2(p_prx, p_pry);
  return shadowInk(pq, p_seed, d, p_soft, p_shade);
}`,
});

/** Tall foreground reeds and grasses in silhouette, their blades bending with sway. */
export const reedFronds = defineShape({
  name: 'reed-fronds',
  about: 'A fan of tall foreground reed and grass silhouettes swaying across the light.',
  params: { seed: 1, soft: 0.55, shade: 0.8, qx: 0, qy: 0, prx: 2, pry: 1.2, count: 5, sway: 0 },
  glsl: SDF + `vec4 shape(vec2 uv) {
  vec2 w = uv + (vec2(vnoise(uv * 4.0 + p_seed), vnoise(uv * 4.0 + p_seed + 3.1)) - 0.5) * 0.03;
  float d = 1e4;
  float n = clamp(floor(p_count + 0.5), 1.0, 8.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi, n - 0.5);
    float u1 = (fi + 0.5) / n;
    float h1 = hash21(vec2(fi + 1.3, p_seed * 7.1));
    float h2 = hash21(vec2(fi + 5.7, p_seed * 3.3 + 2.0));
    float h3 = hash21(vec2(fi + 9.1, p_seed * 5.0 + 4.0));
    float bx = mix(-0.40, 0.40, u1) + (h1 - 0.5) * 0.08;
    float top = mix(0.28, 0.72, h2);
    float reachX = (u1 - 0.5) * 0.45 + (h3 - 0.5) * 0.16;
    float sway = p_sway * (0.30 + 0.22 * h1) * (0.45 + 0.55 * top);
    vec2 b0 = vec2(bx * 0.9, -0.96);
    vec2 b1 = vec2(bx + reachX * 0.35 + sway * 0.45, mix(-0.30, 0.22, h3));
    vec2 b2 = vec2(bx + reachX * 0.7 + sway, top);
    float w0 = 0.065 + 0.025 * h2;
    float stem = min(capD(w, b0, b1, w0, w0 * 0.72), capD(w, b1, b2, w0 * 0.72, 0.0));
    vec2 l0 = mix(b0, b1, 0.52);
    vec2 l1 = l0 + vec2((h1 > 0.5 ? 1.0 : -1.0) * (0.15 + 0.10 * h2), 0.26 + 0.16 * h1) + vec2(sway * 0.5, 0.0);
    float leaf = leafD(w, l0, l1, 0.08 + 0.03 * h2);
    vec2 budTip = b2 + vec2(-0.02 + sway * 0.2, 0.10 + 0.04 * h3);
    float bud = capD(w, b2, budTip, 0.05, 0.0);
    float partD = min(stem, min(leaf, mix(1e4, bud, step(0.5, h1))));
    d = min(d, mix(1e4, partD, on));
  }
  vec2 pq = (uv - vec2(p_qx, p_qy)) / vec2(p_prx, p_pry);
  return shadowInk(pq, p_seed, d, p_soft, p_shade);
}`,
});

