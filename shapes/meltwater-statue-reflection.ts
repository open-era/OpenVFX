import { defineShape } from '../core/index.ts';

// Shared ground layout (in units of the scene radius R): a shape quad at ground pos [cx, cy] * R with
// half-size [hx, hy] * R reads its fragment as g = uv * (hx, hy) + (cx, cy). g.y = 0 is the statue's
// waterline, +g.y runs away from the viewer and -g.y runs toward the viewer across the meltwater pool.
const sdfLib = `
float sdTaper(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(1e-5, dot(ba, ba)), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float sdOval(vec2 p, vec2 r) {
  return (length(p / r) - 1.0) * min(r.x, r.y);
}
// A robed statue on its plinth: hem, shoulders, neck, head, crown points, two arms, a staff and its finial.
float statueSdf(vec2 q) {
  float d = sdTaper(q, vec2(0.0, 0.56), vec2(0.0, 1.03), 0.245, 0.150);
  d = min(d, sdTaper(q, vec2(-0.155, 1.065), vec2(0.155, 1.065), 0.108, 0.108));
  d = min(d, sdTaper(q, vec2(0.0, 1.12), vec2(0.0, 1.22), 0.062, 0.052));
  d = min(d, sdOval(q - vec2(0.0, 1.335), vec2(0.105, 0.125)));
  d = min(d, sdTaper(q, vec2(0.0, 1.43), vec2(0.012, 1.58), 0.055, 0.012));
  d = min(d, sdTaper(q, vec2(-0.075, 1.41), vec2(-0.175, 1.52), 0.034, 0.008));
  d = min(d, sdTaper(q, vec2(0.075, 1.41), vec2(0.155, 1.50), 0.034, 0.008));
  d = min(d, sdTaper(q, vec2(-0.205, 1.05), vec2(-0.24, 0.66), 0.072, 0.046));
  d = min(d, sdTaper(q, vec2(0.205, 1.06), vec2(0.40, 0.88), 0.074, 0.048));
  d = min(d, sdOval(q - vec2(0.415, 0.865), vec2(0.062, 0.058)));
  d = min(d, sdTaper(q, vec2(-0.36, 0.30), vec2(-0.325, 1.42), 0.028, 0.021));
  d = min(d, sdOval(q - vec2(-0.318, 1.47), vec2(0.064, 0.060)));
  return d;
}
float statueIce(vec2 q) {
  float d = sdTaper(q, vec2(0.385, 0.82), vec2(0.385, 0.67), 0.026, 0.005);
  return min(d, sdTaper(q, vec2(0.44, 0.82), vec2(0.44, 0.72), 0.019, 0.004));
}
`;

const poolLib = `
// Meltwater shore in R units: an irregular oval pool around (0, -0.66) with a snow-sculpted lip.
float poolShore(vec2 g, float phase) {
  vec2 n = (g - vec2(0.0, -0.66)) / vec2(0.88, 0.86);
  float a = atan(n.y, n.x + 1e-4);
  float wob = 0.032 * sin(a * 3.0 + phase * 3.1) + 0.022 * sin(a * 5.0 - phase * 2.3 + 1.2)
    + 0.014 * sin(a * 7.0 + phase * 1.7) + 0.040 * (vnoise(g * vec2(3.1, 4.3) + phase * 2.0) - 0.5);
  return (length(n) - (0.985 + wob)) * 0.68;
}
`;

const flowLib = `
// Travelling wave phase shared by the water, the reflection and the ripple crests.
float meltPhase(vec2 g, float waves, float motion, float phase) {
  float t = 6.2831853 * U * 2.0;
  float spatial = g.y * waves * 3.3 + 0.62 * sin(g.x * 3.4 + phase) + 0.34 * sin(g.x * 6.1 - g.y * 2.2 + phase * 1.9);
  float sway = sin(t + g.x * 1.7 + phase) + 0.55 * sin(2.0 * t - g.y * 2.9 + phase * 0.6);
  return spatial + motion * 1.9 * sway;
}
`;

