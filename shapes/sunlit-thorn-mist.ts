import { defineShape } from '../core/define.ts';

// A crooked bramble branch with alternating sharp thorns, lit along its top edge
// and glinting at the thorn tips. The stem tapers to needle points at both ends so
// the quad never shows a cut edge.
export const thornBranch = defineShape({
  name: 'thorn-branch',
  about: 'A crooked bramble stem with alternating sharp thorns and bright sunlit tips.',
  params: { seed: 0, bend: 0, thorns: 6, width: 1, spike: 1, glint: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.14;
  float s = q.x;
  float ph = p_seed * 6.2831853;
  float y0 = p_bend * (0.36 * sin(2.2 * s + ph) + 0.22 * sin(4.9 * s + ph * 1.7)) + 0.10 * s;
  float slope = p_bend * (0.792 * cos(2.2 * s + ph) + 1.078 * cos(4.9 * s + ph * 1.7)) + 0.10;
  float ws = slope / max(ASPECT, 0.2);
  float dy = (q.y - y0) / sqrt(1.0 + ws * ws);
  float taper = pow(max(0.0, 1.0 - s * s), 0.78);
  float wStem = max(p_width * 0.16 * taper, 0.5 * PIXEL * step(0.02, taper));
  float dStem = abs(dy) - wStem;
  // Alternating thorns, one per cell along the branch.
  float n = max(1.0, floor(p_thorns + 0.5));
  float pos = (s + 1.0) * 0.5 * n + p_seed * 1.7 + 0.5;
  float cell = floor(pos);
  float s0 = ((cell - p_seed * 1.7) / n) * 2.0 - 1.0;
  float yb = p_bend * (0.36 * sin(2.2 * s0 + ph) + 0.22 * sin(4.9 * s0 + ph * 1.7)) + 0.10 * s0;
  float side = mod(cell, 2.0) * 2.0 - 1.0;
  float hsh = hash21(vec2(cell + 1.0, p_seed * 7.0 + 1.0));
  float L = (0.27 + 0.17 * hsh) * p_spike;
  float a = (s - s0) * 0.5 * n;
  float hh = side * (q.y - yb);
  float u = clamp(hh / max(L, 0.01), 0.0, 1.0);
  float curl = 0.26 * (hsh - 0.35) * u * u;
  float dThorn = max(abs(a - curl) - 0.17 * (1.0 - u), hh - L);
  float on = step(0.0, cell) * step(cell, n - 0.5) * step(abs(s), 0.88);
  dThorn = mix(1.0, dThorn, on);
  dThorn = max(dThorn, max(abs(q.y) - 0.95, abs(q.x) - 0.99));
  float rim = max(max(abs(q.y) - 0.96, abs(q.x) - 0.99), 0.0);
  float d = min(max(dStem, rim), dThorn);
  // Shading: lit top edge, shaded underside, bright core glint toward each thorn tip.
  float lit = smoothstep(-0.085, 0.10, dy + 0.045 * sin(s * 9.0 + ph));
  if (EDGE < 0.2) lit = step(0.46, lit);
  vec3 stemCol = mix(c1, c0, lit);
  vec3 thornCol = mix(mix(c1, c0, smoothstep(0.0, 0.22, u)), c2, smoothstep(0.4, 1.0, u) * p_glint);
  if (EDGE < 0.2) thornCol = mix(c0, c2, step(0.62, u) * step(0.3, p_glint));
  vec3 col = mix(stemCol, thornCol, step(dThorn, dStem));
  return vec4(inked(col, 2.3 * d), fillw(d, 0.08));
}`,
});

// A drifting bank of sunlit mist, lit along its rolling crest. Its noise travels
// along a closed circle so a whole number of passes per loop closes without a seam.
export const sunMistBank = defineShape({
  name: 'sun-mist-bank',
  about: 'A broad drifting bank of mist with a sunlit crest, shaded base and ragged veil.',
  params: { phase: 0, turns: 1, curl: 1, coverage: 1, depth: 1, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = 6.2831853 * (p_phase - U * p_turns);
  float a = 4.4 * uv.x + t;
  vec2 track = vec2(cos(a), sin(a));
  float sd = p_seed * 19.0;
  vec2 np = 1.5 * track + vec2(sd, uv.y * 2.2);
  float roll = vnoise(np);
  float grain = fbm(np * 2.05 + vec2(roll * 1.4, uv.y * 2.0));
  float sway = p_curl * (0.11 * sin(a) + 0.045 * cos(2.0 * a + sd));
  float bend = (roll - 0.5) * 0.30 + (grain - 0.5) * 0.12;
  float ridge = uv.y - sway + bend;
  float gaps = 0.5 + 0.5 * sin(1.35 * uv.x + a * 1.3 + roll * 3.2);
  float span = max(0.0, 1.0 - uv.x * uv.x * 0.98);
  float lumps = 0.17 + 0.42 * roll * (0.6 + 0.4 * gaps);
  float w = p_depth * span * lumps * p_coverage;
  w = max(w, 0.55 * PIXEL);
  float rp = clamp(ridge / max(w, 0.001), -1.0, 1.0);
  float lit = smoothstep(-0.6, 0.85, rp);
  float crown = smoothstep(0.35, 0.8, grain) * smoothstep(-0.15, 0.75, rp);
  if (EDGE < 0.2) {
    lit = step(0.42, lit) * 0.65 + 0.35 * step(0.15, rp);
    crown = step(0.52, crown);
  }
  vec3 col = mix(c0, c1, smoothstep(-0.72, 0.35, rp));
  col = mix(col, c2, clamp(lit * 0.72 + crown * 0.36, 0.0, 1.0));
  float ends = 1.0 - smoothstep(0.88, 0.99, abs(uv.x));
  float vfade = 1.0 - smoothstep(0.84, 0.98, abs(uv.y));
  float alpha;
  if (EDGE > 0.2) {
    float nr = abs(ridge) / max(w, 0.001);
    float body = 1.0 - smoothstep(0.30, 0.95 + 0.2 * (grain - 0.5), nr);
    float veil = 1.0 - smoothstep(0.75, 1.55, nr + (grain - 0.5) * 0.75);
    alpha = max(body, veil * 0.55) * (0.6 + 0.4 * grain) * ends * vfade;
  } else {
    float dc = max(max(abs(ridge) - w + (grain - 0.5) * 0.11, abs(uv.y) - 0.95), abs(uv.x) - 0.96);
    alpha = fillw(dc, 0.42);
    if (EDGE < 0.2) return vec4(inked(col, 2.0 * dc), clamp(alpha, 0.0, 1.0));
  }
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`,
});

