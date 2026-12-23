// Custom shapes for energy.psychic-scream-wave:
// - `psychicThroatSeam`: bright vertical harmonic seam opening at the speaker's throat (origin) and snapping shut.
// - `psychicScreamCone`: warped-air psychic cone pouring forward along +x with vibrating refraction ribs.
// - `psychicWaveRings`: concentric curved sonic rings peeling off the cone rim and widening forward along +x.
// All three are 100% WGSL-portable (fixed loop bounds <= 6, no discard/while, guarded divisions).
import { defineShape } from '../core/define.ts';

export const psychicThroatSeam = defineShape({
  name: 'psychic-throat-seam',
  about:
    'A bright vertical psychic seam opening at the speaker throat with radiating pressure flares: c0 core seam, c1 accent flare, c2 secondary rim.',
  params: {
    /** 0..1 opening aperture of the throat seam (0 closed, 1 wide open). */
    open: 1,
    /** Strength of the bright throat glow and flare wings (0.3..1.8). */
    glow: 1,
    /** 0..1 harmonic vibration phase. */
    pulse: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.005) return vec4(c0, 0.0);

  // Razor-sharp tall vertical seam slit that opens cleanly horizontally as the scream erupts (fits inside |y| <= 0.54 for full halo room).
  float h = mix(0.32, 0.52, op);
  float w = mix(0.032, 0.16, op * op) * (0.82 + 0.28 * clamp(p_glow, 0.3, 1.8));
  vec2 q = vec2(uv.x / max(w, 0.015), uv.y / max(h, 0.05));
  // Smooth super-ellipse / diamond lens distance, mapped back to uv scale.
  float lens = (pow(abs(q.x), 1.38) + pow(abs(q.y), 1.38) - 1.0) * min(w, h) * 0.72;

  // Forward-pointing harmonic lip crescent emerging along +x once open past initial slit.
  float lipOpen = smoothstep(0.25, 0.85, op);
  vec2 lipP = uv - vec2(w * 0.58, 0.0);
  float lipR = length(lipP * vec2(1.42, 1.0));
  float lipD = abs(lipR - (0.13 + 0.21 * lipOpen)) - (0.022 + 0.018 * lipOpen);
  float lipMask = smoothstep(-0.02, 0.10, uv.x) * step(0.05, lipOpen);
  float dLip = mix(0.45, lipD, lipMask);

  float d = min(lens, dLip);
  float bodyA = fillw(d, 0.42);
  float softHalo = EDGE * 0.62 * clamp(p_glow, 0.3, 1.6) * halo(max(lens, 0.0), 0.19) * (0.45 + 0.55 * op);
  float a = max(bodyA, softHalo);

  // Inner slit hot c0 (core), crescent ring c1 (accent), outer pressure border c2 (secondary).
  float slitHot = (1.0 - smoothstep(-0.015, 0.14, lens)) * (0.78 + 0.22 * sin(p_pulse * 18.0));
  float lipSel = step(dLip, lens);
  vec3 baseCol = mix(c2, c1, clamp(0.42 + 0.48 * lipSel + 0.18 * op, 0.0, 1.0));
  vec3 col = mix(baseCol, c0, clamp(slitHot * (0.68 + 0.32 * clamp(p_glow, 0.3, 1.4)), 0.0, 1.0));
  vec3 outCol = mix(mix(c1, c2, 0.45), inked(col, d), bodyA);
  return vec4(outCol, a);
}`,
});

export const psychicScreamCone = defineShape({
  name: 'psychic-scream-cone',
  about:
    'A forward +x cone of warped psychic air pouring out from the throat apex: c0 primary wave crests, c1 secondary warped flanks, c2 accent shear rim.',
  params: {
    /** Half-angle of the cone in radians (0.24..0.78). */
    angle: 0.48,
    /** 0..1 leading front sweep progress along the cone length. */
    front: 1,
    /** 0..1 trailing tail peel-off progress so the breath clears cleanly without alpha ghosts. */
    tail: 0,
    /** Harmonic air-ripple distortion strength (0.25..2.0). */
    warp: 1,
    /** Cone length in horizontal uv units from apex (-0.71). Kept shorter than rings so rings visibly peel past it. */
    span: 1.14,
  },
  glsl: `vec4 shape(vec2 uv) {
  float invAsp = 1.0 / max(ASPECT, 0.25);
  vec2 apex = vec2(-0.71, 0.0);
  vec2 p = vec2(uv.x - apex.x, uv.y * invAsp);

  float r = length(p);
  float maxR = clamp(p_span, 0.5, 1.38);
  float frontR = maxR * clamp(p_front, 0.0, 1.0);
  float tailR = maxR * clamp(p_tail, 0.0, 1.0);
  // Crisp clean cutoff so no paper-thin crescent sliver lingers in toon/pixel at the end of the cone peel.
  if (frontR <= tailR + 0.055) return vec4(c0, 0.0);

  // Forward polar angle around +x axis; apply harmonic ripple warp to the cone flanks.
  float ang = abs(atan(p.y, max(p.x, 1e-4)));
  float behindApex = step(p.x, -0.02);
  float halfAng = clamp(p_angle, 0.18, 0.92);
  float warpAmt = clamp(p_warp, 0.2, 2.2);

  // Traveling psychic air-shear wave bending the cone silhouette and interior ribs.
  float wavePhase = r * 15.0 - U * 16.0 + PLAY * 6.2831853;
  float shear = sin(wavePhase) * 0.048 * warpAmt * smoothstep(0.06, 0.55, r / maxR);
  // Narrow slightly as the tail peels away so the breath collapses gracefully into the wake.
  float closePinch = 1.0 - 0.18 * clamp(p_tail, 0.0, 1.0);
  float effAng = halfAng * closePinch + shear;

  // Signed distance to the angular cone sector (negative inside) intersected with [tailR, frontR].
  float dAng = (ang - effAng) * max(r, 0.14);
  float dFront = r - frontR;
  float dTail = tailR - r;
  float dApex = -p.x - 0.01;
  float dCone = max(max(dAng, dFront), max(dTail, dApex));
  if (behindApex > 0.5) dCone = max(dCone, length(p));

  float bodyA = fill(dCone);
  // Atmospheric warped-air halo outside the cone on soft themes only.
  float glowA = EDGE * 0.34 * halo(max(dCone, 0.0), 0.10) * (1.0 - clamp(p_tail, 0.0, 1.0));
  float a = max(bodyA, glowA);

  // Rich warped-air harmonic banding inside the cone:
  // - c1 (secondary): deep warped pressure troughs and inner/flank air-shear folds
  // - c0 (primary): luminous sweeping wave crests pouring forward
  // - c2 (accent): crisp high-frequency rim shear & leading wave front
  float rNorm = clamp((r - tailR) / max(frontR - tailR, 0.05), 0.0, 1.0);
  float angNorm = clamp(ang / max(effAng, 0.05), 0.0, 1.0);
  float n = vnoise(vec2(r * 7.8 - U * 6.5, ang * 6.8 + PLAY * 11.0));
  float bands = 0.5 + 0.5 * sin(r * (16.0 + 5.0 * warpAmt) - U * 19.0 + n * 2.4 * warpAmt);
  float bandMask = EDGE < 0.2 ? smoothstep(0.42, 0.58, bands) : smoothstep(0.22, 0.78, bands);

  float flankWeight = smoothstep(0.32, 0.90, angNorm);
  vec3 col = mix(c1, c0, bandMask * (1.0 - 0.52 * flankWeight));
  float rimShear = smoothstep(0.66, 0.98, angNorm) * (0.45 + 0.55 * bands);
  float leadEdge = smoothstep(0.76, 0.98, rNorm);
  float accentMix = clamp(max(rimShear * 0.85, leadEdge * 0.72) * (0.65 + 0.35 * warpAmt * 0.5), 0.0, 1.0);
  col = mix(col, c2, EDGE < 0.2 ? smoothstep(0.36, 0.56, accentMix) : accentMix);

  vec3 outCol = mix(mix(c1, c0, 0.5), inked(col, dCone), bodyA);
  return vec4(outCol, a);
}`,
});

export const psychicWaveRings = defineShape({
  name: 'psychic-wave-rings',
  about:
    'Concentric curved sonic rings peeling off the psychic scream cone rim and widening forward past it along +x: c0 accent crest, c1 secondary body, c2 hot core.',
  thin: 'ringWidth',
  params: {
    /** Cone half-angle in radians (0.24..0.78); rings peel visibly wider off the cone rim. */
    angle: 0.48,
    /** Spacing multiplier between consecutive concentric rings (0.55..1.75). */
    spacing: 1,
    /** Base half-width of each shock ring in uv units. */
    ringWidth: 0.036,
    /** 0..1 forward progression of the peeling ring train. */
    progress: 0.5,
    /** Harmonic wave wobble amplitude (0.25..2.0). */
    warp: 1,
    /** Max forward span from apex in horizontal uv units (extends well past cone so rings peel free). */
    span: 1.44,
  },
  glsl: `vec4 shape(vec2 uv) {
  float invAsp = 1.0 / max(ASPECT, 0.25);
  vec2 apex = vec2(-0.71, 0.0);
  vec2 p = vec2(uv.x - apex.x, uv.y * invAsp);

  float r = length(p);
  float ang = abs(atan(p.y, max(p.x, 1e-4)));
  float halfAng = clamp(p_angle, 0.18, 0.92);
  float maxR = clamp(p_span, 0.5, 1.46);
  float sp = clamp(p_spacing, 0.5, 1.85);
  float baseW = p_ringWidth;
  if (baseW <= 0.001) return vec4(c0, 0.0);

  float bestD = 1e4;
  float bestFront = 0.0;
  float bestWidth = baseW;
  float bestAngT = 0.0;

  // 5 concentric sonic rings peeling off the rim of the cone, separating cleanly and widening outward past the cone front.
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float startP = fi * 0.115 * clamp(sp, 0.6, 1.45);
    float spanP = max(0.58 - 0.02 * fi, 0.36);
    float localT = (p_progress - startP) / spanP;
    if (localT > 0.0 && localT < 1.0) {
      // Smooth outward acceleration so rings visibly peel ahead of the cone and separate cleanly.
      float e = 1.0 - pow(abs(1.0 - localT), 2.0);
      float ringR = mix(0.20, maxR - fi * 0.055 * sp, e);
      // Rings peel wider off the rim of the cone as they travel forward!
      float ringAng = min(1.06, halfAng * (1.02 + 0.36 * e));
      // Smooth even-symmetric harmonic flutter (zero slope at ang = 0 so rings never crease on the centerline).
      float wobble = cos(ang * 8.0) * sin(fi * 2.3 - localT * 11.0) * 0.014 * clamp(p_warp, 0.25, 2.0) * e;
      // Thin smoothly to 0 at end of each ring's life so flat themes vanish with zero grey ghosts or checkerboards.
      float lifeW = sin(3.14159265 * pow(localT, 0.78));
      // Clean crisp cutoff so flat/pixel themes never leave 1-pixel hairlines or stray dots.
      float angT = clamp(ang / max(ringAng, 0.05), 0.0, 1.0);
      float tipTaper = (1.0 - smoothstep(0.58, 1.0, angT));
      float w = baseW * (1.08 - 0.08 * fi) * lifeW * (0.28 + 0.72 * tipTaper);
      float minW = max(EDGE < 0.2 ? 0.0075 : 0.0025, PIXEL * 0.65);
      if (w > minW) {
        float dArc = abs(r - (ringR + wobble)) - w;
        float dCap = (ang - ringAng) * max(r, 0.15);
        float dRing = max(dArc, dCap);
        if (p.x < 0.0) dRing = max(dRing, -p.x);
        if (dRing < bestD) {
          bestD = dRing;
          bestFront = clamp((r - (ringR + wobble)) / max(w, 0.002) * 0.5 + 0.5, 0.0, 1.0);
          bestWidth = w;
          bestAngT = angT;
        }
      }
    }
  }

  if (bestD > 0.32) return vec4(c0, 0.0);

  float pxMin = max(0.0, PIXEL * 0.42);
  float dSolid = bestD - pxMin * 0.25;
  float lineA = fillw(dSolid, 0.32);
  float glowA = EDGE * 0.52 * halo(max(bestD, 0.0), bestWidth * 2.5 + 0.018);
  float a = max(lineA, glowA);

  // Back side of each ring carries c1 (secondary), leading face carries c0 (accent), center crest flashes c2 (core).
  vec3 col = mix(c1, c0, smoothstep(0.28, 0.74, bestFront));
  float crest = (1.0 - abs(bestFront * 2.0 - 1.0)) * (1.0 - 0.45 * bestAngT);
  col = mix(col, c2, smoothstep(0.45, 0.92, crest) * 0.74);

  float inkD = dSolid * max(1.0, 0.11 / max(bestWidth, 1e-4));
  return vec4(mix(col, inked(col, inkD), lineA), a);
}`,
});