export const meltPool = defineShape({
  name: 'meltwater-pool',
  about: 'A shallow cold meltwater pool with wave bands, ice slush around the shore and a bright wet lip.',
  params: { hx: 0.98, hy: 0.95, cx: 0, cy: -0.66, waves: 5, motion: 1, phase: 0 },
  glsl: `${poolLib}${flowLib}
vec4 shape(vec2 uv) {
  vec2 g = uv * vec2(p_hx, p_hy) + vec2(p_cx, p_cy);
  float shore = poolShore(g, p_phase);
  float a = meltPhase(g, p_waves, p_motion, p_phase);
  float bands = 0.5 + 0.5 * sin(a);
  float fine = 0.5 + 0.5 * sin(a * 2.1 + g.x * 2.6 - p_phase);
  float depth = 1.0 - smoothstep(-0.60, 0.0, shore);
  vec3 water = mix(c1, c0, 0.82 + 0.14 * depth);
  water *= 0.90 + 0.10 * bands * (0.40 + 0.60 * depth) + 0.04 * fine;
  float crest = smoothstep(0.88, 0.99, bands) * (0.35 + 0.65 * depth);
  water = mix(water, c2, 0.30 * crest);
  float glint = smoothstep(0.88, 0.995, 0.5 + 0.5 * sin(a * 1.7 + g.x * 3.1 + p_phase)) * smoothstep(0.62, 0.94, bands);
  water = mix(water, c2, 0.40 * glint);
  float slushN = vnoise(vec2(g.x * 1.6 + p_phase * 2.0, g.y * 2.6 - p_phase * 1.4));
  float slush = smoothstep(0.60, 0.67, slushN) * smoothstep(-0.30, -0.10, shore);
  water = mix(water, mix(c1, c2, 0.78), 0.82 * slush);
  float lip = smoothstep(-0.085, -0.02, shore);
  water = mix(water, mix(c1, c2, 0.45), 0.50 * lip);
  return vec4(inked(water, shore), fillw(shore, 0.14));
}`,
});

export const statueMirror = defineShape({
  name: 'meltwater-statue-mirror',
  about: 'The inverted reflection of a robed statue bent and broken into moving bands by meltwater ripples.',
  params: { hx: 0.98, hy: 0.95, cx: 0, cy: -0.66, depth: 0.78, waves: 5, chop: 0.07, slice: 0.5, motion: 1, phase: 0 },
  glsl: `${sdfLib}${poolLib}${flowLib}
vec4 shape(vec2 uv) {
  vec2 g = uv * vec2(p_hx, p_hy) + vec2(p_cx, p_cy);
  float shore = poolShore(g, p_phase);
  float a = meltPhase(g, p_waves, p_motion, p_phase);
  float w = max(0.0, -g.y);
  float slip = sin(a) + 0.42 * sin(2.0 * a + g.x * 2.4 + p_phase * 1.3);
  vec2 s = vec2(g.x + p_chop * (0.25 + 0.75 * smoothstep(0.0, 0.95, w)) * slip,
                (w + p_chop * 0.16 * cos(a) * smoothstep(0.0, 0.5, w)) / p_depth);
  float d = statueSdf(s);
  float inside = fillw(d, 0.12);
  float waveS = sin(a + 0.7 * g.x + p_phase * 0.8);
  float gap = 1.0 + waveS;
  float wGap = 0.9 * pow(abs(p_slice), 4.0);
  float keep = smoothstep(wGap - 0.012, wGap + 0.012, gap);
  float inPool = 1.0 - smoothstep(-0.025, 0.035, shore);
  float waterSide = 1.0 - smoothstep(-0.005, 0.025, g.y);
  float cover = inside * keep * inPool * waterSide;
  if (cover < 0.002) return vec4(0.0);
  float key = clamp(0.54 - 0.85 * s.x + 0.16 * (s.y - 0.9), 0.0, 1.0);
  float folds = 0.5 + 0.5 * sin(s.x * 40.0 + 2.4 * sin(s.y * 7.0 + p_phase));
  float skirt = (1.0 - smoothstep(0.84, 1.04, s.y)) * smoothstep(0.26, 0.36, s.y);
  vec3 stone = mix(c1, c0, (0.78 + 0.22 * key) * (0.90 + 0.10 * folds * skirt));
  float deep = smoothstep(0.0, 1.15, w);
  stone *= 0.95 - 0.12 * deep;
  float waveN = 0.5 + 0.5 * waveS;
  stone *= 0.92 + 0.12 * waveN;
  stone = mix(stone, c2, 0.50 * smoothstep(0.92, 0.998, waveN));
  return vec4(inked(stone, d), cover);
}`,
});

