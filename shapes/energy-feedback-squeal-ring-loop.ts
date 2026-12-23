// Custom WGSL-portable shapes for energy.feedback-squeal-ring-loop:
//  - micCapsuleGrille: handheld dynamic mic capsule with woven wire mesh, equatorial chrome collar,
//    tapered neck stub, and an internal optical lens core that blooms past the grille on each loop pass.
//  - squealPickupRings: concentric looping acoustic feedback wavefronts with angular standing-wave shimmer
//    and a directional cardioid pickup reticle.
import { defineShape } from '../core/define.ts';

export const micCapsuleGrille = defineShape({
  name: 'energy-feedback-mic-capsule-grille',
  about:
    'A handheld microphone capsule and wire grille catching feedback light: c0 blazing internal optical lens core, ' +
    'c1 energized dome and spillover rim, and c2 woven wire mesh lattice, equatorial collar and handle neck.',
  params: {
    /** Feedback gain driving internal core brightness and mesh spillover, 0.4..1.8. */
    gain: 1.0,
    /** Optical lens bloom reaching outside the capsule grille, 0.3..1.8. */
    bloom: 1.0,
    /** Seamless per-loop pulse phase multiplier (whole number). */
    cycles: 1.0,
  },
  glsl: `
vec4 micOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float flatMode = (uStyle.x > 0.5 || EDGE < 0.08) ? 1.0 : 0.0;
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float pulse = 0.5 + 0.5 * sin(6.2831853 * U * cyc - 0.6);
  float gainAmt = clamp(p_gain, 0.3, 2.0);
  float bloomAmt = clamp(p_bloom, 0.2, 2.0);

  // Mic capsule dome (slightly ovoid) centered at (0, 0.08).
  vec2 domeUv = (uv - vec2(0.0, 0.08)) / vec2(0.54, 0.58);
  float dDome = (length(domeUv) - 1.0) * 0.54;

  // Tapered handle neck collar stub beneath the capsule grille.
  vec2 nUv = uv - vec2(0.0, -0.56);
  float neckW = mix(0.24, 0.16, clamp((-nUv.y + 0.14) / 0.34, 0.0, 1.0));
  float dNeck = max(abs(nUv.x) - neckW, abs(nUv.y) - 0.17);

  float dBody = min(dDome, dNeck);
  float bodyA = fill(dBody);

  // Optical lens bloom spilling outside the grille on glowing themes, fading cleanly inside quad bounds.
  float edgeMask = 1.0 - smoothstep(0.72, 0.94, length(uv));
  float spillR = clamp(0.18 + 0.14 * bloomAmt, 0.14, 0.36);
  float auraA = EDGE * (0.34 + 0.36 * pulse) * bloomAmt * halo(max(dDome, 0.0), spillR) * edgeMask;
  vec4 outCol = vec4(mix(c1, c0, 0.45 + 0.35 * pulse), clamp(auraA, 0.0, 1.0));

  // Internal acoustic lens heart glowing behind the wire mesh, pulsing brightly on each feedback pass.
  float rDome = length(domeUv);
  float coreR = clamp(0.34 + 0.36 * gainAmt * (0.45 + 0.55 * pulse), 0.24, 0.96);
  float innerGlow = smoothstep(coreR, 0.06, rDome);
  if (flatMode > 0.5) innerGlow = step(0.40, innerGlow) * 0.85 + step(0.72, innerGlow) * 0.15;

  // Diagonal woven wire-mesh grille pattern over the capsule dome.
  vec2 meshP = (uv - vec2(0.0, 0.08)) * 18.0;
  float diag1 = abs(fract((meshP.x + meshP.y) * 0.5) - 0.5);
  float diag2 = abs(fract((meshP.x - meshP.y) * 0.5) - 0.5);
  float wireLine = min(diag1, diag2);
  float wireThickness = mix(0.092, 0.115, flatMode);
  float isWire = 1.0 - smoothstep(wireThickness - 0.028, wireThickness + 0.028, wireLine);
  float inDome = fill(dDome);

  // Equatorial chrome collar band across the capsule midpoint and lower neck ring.
  float collarBand = 1.0 - smoothstep(0.036, 0.054, abs(uv.y - 0.06));
  float neckMask = step(dNeck, dDome + 0.01);

  // Specular curved optical lens crescent on the upper-left of the capsule.
  vec2 specUv = domeUv - vec2(-0.28, 0.28);
  float specArc = (1.0 - smoothstep(0.08, 0.34, length(specUv))) * smoothstep(0.32, 0.65, rDome) * (0.58 + 0.42 * bloomAmt);
  if (flatMode > 0.5) specArc = step(0.36, specArc);

  // Composite capsule colour from c2 (frame/mesh), c1 (energized dome), c0 (hot lens core + specular).
  vec3 cellCol = mix(c1, c0, clamp(innerGlow * (0.70 + 0.30 * pulse), 0.0, 1.0));
  vec3 domeCol = mix(cellCol, c2, isWire * mix(0.65, 0.78, flatMode) * (1.0 - innerGlow * 0.52));
  domeCol = mix(domeCol, mix(c2, c1, 0.35), collarBand * 0.85);
  domeCol = mix(domeCol, c0, clamp(specArc * 0.88, 0.0, 1.0));

  // Neck collar uses c2 with a subtle c1 rim highlight.
  float neckLight = (1.0 - smoothstep(-0.05, 0.22, nUv.x)) * 0.45;
  vec3 neckCol = mix(c2, c1, neckLight);
  vec3 bodyCol = mix(domeCol, neckCol, neckMask * (1.0 - inDome * 0.7));

  // Crisp glowing rim highlight right around the grille edge when bloom spills past the mesh.
  float rimLine = stroke(dDome + 0.016, 0.024) * clamp(0.45 + 0.42 * bloomAmt * (0.6 + 0.4 * pulse), 0.0, 1.0);
  bodyCol = mix(bodyCol, mix(c1, c0, 0.55), rimLine * (1.0 - neckMask));
  bodyCol = inked(bodyCol, dBody);

  outCol = micOver(vec4(bodyCol, bodyA), outCol);
  return outCol;
}`,
});

