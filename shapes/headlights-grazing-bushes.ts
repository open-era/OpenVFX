// Custom shapes for light.pulsing-headlights-grazing-bushes:
// 1. headlightPools: twin headlight cones lying flat on the ground, pulsing and swaying across the hedge.
// 2. leafDapple: mottled leaf-shadow light thrown on the ground inside those cones.
// 3. beamHaze: the twin beams through hazy air as an upright fan from the lamps.
// 4. hedgeBush: one leafy bush silhouette whose facing side lights up as a beam grazes it.
// 5. headlampLens: one round headlamp lens with an anamorphic glare bar.
import { defineShape } from '../core/define.ts';

/** Twin headlight pools on the ground: c0 main pools, c1 hot core, c2 dim outer wash. */
export const headlightPools = defineShape({
  name: 'headlight-pools',
  about: 'Twin headlight cones spread flat on the ground, swaying and pulsing: c0 pools, c1 hot core, c2 outer wash.',
  params: {
    /** Reach of the cones along the ground, in effect units. */
    reach: 3,
    /** Half-separation of the two lamps, in effect units. */
    gap: 0.45,
    /** Half-width of each cone at its far end, in effect units. */
    spread: 0.72,
    /** Current sideways sway of both cones at their far end, in effect units. */
    aim: 0,
    /** Current pulse level, 0 dim to 1 bright. */
    pulse: 1,
    /** Radius of each cone at the lamp, in effect units. */
    throat: 0.085,
  },
  glsl: `vec4 shape(vec2 uv) {
  float X = (uv.x + 1.0) * SIZE.x;
  float Y = uv.y * SIZE.y;
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float R = max(0.2, p_reach * (0.86 + 0.14 * pulse));
  float S = max(0.06, p_spread * (0.82 + 0.18 * pulse));
  float a = clamp(X / R, 0.0, 2.0);
  float eMin = 10.0;
  float dMin = 10.0;
  float lit = 0.0;
  float hot = 0.0;
  float near = 0.0;
  for (int i = 0; i < 2; i++) {
    float side = i == 0 ? -1.0 : 1.0;
    float r = max(p_throat, 0.02) + S * a;
    float yc = side * p_gap + p_aim * pow(min(a, 1.2), 1.15);
    float tip = max(a - 1.0, 0.0) / 0.26;
    float dy = (Y - yc) / r;
    float e = sqrt(dy * dy + tip * tip);
    float along = smoothstep(0.0, 0.05, a) * (1.0 - 0.3 * min(a, 1.0));
    lit = max(lit, (1.0 - smoothstep(0.28, 1.0, e)) * along);
    hot = max(hot, (1.0 - smoothstep(0.0, 0.6, e)) * along);
    eMin = min(eMin, e);
    dMin = min(dMin, (e - 1.0) * r);
    near = max(near, 1.0 - smoothstep(0.0, 0.5, length(vec2(X - 0.05, Y - side * p_gap))));
  }
  float edgeMask = (1.0 - smoothstep(0.86, 1.0, abs(uv.y))) * (1.0 - smoothstep(0.9, 1.0, abs(uv.x)));
  float loopT = U * 6.2831853;
  vec2 q = vec2(X * 0.92, Y * 1.15) + vec2(floor(PLAY * 31.0), floor(PLAY * 17.0));
  q += 0.06 * vec2(sin(loopT * 2.0), cos(loopT * 2.0));
  float leafN = vnoise(q * 1.9) * 0.62 + vnoise(q * 4.1 + 3.7) * 0.38;
  float leafMask = smoothstep(0.38, 0.72, leafN);
  if (EDGE < 0.2) {
    float dUv = dMin / max(SIZE.y, 1e-3);
    float body = fill(dUv);
    float leaf = step(0.4, leafN);
    if (body * leaf <= 0.01) return vec4(0.0);
    vec3 col = mix(c0, c2, step(0.64, eMin));
    col = mix(col, c1, step(eMin, 0.54) * (0.5 + 0.5 * pulse));
    col = mix(col, c1, near * (0.45 + 0.55 * pulse));
    return vec4(inked(col, dUv), body * leaf * edgeMask);
  }
  float dim = 0.3 + 0.7 * pulse;
  float mottle = 0.42 + 0.58 * leafMask;
  float alpha = clamp(lit * dim * mottle * 1.08, 0.0, 1.0) * edgeMask;
  vec3 col = mix(c2, c0, smoothstep(0.05, 0.45, lit * mottle));
  col = mix(col, c1, smoothstep(0.18, 0.8, hot * (0.5 + 0.5 * pulse)));
  col = mix(col, c1, near * (0.4 + 0.5 * pulse));
  return vec4(col, alpha);
}`,
});

