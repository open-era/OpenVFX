import { defineShape } from '../core/define.ts';

/**
 * Shared rain-ripple field: eight jittered impact sites on a 4 by 2 grid across the puddle, each site active by
 * `cover`, each producing two rings per loop at hashed phases. Every shader that uses the field draws the same
 * rings, so the crest lines and the patchwork distortion stay locked together.
 */
const SITES = `
float siteSeed() { return fract(p_seed * 53.7 + 0.13); }
float siteOn(float k) {
  if (k < 0.5) return 1.0;
  float sd = siteSeed();
  return step(hash21(vec2(k * 1.73 + 2.1, sd * 31.0 + 5.0)), p_cover);
}
vec2 sitePos(float k) {
  float sd = siteSeed();
  float ix = mod(k, 4.0);
  float iy = floor(k / 4.0);
  vec2 id = vec2(ix + 1.0, iy + 1.0) + vec2(sd * 7.3, sd * 3.1);
  float hx = hash21(id * 1.31 + 4.7);
  float hy = hash21(id * 2.17 + 9.3);
  float x = (ix + 0.5 + (hx - 0.5) * 0.68) / 4.0;
  float y = (iy + 0.5 + (hy - 0.5) * 0.7) / 2.0;
  return vec2(x * 1.5 - 0.75, y * 1.1 - 0.55);
}
float sitePhase(float k, float w) {
  float sd = siteSeed();
  return hash21(vec2(k * 2.91 + w * 7.3 + 1.7, sd * 43.0 + 8.0));
}
float waveAge(float k, float w) { return fract(U + sitePhase(k, w)); }
float waveAmp(float w) { return w < 0.5 ? 1.0 : 0.62; }
float waveReach(float w) { return w < 0.5 ? p_reach : p_reach * 0.78; }
float waveEnv(float a) { return smoothstep(0.0, 0.05, a) * (1.0 - smoothstep(0.55, 1.0, a)); }
`;

/** The puddle outline shared by both layers so rings sit exactly on the wet patch. */
const PUDDLE = `
float puddleEdge(vec2 p) {
  float sd = siteSeed();
  float wob = vnoise(p * 2.3 + vec2(sd * 8.0, sd * 5.0)) - 0.5;
  return length(p * vec2(1.0, 1.02)) - (0.88 + 0.07 * wob);
}
`;

const WAVES = `
// One ring: xy displacement of the surface, z crest highlight (0..1).
vec3 rippleWave(vec2 uv, float k, float w) {
  vec2 c = sitePos(k);
  float a = waveAge(k, w);
  vec2 d = uv - c;
  float r = length(d);
  float reach = waveReach(w);
  float radius = a * reach;
  float env = waveAmp(w) * waveEnv(a);
  float bw = reach * 0.12 + 0.014;
  float x = (r - radius) / bw;
  float wave = exp(-x * x * 0.75) * cos(x * 2.2);
  vec2 disp = (d / max(r, 1e-4)) * wave * env * 1.6;
  float crest = exp(-x * x * 1.5) * env * 1.6;
  float x2 = (r - radius * 0.56) / (bw * 0.72);
  float crest2 = exp(-x2 * x2 * 1.5) * env * 0.5;
  return vec3(disp, crest + crest2);
}
vec3 rippleField(vec2 uv) {
  vec3 f = vec3(0.0);
  for (int k = 0; k < 8; k++) {
    float kf = float(k);
    if (siteOn(kf) > 0.5) {
      f += rippleWave(uv, kf, 0.0);
      f += rippleWave(uv, kf, 1.0);
    }
  }
  return f;
}
`;