export const squealPickupRings = defineShape({
  name: 'energy-feedback-squeal-rings',
  about:
    'Concentric looping acoustic feedback squeal rings radiating around a microphone capsule with angular standing-wave ' +
    'shimmer and cardinal pickup ticks: c0 outer/accent waves, c1 mid resonance bands, c2 hot inner crest.',
  params: {
    /** Number of concentric feedback waves visible across the pickup field, 2..5. */
    rings: 3.0,
    /** Harsh angular standing-wave edge shimmer amplitude, 0.25..1.8. */
    shimmer: 1.0,
    /** Feedback gain thickening and brightening the resonance crests, 0.4..1.8. */
    gain: 1.0,
    /** Optical lens bloom softening and boosting outer ring glow, 0.3..1.8. */
    bloom: 1.0,
  },
  glsl: `
vec4 ringOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float flatMode = (uStyle.x > 0.5 || EDGE < 0.08) ? 1.0 : 0.0;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float nRings = clamp(floor(p_rings + 0.5), 2.0, 5.0);
  float shim = clamp(p_shimmer, 0.2, 2.0);
  float gainAmt = clamp(p_gain, 0.3, 2.0);
  float bloomAmt = clamp(p_bloom, 0.2, 2.0);

  // Standing-wave angular modulation creates the harsh acoustic squeal shimmer along each ring.
  float harmonic = 10.0 + 4.0 * nRings;
  float ripple = sin(ang * harmonic + 6.2831853 * U * 2.0) * 0.014 * shim * smoothstep(0.24, 0.78, r)
    + cos(ang * (harmonic * 0.5) - 6.2831853 * U) * 0.009 * shim * smoothstep(0.28, 0.80, r);
  float rMod = r + ripple;

  // Radial band envelope: opens outside the capsule and fades cleanly before quad edges.
  float bandEnv = smoothstep(0.20, 0.30, r) * (1.0 - smoothstep(0.70, 0.86, r));

  // Seamless outward-travelling concentric feedback waves (exact whole-period U loop).
  float phase = fract(rMod * nRings * 1.42 - U);
  float dWave = abs(phase - 0.5) / (nRings * 1.42);
  float lineW = mix(
    clamp(0.018 + 0.011 * gainAmt, 0.016, 0.036),
    clamp(0.028 + 0.012 * gainAmt, 0.026, 0.044),
    flatMode
  );
  float waveStroke = stroke(dWave, lineW) * bandEnv;
  float waveHalo = EDGE * 0.42 * bloomAmt * halo(dWave, lineW * 3.8) * bandEnv;

  // Outer cardioid-inspired pickup reticle boundary ring with 4 crisp cardinal acoustic notch ticks.
  float reticleR = 0.74 + 0.022 * sin(6.2831853 * U) * gainAmt + 0.012 * shim * sin(ang * 16.0 - 6.2831853 * U);
  float dReticle = r - reticleR;
  float retW = mix(0.016 + 0.006 * bloomAmt, 0.026 + 0.006 * bloomAmt, flatMode);
  float reticleA = stroke(dReticle, retW) * (0.68 + 0.32 * smoothstep(0.2, 1.4, bloomAmt));

  // Four cardinal acoustic pickup bracket ticks around the reticle.
  vec2 aUv = abs(uv);
  float axisDist = min(aUv.x, aUv.y);
  float tickSpan = step(0.66, r) * step(r, 0.82);
  float tickA = stroke(axisDist, mix(0.015, 0.020, flatMode)) * tickSpan * 0.9;

  // Blend colour cleanly from hot c2 inner crest -> c1 mid resonance -> c0 outer squeal edge.
  float radialT = clamp((r - 0.22) / 0.56, 0.0, 1.0);
  vec3 waveCol = mix(c2, mix(c1, c0, smoothstep(0.24, 0.78, radialT)), smoothstep(0.06, 0.52, radialT));
  vec3 retCol = mix(c0, c2, 0.35 + 0.30 * sin(6.2831853 * U));

  // On toon/pixel themes, apply a delicate outer ink hairline only along the rings (never darkening tick tips).
  vec3 tickCol = mix(c0, c2, 0.45);
  if (uStyle.z > 0.0 && uStyle.x < 0.5) {
    float wEdge = smoothstep(lineW - 0.009, lineW - 0.002, dWave);
    float rEdge = smoothstep(retW - 0.008, retW - 0.002, abs(dReticle)) * step(abs(dReticle), retW + 0.012);
    waveCol = mix(waveCol, INK, wEdge * 0.78);
    retCol = mix(retCol, INK, rEdge * 0.78);
  }

  vec4 outCol = vec4(mix(c0, c1, 0.4), clamp(waveHalo, 0.0, 1.0));
  outCol = ringOver(vec4(waveCol, clamp(waveStroke, 0.0, 1.0)), outCol);
  outCol = ringOver(vec4(retCol, clamp(reticleA, 0.0, 1.0)), outCol);
  outCol = ringOver(vec4(tickCol, clamp(tickA, 0.0, 1.0)), outCol);
  return outCol;
}`,
});
