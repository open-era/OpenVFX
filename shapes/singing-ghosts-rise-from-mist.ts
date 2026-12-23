import { defineShape } from '../core/define.ts';

/** A hooded singing spirit: a rounded hood flowing into a wide draped robe, hollow eyes and a bright open mouth. */
export const choirGhost = defineShape({
  name: 'choir-ghost',
  about: 'A hooded singing spirit whose rounded hood flows into a wide draped robe with a scalloped hem, its mouth opening and glowing with each note.',
  params: { open: 0.6, sway: 0.8, phase: 0, glow: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float t = T * 1.35 + p_phase * 6.2831853;
  float sway = clamp(p_sway, 0.0, 1.6);
  float open = clamp(p_open, 0.0, 1.0);
  float gl = clamp(p_glow, 0.0, 1.4);
  vec2 q = vec2(uv.x * ASPECT, uv.y);

  // Flowing lean: the head barely moves, the robe trails sideways.
  float tail = (1.0 - smoothstep(-0.60, 0.45, q.y));
  float lean = 0.085 * sway * sin(t) * (0.18 + 0.82 * tail);
  float hx = lean * 0.25;

  // Rounded hood that flows straight into the sheet of the robe, with no neck pinch.
  float dHead = (length(vec2((q.x - hx) / 0.295, (q.y - 0.46) / 0.295)) - 1.0) * 0.295;
  float tt = clamp((0.46 - q.y) / 1.18, 0.0, 1.0);
  float halfw = 0.295 + 0.185 * smoothstep(0.0, 0.40, tt) - 0.03 * smoothstep(0.72, 1.0, tt);
  float cx = lean * 1.35 * tt * tt + 0.035 * sway * tt * sin(q.y * 6.5 + t * 1.5);
  float yBot = -0.52 - 0.15 * abs(sin((q.x - cx) * 7.5 + p_phase * 4.0 + t * 0.35));
  float dBody = max(abs(q.x - cx) - halfw, max(q.y - 0.48, yBot - q.y));
  float d = min(dHead, dBody);

  // Pale robe shading: brighter toward the hood and chest, deeper in the folds toward the hem.
  float grad = smoothstep(-0.68, 0.30, q.y);
  vec3 col = mix(c2, c0, grad);
  float fold = 0.5 + 0.5 * sin(q.x * 13.0 + 1.2 * sin(q.y * 4.2 + t * 0.8) + p_phase * 5.0);
  col *= 0.86 + 0.18 * fold;
  col = mix(col, c1, smoothstep(0.22, 0.66, q.y) * (0.26 + 0.30 * gl));
  float rim = smoothstep(-0.08, 0.0, d) * gl;
  col = mix(col, c1, clamp(rim * 0.55, 0.0, 1.0));

  // Hollow eyes.
  float eyeX = abs(q.x - hx) - 0.108;
  float dEye = (length(vec2(eyeX / 0.048, (q.y - 0.565) / 0.066)) - 1.0) * 0.048;
  float eyes = fillw(dEye, 0.26);
  col = mix(col, c2 * 0.42, eyes * 0.95);

  // Singing mouth: a bright rim and a dark throat that opens wide with each note.
  float rx = 0.055 + 0.025 * open;
  float ry = 0.018 + 0.085 * open;
  float dMouth = (length(vec2((q.x - hx) / rx, (q.y - 0.345) / ry)) - 1.0) * ry;
  float mGlow = exp(-dot(q - vec2(hx, 0.345), q - vec2(hx, 0.345)) * 28.0) * open;
  col = mix(col, c1, clamp(mGlow * 0.55 * (gl + 0.35), 0.0, 1.0));
  col = mix(col, c1, fillw(dMouth, 0.14 + 0.05 * open));
  float dThroat = (length(vec2((q.x - hx) / (rx * 0.58), (q.y - 0.345) / (ry * 0.64))) - 1.0) * ry * 0.64;
  col = mix(col, c2 * 0.45, fillw(dThroat, 0.10) * smoothstep(0.12, 0.45, open) * 0.92);

  // Coverage: solid silhouette in flat styles; in soft styles the hem frays into wisps.
  float cover = fillw(d, 0.60);
  if (EDGE > 0.2) {
    vec2 np = vec2(q.x * 4.6 + p_phase * 7.0, q.y * 3.0 - T * 0.7);
    float n = fbm(np);
    float wisp = smoothstep(-0.70, -0.18, q.y + (n - 0.5) * 0.52);
    cover *= wisp;
    cover = max(cover, 0.22 * (0.35 + 0.65 * gl) * halo(max(d, 0.0), 0.10));
  }
  return vec4(inked(col, d), clamp(cover, 0.0, 1.0));
}`,
});

/** A single glowing eighth note drifting up from a mouth. */
export const choirNote = defineShape({
  name: 'choir-note',
  about: 'A bright eighth note with a soft halo, drifting up as one voice of a choir.',
  params: { glow: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float gl = clamp(p_glow, 0.0, 1.4);
  // Tilted oval note head.
  vec2 h = rot2(-0.38) * (uv - vec2(-0.24, -0.42));
  float dHead = (length(vec2(h.x / 0.31, h.y / 0.205)) - 1.0) * 0.205;
  // Upright stem on the right of the head.
  float dStem = max(abs(uv.x - 0.015) - 0.056, max(-0.46 - uv.y, uv.y - 0.60));
  // Flag sweeping from the stem top down to the right.
  float fx = clamp((uv.x - 0.015) / 0.44, 0.0, 1.0);
  float yc = 0.60 - 0.10 * fx - 0.42 * fx * fx;
  float th = 0.062 * (1.0 - 0.55 * fx) + 0.024;
  float dFlag = max(abs(uv.y - yc) - th, max(0.015 - uv.x, uv.x - 0.455));
  float d = min(dHead, min(dStem, dFlag));
  vec3 col = mix(c0, c1, smoothstep(-0.55, 0.55, uv.y));
  float cover = fillw(d, 0.22);
  if (EDGE > 0.2) {
    float hGlow = halo(max(d, 0.0), 0.16) * gl;
    col = mix(col, c1, clamp(hGlow * 0.8, 0.0, 1.0));
    cover = max(cover, hGlow * 0.62);
  }
  return vec4(inked(col, d), clamp(cover, 0.0, 1.0));
}`,
});

