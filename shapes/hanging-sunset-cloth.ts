import { defineShape } from '../core/define.ts';

/**
 * A hanging cloth draped on a wooden frame in front of a low setting sun. Four passes share one cloth
 * silhouette, sway and fold shading, so the backlight, cloth, glowing rim and ground pool line up:
 * pass 0 the low sun and its halo behind the cloth, 1 the cloth body in hanging folds, 2 the glowing
 * sunset rim tracing its edges and fold crests, 3 the warm light pool and cast shadow on the floor.
 */
export const hangingSunsetCloth = defineShape({
  name: 'hanging-sunset-cloth',
  about: 'A hanging cloth in a low sunset: warm backlight behind it, fold shading, a glowing rim along its edges and folds, and a floor pool with its cast shadow.',
  params: {
    pass: 0, seed: 0, phase: 0, motion: 1, rate: 1.5708, swing: 0.14, folds: 2.2, fray: 0.4,
    rimW: 0.05, sunR: 0.32, poolR: 0.86, shadow: 0.77, shadowW: 0.46, shadowBase: 0.068,
  },
  glsl: `// Height along the hanging cloth: 0 pinned at the top rod, 1 at the bottom hem.
float dropAt(float y) {
  return clamp((0.73 - y) * 0.763, 0.0, 1.0);
}
// Sideways pendulum sway: still at the rod, widest at the swinging hem.
float swayAt(float y) {
  float t = dropAt(y);
  float ph = p_phase + p_motion * p_rate * T - 1.45 * t;
  float s = sin(ph) + 0.30 * sin(2.0 * ph + 0.9 + 1.6 * t);
  return p_swing * t * t * (0.55 + 0.45 * t) * s;
}
float halfW(float y) {
  float t = dropAt(y);
  return 0.49 - 0.020 * sin(3.14159 * t) + 0.025 * t * t;
}
float ragX(float y, float salt) {
  float n1 = vnoise(vec2(y * 6.5 + salt, 2.4 + p_seed * 4.0));
  float n2 = vnoise(vec2(y * 17.0 + salt * 2.0, 7.6 + p_seed * 2.0));
  return p_fray * (0.065 * (n1 - 0.5) + 0.035 * (n2 - 0.5));
}
float hemAt(float x) {
  float q = x - swayAt(-0.58);
  float n1 = vnoise(vec2(q * 5.6 + 1.7, 3.1 + p_seed * 5.0));
  float n2 = vnoise(vec2(q * 14.0 + 4.3, 8.4 + p_seed * 3.0));
  float n3 = vnoise(vec2(q * 33.0 + 0.9, 2.2 + p_seed));
  return -0.58 - 0.028 * sin(x * 3.8 + p_phase)
    + p_fray * (0.090 * (n1 - 0.5) + 0.055 * (n2 - 0.5) + 0.024 * (n3 - 0.5));
}
// Signed distance to the hanging cloth, negative inside.
float clothDist(vec2 p) {
  float x = p.x - swayAt(p.y);
  float w = halfW(p.y);
  float left = -w + ragX(p.y, 1.2);
  float right = w + ragX(p.y, 6.4);
  float dSide = max(x - right, left - x);
  float top = 0.73 + 0.010 * cos(x * 7.5 + p_phase) - 0.008;
  float hem = hemAt(p.x);
  return max(max(dSide, p.y - top), hem - p.y);
}
// Vertical drape folds across the cloth width, 0 valley to 1 crest.
float foldAt(float x, float y) {
  return 0.5 + 0.5 * cos(x * p_folds * 3.4 + 0.5 * sin(y * 2.8 + p_phase) + p_phase * 0.8 + 0.32 * sin(y * 6.5 - p_phase));
}
vec4 sunPass(vec2 uv) {
  vec2 c = uv - vec2(0.238, -0.127);
  float breathe = 1.0 + 0.035 * p_motion * sin(p_phase * 1.3 + p_rate * T);
  float sr = max(p_sunR * breathe, 0.05);
  float r = length(c) / sr;
  float d = length(c) - sr;
  float disc = fillw(d, 0.5);
  float soft = step(0.2, EDGE);
  float haloA = pow(clamp(1.0 - r * 0.78, 0.0, 1.0), 2.1);
  float rays = 0.55 + 0.45 * cos(atan(c.y, c.x) * 13.0 + p_phase + 0.4 * sin(r * 4.0));
  float rayA = 0.32 * rays * smoothstep(0.15, 0.5, r) * (1.0 - smoothstep(0.6, 1.2, r));
  float a = soft > 0.5 ? clamp(max(disc * 0.95, max(haloA * 0.9, rayA)), 0.0, 1.0) : disc;
  if (a <= 0.003) return vec4(c0, 0.0);
  vec3 col = mix(c0, c1, 1.0 - smoothstep(0.55, 1.0, r));
  col = mix(col, c2, 1.0 - smoothstep(0.15, 0.7, r));
  return vec4(col, a);
}
vec4 clothPass(vec2 uv) {
  float d = clothDist(uv);
  float cov = fillw(d, 0.16);
  if (cov <= 0.0) return vec4(c0, 0.0);
  float cx = uv.x - swayAt(uv.y);
  float fold = foldAt(cx, uv.y);
  float crest = smoothstep(0.78, 0.97, fold);
  float valley = 1.0 - smoothstep(0.06, 0.34, fold);
  float weave = vnoise(vec2(cx * 20.0 + p_seed * 7.0, uv.y * 8.0 - 1.3 * p_phase));
  float drop = dropAt(uv.y);
  vec3 col;
  if (EDGE < 0.2) {
    col = mix(c0, c1, step(0.5, fold));
    col = mix(col, c2, step(0.86, fold) * step(0.08, -d));
    col = mix(col, c0 * 0.72, step(fold, 0.26));
  } else {
    col = mix(c0, c1, 0.18 + 0.78 * fold);
    col = mix(col, c2, 0.48 * crest);
    col = mix(col, c0 * 0.74, 0.52 * valley);
    col *= 0.90 + 0.10 * weave;
    col = mix(col, c2, 0.26 * smoothstep(0.45, 1.0, drop) * (0.4 + 0.6 * crest));
    float edgeIn = exp(min(d, 0.0) * 4.2);
    col = mix(col, c1, 0.22 * edgeIn);
  }
  return vec4(inked(col, d), cov);
}
vec4 rimPass(vec2 uv) {
  float d = clothDist(uv);
  float cover = fillw(d, 0.16);
  float inside = max(-d, 0.0);
  float cx = uv.x - swayAt(uv.y);
  float fold = foldAt(cx, uv.y);
  float crest = smoothstep(0.80, 0.985, fold);
  float drop = dropAt(uv.y);
  float pulse = 0.80 + 0.20 * sin(p_phase * 1.9 + p_motion * p_rate * T * 2.0 + uv.y * 2.6);
  float glint = 0.5 + 0.5 * sin(uv.y * 8.0 - p_motion * p_rate * T * 1.4 + cx * 6.5 + p_phase * 2.0);
  float w = max(p_rimW, 1e-4);
  float crestGlow = crest * smoothstep(0.05, 0.85, drop);
  if (EDGE < 0.2) {
    if (cover <= 0.0) return vec4(c0, 0.0);
    float band = fillw(inside - w * 1.45, 0.12) * cover;
    float tick = step(0.86, fold) * step(0.12, drop) * step(inside, 0.20) * cover;
    float a = max(band, tick);
    if (a <= 0.0) return vec4(c0, 0.0);
    vec3 fc = tick > band ? c2 : c0;
    return vec4(fc, a);
  }
  float edgeGlow = exp(-inside / w);
  float softEdge = exp(-inside / (w * 2.8));
  float edgeA = clamp(edgeGlow * (0.62 + 0.38 * pulse) * (0.85 + 0.15 * glint), 0.0, 1.0) * cover;
  float innerA = 0.42 * crestGlow * pulse * (0.55 + 0.45 * glint) * cover;
  float haloOut = max(d, 0.0);
  float halA = halo(haloOut, 0.07) * 0.5 * pulse * (1.0 - cover);
  float a = clamp(max(max(edgeA, innerA) + 0.16 * softEdge * pulse * cover, halA), 0.0, 1.0);
  if (a <= 0.003) return vec4(c0, 0.0);
  vec3 col = mix(c1, c0, smoothstep(0.30, 0.95, edgeGlow) * cover + 0.25 * (1.0 - cover));
  col = mix(col, c2, 0.34 * crestGlow * (1.0 - edgeGlow * 0.7) * cover);
  return vec4(col, a);
}
vec4 poolPass(vec2 uv) {
  vec2 q = (uv - vec2(0.0, 0.04)) * vec2(1.0, 1.15);
  float pr = max(p_poolR, 0.05);
  float e = length(q) / pr;
  float poolD = (e - 1.0) * pr;
  // The cloth's long shadow falls toward the viewer, widening and fading at its tip.
  float shL = max(p_shadow, 0.08);
  float t = clamp((p_shadowBase - uv.y) / shL, 0.0, 1.0);
  float tipShift = 0.16 * sin(p_phase + p_motion * p_rate * T + 0.8);
  float sx = uv.x - tipShift * t * t;
  float topFade = 1.0 - smoothstep(p_shadowBase - 0.03, p_shadowBase + 0.06, uv.y);
  float tipFade = 1.0 - smoothstep(0.55, 1.0, t);
  float hw = p_shadowW * mix(1.0, 1.30, t) + 0.02;
  float shD = abs(sx) - hw;
  float clothMask = (1.0 - smoothstep(-0.18, 0.10, shD)) * tipFade * topFade;
  // The two posts throw thin shadows beside it.
  float postX = p_shadowW * 1.62;
  float postW = p_shadowW * 0.16 + 0.012;
  float postD = min(abs(sx - postX), abs(sx + postX)) - postW * mix(1.0, 1.15, t);
  float postMask = (1.0 - smoothstep(-0.12, 0.09, postD)) * (1.0 - smoothstep(0.65, 1.05, t)) * topFade * 0.85;
  float mask = max(clothMask, postMask);
  float soft = step(0.2, EDGE);
  if (soft < 0.5) {
    float cov = fillw(poolD, 0.32);
    if (cov <= 0.0) return vec4(c0, 0.0);
    vec3 fc = mix(c0, c1, 1.0 - step(0.40, e));
    fc = mix(fc, c2 * 0.45, step(0.45, mask));
    return vec4(fc, cov);
  }
  float inside = clamp(1.0 - e, 0.0, 1.0);
  float poolA = pow(inside, 0.8) * 0.82;
  vec3 col = mix(c0, c1, pow(inside, 2.0));
  float m = clamp(mask, 0.0, 1.0);
  col = mix(col, c2 * 0.36, m);
  float a = clamp(max(poolA, m * 0.6), 0.0, 1.0);
  if (a <= 0.003) return vec4(c0, 0.0);
  return vec4(col, a);
}
vec4 shape(vec2 uv) {
  if (p_pass < 0.5) return sunPass(uv);
  if (p_pass < 1.5) return clothPass(uv);
  if (p_pass < 2.5) return rimPass(uv);
  return poolPass(uv);
}`,
});
