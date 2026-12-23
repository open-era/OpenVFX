import { defineShape } from '../core/define.ts';

/** A lobed mat of porous marine sponge spreading outward over the ground, with open pits and raised rims. */
export const spongeMat = defineShape({
  name: 'sponge-bloom',
  about: 'A lobed, creeping mat of porous sponge with open pits and raised lips, spreading out from its centre until it crumbles away.',
  params: { reach: 0.72, grow: 1.7, lobes: 0.55, pore: 1, patches: 5, fade: 2.58, dur: 3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float seed = PLAY * 29.3;
  float outT = clamp((T - p_fade) / max(0.05, p_dur - p_fade), 0.0, 1.0);
  if (outT >= 1.0) return vec4(0.0);
  float grow = clamp(T / max(0.05, p_grow), 0.0, 1.0);
  float ge = 1.0 - pow(1.0 - grow, 2.5);
  float r = length(p);
  vec2 dir = p / max(r, 0.0001);
  float lobeA = (vnoise(dir * 2.2 + vec2(seed, 3.7)) - 0.5) * 2.0;
  float lobeB = (vnoise(dir * 4.9 + vec2(7.3, seed * 1.7)) - 0.5) * 2.0;
  float lobe = clamp(1.0 + p_lobes * (0.24 * lobeA + 0.12 * lobeB), 0.68, 1.22);
  float front = p_reach * (0.10 + 0.90 * ge) * lobe;
  float d = r - front;
  for (int i = 0; i < 7; i++) {
    if (float(i) < p_patches) {
      float fi = float(i);
      float ha = hash21(vec2(fi * 1.7 + 3.1, seed));
      float hr = hash21(vec2(fi * 2.3 + 7.4, seed + 4.2));
      float hs = hash21(vec2(fi * 3.9 + 1.6, seed + 8.7));
      float a = ha * 6.2831853 + seed * 1.3;
      vec2 c = vec2(cos(a), sin(a)) * (0.34 + 0.36 * hr) * p_reach;
      float st = 0.20 + 0.40 * hr;
      float sg = clamp((grow - st) / 0.40, 0.0, 1.0);
      sg = 1.0 - pow(abs(1.0 - sg), 2.0);
      float sr = (0.10 + 0.11 * hs) * p_reach * sg;
      d = min(d, length(p - c) - sr * (1.0 + 0.25 * p_lobes * (vnoise(dir * 3.0 + fi) - 0.5)));
    }
  }
  d += 0.022 * p_lobes * (vnoise(p * 7.0 + seed) - 0.5) + 0.010 * (vnoise(p * 17.0 + seed * 2.0) - 0.5);
  d += outT * (0.25 + 0.30 * vnoise(p * 4.4 + seed * 3.0)) + outT * outT * 0.35;
  vec2 wp = rot2(0.35 + seed) * (p + 0.085 * vec2(vnoise(p * 3.2 + seed), vnoise(p * 3.2 + seed + 11.0)));
  float ps = 4.4 / max(0.35, p_pore);
  vec2 gp = wp * ps + vec2(seed * 2.7, seed * 1.9);
  vec2 ci = floor(gp);
  vec2 cf = fract(gp);
  vec2 jit = vec2(hash21(ci + vec2(1.3, 7.7)), hash21(ci + vec2(9.1, 3.3)));
  vec2 ctr = 0.5 + (jit - 0.5) * 0.36;
  float ch = hash21(ci + vec2(4.6, 8.2));
  float ch2 = hash21(ci + vec2(12.1, 2.4));
  float rmax = mix(0.15, 0.34, ch2) * step(0.18, ch);
  float behind = clamp(-d / 0.16, 0.0, 1.0);
  float open = smoothstep(0.10, 0.62, grow * (0.6 + 0.4 * behind) + 0.22 * behind);
  float pr = rmax * open * (0.40 + 0.60 * behind);
  float tr = length(cf - ctr) / max(pr, 0.001);
  float hole = 1.0 - smoothstep(0.60, 1.0, tr);
  float lip = smoothstep(0.82, 0.98, tr) * (1.0 - smoothstep(1.0, 1.7, tr));
  float cut = step(0.55, hole) * step(0.72, ch) * step(0.45, behind);
  float lace = step(0.62, fbm(p * 4.3 + seed * 2.1)) * step(0.35, grow) * step(0.2, behind) * step(outT, 0.2);
  cut = max(cut, lace);
  vec2 gp2 = wp * ps * 2.35 + vec2(seed * 5.1, seed * 7.3);
  vec2 ci2 = floor(gp2);
  vec2 cf2 = fract(gp2);
  vec2 jit2 = vec2(hash21(ci2 + vec2(2.7, 5.1)), hash21(ci2 + vec2(6.3, 11.7)));
  vec2 ctr2 = 0.5 + (jit2 - 0.5) * 0.44;
  float chm = hash21(ci2 + vec2(1.9, 4.4));
  float activeM = step(0.42, hash21(ci2 + vec2(7.4, 3.8)));
  float mh = (1.0 - smoothstep(0.55, 1.0, length(cf2 - ctr2) / max(mix(0.10, 0.24, chm) * (0.45 + 0.55 * open) * p_pore, 0.001))) * activeM;
  float mott = fbm(wp * 5.6 + seed);
  float bump = vnoise(wp * 12.0 + seed * 4.0) - 0.5;
  vec3 body = mix(c0, c1, clamp(0.18 + 0.5 * (0.5 - mott) - 0.6 * bump, 0.0, 0.6));
  float ridge = clamp(0.08 + 1.3 * bump + 0.7 * (mott - 0.5), 0.0, 1.0);
  vec3 col = mix(body, c2, 0.5 * ridge * ridge);
  col = mix(col, c1, 0.42 * mh);
  col = mix(col, c2, 0.85 * lip);
  vec3 pit = mix(c1 * 0.55, c0, 0.28 * smoothstep(0.15, 0.95, tr));
  col = mix(col, pit, hole * 0.92);
  float fresh = smoothstep(-0.090, -0.012, d);
  col = mix(col, c2, 0.62 * fresh * (1.0 - outT));
  return vec4(inked(col, d), fillw(d, 0.10) * (1.0 - cut));
}`,
});

/** A broken wooden hull lying on the sea floor: deck planks with a gash that opens the bilge and its ribs. */
export const wreckHull = defineShape({
  name: 'wreck-hull',
  about: 'A weathered ship hull seen from above, its deck planks narrowing to a pointed bow and torn open over a dark bilge with ribs.',
  params: { broken: 0.55, fade: 2.58, dur: 3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float seed = PLAY * 13.7;
  float outT = clamp((T - p_fade) / max(0.05, p_dur - p_fade), 0.0, 1.0);
  if (outT >= 1.0) return vec4(0.0);
  float x = p.x;
  float y = p.y;
  float wR = 0.44 * pow(max(0.0, 1.0 - pow(max(0.0, x) / 0.92, 1.55)), 0.8);
  float wL = 0.44 * sqrt(max(0.0, 1.0 - pow(max(0.0, -x) / 0.9, 2.3)));
  float w = x >= 0.0 ? wR : wL;
  float d = abs(y) - w;
  d += 0.018 * (vnoise(vec2(x * 10.0, y * 16.0) + seed) - 0.5) + 0.008 * (vnoise(vec2(x * 28.0, y * 30.0) + seed * 2.0) - 0.5);
  d += outT * (0.5 + 0.35 * vnoise(p * 5.0 + seed * 3.0)) + outT * outT * 0.35;
  if (d > 0.05) return vec4(0.0);
  float a = fillw(d, 0.10);
  if (a < 0.003) return vec4(0.0);
  float br = clamp(p_broken, 0.0, 1.0);
  vec2 g1 = vec2(x + 0.06, y - 0.03);
  float e1 = length(g1 * vec2(1.0 / (0.22 + 0.17 * br), 1.0 / (0.18 + 0.14 * br)));
  vec2 g2 = vec2(x + 0.56, y - 0.10);
  float e2 = length(g2 * vec2(1.0 / (0.10 + 0.07 * br), 1.0 / (0.09 + 0.06 * br)));
  float jag = 0.28 * (vnoise(vec2(x * 8.0, y * 9.0) + seed * 4.0) - 0.5) + 0.16 * (vnoise(vec2(x * 19.0, y * 21.0) + seed) - 0.5);
  float gash = min(e1, e2) - 1.0 + jag;
  float t = y / max(w, 0.03);
  float pb = (t + 1.0) * 3.5;
  float band = floor(pb);
  float bw = fract(pb);
  float seamY = min(bw, 1.0 - bw) * (2.0 / 7.0) * w;
  float bh = hash21(vec2(band + 3.0, seed + 1.0));
  float jx = fract((x + bh * 1.7 + 0.55) * 1.15);
  float jointX = min(jx, 1.0 - jx) / 1.15;
  float seamW = max(0.011, PIXEL * 0.85);
  float groove = max(1.0 - fillw(seamY - seamW, 0.2), 1.0 - fillw(jointX - seamW, 0.2));
  float grain = vnoise(vec2(x * 5.0 + bh * 4.0, y * 34.0) + seed * 2.0) - 0.5;
  float tone = hash21(vec2(band + 9.0, seed));
  vec3 wood = mix(c0, c1, clamp(0.04 + 0.24 * tone + 0.20 * grain, 0.0, 0.5));
  wood *= 0.82;
  wood *= 1.0 - 0.5 * groove;
  float rim = smoothstep(-0.075, -0.012, d);
  wood = mix(wood, mix(c1, c2, 0.35), 0.45 * rim);
  float ribPos = fract((x + 0.12) * 5.4 + 0.5);
  float ribX = min(ribPos, 1.0 - ribPos) / 5.4;
  float ribW = max(0.016, PIXEL * 1.1);
  float rib = fillw(ribX - ribW, 0.25);
  float keel = fillw(abs(y) - max(0.016, PIXEL * 1.1), 0.25);
  vec3 bilge = c0 * 0.30;
  vec3 ribCol = mix(c0, c1, 0.5) * 0.7;
  ribCol = mix(ribCol, c2, 0.18 * smoothstep(0.0, 0.03, ribX - 0.004));
  bilge = mix(bilge, ribCol, max(rib, keel * 0.7));
  float plank = fillw(-gash + max(0.02, PIXEL * 0.8), 0.2);
  float tear = 1.0 - smoothstep(0.0, 0.05, gash);
  vec3 col = mix(bilge, wood, plank);
  col = mix(col, c2, 0.22 * tear * (1.0 - plank));
  return vec4(inked(col, d), a);
}`,
});

