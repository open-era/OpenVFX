// Blindfold debuff shape: a thick band of dark smoky wisps wrapped horizontally around a character's head at eye
// level, turning seamlessly with periodic cylindrical smoke turbulence, briefly thinning to blink and closing again,
// and unwinding sideways on stop. All WGSL-portable (bounded loops, no break/continue, no literal colour vectors).
import { defineShape } from '../core/define.ts';

/**
 * A 3D-curved smoky blindfold band wrapping horizontally around the head at eye level.
 * Samples fbm on a circle (cos(ph), sin(ph)) so organic billowing smoke turns seamlessly around the head at integer
 * `spin` turns per loop period (`U` 0..1) with zero seam. `thin` (0..1) pinches the band across the eyes for periodic
 * blinks; `tight` (0..1) cinch-wraps on open and unwinds sideways on stop so flat/pixel themes close cleanly without ghosts.
 * c0 is the deep shadowed smoke core (secondary), c1 the billowing smoky wisps (primary), c2 the cursed rim & blink glint (accent).
 */
export const blindBand = defineShape({
  name: 'blind-band',
  about: 'A thick smoky blindfold band wrapped around eye level that turns seamlessly, blinks thin, and unwinds on stop.',
  params: {
    bandH: 0.40,
    spin: 1.0,
    phase: 0.0,
    thin: 1.0,
    tight: 1.0,
    smoke: 0.75,
    soft: 1.0,
    drift: 0.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float tight = clamp(p_tight, 0.0, 1.0);
  float thin = clamp(p_thin, 0.12, 1.0);
  float vis = step(mix(0.16, 0.02, p_soft), tight);

  // During stop unwind (tight -> 0), the smoky band drifts sideways as it uncoils and blows away.
  float blow = (1.0 - tight) * p_drift;
  vec2 p = vec2(uv.x - blow, uv.y);

  // Horizontal span of the wrap around the head, leaving generous room inside quad borders (quadEdge == 0).
  float rx = 0.72 * (0.45 + 0.55 * tight);
  float nx = clamp(p.x / max(rx, 0.05), -1.0, 1.0);
  float endCap = sqrt(max(0.0, 1.0 - nx * nx));

  // Cylindrical angle across the front of the head; advances exact multiples of TAU over U for 100% seamless loops.
  float tau = 6.2831853;
  float theta = asin(nx);
  float ph = theta - p_spin * U * tau + p_phase * tau;
  float phBack = -theta - p_spin * U * tau + p_phase * tau + 2.1;

  // Bounded seed offset for organic smoke turbulence sampled on a periodic circle (cos(ph), sin(ph)).
  float sSeed = fract(PLAY * 17.31) * 4.0;
  vec2 cyl = vec2(cos(ph), sin(ph));
  float nTop = fbm(cyl * 1.55 + vec2(sSeed, 1.3));
  float nBot = fbm(cyl * 1.65 + vec2(sSeed + 3.1, -1.7));
  float nTex = fbm(cyl * 2.15 + vec2(sSeed + 1.4, p.y * 2.4));

  // Gentle 3D downward wrap arc across the front of the face, and a recessed upper wrap behind the head.
  float frontY = -0.13 * endCap * endCap;
  float backY = 0.16 * endCap * endCap;

  // Billowing smoky undulations along the top and bottom edges of the blindfold.
  float curl = p_smoke * (0.55 + 0.45 * tight);
  float waveTop = ((nTop - 0.42) * 0.28 + 0.045 * sin(ph * 3.0 + 0.5)) * curl * endCap;
  float waveBot = ((nBot - 0.42) * 0.28 + 0.045 * cos(ph * 3.0 - 0.8)) * curl * endCap;

  // Thick across the eyes, rounding smoothly around the temples (no flat vertical cut); pinches at center during blink.
  float templeRound = smoothstep(0.0, 0.28, endCap);
  float eyePinch = mix(1.0, thin, endCap * endCap);
  float halfH = p_bandH * tight * eyePinch * templeRound * (0.48 + 0.52 * endCap);

  // Exact Euclidean distance to front blindfold wrap (negative inside, smooth curved halo at corners — no vertical streaks).
  float dVert = max((p.y - frontY) - (halfH + waveTop * templeRound), -(p.y - frontY) - (halfH + waveBot * templeRound));
  float dSide = abs(p.x) - rx;
  vec2 qFront = vec2(dSide, dVert);
  float dFront = length(max(qFront, 0.0)) + min(max(dSide, dVert), 0.0);

  // Subtle recessed back-of-head wrap arc with exact Euclidean distance.
  float backHalfH = p_bandH * 0.36 * tight * templeRound * (0.35 + 0.65 * endCap);
  float backWave = 0.032 * sin(phBack * 3.0 + 0.6) * curl * templeRound;
  float dBackV = abs(p.y - backY - backWave) - backHalfH;
  float dBackS = abs(p.x) - rx * 0.98;
  vec2 qBack = vec2(dBackS, dBackV);
  float dBack = length(max(qBack, 0.0)) + min(max(dBackS, dBackV), 0.0);

  float edgeGuard = (1.0 - smoothstep(0.80, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.96, abs(uv.y)));
  float frontBody = fillw(dFront, 0.30) * vis * edgeGuard;
  float backBody = fillw(dBack, 0.28) * vis * edgeGuard * (1.0 - frontBody);

  // Swirling dark smoky interior with billowing primary folds and cursed accent rim/blink shimmer.
  float relY = (p.y - frontY) / max(halfH, 0.04);
  float swirl = smoothstep(0.28, 0.78, nTex * 0.72 + (0.5 + 0.5 * sin(ph * 2.0 + relY * 2.8)) * 0.28);

  // Deep shadowed smoke core hiding the eyes (darkened c0 so it reads genuinely dark while staying 100% recolourable).
  float eyeShadow = (1.0 - smoothstep(0.08, 0.95, abs(relY))) * (0.55 + 0.45 * endCap);
  vec3 deepBody = mix(c0 * 0.82, c0 * 0.38, eyeShadow);

  float edgeRim = fillw(abs(dFront + 0.042 * tight) - 0.040 * tight, 0.20) * frontBody;
  float blinkSlit = (1.0 - thin) * (1.0 - smoothstep(0.0, 0.48, abs(relY))) * endCap * frontBody;
  vec3 frontCol = mix(deepBody, c1, swirl * 0.62 * (1.0 - 0.35 * eyeShadow));
  frontCol = mix(frontCol, c2, clamp(edgeRim * 0.78 + blinkSlit * 0.95, 0.0, 0.95));
  frontCol = inked(frontCol, dFront * 0.85);

  vec3 backCol = inked(mix(c0 * 0.42, c1 * 0.62, 0.32), dBack * 0.85);

  float solidBody = frontBody + backBody;
  vec3 bodyCol = (frontCol * frontBody + backCol * backBody) / max(solidBody, 1e-4);

  // Soft themes get a smoky outer aura curling off the blindfold; flat/pixel themes stay crisp and ghost-free.
  float dAll = min(dFront, dBack);
  float haloA = p_soft * halo(max(dAll, 0.0), 0.28 * (0.5 + 0.5 * tight)) * vis * edgeGuard * (0.52 + 0.28 * nTex);
  vec3 haloCol = mix(c0 * 0.85, c1, 0.52);
  haloCol = mix(haloCol, c2, 0.28 * smoothstep(0.45, 0.82, nTex));

  float a = solidBody + haloA * (1.0 - solidBody);
  vec3 rgb = (bodyCol * solidBody + haloCol * haloA * (1.0 - solidBody)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});