/** Mottled leaf-shadow light in the twin beam pools: c0 leaf patches, c1 hot patches, c2 base light. */
export const leafDapple = defineShape({
  name: 'leaf-dapple',
  about: 'Mottled leaf-dapple light lying inside the twin headlight pools, crossed as the beams sway.',
  params: {
    /** Reach of the pools, in effect units. */
    reach: 3,
    /** Half-separation of the two lamps, in effect units. */
    gap: 0.45,
    /** Half-width of each pool at its far end, in effect units. */
    spread: 0.72,
    /** Current sideways sway of both pools at their far end, in effect units. */
    aim: 0,
    /** Current pulse level, 0 dim to 1 bright. */
    pulse: 1,
    /** Radius of each pool at the lamp, in effect units. */
    throat: 0.085,
    /** Density of the leaf patches, 0.25 sparse to 1 dense. */
    dapple: 0.75,
  },
  glsl: `vec4 shape(vec2 uv) {
  float X = (uv.x + 1.0) * SIZE.x;
  float Y = uv.y * SIZE.y;
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float R = max(0.2, p_reach * (0.86 + 0.14 * pulse));
  float S = max(0.06, p_spread * (0.82 + 0.18 * pulse));
  float a = clamp(X / R, 0.0, 2.0);
  float eMin = 10.0;
  for (int i = 0; i < 2; i++) {
    float side = i == 0 ? -1.0 : 1.0;
    float r = max(p_throat, 0.02) + S * a;
    float yc = side * p_gap + p_aim * pow(min(a, 1.2), 1.15);
    float tip = max(a - 1.0, 0.0) / 0.26;
    float dy = (Y - yc) / r;
    eMin = min(eMin, sqrt(dy * dy + tip * tip));
  }
  float mask = 1.0 - smoothstep(0.42, 0.98, eMin);
  float loopT = U * 6.2831853;
  vec2 q = vec2(X * 0.92, Y * 1.15) + vec2(floor(PLAY * 31.0), floor(PLAY * 17.0));
  q += 0.07 * vec2(sin(loopT * 2.0), cos(loopT * 2.0));
  float n = vnoise(q * 1.9) * 0.62 + vnoise(q * 4.1 + 3.7) * 0.38;
  float thr = mix(0.64, 0.5, clamp(p_dapple, 0.0, 1.0));
  float top = mix(0.82, 0.68, clamp(p_dapple, 0.0, 1.0));
  float shapeA = smoothstep(thr, top, n) * mask;
  float holes = smoothstep(0.58, 0.72, vnoise(q * 2.7 + 9.1)) * mask;
  float dSpot = (0.5 - shapeA) * 0.42;
  float edgeMask = (1.0 - smoothstep(0.86, 1.0, abs(uv.y))) * (1.0 - smoothstep(0.9, 1.0, abs(uv.x)));
  if (EDGE < 0.2) {
    float body = fill(dSpot);
    if (body <= 0.01) return vec4(0.0);
    vec3 col = mix(c2, c0, smoothstep(thr, top, n));
    col = mix(col, c1, step(0.78, n) * (0.45 + 0.55 * pulse));
    col = mix(col, c2, holes * 0.6);
    return vec4(col, body * edgeMask);
  }
  float bright = (0.4 + 0.6 * pulse) * (0.35 + 0.65 * holes);
  vec3 col = mix(c2, c0, smoothstep(0.15, 0.7, shapeA));
  col = mix(col, c1, smoothstep(0.78, 0.95, n) * (0.3 + 0.7 * pulse));
  return vec4(col, clamp(shapeA * bright * 1.05, 0.0, 1.0) * edgeMask);
}`,
});