export const meltRipple = defineShape({
  name: 'meltwater-ripples',
  about: 'Broken concentric ripple crests spreading across the meltwater from the statue foot.',
  params: { hx: 0.98, hy: 0.95, cx: 0, cy: -0.66, rings: 3, reach: 0.82, width: 0.019, arcs: 5, wobble: 0.02, phase: 0, motion: 1, waves: 5 },
  glsl: `${poolLib}${flowLib}
float ringWave(vec2 g, float prog, float a0, float phase) {
  vec2 q = g - vec2(0.0, -0.16);
  float r = length(q);
  float a = atan(q.y, q.x + 1e-4);
  float e = pow(clamp(prog, 0.0, 1.0), 0.72);
  float rr = mix(0.17, p_reach, e) + p_wobble * (1.0 + 1.3 * prog) * (sin(a * 5.0 + phase + 2.2 * a0) + 0.55 * sin(a * 2.0 - a0));
  float w = p_width * (0.42 + 0.58 * (1.0 - prog)) * sin(3.141593 * max(prog, 0.001));
  float arc = sin(a * p_arcs + phase + 1.6 * a0 + 1.5 * sin(a * 2.0 - a0));
  float broken = smoothstep(-0.38, 0.12, arc);
  float fadeW = smoothstep(0.0, 0.16, sin(3.141593 * max(prog, 0.001)));
  return stroke(r - rr, max(w, 1e-4)) * broken * fadeW;
}
vec4 shape(vec2 uv) {
  vec2 g = uv * vec2(p_hx, p_hy) + vec2(p_cx, p_cy);
  float shore = poolShore(g, p_phase);
  float a = meltPhase(g, p_waves, p_motion, p_phase);
  float inPool = 1.0 - smoothstep(-0.025, 0.03, shore);
  float n = max(1.0, floor(p_rings + 0.5));
  float cov = 0.0;
  vec3 col = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    if (float(i) < n) {
      float prog = fract(U + float(i) / n);
      float ra = ringWave(g, prog, a + float(i) * 1.3, p_phase);
      float crest = 0.5 + 0.5 * sin(a + float(i) * 1.7 + p_phase);
      vec3 rc = mix(c0, c1, 0.35 + 0.65 * crest);
      rc = mix(rc, c2, 0.45 * (1.0 - prog));
      col += rc * ra;
      cov = max(cov, ra);
    }
  }
  float collar = stroke(length(g - vec2(0.0, -0.13)) - 0.195, p_width * 0.9);
  col += c2 * collar * 0.7;
  cov = max(cov, collar * 0.7);
  if (cov < 0.002) return vec4(0.0);
  return vec4(col / max(cov, 1e-4), cov * inPool);
}`,
});

export const statueFigure = defineShape({
  name: 'meltwater-statue',
  about: 'A robed stone statue holding a staff with one arm out, icicles hanging from its hand.',
  params: { hx: 0.62, hy: 0.86, cx: 0, cy: 0.84, seed: 0 },
  glsl: `${sdfLib}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_hx, p_hy) + vec2(p_cx, p_cy);
  float d = statueSdf(q);
  float ice = statueIce(q);
  float folds = 0.5 + 0.5 * sin(q.x * 40.0 + 2.4 * sin(q.y * 7.0 + p_seed));
  float skirt = (1.0 - smoothstep(0.84, 1.04, q.y)) * smoothstep(0.26, 0.36, q.y);
  float key = clamp(0.52 - 0.95 * q.x + 0.22 * (q.y - 0.90), 0.0, 1.0);
  vec3 stone = mix(c1, c0, key * (0.84 + 0.16 * folds * skirt));
  stone = mix(stone, c1, 0.40 * skirt * (1.0 - folds));
  float rim = smoothstep(-0.012, 0.050, statueSdf(q + vec2(-0.030, 0.034)));
  stone = mix(stone, c2, 0.62 * rim);
  stone = mix(stone, c2, 0.32 * smoothstep(1.26, 1.46, q.y));
  stone = mix(stone, c2, 0.85 * fillw(ice, 0.06));
  float cover = max(fillw(d, 0.10), fillw(ice, 0.06));
  return vec4(inked(stone, min(d, ice)), cover);
}`,
});

