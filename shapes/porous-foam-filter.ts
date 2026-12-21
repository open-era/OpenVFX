import { defineShape } from '../core/define.ts';

// A porous foam membrane: a lacy froth of packed bubbles with bright pores where backlight pours through.
// The soft branch paints a glowing rim and light bleed around each pore; the flat branch paints solid foam
// with solid bright pores and an ink rim, so toon and pixel never show a half-transparent haze.
export const porousFoam = defineShape({
  name: 'porous-foam',
  about: 'A lacy foam sheet with round pores lit from behind, breathing and drifting slowly.',
  params: { cells: 3.5, open: 0.55, phase: 0, radiance: 0.75 },
  glsl: `vec2 nearer(vec2 a, vec2 b) { return b.x < a.x ? b : a; }
vec2 poreAt(vec2 cell, vec2 q, float s, float breathe, float t) {
  float h1 = hash21(cell + vec2(1.7, 9.2));
  float h2 = hash21(cell + vec2(8.3, 4.1));
  float h3 = hash21(cell + vec2(3.3, 6.6));
  vec2 ctr = (cell + 0.5 + (vec2(h1, h2) - 0.5) * 0.58) * s;
  ctr += 0.06 * s * vec2(sin(t + h3 * 6.2831853), cos(t + h1 * 6.2831853));
  float rr = s * (0.27 + 0.22 * h3) * breathe;
  return vec2(length(q - ctr) - rr, rr);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float t = 6.2831853 * (U + p_phase);
  float s = 2.0 / max(p_cells, 2.0);
  float open = clamp(p_open, 0.05, 1.0);
  float breathe = (0.78 + 0.72 * open) * (1.0 + 0.05 * sin(t));
  vec2 base = floor(q / s);
  vec2 best = poreAt(base, q, s, breathe, t);
  best = nearer(best, poreAt(base + vec2(1.0, 0.0), q, s, breathe, t));
  best = nearer(best, poreAt(base + vec2(-1.0, 0.0), q, s, breathe, t));
  best = nearer(best, poreAt(base + vec2(0.0, 1.0), q, s, breathe, t));
  best = nearer(best, poreAt(base + vec2(0.0, -1.0), q, s, breathe, t));
  best = nearer(best, poreAt(base + vec2(1.0, 1.0), q, s, breathe, t));
  best = nearer(best, poreAt(base + vec2(1.0, -1.0), q, s, breathe, t));
  best = nearer(best, poreAt(base + vec2(-1.0, 1.0), q, s, breathe, t));
  best = nearer(best, poreAt(base + vec2(-1.0, -1.0), q, s, breathe, t));
  float clear = best.x;
  float rr = max(best.y, 0.001);
  float bound = (length(uv * vec2(0.98, 1.08)) - 0.9) * 0.55;
  float froth = vnoise(q * 24.0 + vec2(0.0, t * 0.65));
  float mottle = vnoise(q * 7.0 - vec2(t * 0.35, 0.0) + 3.7);
  float hot = clamp(-clear / rr, 0.0, 1.0);
  float rad = clamp(p_radiance, 0.2, 1.6);
  float dFoam = max(-clear, bound);
  float dHole = max(clear, bound);
  if (EDGE < 0.2) {
    float foamA = fillw(dFoam, 0.45);
    float holeA = fillw(dHole, 0.45);
    vec3 foil = inked(mix(c2, c1, step(0.56, mottle * 0.7 + froth * 0.3)), dFoam);
    vec3 holeC = inked(mix(c2, c0, step(0.34, hot)), dHole);
    vec3 col = mix(foil, holeC, step(0.5, holeA));
    return vec4(col, max(foamA, holeA) * clamp(0.72 + 0.28 * rad, 0.0, 1.0));
  }
  float foamA = fillw(dFoam, 0.22);
  float holeA = fillw(dHole, 0.22);
  vec3 foamCol = mix(c2, c1, clamp(0.3 + 0.4 * froth + 0.3 * mottle, 0.0, 1.0));
  foamCol = mix(foamCol, c0, clamp((froth * 0.6 + mottle * 0.4 - 0.58) * 1.7, 0.0, 1.0) * 0.6);
  vec3 holeCol = mix(c2, c0, smoothstep(0.0, 0.72, hot));
  vec3 col = mix(foamCol, holeCol, holeA);
  float rim = halo(max(clear, 0.0), 0.15) * 0.7 * rad * fill(bound);
  col = mix(col, c0, clamp(rim * 0.75, 0.0, 1.0) * (1.0 - holeA) * 0.8);
  float a = clamp(max(foamA, holeA) + rim * 0.5, 0.0, 1.0);
  return vec4(col, a);
}`,
});