/** A cluster of rounded porous sponge mounds: the planar fallback for the raised 3D colonies and tubes. */
export const spongeClump = defineShape({
  name: 'sponge-clumps',
  about: 'A cluster of swelling mounds with round pores, used where solid meshes cannot be drawn.',
  params: { grow: 1, out: 0, reach: 0.82, pore: 1, clusters: 5, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float seed = PLAY * 17.3 + p_seed;
  float outT = clamp(p_out, 0.0, 1.0);
  if (outT >= 1.0) return vec4(0.0);
  float g = clamp(p_grow, 0.0, 1.0);
  float d = 1e3;
  for (int i = 0; i < 7; i++) {
    if (float(i) < p_clusters) {
      float fi = float(i);
      float ha = hash21(vec2(fi * 2.1 + 1.3, seed));
      float hr = hash21(vec2(fi * 3.3 + 5.7, seed + 2.4));
      float hs = hash21(vec2(fi * 4.7 + 9.1, seed + 6.8));
      float a = ha * 6.2831853 + seed;
      vec2 c = vec2(cos(a), sin(a)) * (0.12 + 0.42 * hr) * p_reach;
      float st = 0.12 + 0.42 * hr;
      float sg = clamp((g - st) / 0.42, 0.0, 1.0);
      sg = 1.0 - pow(abs(1.0 - sg), 2.0);
      float rr = (0.20 + 0.18 * hs) * p_reach * sg;
      d = min(d, length(p - c) - rr * (1.0 + 0.14 * (vnoise(p * 8.0 + fi) - 0.5)));
    }
  }
  d += outT * (0.5 + 0.5 * vnoise(p * 5.5 + seed)) + 0.012 * (vnoise(p * 16.0 + seed) - 0.5);
  vec2 wp = p + 0.07 * vec2(vnoise(p * 4.1 + seed), vnoise(p * 4.1 + seed + 7.0));
  float ps = 6.0 / max(0.35, p_pore);
  vec2 gp = wp * ps + vec2(seed * 3.1, seed * 1.7);
  vec2 ci = floor(gp);
  vec2 cf = fract(gp);
  vec2 jit = vec2(hash21(ci + vec2(1.3, 7.7)), hash21(ci + vec2(9.1, 3.3)));
  vec2 ctr = 0.5 + (jit - 0.5) * 0.36;
  float ch = hash21(ci + vec2(4.6, 8.2));
  float ch2 = hash21(ci + vec2(12.1, 2.4));
  float tr = length(cf - ctr) / max(mix(0.13, 0.32, ch2) * step(0.18, ch) * g, 0.001);
  float hole = 1.0 - smoothstep(0.60, 1.0, tr);
  float lip = smoothstep(0.86, 1.0, tr) * (1.0 - smoothstep(1.08, 1.55, tr));
  float mott = fbm(wp * 7.0 + seed);
  float bump = vnoise(wp * 13.0 + seed * 2.0) - 0.5;
  vec3 body = mix(c0, c1, clamp(0.18 + 0.5 * (0.5 - mott) - 0.6 * bump, 0.0, 0.6));
  float ridge = clamp(0.08 + 1.3 * bump + 0.7 * (mott - 0.5), 0.0, 1.0);
  vec3 col = mix(body, c2, 0.5 * ridge * ridge);
  col = mix(col, c2, 0.8 * lip);
  col = mix(col, mix(c1 * 0.55, c0, 0.25 * smoothstep(0.1, 0.9, tr)), hole * 0.9);
  return vec4(inked(col, d), fillw(d, 0.10));
}`,
});

/** A pair of broken hull ribs leaning together in a pointed frame: planar fallback for the wreck's rib stations. */
export const hullFrame = defineShape({
  name: 'hull-frame',
  about: 'Two weathered hull ribs leaning together into a broken pointed frame.',
  params: { lean: 0.4 },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float w = mix(0.15, 0.11, clamp(p_lean, 0.0, 1.0));
  float d1 = segDist(uv, vec2(-0.76, -0.9), vec2(0.04, 0.86)) - w;
  float d2 = segDist(uv, vec2(0.76, -0.9), vec2(-0.04, 0.86)) - w;
  float d = min(d1, d2);
  float grain = vnoise(vec2(uv.x * 7.0 + uv.y * 4.0, uv.y * 16.0) + PLAY * 9.0) - 0.5;
  float shade = clamp(0.5 + 0.4 * uv.x + 0.6 * grain, 0.0, 1.0);
  vec3 col = mix(c0, c1, clamp(0.20 + 0.40 * shade, 0.0, 0.70));
  col = mix(col, c2, clamp(0.22 * grain + 0.18 * uv.x, 0.0, 0.40));
  return vec4(inked(col, d), fillw(d, 0.2));
}`,
});