/** A rolling patch of low mist lying on the floor, with the choir's song ripple spreading across it. */
export const floorMist = defineShape({
  name: 'choir-floor-mist',
  about: 'A low rolling bank of floor mist built from drifting billows, carrying an expanding song ripple.',
  params: { phase: 0, scroll: 1, density: 1, thin: 1, ring: 0, ringAmp: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = T * p_scroll + p_phase * 6.2831853;
  float dens = clamp(p_density, 0.3, 1.8);
  float thin = clamp(p_thin, 0.0, 1.0);
  float n1 = fbm(vec2(uv.x * 2.1 + 0.10 * sin(t * 0.34), uv.y * 2.1 - 0.20 * cos(t * 0.27)) + 3.4);
  float n2 = fbm(vec2(uv.x * 4.4 - 0.16 * t, uv.y * 4.4 + 0.09 * t) + 8.2);
  float n = n1 * 0.68 + n2 * 0.32;
  // Ragged cloud bank on the floor: several drifting lobes instead of one flat pool.
  float f = 0.0;
  f += exp(-((uv.x - 0.42) * (uv.x - 0.42) / 0.16 + (uv.y - 0.06) * (uv.y - 0.06) / 0.10));
  f += exp(-((uv.x + 0.40) * (uv.x + 0.40) / 0.15 + (uv.y + 0.07) * (uv.y + 0.07) / 0.09));
  f += exp(-(uv.x * uv.x / 0.26 + (uv.y - 0.10) * (uv.y - 0.10) / 0.14));
  f += exp(-((uv.x - 0.10) * (uv.x - 0.10) / 0.12 + (uv.y + 0.18) * (uv.y + 0.18) / 0.06));
  f += (n - 0.5) * 0.75;
  float d = (0.60 + 0.05 * dens - f) * 0.34;
  d = max(d, max(abs(uv.x), abs(uv.y)) - 0.93);
  d += (1.0 - thin) * 0.5;

  // The choir's song ripple on the floor: a thin bright ring spreading outward.
  float r = length(uv);
  float ringD = abs(r - p_ring * 0.86) - (0.022 + 0.008 * EDGE);
  float ring = fillw(ringD, 0.34) * (1.0 - smoothstep(0.64, 0.95, r)) * clamp(p_ringAmp, 0.0, 1.0);

  vec3 col = mix(c0, c1, smoothstep(0.22, 0.82, n) * 0.85);
  col = mix(col, c2, smoothstep(0.68, 0.96, n) * 0.45);
  col *= 0.80 + 0.28 * smoothstep(0.15, 0.85, n);
  col = mix(col, c2 * 1.25, ring * 0.9);
  float cover = fillw(d, 0.90);
  if (EDGE > 0.2) {
    cover *= (0.46 + 0.54 * smoothstep(0.22, 0.80, n)) * (1.0 - smoothstep(0.76, 0.98, max(abs(uv.x), abs(uv.y))));
  }
  return vec4(inked(col, d), clamp(max(cover, ring), 0.0, 1.0));
}`,
});

/** The upright mist bank the volume layer falls back to in 2D hosts: billows heaped in the middle. */
export const mistBank = defineShape({
  name: 'choir-mist-bank',
  about: 'A billowing wall of mist heaped up in the middle, where the singing ghosts emerge.',
  params: { phase: 0, thin: 1, density: 1, scroll: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = T * 0.62 * p_scroll + p_phase * 6.2831853;
  float thin = clamp(p_thin, 0.0, 1.0);
  float dens = clamp(p_density, 0.3, 1.8);
  float n1 = fbm(vec2(uv.x * 1.6 + 0.10 * t, uv.y * 1.9 - 0.30 * t) + 2.7);
  float n2 = fbm(vec2(uv.x * 3.4 - 0.15 * t + 4.1, uv.y * 3.8 - 0.50 * t) + 9.3);
  float n = n1 * 0.66 + n2 * 0.34;
  // Billowing bank: distinct rounded cloud lobes heaped in the middle.
  float f = 0.0;
  f += exp(-((uv.x + 0.64) * (uv.x + 0.64) / 0.0196 + (uv.y + 0.04) * (uv.y + 0.04) / 0.0400));
  f += exp(-((uv.x + 0.30) * (uv.x + 0.30) / 0.0196 + (uv.y - 0.16) * (uv.y - 0.16) / 0.0400));
  f += exp(-(uv.x * uv.x / 0.0324 + (uv.y - 0.30) * (uv.y - 0.30) / 0.0484));
  f += exp(-((uv.x - 0.34) * (uv.x - 0.34) / 0.0196 + (uv.y - 0.12) * (uv.y - 0.12) / 0.0324));
  f += exp(-((uv.x - 0.64) * (uv.x - 0.64) / 0.0196 + (uv.y + 0.08) * (uv.y + 0.08) / 0.0324));
  f += exp(-(uv.x * uv.x / 0.56 + (uv.y + 0.42) * (uv.y + 0.42) / 0.0256));
  f += (n - 0.5) * 0.32 * dens;
  float d = (0.62 + 0.05 * dens - f) * 0.36;
  d = max(d, max(abs(uv.x), abs(uv.y)) - 0.92);
  d += (1.0 - thin) * 0.55;
  float foot = exp(-uv.x * uv.x * 1.1) * (1.0 - smoothstep(-0.35, 0.6, uv.y));
  float lit = clamp(0.30 + 0.65 * smoothstep(-0.60, 0.55, uv.y) + 0.42 * (n - 0.5) + 0.25 * foot * dens, 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.18, 0.80, lit));
  col = mix(col, c2, smoothstep(0.72, 0.98, lit) * 0.6);
  col *= 0.78 + 0.34 * lit;
  float cover = fillw(d, 0.85);
  if (EDGE > 0.2) {
    cover *= (0.55 + 0.45 * smoothstep(0.18, 0.72, n)) * (1.0 - smoothstep(0.84, 1.02, max(abs(uv.x), abs(uv.y))));
    cover = max(cover, 0.24 * halo(max(d, 0.0), 0.20) * smoothstep(0.25, 0.7, n) * thin);
  }
  return vec4(inked(col, d), clamp(cover, 0.0, 1.0));
}`,
});
