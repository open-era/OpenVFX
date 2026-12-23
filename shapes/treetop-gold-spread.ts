import { defineShape } from '../core/define.ts';

// A leafy broadleaf crown with a short trunk: the tree the golden light passes through.
export const goldenCrown = defineShape({
  name: 'treetop-gold-crown',
  about: 'A leafy broadleaf treetop with a short flared trunk, shaded in dappled clumps and cool shadows.',
  params: { phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q0 = uv * 1.15;
  vec2 seed = vec2(p_phase, 3.1 * p_phase);
  float spray = vnoise(q0 * 5.6 + seed);
  float grain = vnoise(q0 * 14.0 + seed * 1.7);
  vec2 q = q0 + (spray - 0.5) * 0.075 + (grain - 0.5) * 0.04;
  float clumpN = vnoise(q * 4.3 + seed * 0.8);
  float d = 2.0;
  float lit = 0.0;
  for (int i = 0; i < 8; i++) {
    float n = float(i);
    float h = hash21(vec2(n * 1.37 + 0.61, p_phase + 4.2));
    float ang = n * 0.897598 + 0.35 * sin(p_phase + n * 0.7);
    float rr = 0.46 + 0.06 * (h - 0.5);
    vec2 ctr = vec2(cos(ang) * rr, sin(ang) * rr * 0.82 + 0.12);
    float rad = 0.35 + 0.07 * h;
    if (i == 7) {
      ctr = vec2(0.05 * (h - 0.5), 0.14);
      rad = 0.50 + 0.05 * h;
    }
    vec2 l = q - ctr;
    float a = atan(l.y, l.x);
    float edge = length(l) - rad + 0.024 * sin(a * 17.0 + p_phase * 3.0) + 0.015 * sin(a * 9.0 - p_phase);
    if (edge < d) {
      d = edge;
      lit = 0.5 + 0.42 * l.y + 0.26 * (h - 0.5) - 0.22 * l.x + 0.34 * (grain - 0.5) + 0.22 * (spray - 0.5);
    }
  }
  float ty = clamp((-q0.y - 0.35) / 0.62, 0.0, 1.0);
  float tx = q0.x - 0.045 * sin(ty * 2.4 + p_phase);
  float tw = 0.045 + 0.06 * ty + 0.035 * smoothstep(0.72, 1.0, ty);
  float trunk = max(abs(tx) - tw, max(-ty, ty - 0.96) * 1.3);
  float barkMix = step(trunk, d);
  d = min(d, trunk);
  float lv = clamp(lit, 0.0, 1.0);
  vec3 base = mix(c1, c0, smoothstep(0.42, 1.02, lv));
  float clump = smoothstep(0.42, 0.72, clumpN);
  vec3 foliage = mix(base, c2, clump * 0.62);
  foliage *= 0.46 + 0.26 * lv;
  foliage = mix(foliage, c0, 0.20 * smoothstep(0.84, 1.0, lv));
  vec3 bark = mix(c1, c0, 0.32 + 0.35 * smoothstep(-0.05, 0.05, q0.x)) * 0.52;
  vec3 col = mix(foliage, bark, barkMix);
  return vec4(inked(col, d), fillw(d, 0.35));
}`,
});

// Golden light branching outward through the crown: bent boughs each carrying two side forks.
export const goldBranch = defineShape({
  name: 'treetop-gold-branch',
  about: 'Golden light branching outward from a bright heart, with bent boughs and two forks each.',
  params: { branches: 6, growth: 0, thick: 1, fade: 1, phase: 0 },
  thin: 'thick',
  glsl: `vec4 shape(vec2 uv) {
  float d = 2.0;
  float wid = 0.0;
  float reach = 0.0;
  float hot = 0.0;
  float R = 0.95;
  for (int i = 0; i < 7; i++) {
    float n = float(i);
    if (n < p_branches) {
      float h1 = hash21(vec2(n * 1.71 + 0.33, p_phase + 1.9));
      float h2 = hash21(vec2(n * 2.93 + 4.17, p_phase + 8.3));
      float h3 = hash21(vec2(n * 0.77 + 9.41, p_phase + 2.6));
      float ang = n / max(p_branches, 1.0) * 6.2831853 + p_phase * 1.1 + (h1 - 0.5) * 0.55;
      float len = R * (0.72 + 0.22 * h2) * (1.0 - 0.36 * max(-sin(ang), 0.0));
      vec2 bdir = vec2(cos(ang), sin(ang));
      vec2 bside = vec2(-bdir.y, bdir.x);
      vec2 tip = bdir * len;
      vec2 mid = bdir * len * 0.5 + bside * (h3 - 0.5) * 0.50 * len;
      for (int k = 0; k < 2; k++) {
        vec2 a0 = k == 0 ? vec2(0.0) : mid;
        vec2 a1 = k == 0 ? mid : tip;
        vec2 ba = a1 - a0;
        float t = clamp(dot(uv - a0, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
        vec2 cq = a0 + ba * t;
        float rad = length(cq) / R;
        float w = max((0.034 - 0.019 * rad) * p_thick * p_fade, 0.55 * PIXEL);
        float sd = length(uv - cq) - w;
        if (sd < d) { d = sd; wid = w; reach = rad; hot = 1.0; }
      }
      for (int j = 0; j < 2; j++) {
        float fj = float(j);
        float f = 0.40 + 0.28 * fj + 0.10 * (h1 - 0.5);
        float sideSign = mod(fj + floor(n * 0.5), 2.0) * 2.0 - 1.0;
        vec2 base = f < 0.5 ? mid * (f * 2.0) : mix(mid, tip, (f - 0.5) * 2.0);
        vec2 axis = f < 0.5 ? mid : tip - mid;
        float fa = atan(axis.y, axis.x) + sideSign * (0.62 + 0.30 * h2);
        float flen = len * (0.44 - 0.16 * fj) * (0.78 + 0.44 * h3);
        vec2 fend = base + vec2(cos(fa), sin(fa)) * flen;
        vec2 fba = fend - base;
        float ft = clamp(dot(uv - base, fba) / max(dot(fba, fba), 1e-5), 0.0, 1.0);
        vec2 fq = base + fba * ft;
        float frad = length(fq) / R;
        float fw = max((0.020 - 0.010 * frad) * p_thick * p_fade, 0.5 * PIXEL);
        float fsd = length(uv - fq) - fw;
        if (fsd < d) { d = fsd; wid = fw; reach = frad; hot = 0.6; }
      }
    }
  }
  float g = p_growth * 1.07;
  float vis = smoothstep(reach - 0.055, reach + 0.035, g);
  float front = exp(-pow(abs((g - reach - 0.03) / 0.09), 2.0));
  float softA = step(0.2, EDGE);
  float body = fillw(d, 0.28) * mix(step(0.3, vis), vis, softA);
  float core = 1.0 - smoothstep(-0.95 * wid, -0.30 * wid, d);
  float haloR = max(0.058 * p_thick * (0.45 + 0.55 * p_fade), 0.001);
  float halo1 = halo(max(d, 0.0), haloR) * EDGE;
  float halo2 = halo(max(d, 0.0), haloR * 2.0) * EDGE * 0.28;
  float a = body + softA * (halo1 * 0.42 + halo2) * vis * p_fade;
  vec3 deep = mix(c2, c0, 0.90);
  float softMix = clamp(0.04 + 0.14 * core + 0.80 * front * core + 0.25 * front, 0.0, 1.0);
  float flatMix = clamp(0.26 + 0.50 * core + 0.30 * front, 0.0, 1.0);
  vec3 lineCol = mix(c0, c1, mix(softMix, flatMix, 1.0 - softA));
  vec3 col = mix(deep, lineCol, clamp(body, 0.0, 1.0));
  a = clamp(a, 0.0, 1.0) * (1.0 - smoothstep(0.93, 1.0, max(abs(uv.x), abs(uv.y))));
  return vec4(col, a);
}`,
});

// Small golden leaf lights scattered in the crown, each igniting as the front reaches it.
export const leafLights = defineShape({
  name: 'treetop-gold-leaves',
  about: 'Pointed golden leaves scattered through a crown, igniting one by one outward from the heart.',
  params: { count: 18, offset: 0, growth: 0, width: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float d = 2.0;
  float hit = 0.0;
  float flash = 0.0;
  float coreAmt = 0.0;
  float g = p_growth * 1.12;
  float size = 0.30 + 0.70 * p_width;
  for (int i = 0; i < 8; i++) {
    float idx = p_offset + float(i);
    if (idx < p_count) {
      float h1 = hash21(vec2(idx * 1.31 + 0.7, p_phase + 2.3));
      float h2 = hash21(vec2(idx * 2.17 + 5.1, p_phase + 6.9));
      float h3 = hash21(vec2(idx * 0.91 + 8.3, p_phase + 11.7));
      float ang = h1 * 6.2831853;
      float rr = 0.14 + 0.64 * sqrt(h2);
      vec2 ctr = vec2(cos(ang) * rr * 1.02, sin(ang) * rr * 0.84 + 0.10);
      float arrive = length(ctr) / 0.86;
      float lit = smoothstep(arrive, arrive + 0.10, g);
      if (lit > 0.001) {
        float leafAng = ang + (h3 - 0.5) * 1.4;
        vec2 q = rot2(-leafAng) * (uv - ctr);
        float ll = (0.125 + 0.065 * h3) * size;
        float lw = ll * (0.36 + 0.12 * h1);
        vec2 lp = vec2(q.x / ll, q.y / lw);
        float taper = max(1.0 - lp.x * lp.x, 0.0);
        float leafD = max((abs(lp.y) - taper) * lw, (abs(lp.x) - 1.0) * ll);
        if (leafD < d) {
          d = leafD;
          hit = lit;
          flash = exp(-pow(abs((g - arrive - 0.05) / 0.13), 2.0));
          coreAmt = clamp(1.0 - length(vec2(lp.x * 0.75, lp.y * 0.85)), 0.0, 1.0);
        }
      }
    }
  }
  float softA = step(0.2, EDGE);
  float body = fillw(d, 0.20);
  float appear = mix(step(0.25, hit), hit, softA);
  float haloA = softA * EDGE * 0.80 * halo(max(d, 0.0), 0.082 * size);
  float dim = mix(step(0.12, p_width), p_width, softA);
  float a = (body + haloA) * appear * dim;
  float inward = smoothstep(0.002, 0.050, -d);
  vec3 col = mix(c2, c0, 0.35 + 0.65 * inward);
  col = mix(col, c1, clamp(0.16 * coreAmt + 0.78 * flash, 0.0, 1.0) * hit);
  a = clamp(a, 0.0, 1.0) * (1.0 - smoothstep(0.93, 1.0, max(abs(uv.x), abs(uv.y))));
  return vec4(col, a);
}`,
});

// The warm halo at the heart of the crown.
export const heartGlow = defineShape({
  name: 'treetop-gold-heart',
  about: 'A warm golden halo at the heart of a treetop, soft on dark scenes and a crisp glowing disc in flat themes.',
  params: { energy: 1, radius: 0.82 },
  thin: 'radius',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float softA = step(0.2, EDGE);
  float rad = max(p_radius * p_energy, 0.002);
  float flatRad = max(p_radius * p_energy * 0.78, 0.002);
  float nr = r / rad;
  float fall = clamp(1.0 - nr, 0.0, 1.0);
  float core = clamp(1.0 - nr / 0.55, 0.0, 1.0);
  vec3 rim = mix(c2, c0, 0.84);
  vec3 softCol = mix(rim, mix(c0, c1, clamp(core * core * core * 0.55, 0.0, 1.0)), smoothstep(0.0, 0.32, fall));
  vec3 flatCol = mix(c0, c1, (1.0 - smoothstep(0.0, 0.30, r / flatRad)) * 0.62);
  float flatA = fillw(r - flatRad, 0.55) * mix(step(0.03, p_energy), 1.0, softA);
  float glowA = pow(fall, 1.8) * (0.56 + 0.26 * core) * p_energy;
  vec3 col = mix(flatCol, softCol, softA);
  float a = clamp(mix(flatA, glowA, softA), 0.0, 1.0);
  return vec4(col, a);
}`,
});