// Light shafts pouring down through the foam's pores: a fan of tapered beams that sway and pulse.
export const foamShafts = defineShape({
  name: 'foam-shafts',
  about: 'Tapered beams of filtered light falling from the foam and fanning out toward the ground.',
  params: { count: 5, spread: 0.6, lean: 0.08, phase: 0, gain: 0.75 },
  glsl: `vec4 shape(vec2 uv) {
  float t = 6.2831853 * (U + p_phase);
  float h = clamp((1.0 - uv.y) * 0.5, 0.0, 1.0);
  float acc = 0.0;
  float nearSd = 99.0;
  float nearS = 0.5;
  float n = max(p_count, 1.0);
  for (int i = 0; i < 8; ++i) {
    float fi = float(i);
    float on = 1.0 - step(n - 0.01, fi);
    float f = (fi + 0.5) / n - 0.5;
    float s = hash21(vec2(fi + 2.0, PLAY * 11.0 + 3.0));
    float sway = p_lean * h * h * sin(t + f * 8.0 + s * 6.2831853);
    float axis = f * p_spread * (2.15 + 0.45 * h) + sway;
    float w = (0.03 + 0.1 * h) * (0.75 + 0.4 * s) + 0.012;
    float x = abs(uv.x - axis);
    float along = smoothstep(0.0, 0.05, h) * (1.0 - smoothstep(0.78, 0.96, h));
    float pulse = 0.62 + 0.38 * sin(t * 2.0 + f * 9.0 + s * 4.0);
    float beam = 1.0 - smoothstep(0.25 * w, w, x);
    acc += beam * beam * along * pulse * on;
    float sd = x - w;
    if (on > 0.5 && sd < nearSd) { nearSd = sd; nearS = s; }
  }
  if (EDGE < 0.2) {
    float seg = step(0.0, (h - 0.07) * (0.38 - h)) + step(0.0, (h - 0.46) * (0.74 - h));
    float cutH = clamp(seg, 0.0, 1.0);
    vec3 fc = mix(c1, c0, step(0.5, nearS));
    fc = mix(fc, c2, step(0.5, h));
    return vec4(fc, fillw(nearSd, 0.16) * cutH);
  }
  float strength = clamp(acc * p_gain, 0.0, 1.5);
  vec3 col = mix(c2, c1, clamp(strength, 0.0, 1.0));
  col = mix(col, c0, clamp(strength * 1.2, 0.0, 1.0) * (1.0 - 0.5 * h));
  return vec4(col, clamp(strength * 0.88, 0.0, 1.0));
}`,
});

// The pool of light thrown onto the floor below the foam: soft bright dapples breathing under the beams.
export const foamDapple = defineShape({
  name: 'foam-dapple',
  about: 'A pool of filtered light on the ground, broken into bright dapples that breathe and shift.',
  params: { count: 5, open: 0.55, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = 6.2831853 * (U + p_phase);
  float open = clamp(p_open, 0.3, 1.3);
  float acc = 0.0;
  float n = max(p_count, 1.0);
  for (int i = 0; i < 8; ++i) {
    float fi = float(i);
    float on = 1.0 - step(n - 0.01, fi);
    float cx = mod(fi, 4.0);
    float cy = floor(fi / 4.0);
    vec2 base = (vec2(cx, cy) + 0.5) / vec2(4.0, 2.0) * 2.0 - 1.0;
    float h1 = hash21(vec2(fi + 1.0, PLAY * 13.0 + 2.0));
    float h2 = hash21(vec2(fi + 5.0, PLAY * 7.0 + 9.0));
    vec2 ctr = base + (vec2(h1, h2) - 0.5) * 0.6;
    float br = 1.0 + 0.14 * sin(t + h1 * 6.2831853);
    float rr = (0.34 + 0.2 * h2) * br * open;
    float dd = length((uv - ctr) * vec2(1.0, 1.4));
    acc += (1.0 - smoothstep(0.15 * rr, rr, dd)) * on;
  }
  float rad2 = length(uv * vec2(0.94, 1.05));
  float pool = 1.0 - smoothstep(0.55, 1.0, rad2);
  if (EDGE < 0.2) {
    vec3 col = mix(c2, c1, step(0.95, acc));
    col = mix(col, c0, step(1.5, acc));
    return vec4(col, step(0.7, acc));
  }
  float lit = acc * pool;
  float y = clamp(lit * 0.9 + pool * 0.34, 0.0, 1.4);
  vec3 col = mix(c2, c1, clamp(y * 1.05, 0.0, 1.0));
  col = mix(col, c0, clamp(y * 1.3 - 0.38, 0.0, 1.0));
  float a = clamp(y * 0.85, 0.0, 1.0) * (1.0 - smoothstep(0.86, 1.02, rad2));
  return vec4(col, a);
}`,
});

// The backlight behind the foam sheet: a soft radial source in soft themes, a stepped solid disc in flat ones.
export const foamHalo = defineShape({
  name: 'foam-halo',
  about: 'The glowing light source behind the foam, pulsing gently, with a stepped flat-disc fallback.',
  params: { radius: 0.82, power: 2.2, pulse: 0.22, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = 6.2831853 * (U + p_phase);
  float pulse = 1.0 + p_pulse * sin(t);
  float r = length(uv);
  float R = clamp(p_radius, 0.2, 1.0);
  if (EDGE < 0.2) {
    float d = r - R * 0.85;
    vec3 col = mix(c1, c0, fillw(r - R * 0.42, 0.6));
    return vec4(col, fillw(d, 0.8) * clamp(0.62 + 0.38 * pulse, 0.0, 1.0));
  }
  float x = clamp(1.0 - r / R, 0.0, 1.0);
  vec3 col = mix(c2, c1, smoothstep(0.0, 0.45, x));
  col = mix(col, c0, smoothstep(0.3, 0.9, x));
  float a = pow(x, p_power) * pulse;
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