/** A weathered timber beam lying along the ground: planar fallback for the wreck's broken mast. */
export const hullBeam = defineShape({
  name: 'hull-beam',
  about: 'A long weathered timber beam with a splintered end and visible grain.',
  params: { grain: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float w = 0.34 + 0.05 * (vnoise(vec2(q.x * 3.0, 1.7) + PLAY * 5.0) - 0.5);
  float endL = -0.9 + 0.07 * sin(q.y * 9.0 + PLAY * 8.0);
  float endR = 0.9 - 0.16 * max(0.0, q.y + 0.1) + 0.05 * sin(q.y * 12.0 + PLAY * 4.0);
  float dx = max(endL - q.x, q.x - endR);
  float d = max(abs(q.y) - w, dx) * 0.9;
  d += 0.02 * (vnoise(q * 14.0 + PLAY * 7.0) - 0.5);
  float lines = vnoise(vec2(q.x * 3.5 + PLAY * 3.0, q.y * 20.0)) - 0.5;
  float shade = clamp(0.5 - 0.5 * q.y / w + 0.5 * lines * p_grain, 0.0, 1.0);
  vec3 col = mix(c0, c1, clamp(0.20 + 0.45 * shade, 0.0, 0.70));
  col = mix(col, c2, clamp(0.22 * lines + 0.18 * shade, 0.0, 0.48));
  return vec4(inked(col, d), fillw(d, 0.2));
}`,
});