export const meltRock = defineShape({
  name: 'meltwater-plinth-rock',
  about: 'Wet faceted stones at the foot of the statue with frost on their upper faces.',
  params: { hx: 0.46, hy: 0.22, cx: 0, cy: 0.16, seed: 0 },
  glsl: `${sdfLib}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_hx, p_hy) + vec2(p_cx, p_cy);
  float n = 0.032 * (vnoise(q * 9.0 + p_seed) - 0.5);
  float d = sdOval(q - vec2(-0.15, 0.15), vec2(0.17, 0.135) - n);
  d = min(d, sdOval(q - vec2(0.13, 0.16), vec2(0.16, 0.125) - n));
  d = min(d, sdOval(q - vec2(0.0, 0.21), vec2(0.15, 0.115) - n));
  if (d > 0.05) return vec4(0.0);
  float key = clamp(0.60 - 0.85 * q.x + 0.5 * (q.y - 0.12), 0.0, 1.0);
  float grain = vnoise(q * 22.0 + p_seed * 3.0);
  vec3 stone = mix(c0, c1, key * (0.82 + 0.18 * grain));
  float frost = smoothstep(0.72, 0.92, vnoise(q * 14.0 + p_seed * 2.0)) * smoothstep(0.12, 0.26, q.y);
  stone = mix(stone, c2, 0.35 * frost);
  return vec4(inked(stone, d), fillw(d, 0.12));
}`,
});

export const meltFloe = defineShape({
  name: 'meltwater-floe',
  about: 'Rounded ice floes drifting on the meltwater around the statue.',
  params: { hx: 0.78, hy: 0.78, cx: 0, cy: -0.58, count: 4, turn: 0, seed: 0 },
  glsl: `${sdfLib}
vec4 shape(vec2 uv) {
  vec2 g = uv * vec2(p_hx, p_hy) + vec2(p_cx, p_cy);
  float n = max(1.0, floor(p_count + 0.5));
  float d = 1.0;
  float id = 0.0;
  for (int i = 0; i < 6; i++) {
    if (float(i) < n) {
      float th = p_turn + 6.2831853 * (float(i) + 0.17 * sin(p_seed + float(i) * 2.1)) / n;
      float rr = 0.60 + 0.05 * sin(p_seed * 3.0 + float(i) * 1.7);
      vec2 ctr = vec2(0.0, -0.58) + rr * vec2(cos(th), sin(th));
      vec2 rel = g - ctr;
      float sz = 0.055 + 0.035 * vnoise(vec2(p_seed * 7.0, float(i) * 2.3));
      float ang = th + 0.9 * sin(p_seed + float(i));
      float cs = cos(ang), sn = sin(ang);
      vec2 loc = vec2(rel.x * cs + rel.y * sn, -rel.x * sn + rel.y * cs) / vec2(sz * 1.35, sz);
      float e = (length(loc) - 1.0 + 0.16 * sin(atan(loc.y, loc.x + 1e-4) * 3.0 + p_seed + float(i))) * sz;
      if (e < d) { d = e; id = float(i); }
    }
  }
  if (d > 0.06) return vec4(0.0);
  float key = clamp(0.60 - 0.8 * g.x + 0.22 * (g.y + 0.58), 0.0, 1.0);
  vec3 ice = mix(c0, c1, 0.35 + 0.65 * key);
  ice = mix(ice, c2, 0.30 * smoothstep(0.55, 0.95, vnoise(g * 16.0 + p_seed * 5.0 + id)));
  return vec4(inked(ice, d), fillw(d, 0.08));
}`,
});