// A fan of warm sun shafts slanting down through the branches, broken into
// softer wedges that sway slowly with the air.
export const sunShafts = defineShape({
  name: 'sun-shafts',
  about: 'A slanting fan of warm sunbeams with soft breaks and a slow shimmer.',
  params: { count: 4, lean: 0.46, spread: 0.55, phase: 0, width: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float h = clamp((1.0 - uv.y) * 0.5, 0.0, 1.0);
  float sway = sin(6.2831853 * p_phase);
  float x = uv.x + 0.60 - 1.95 * p_lean * h + 0.03 * sway;
  float fan = 0.22 + 0.78 * h;
  float a = 0.0;
  float n = max(p_count, 1.0);
  for (int i = 0; i < 8; ++i) {
    float enabled = 1.0 - step(p_count, float(i));
    float f = float(i) / max(n - 1.0, 1.0);
    float s = hash21(vec2(float(i) + 3.0, PLAY + 1.0));
    float axis = (2.0 * f - 1.0) * p_spread * fan;
    float radius = (0.05 + 0.045 * s) * (0.7 + 0.5 * fan) * p_width;
    float endAt = 0.66 + 0.16 * s;
    float gap = abs(x - axis);
    if (EDGE > 0.2) {
      float alive = smoothstep(0.02, 0.2, h) * (1.0 - smoothstep(endAt - 0.28, endAt + 0.04, h));
      float shimmer = 0.72 + 0.28 * sin(7.0 * h + 6.2831853 * p_phase + s * 5.0);
      float shaft = halo(gap, radius * 2.4) * alive * shimmer * (0.55 + 0.45 * s);
      a += enabled * shaft * 0.62;
    } else {
      float tip = smoothstep(0.06, 0.26, h) * (1.0 - smoothstep(endAt - 0.32, endAt, h));
      float w = max(radius * 0.8 * tip, 0.9 * PIXEL * step(0.06, tip));
      float cut = max(max(gap - w, abs(uv.x) - 0.95), abs(uv.y) - 0.95);
      a = max(a, enabled * fillw(cut, 0.28) * step(0.06, tip));
    }
  }
  if (EDGE > 0.2) a *= (1.0 - smoothstep(0.84, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.99, abs(uv.y)));
  vec3 col = mix(c0, c1, smoothstep(0.08, 0.76, h));
  col = mix(col, c2, smoothstep(0.62, 0.98, h) * 0.22);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
