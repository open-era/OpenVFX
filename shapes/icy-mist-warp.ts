// Shapes for ice.icy-mist-warp: a cold mist veil crossing the screen, the scene warp it causes, the
// shimmering arcs drawn where no scene picture is handed over, and the soft mist bank that stands in for
// the ray-marched mist volume. All share the same sweep so the warp, the mist and the fallback stay locked.
import { defineShape } from '../core/define.ts';

/** Scene warp: a billowing veil of cold mist sweeps across the picture and bends it with curling folds and a leading lip. */
export const icyMistWarp = defineShape({
  name: 'icy-mist-warp',
  about: 'A passing veil of icy mist that refracts the picture behind it in curling cold ripples.',
  params: { bend: 0.08, folds: 2.8, drift: 1, tilt: 0.35, band: 0.66, seed: 0 },
  warp: true,
  channels: [1.16, 1, 0.84],
  glsl: `vec2 warp(vec2 uv) {
  vec2 p = uv * vec2(ASPECT, 1.0);
  float ca = cos(p_tilt);
  float sa = sin(p_tilt);
  float s = p.x * ca + p.y * sa;
  float r = -p.x * sa + p.y * ca;
  float reach = length(vec2(ASPECT, 1.0)) + p_band * 1.15;
  float c = mix(-reach, reach, U);
  float x = (s - c) / max(p_band, 0.08);
  float veil = exp(-x * x);
  if (veil < 0.004) return vec2(0.0);
  float t = T * p_drift;
  vec2 off = vec2(p_seed * 13.7 + PLAY * 19.0, p_seed * 7.9 - PLAY * 11.0);
  vec2 np = vec2(r, s) * p_folds + off;
  float n1 = fbm(np + vec2(0.0, -t * 0.55));
  float n2 = fbm(np * 1.35 + vec2(4.3, 1.7 - t * 0.35));
  vec2 swirl = vec2(n1 - 0.5, n2 - 0.5) * vec2(1.55, 2.05);
  vec2 push = vec2(ca, sa) * (x * 0.62);
  vec2 d = (push + swirl) * veil;
  return d * p_bend;
}`,
});