/** Twin headlight beams through hazy air as an upright fan: c0 shafts, c1 hot crossing core, c2 outer haze. */
export const beamHaze = defineShape({
  name: 'beam-haze',
  about: 'Twin headlight beams fanning through hazy air from low lamps, pulsing and drifting.',
  params: {
    /** Reach of the beams, in effect units. */
    reach: 3,
    /** Height of the lamps above the ground, in effect units. */
    lampZ: 0.55,
    /** Half-width of each beam at its far end, in effect units. */
    spread: 0.72,
    /** Current pulse level, 0 dim to 1 bright. */
    pulse: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float X = (uv.x + 1.0) * SIZE.x;
  float Z = (uv.y + 1.0) * SIZE.y;
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float R = max(0.2, p_reach * (0.86 + 0.14 * pulse));
  float S = max(0.06, p_spread);
  float a = clamp(X / R, 0.0, 2.0);
  float eMin = 10.0;
  float dMin = 10.0;
  float lit = 0.0;
  float hot = 0.0;
  for (int i = 0; i < 2; i++) {
    float side = i == 0 ? -1.0 : 1.0;
    float r = 0.055 + (0.15 + 0.28 * S) * a;
    float zc = p_lampZ + side * 0.06 * a - 0.055 * a;
    float tip = max(a - 1.0, 0.0) / 0.26;
    float dz = (Z - zc) / r;
    float e = sqrt(dz * dz + tip * tip);
    float along = smoothstep(0.0, 0.04, a) * (1.0 - 0.45 * min(a, 1.0));
    lit = max(lit, (1.0 - smoothstep(0.3, 1.0, e)) * along);
    hot = max(hot, (1.0 - smoothstep(0.0, 0.6, e)) * along);
    eMin = min(eMin, e);
    dMin = min(dMin, (e - 1.0) * r);
  }
  float loopT = U * 6.2831853;
  vec2 q = vec2(X * 0.75 + 0.45 * sin(loopT) + PLAY * 9.0, Z * 1.3 + 0.45 * cos(loopT * 2.0) + PLAY * 5.0);
  float n = fbm(q);
  float haze = 0.7 + 0.55 * n;
  float edgeMask = (1.0 - smoothstep(0.84, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.84, 1.0, abs(uv.y)));
  if (EDGE < 0.2) {
    float dUv = dMin / max(SIZE.y, 1e-3);
    float body = fill(dUv);
    if (body <= 0.01) return vec4(0.0);
    vec3 col = mix(c0, c2, step(0.64, n + 0.22 * min(a, 1.0)));
    col = mix(col, c1, step(eMin, 0.54) * (0.5 + 0.5 * pulse));
    return vec4(inked(col, dUv), body);
  }
  float dim = 0.28 + 0.72 * pulse;
  float alpha = clamp((lit * 0.55 + hot * 0.42) * dim * haze, 0.0, 1.0) * edgeMask;
  vec3 col = mix(c2, c0, smoothstep(0.05, 0.55, lit));
  col = mix(col, c1, smoothstep(0.22, 0.9, hot * (0.45 + 0.55 * pulse)));
  return vec4(col, alpha);
}`,
});

/** One leafy bush: c0 shaded foliage, c1 lit foliage, c2 bright leaf dapple. */
export const hedgeBush = defineShape({
  name: 'hedge-bush',
  about: 'A leafy bush silhouette standing upright: the side facing the lamps lights up with leaf dapple.',
  params: {
    /** How strongly a beam is on this bush now, 0 dark to 1 fully lit. */
    lit: 0,
    /** Per-bush variation 0..1. */
    phase: 0,
    /** Leaf dapple density, 0.3 sparse to 1 dense. */
    leaf: 0.75,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * 1.0, uv.y * 1.05) + vec2(p_phase * 7.3, p_phase * 3.1);
  float loopT = U * 6.2831853;
  vec2 luv = uv + 0.018 * vec2(sin(loopT * 2.0 + p_phase * 9.0), sin(loopT + p_phase * 5.0));
  float lumps = vnoise(q * 1.9);
  float mid = vnoise(q * 4.2 + 1.7);
  float fine = vnoise(q * 8.6 + 4.1);
  float edgeR = 0.64 + 0.2 * (lumps - 0.5) + 0.18 * (mid - 0.5) + 0.11 * (fine - 0.5);
  float r = length(luv * vec2(1.0, 0.98));
  float d = max(r - edgeR, -(luv.y + 0.72));
  if (d > 0.1) return vec4(0.0);
  float leaf = clamp(p_leaf, 0.0, 1.0);
  float lit = clamp(p_lit, 0.0, 1.2);
  float side = clamp(0.56 - luv.x * 1.12, 0.0, 1.0);
  float face = lit * (0.1 + 1.15 * side) * (0.75 + 0.25 * luv.y);
  float mott = vnoise(q * 3.4 + 0.06 * vec2(sin(loopT), cos(loopT))) * 0.6 + vnoise(q * 7.1 + 2.3) * 0.4;
  float dapple = smoothstep(0.46, 0.74, mott) * leaf;
  vec3 col = mix(c0, c1, clamp(0.08 + 1.02 * face, 0.0, 1.0));
  float glint = smoothstep(0.42, 0.88, face * (0.18 + 0.82 * dapple));
  col = mix(col, c2, glint * 0.92);
  float body = fill(d);
  if (body <= 0.01) return vec4(0.0);
  return vec4(inked(col, d), body);
}`,
});

