// Shapes for energy.chord-linked-thread-weave: a sculptural tuned hammered-bronze singing bowl resting on a
// bench foot ring with shimmering elliptical rim vibration, plus a pulsing harmonic soundwave halo & central chord knot.
import { defineShape } from '../core/define.ts';

/**
 * Tuned bronze singing bowl humming on a bench: rounded bell body with flared pedestal foot ring, wide elliptical
 * open rim, and standing harmonic vibration waves pulsing around the lip (whole cycles per period for seamless looping).
 * c0: hammered bronze body, foot & recessed well (secondary), c1: glowing bronze shoulder & lip (primary),
 * c2: luminous harmonic rim vibration crest & travelling glint (accent).
 */
export const tunedResonanceBowl = defineShape({
  name: 'tuned-resonance-bowl',
  about: 'A tuned hammered-bronze singing bowl on a bench foot ring with a glowing elliptical rim and harmonic waves.',
  params: {
    radius: 0.78,
    beats: 2,
    shimmer: 1,
    phase: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float ph = fract(p_phase) * 6.2831853;
  float beats = max(1.0, floor(p_beats + 0.5));
  float lockPulse = 0.5 + 0.5 * cos(U * 6.2831853 * beats + ph);

  // Classic bronze singing bowl profile: wide elliptical rim + deep rounded bell belly + bench foot ring.
  float rimY = 0.28 * p_radius;
  float rimRx = 0.92 * p_radius;
  float rimRy = 0.31 * p_radius;

  // Lower bell body silhouette (smooth tapered bronze hemisphere).
  vec2 bodyUv = vec2(uv.x / max(0.05, rimRx), (uv.y - rimY) / max(0.05, p_radius * 0.92));
  float dHem = length(bodyUv) - 1.0;
  float dTopCut = (uv.y - rimY) / max(0.05, p_radius);
  float dFootCut = (-0.64 * p_radius - uv.y) / max(0.05, p_radius);
  float dBody = max(max(dHem, dTopCut), dFootCut) * p_radius;

  // Subtle flared cushion/foot ring beneath the bowl so it sits grounded on a bench.
  vec2 footUv = vec2(uv.x / max(0.05, 0.52 * p_radius), (uv.y + 0.68 * p_radius) / max(0.05, 0.14 * p_radius));
  float dFoot = (length(footUv) - 1.0) * 0.14 * p_radius;

  // Elliptical rim opening at the top of the bowl.
  vec2 rimUv = vec2(uv.x / max(0.05, rimRx), (uv.y - rimY) / max(0.05, rimRy));
  float rimLen = length(rimUv);
  float dRimDisk = (rimLen - 1.0) * rimRy;

  float dBowl = min(min(dBody, dRimDisk), dFoot);
  float body = fillw(dBowl, 0.22);
  if (body <= 0.001 && EDGE <= 0.2) return vec4(0.0);

  // Warm humming aura around the rim on soft themes only.
  float softHalo = EDGE > 0.2
    ? EDGE * (0.30 + 0.24 * lockPulse * p_shimmer) * halo(max(dBowl, 0.0), 0.15) * (1.0 - smoothstep(0.84, 1.0, length(uv)))
    : 0.0;
  float cover = clamp(max(body, softHalo), 0.0, 1.0);

  // Glowing bronze rim lip, deep interior resonance well, and expanding standing wave inside the opening.
  float rimRing = exp(-pow(abs((rimLen - 0.90) / 0.17), 2.0));
  float inWell = 1.0 - smoothstep(0.74, 0.92, rimLen);
  float wellRip = exp(-pow(abs((fract(rimLen * 2.4 - U * beats) - 0.5) / 0.16), 2.0)) * inWell * (0.50 + 0.50 * lockPulse);

  // Horizontal lathe-turned bronze highlight band across the rounded belly + darker foot shadow.
  float bellyBand = exp(-pow(abs((uv.y - (rimY - 0.34 * p_radius)) / (0.22 * p_radius)), 2.0)) * (1.0 - inWell);
  float onFoot = 1.0 - smoothstep(-0.02, 0.02, dFoot - min(dBody, dRimDisk));
  float rimAngle = atan(rimUv.y, rimUv.x);
  float rimWave = 0.5 + 0.5 * cos(rimAngle * 4.0 - U * 6.2831853 * beats);

  // Colour roles: c0 (secondary) deep hammered bronze belly, foot & well, c1 (primary) warm bronze shoulder & lip, c2 (accent) humming crest.
  vec3 col = mix(c0, c1, clamp(bellyBand * 0.72 + rimRing * 0.86, 0.0, 0.94));
  col = mix(col, c0, clamp(inWell * 0.78 + onFoot * 0.65, 0.0, 0.88));
  col = mix(col, c2, clamp(rimRing * (0.48 + 0.52 * rimWave * lockPulse) * p_shimmer + wellRip * 0.84, 0.0, 0.96));

  vec3 finalRgb = EDGE > 0.2 ? col : inked(col, dBowl);
  vec3 rgb = mix(c2, finalRgb, clamp(body / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * Concentric harmonic soundwave halo & pulsing 4-point resonance knot.
 * Used both as expanding soundwave halos lifting above each humming bronze bowl and as the central locking knot.
 * c0: outer harmonic wave (secondary), c1: mid resonance ring (primary), c2: inner star knot & peak crest (accent).
 */
export const harmonicRimHalo = defineShape({
  name: 'harmonic-rim-halo',
  about: 'Concentric harmonic soundwave rings with a pulsing four-point resonant knot core.',
  params: {
    radius: 0.84,
    waves: 2,
    knot: 1,
    phase: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ph = fract(p_phase) * 6.2831853;
  float waves = max(1.0, floor(p_waves + 0.5));
  float pulseV = 0.5 + 0.5 * cos(U * 6.2831853 * waves + ph);

  // Two clean concentric standing-wave rings pulsing gently outward in whole cycles per period.
  float ringW = EDGE > 0.2 ? 0.050 : 0.072;
  float rOut = p_radius * (0.68 + 0.20 * fract(U * waves));
  float rIn = p_radius * (0.34 + 0.20 * fract(U * waves + 0.5));
  float dOut = abs(r - rOut) - ringW * p_radius;
  float dIn = abs(r - rIn) - (ringW + 0.010) * p_radius;
  float dRings = min(dOut, dIn);

  float ringFadeOut = 1.0 - smoothstep(p_radius * 0.72, p_radius * 0.98, r);
  float ringCov = fillw(dRings, 0.24) * ringFadeOut;

  // Crisp 4-point resonant star knot at the harmonic center (strong when p_knot > 0).
  vec2 gUv = rot2(0.785398 + ph * 0.2) * uv;
  float star = exp(-abs(gUv.x) * 16.0 - abs(gUv.y) * 3.6) + exp(-abs(gUv.y) * 16.0 - abs(gUv.x) * 3.6);
  float dCore = r - p_radius * (0.17 + 0.07 * pulseV);
  float coreCov = clamp(max(fillw(dCore, 0.22), star * (0.72 + 0.48 * pulseV)) * p_knot, 0.0, 1.0);
  if (PIXEL > 0.0) coreCov = step(0.35, coreCov) * p_knot;

  float softGlow = EDGE > 0.2
    ? EDGE * 0.40 * halo(max(min(dRings, dCore), 0.0), 0.15) * (1.0 - smoothstep(0.82, 1.0, r))
    : 0.0;
  float cover = clamp(max(max(ringCov, coreCov), softGlow), 0.0, 1.0);
  if (cover <= 0.002) return vec4(0.0);

  // Colour roles: c0 (secondary) outer wave, c1 (primary) inner harmonic ring, c2 (accent) pulsing central knot & star.
  float isOuter = smoothstep(p_radius * 0.44, p_radius * 0.68, r);
  vec3 col = mix(c1, c0, isOuter * 0.78);
  col = mix(col, c2, clamp(coreCov * 0.95 + (1.0 - isOuter) * 0.40 * pulseV, 0.0, 0.96));

  float shapeCov = clamp(max(ringCov, coreCov), 0.0, 1.0);
  // Keep outer soundwave rings bright & un-inked in toon so they read as luminous harmonic waves; ink only the solid core knot.
  vec3 finalRgb = (EDGE > 0.2 || p_knot < 0.5) ? col : mix(col, inked(col, dCore), coreCov);
  vec3 rgb = mix(c1, finalRgb, clamp(shapeCov / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