/** Full-screen mist veil: layered cold cloud, wispy strands and a brighter leading lip, moving with the sweep. */
export const icyMistVeil = defineShape({
  name: 'icy-mist-veil',
  about: 'A drifting full-screen veil of cold mist with frosty wisps and a bright leading lip.',
  params: { density: 0.85, folds: 2.8, drift: 1, tilt: 0.35, band: 0.66, seed: 0, still: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(ASPECT, 1.0);
  float ca = cos(p_tilt);
  float sa = sin(p_tilt);
  float s = p.x * ca + p.y * sa;
  float r = -p.x * sa + p.y * ca;
  float reach = length(vec2(ASPECT, 1.0)) + p_band * 1.15;
  float c = mix(-reach, reach, mix(U, 0.5, clamp(p_still, 0.0, 1.0)));
  float x = (s - c) / max(p_band, 0.08);
  float band = exp(-x * x);
  float t = T * p_drift;
  vec2 off = vec2(p_seed * 17.3 + PLAY * 23.0, p_seed * 5.1 - PLAY * 7.0);
  vec2 np = vec2(r, s) * p_folds + off + vec2(0.0, -t * 0.6);
  float f1 = fbm(np);
  float f2 = fbm(np * 2.1 + vec2(3.1, f1 * 1.3 - t * 0.32));
  float cloud = f1 * 0.70 + f2 * 0.30;
  float body = smoothstep(0.16, 0.88, band * (0.58 + 0.82 * cloud));
  float strands = smoothstep(0.68, 0.98, f2 * 0.62 + f1 * 0.50) * band;
  float lip = exp(-(x + 0.62) * (x + 0.62) * 2.0) * (0.35 + 0.65 * f2) * band;
  float cover = clamp(body * 0.78 + strands * 0.38 + lip * 0.36, 0.0, 1.0);
  float alpha = clamp(cover * p_density * 0.72, 0.0, 0.76);
  float lit = smoothstep(0.35, 0.85, cloud * 0.72 + 0.34 - 0.20 * abs(x));
  vec3 col = mix(c1, c0, lit);
  float frost = clamp(lip * 1.8 + strands * 0.75, 0.0, 1.0);
  col = mix(col, c2, frost * 0.78);
  return vec4(col, alpha);
}`,
});

/** Fallback and calm version of the scene warp: wavy refraction arcs inside the passing veil, shown without a scene picture. */
export const icyMistShimmer = defineShape({
  name: 'icy-mist-shimmer',
  about: 'Wavy refractive arcs of a passing cold mist veil, with crisp flat-theme lines.',
  params: {
    bend: 0.08, folds: 2.8, drift: 1, tilt: 0.35, band: 0.66, seed: 0,
    solid: 0, thick: 0.088, still: 0,
  },
  thin: 'thick',
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(ASPECT, 1.0);
  float ca = cos(p_tilt);
  float sa = sin(p_tilt);
  float s = p.x * ca + p.y * sa;
  float r = -p.x * sa + p.y * ca;
  float reach = length(vec2(ASPECT, 1.0)) + p_band * 1.15;
  float c = mix(-reach, reach, mix(U, 0.5, clamp(p_still, 0.0, 1.0)));
  float x = (s - c) / max(p_band, 0.08);
  float band = exp(-x * x * 1.15);
  float t = T * p_drift;
  vec2 off = vec2(p_seed * 9.3 + PLAY * 29.0, p_seed * 4.1 - PLAY * 13.0);
  float curl = fbm(vec2(r * p_folds * 0.85, s * p_folds * 0.70 - t * 0.70) + off);
  float coord = r * p_folds * 1.05 + (curl - 0.5) * (0.8 + 22.0 * p_bend) + x * 0.9;
  float lineIdx = floor(coord + 0.5);
  float dist = abs(coord - lineIdx) / max(p_folds * 1.05, 0.1);
  float pocket = smoothstep(0.18, 0.62, fbm(vec2(r * p_folds * 1.35 - t * 0.5, s * p_folds * 0.95 + t * 0.38) + off * 1.7));
  float amp = clamp(0.34 + 7.5 * p_bend, 0.22, 1.35);
  float halfW = p_thick * amp * (0.45 + 0.55 * pocket) * band;
  float isHard = step(0.5, p_solid);
  float softCore = stroke(dist, halfW * 0.55);
  float softHalo = EDGE * 0.55 * halo(dist, halfW * 2.4 + 0.03);
  float softA = clamp((softCore * 0.95 + softHalo) * band * (0.40 + 0.60 * pocket), 0.0, 1.0);
  float flatW = max(halfW * 0.62, 0.62 * PIXEL);
  float hardA = stroke(dist, flatW) * step(0.008, halfW * 0.62);
  float inkD = (dist - flatW) * max(1.0, 0.14 / max(flatW, 0.0001));
  float slot = mod(lineIdx + 240.0, 3.0);
  vec3 col = slot < 0.5 ? c0 : (slot < 1.5 ? c1 : c2);
  vec3 hardCol = inked(col, inkD);
  float edgeFade = 1.0 - smoothstep(0.70, 0.96, max(abs(uv.x), abs(uv.y)));
  return vec4(mix(col, hardCol, isHard), mix(softA, hardA, isHard) * edgeFade);
}`,
});

/** Soft mist bank for the 3D mist volume: a rolling cold bank that drifts and frays as it passes. */
export const icyMistBank = defineShape({
  name: 'icy-mist-bank',
  about: 'A soft rolling bank of cold mist, lit from above and fraying at its edges as it drifts.',
  params: { age: 0.2, fold: 2.2, drift: 1, seed: 0, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = clamp(p_age, 0.0, 1.0);
  float t = T * p_drift;
  vec2 q = uv * vec2(0.94, 1.10) * (1.05 - 0.12 * a);
  vec2 st = q * p_fold + vec2(p_seed * 11.0 + PLAY * 17.0, p_seed * 5.0 - t * 0.30);
  float n = fbm(st);
  float n2 = fbm(st * 1.95 + vec2(3.7, -t * 0.22));
  float cloud = n * 0.68 + n2 * 0.32;
  float radius = dot(q, q);
  float body = 0.96 - radius * 0.82 + (cloud - 0.5) * (1.0 - 0.2 * a) - a * 0.42;
  // Keep the bank clear of the quad's edge so it never shows a straight border.
  body -= smoothstep(0.62, 0.96, max(abs(uv.x), abs(uv.y))) * 1.5;
  float isHard = step(0.5, p_solid);
  float d = -body;
  float lit = clamp(0.56 + q.y * 0.25 + (cloud - 0.5) * 1.10, 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.02, 0.34, lit));
  col = mix(col, c2, smoothstep(0.32, 0.82, lit) * (0.55 + 0.45 * cloud));
  float wisp = smoothstep(0.58, 0.90, fbm(st * 1.6 + vec2(-t * 0.28, 4.7)));
  col = mix(col, c2, wisp * (0.38 - 0.18 * isHard));
  col = mix(col, inked(col, d), isHard);
  float grain = 0.74 + 0.34 * cloud;
  float softA = smoothstep(-0.30, 0.16, body) * grain * 0.62;
  float hardA = fillw(d, 0.92) * 0.95;
  return vec4(col, mix(softA, hardA, isHard));
}`,
});