/** One round headlamp lens with an anamorphic glare bar: c0 lens ring and glare, c1 heart, c2 lens face. */
export const headlampLens = defineShape({
  name: 'headlamp-lens',
  about: 'A round headlamp lens with a horizontal anamorphic glare bar that swells with the pulse.',
  params: {
    /** Current pulse level, 0 dim to 1 bright. */
    pulse: 1,
    /** Length of the glare bar, 0.5 short to 1.5 long. */
    flare: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float s = 0.7 + 0.3 * pulse;
  float r = length(uv);
  float lensR = 0.34 * s;
  float dLens = r - lensR;
  float dRing = abs(r - lensR * 0.9) - lensR * 0.2;
  float barW = 0.72 * s * clamp(p_flare, 0.4, 1.35);
  float barH = 0.075 * s;
  float dBar = max(abs(uv.y) - barH * max(0.12, 1.0 - abs(uv.x) / max(barW, 0.05)), abs(uv.x) - barW);
  float dGlare = dBar;
  float dAll = min(dLens, dGlare);
  if (EDGE < 0.2) {
    float body = fill(dAll);
    if (body <= 0.01) return vec4(0.0);
    vec3 col = mix(c2, c1, fill(dLens * 1.4));
    col = mix(col, c0, fill(dRing * 4.0));
    col = mix(col, c1, fill(dBar * 3.0) * 0.85);
    return vec4(inked(col, dAll), body);
  }
  float glow = halo(max(dLens, 0.0), 0.42) * 0.95 + halo(max(dBar, 0.0), 0.2) * 0.65;
  vec3 col = mix(c0, c1, clamp(halo(max(dLens, 0.0), lensR) * (0.55 + 0.45 * pulse), 0.0, 1.0));
  col = mix(col, c2, halo(max(dRing, 0.0), 0.14) * 0.8);
  return vec4(col, clamp(glow * (0.45 + 0.55 * pulse), 0.0, 1.0));
}`,
});
