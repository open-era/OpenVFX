import { defineShape } from '../core/define.ts';

// A trotting wolf silhouette in profile, facing +x, with a warm sunlit back. `face` mirrors it, `turn` narrows it
// while it moves toward or away from the viewer, and `phase` swings the four legs in diagonal pairs.
export const wolfRun = defineShape({
  name: 'sunlit-wolf-run',
  about: 'A running wolf silhouette with a sunlit back.',
  params: { phase: 0, stride: 0.7, face: 1, turn: 1 },
  glsl: `float wSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float wEll(vec2 p, vec2 c, vec2 r, float ang) {
  vec2 d = p - c;
  float cs = cos(ang), sn = sin(ang);
  vec2 q = vec2(cs * d.x + sn * d.y, -sn * d.x + cs * d.y) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float wLeg(vec2 p, vec2 hip, float a, float b, float l1, float l2) {
  vec2 knee = hip + vec2(sin(a) * l1, -cos(a) * l1);
  vec2 paw = knee + vec2(sin(b) * l2, -cos(b) * l2);
  return min(wSeg(p, hip, knee) - 0.08, wSeg(p, knee, paw) - 0.056);
}
vec4 shape(vec2 uv) {
  float flip = p_face < 0.0 ? -1.0 : 1.0;
  vec2 p = vec2(uv.x * flip / max(p_turn, 0.35), uv.y);
  float ph = p_phase * 6.2831853;
  float sw = p_stride;
  float d = wEll(p, vec2(-0.08, 0.05), vec2(0.47, 0.235), -0.05);
  d = min(d, wEll(p, vec2(0.24, 0.08), vec2(0.25, 0.245), 0.0));
  d = min(d, wEll(p, vec2(-0.37, 0.07), vec2(0.25, 0.225), 0.0));
  d = min(d, wSeg(p, vec2(0.34, 0.16), vec2(0.52, 0.33)) - 0.135);
  d = min(d, wEll(p, vec2(0.65, 0.40), vec2(0.165, 0.105), 0.2));
  d = min(d, wSeg(p, vec2(0.73, 0.37), vec2(0.96, 0.29)) - 0.052);
  d = min(d, wSeg(p, vec2(0.60, 0.44), vec2(0.61, 0.67)) - 0.05);
  d = min(d, wSeg(p, vec2(0.69, 0.46), vec2(0.74, 0.66)) - 0.045);
  d = min(d, wSeg(p, vec2(-0.47, 0.15), vec2(-0.77, 0.25)) - 0.085);
  d = min(d, wSeg(p, vec2(-0.77, 0.25), vec2(-0.97, 0.12)) - 0.052);
  float a1 = sw * 0.62 * sin(ph);
  float b1 = a1 - sw * 0.55 * (0.5 + 0.5 * sin(ph + 1.1));
  d = min(d, wLeg(p, vec2(0.27, -0.03), a1, b1, 0.34, 0.35));
  float a2 = sw * 0.62 * sin(ph + 3.14159);
  float b2 = a2 - sw * 0.55 * (0.5 + 0.5 * sin(ph + 3.14159 + 1.1));
  d = min(d, wLeg(p, vec2(0.17, -0.03), a2, b2, 0.34, 0.35));
  float a3 = sw * 0.62 * sin(ph + 0.55);
  float b3 = a3 - sw * 0.6 * (0.5 + 0.5 * sin(ph + 0.55 + 1.1));
  d = min(d, wLeg(p, vec2(-0.31, -0.03), a3, b3, 0.35, 0.35));
  float a4 = sw * 0.62 * sin(ph + 3.7);
  float b4 = a4 - sw * 0.6 * (0.5 + 0.5 * sin(ph + 3.7 + 1.1));
  d = min(d, wLeg(p, vec2(-0.41, -0.03), a4, b4, 0.35, 0.35));
  float up = smoothstep(-0.22, 0.42, p.y);
  vec3 col = mix(c1, c0, up);
  float rim = smoothstep(0.16, 0.66, p.y + 0.18 * p.x);
  col = mix(col, c2, 0.62 * rim);
  return vec4(inked(col, d * 1.1), fill(d));
}`,
});