export const patchworkRipples = defineShape({
  name: 'rain-patchwork',
  about: 'A patchwork of reflected colour patches on a wet floor, bent by passing rain ripples.',
  params: { seed: 0.5, cover: 0.85, reach: 0.34, warp: 0.085, cell: 4.5, shimmer: 0.05 },
  glsl: `${SITES}${PUDDLE}${WAVES}
vec4 shape(vec2 uv) {
  float sd = siteSeed();
  float edgeD = puddleEdge(uv);
  float clip = fill(edgeD * 2.5);
  if (clip <= 0.001) return vec4(c0, 0.0);
  vec3 rf = rippleField(uv);
  float sh = fract(p_seed * 11.0 + 0.43);
  float ang0 = U * 6.2831853;
  vec2 sway = vec2(sin(uv.y * 3.6 + sh * 6.283 + ang0), cos(uv.x * 3.2 - sh * 4.7 + ang0));
  vec2 disp = rf.xy * p_warp + sway * p_shimmer;
  float dl = length(disp);
  disp = disp / max(1.0, dl / 0.42);
  vec2 g = (uv + disp) * p_cell * 0.5;
  float row = floor(g.y);
  g.x += 0.5 * mod(row, 2.0) + 0.36 * (hash21(vec2(row + 1.0, sd * 17.0 + 2.0)) - 0.5);
  float colI = floor(g.x);
  g.y += 0.3 * (hash21(vec2(colI + 1.0, sd * 23.0 + 4.0)) - 0.5);
  vec2 id = vec2(colI, floor(g.y));
  vec2 f = fract(g);
  float h = hash21(id + vec2(1.0, sd * 13.0));
  float h2 = hash21(id * 1.37 + vec2(5.0, sd * 19.0));
  vec3 pc = c0;
  if (h < 0.34) pc = c0;
  else if (h < 0.62) pc = c1;
  else if (h < 0.88) pc = c2;
  else pc = mix(c0, c1, 0.5);
  float pa = h * 6.283 + 0.6;
  float grad = clamp(0.5 + 0.95 * dot(f - 0.5, vec2(cos(pa), sin(pa))), 0.0, 1.0);
  pc = mix(pc, mix(c0, c2, 0.5), 0.3 * grad);
  float bd = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
  float seamW = 0.0048 * p_cell * (0.8 + 0.55 * h2);
  float seam = 1.0 - smoothstep(seamW, seamW * 2.0, bd);
  vec3 seamCol = mix(c1, c2, 0.55) * 0.45;
  pc = mix(pc, seamCol, seam);
  float crest = clamp(rf.z * 1.35, 0.0, 1.0);
  pc = mix(pc, mix(c0, c2, 0.35), 0.8 * crest);
  float trough = clamp(-rf.z, 0.0, 1.0);
  pc = mix(pc, mix(c1, c2, 0.6) * 0.72, 0.35 * trough);
  float rim = smoothstep(-0.1, -0.01, edgeD);
  pc = mix(pc, seamCol, 0.5 * rim);
  vec3 col = inked(pc, edgeD * 2.5);
  return vec4(col, clip);
}`,
});

export const rippleCrests = defineShape({
  name: 'rain-ripple-crests',
  about: 'Expanding rain ripple rings with a smaller inner echo ring, drawn across a wet patch.',
  params: { seed: 0.5, cover: 0.85, reach: 0.34, width: 0.035 },
  glsl: `${SITES}${PUDDLE}
vec3 ringOne(vec2 uv, float k, float w) {
  vec2 c = sitePos(k);
  float a = waveAge(k, w);
  float r = length(uv - c);
  float radius = a * waveReach(w);
  float life = waveEnv(a);
  float alive = step(0.03, life);
  float wNow = p_width * (0.3 + 0.7 * life) * (0.5 + 0.5 * waveAmp(w));
  wNow = max(wNow, PIXEL * 0.9) * alive;
  float s = max(0.02, wNow * 0.9 + 0.02);
  float line = abs(r - radius) - wNow;
  float cover = fillw(line, s);
  float w2 = wNow * 0.66;
  float line2 = abs(r - radius * 0.56) - w2;
  cover = max(cover, fillw(line2, max(0.02, w2 * 0.9 + 0.02)) * 0.62);
  cover *= alive;
  float hot = clamp((1.0 - a) * 1.15 * (0.6 + 0.4 * waveAmp(w)), 0.0, 1.0);
  float haloA = halo(max(line, 0.0), max(0.02, wNow * 3.0 + 0.012)) * life * waveAmp(w);
  return vec3(cover, haloA, hot);
}
vec4 shape(vec2 uv) {
  float edgeD = puddleEdge(uv);
  float clip = fill(edgeD * 2.5);
  if (clip <= 0.001) return vec4(c0, 0.0);
  float cover = 0.0;
  float glowA = 0.0;
  float hot = 0.0;
  for (int k = 0; k < 8; k++) {
    float kf = float(k);
    if (siteOn(kf) > 0.5) {
      vec3 r0 = ringOne(uv, kf, 0.0);
      vec3 r1 = ringOne(uv, kf, 1.0);
      cover = max(cover, max(r0.x, r1.x));
      glowA = max(glowA, max(r0.y, r1.y));
      hot = max(hot, max(r0.x * r0.z, r1.x * r1.z));
    }
  }
  float a = cover * clip;
  if (EDGE > 0.2) a = max(a, glowA * clip * 0.42);
  vec3 col = mix(c1, c2, 0.4 * (1.0 - hot));
  col = mix(col, c0, clamp(hot * 0.88, 0.0, 1.0));
  return vec4(col, a);
}`,
});