// One long cast shadow on the ground for each wolf of the pack, laid along the low sun's direction.
export const wolfShadows = defineShape({
  name: 'sunlit-wolf-shadows',
  about: 'Long wolf shadows thrown across the ground by a low sun.',
  params: { count: 4, ring: 0.6, phase: 0, stagger: 0, bw: 0.1, len: 0.3, dirx: -0.78, diry: -0.62, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float n = max(p_count, 1.0);
  vec2 dir = normalize(vec2(p_dirx, p_diry));
  vec2 side = vec2(-dir.y, dir.x);
  float d = 10.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < n) {
      float ang = p_phase + fi * (6.2831853 / n + p_stagger);
      vec2 foot = p_ring * vec2(cos(ang), sin(ang));
      float s = 0.88 + 0.12 * sin(fi * 2.3 + p_seed * 6.0);
      vec2 ctr = foot + dir * p_len * 0.9 * s;
      vec2 q = uv - ctr;
      vec2 r = vec2(dot(q, dir) / (p_len * s), dot(q, side) / (p_bw * s));
      d = min(d, (length(r) - 1.0) * p_bw * s);
    }
  }
  return vec4(c0, fill(d));
}`,
});

// A dark arched den mouth cut into a bank of earth, ringed with sunlit soil.
export const burrowMouth = defineShape({
  name: 'sunlit-wolf-burrow',
  about: 'A dark arched den mouth in a sunlit earth bank.',
  params: { sun: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, max(uv.y - 0.02, 0.0));
  float hd = max(length(q) - 0.4, -0.84 - uv.y);
  float ad = max(length(q) - 0.72, -0.86 - uv.y);
  float lit = smoothstep(-0.2, 0.72, uv.y) * (0.55 + 0.45 * p_sun);
  float bump = 0.5 + 0.5 * sin(uv.x * 9.0 + uv.y * 6.0 + SEED * 6.28);
  vec3 earth = mix(c1, c2, clamp(lit * (0.7 + 0.3 * bump), 0.0, 1.0));
  vec3 inside = mix(c0 * 0.28, c0 * 0.68, (1.0 - smoothstep(-0.84, 0.2, uv.y)));
  float rim = fill(ad) * (1.0 - fill(hd));
  vec3 col = mix(inside, earth, rim);
  float edge = stroke(hd, 0.028);
  col = mix(col, c1 * 0.55, edge * rim * 0.7);
  return vec4(inked(col, ad * 0.9), fill(ad));
}`,
});

// A dappled pool of low sunlight lying on the ground around the den.
export const sunPool = defineShape({
  name: 'sunlit-wolf-sunpool',
  about: 'A dappled patch of low sunlight on the ground.',
  params: { rad: 0.86, freq: 3.4, rays: 9, sun: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float n = fbm(uv * p_freq + vec2(U * 0.5, U * 0.2) + PLAY * 5.0);
  float edgeR = p_rad * (0.82 + 0.3 * n);
  float d = r - edgeR;
  float core = clamp(1.0 - r / max(p_rad, 0.01), 0.0, 1.0);
  float dap = smoothstep(0.3, 0.72, n);
  float ang = atan(uv.y, uv.x);
  float ray = pow(0.5 + 0.5 * sin(ang * p_rays + n * 2.2 + PLAY * 6.0), 4.0);
  float glow = clamp(core * (0.4 + 0.45 * dap) + ray * 0.12 * core, 0.0, 1.0) * p_sun;
  vec3 col = mix(c0, c2, clamp(glow * 0.95, 0.0, 1.0));
  col = mix(col, c1, 0.58 * (1.0 - dap) * (1.0 - 0.35 * core));
  float a = max(fill(d), EDGE * 0.5 * halo(max(d, 0.0), 0.2));
  return vec4(col, a);
}`,
});
