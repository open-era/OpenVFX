import { defineShape } from '../core/define.ts';

/**
 * Retro spring hopper stick frame: squishing rubber foot cap, rider foot plates atop the coil, telescoping shaft & T-handle.
 * Draws in isotropic world units (uv * SIZE) scaled by p_scale so close-shrink never clips the quad.
 * c0: metal stem & frame (secondary), c1: rubber foot cap, foot treads & handle grips (primary), c2: metallic sheen (core / primary).
 */
export const hopperStickFrame = defineShape({
  name: 'hopper-stick-frame',
  about: 'A retro spring hopper shaft with a squishing rubber foot cap, wide rider foot plates and a T-bar handle.',
  params: {
    stickH: 2.2,
    squash: 0.0,
    footY: -1.14,
    scale: 1.0,
    glow: 0.7,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sc = clamp(p_scale, 0.0, 2.0);
  if (sc <= 0.02) {
    return vec4(0.0);
  }
  float H = max(p_stickH * sc, 0.05);
  vec2 wp = uv * SIZE;
  float y = (wp.y - p_footY * sc) / H;
  float x = wp.x / H;
  float sq = clamp(p_squash, 0.0, 0.9);

  // Rider's weight pushes T-handle and foot plates down together, compressing the steel coil underneath.
  float topY = mix(0.96, 0.58, sq);
  float pegY = mix(0.64, 0.35, sq);

  // 1. Rubber foot cap resting at y = 0: flattens and bulges wider under weight.
  float footW = 0.095 * (1.0 + 0.58 * sq);
  float footH = 0.052 * (1.0 - 0.36 * sq);
  vec2 fq = abs(vec2(x, y - footH)) - vec2(footW, footH);
  float dFoot = length(max(fq, vec2(0.0))) + min(max(fq.x, fq.y), 0.0) - 0.022;

  // 2. Central telescoping vertical shaft from foot cap up to T-handle.
  float shaftY = clamp(y, footH * 1.4, topY);
  float dShaft = length(vec2(x, y - shaftY)) - 0.042;

  // 3. Wide rider foot plates sitting right atop the steel coil collar with rubber tread pads.
  float pegX = clamp(abs(x), 0.03, 0.28);
  float dPegs = length(vec2(abs(x) - pegX, y - pegY)) - 0.034;
  float treadX = clamp(abs(x), 0.14, 0.29);
  float dTreads = length(vec2(abs(x) - treadX, y - (pegY + 0.014))) - 0.030;

  // 4. Retro T-bar handle crossbar + rubber end grips at topY.
  float barX = clamp(abs(x), 0.0, 0.29);
  float dBar = length(vec2(abs(x) - barX, y - topY)) - 0.036;
  float gripX = clamp(abs(x), 0.16, 0.31);
  float dGrips = length(vec2(abs(x) - gripX, y - topY)) - 0.052;

  float dFrame = min(min(dShaft, dPegs), dBar);
  float dRubber = min(min(dFoot, dGrips), dTreads);
  float dAll = min(dFrame, dRubber);

  float uvScale = H / max(SIZE.y, 1e-4);
  float dFrameUV = dFrame * uvScale;
  float dRubberUV = dRubber * uvScale;
  float dAllUV = dAll * uvScale;

  // Metallic highlight down left side of stem & top edge of handle/pegs.
  float metalSpec = (1.0 - smoothstep(-0.04, 0.02, x)) * 0.55;
  vec3 frameCol = mix(c0, c2, metalSpec * 0.55);
  frameCol = inked(frameCol, dFrameUV);

  vec3 rubberCol = mix(c1, c2, (1.0 - smoothstep(-0.04, 0.03, x)) * 0.32);
  rubberCol = inked(rubberCol, dRubberUV);

  float aFrame = fillw(dFrameUV, 0.22);
  float aRubber = fillw(dRubberUV, 0.22);
  float aBody = max(aFrame, aRubber);
  vec3 col = mix(frameCol, rubberCol, clamp(aRubber / max(aBody, 1e-4), 0.0, 1.0));

  float softHalo = EDGE * 0.36 * p_glow * halo(max(dAllUV, 0.0), 0.12);
  float a = max(aBody, softHalo);
  vec3 finalCol = mix(c1, col, clamp(aBody / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/**
 * Stacked steel helical coil rings of the spring hopper beneath the rider foot plates.
 * Compresses into a tight touching stack of rings, then springs apart in a bottom-to-top ripple wave.
 * c0: bright steel coil rings (primary), c1: coil underside shadow (secondary), c2: traveling rebound ripple sheen (accent).
 */
export const hopperSteelCoil = defineShape({
  name: 'hopper-steel-coil',
  about: 'Stacked steel hopper coil rings that squash tight together and spring apart in an upward ripple.',
  params: {
    rings: 6.0,
    stickH: 2.2,
    coilW: 0.34,
    squash: 0.0,
    ripple: 0.0,
    footY: -1.14,
    scale: 1.0,
    sheen: 1.0,
    glow: 0.75,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sc = clamp(p_scale, 0.0, 2.0);
  if (sc <= 0.02) {
    return vec4(0.0);
  }
  float H = max(p_stickH * sc, 0.05);
  vec2 wp = uv * SIZE;
  float y = (wp.y - p_footY * sc) / H;
  float x = wp.x / H;

  float nRings = clamp(floor(p_rings + 0.5), 4.0, 7.0);
  float wHalf = clamp((p_coilW * sc) / H, 0.07, 0.32);
  float sq = clamp(p_squash, 0.0, 0.9);
  float rip = clamp(p_ripple, 0.0, 1.0);

  // Coil spans from just above the rubber foot cap up to right beneath the rider foot plates!
  float yBot = 0.11;
  float yTopRest = 0.59;
  float yTopSquash = 0.30;
  float wireR = clamp(0.036 * (6.0 / max(nRings, 4.0)) * (1.0 + 0.12 * sq), 0.024, 0.044);

  float dCoil = 10.0;
  float bestGlow = 0.0;
  float bestShade = 0.0;

  // Bounded 7-step loop (strictly <= 8 steps, no break/continue) for exact overlapping steel rings.
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float onRing = step(fi, nRings - 0.5);
    float frac = fi / max(nRings - 1.0, 1.0);

    // Bottom-to-top rebound ripple: lower rings spring upward first, sending a kinetic wave up to the handle!
    float localRip = sin(clamp((rip * 1.55 - frac * 0.55), 0.0, 1.0) * 3.1415926);
    float ySquashed = mix(yBot, yTopSquash, frac);
    float yRest = mix(yBot, yTopRest, frac);
    float yRing = mix(yRest, ySquashed, sq) + localRip * 0.052 * (1.0 - 0.3 * sq);

    // Helical pitch slant so each ring reads as a continuous coiled steel spring.
    float slant = 0.026 * (1.0 - 0.55 * sq);
    float rx = clamp(x, -wHalf, wHalf);
    float ry = yRing + (rx / max(wHalf, 0.05)) * slant;
    float dRing = length(vec2(x - rx, y - ry)) - wireR;

    float isCloser = step(dRing, dCoil) * onRing;
    dCoil = mix(dCoil, dRing, isCloser);
    float ringShade = smoothstep(wireR, -wireR, y - ry);
    bestShade = mix(bestShade, ringShade, isCloser);
    float ringWave = max(localRip * 0.95, sq * 0.45 * (1.0 - frac * 0.35));
    bestGlow = mix(bestGlow, ringWave, isCloser);
  }

  float uvScale = H / max(SIZE.y, 1e-4);
  float dUV = dCoil * uvScale;

  // Metallic cylindrical coil shading: primary body, secondary underside, crisp accent upper sheen & rebound wave!
  vec3 col = mix(c0, c1, 0.38 * bestShade);
  float specLine = (1.0 - smoothstep(0.08, 0.55, bestShade)) * smoothstep(wHalf * 1.15, 0.0, abs(x));
  col = mix(col, c2, clamp(bestGlow * (0.50 + 0.50 * p_sheen) + specLine * 0.62, 0.0, 0.96));
  col = inked(col, dUV);

  float aBody = fillw(dUV, 0.20);
  float softHalo = EDGE * 0.44 * p_glow * (0.65 + 0.45 * bestGlow) * halo(max(dUV, 0.0), 0.13);
  float a = max(aBody, softHalo);
  vec3 finalCol = mix(c2, col, clamp(aBody / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/**
 * Ground contact pad & kinetic rebound shock ring right beneath the hopper's rubber foot cap.
 * Drawn as a sleek ground oval so it reads as a pavement contact shadow even before side-view squash.
 * c0: ground compression shadow disc (secondary), c1: rebound shock ring (accent), c2: inner contact glow (primary).
 */
export const hopperGroundPad = defineShape({
  name: 'hopper-ground-pad',
  about: 'A ground contact shadow and rebound shock ring under a spring hopper foot.',
  params: {
    radius: 0.58,
    squash: 0.0,
    ringR: 0.35,
    ringW: 0.08,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = p_radius * (0.76 + 0.24 * clamp(p_squash, 0.0, 1.0));
  float dPad = r - rad;

  // Permanent crisp outer accent rim on the pavement pad plus expanding rebound shock ring.
  float dEdgeRim = abs(r - rad * 0.84) - 0.06;
  float edgeMask = fillw(dEdgeRim, 0.16);
  float dRing = abs(r - p_ringR) - p_ringW * 0.5;
  float ringMask = fillw(dRing, 0.16) * step(0.01, p_ringW);

  vec3 padCol = mix(c2, c0, smoothstep(0.0, rad, r));
  padCol = mix(padCol, c1, max(edgeMask * 0.88, ringMask * 0.95));
  padCol = inked(padCol, dPad);

  float aPad = fillw(dPad, 0.30) * mix(1.0, 0.62, smoothstep(0.15, 0.35, EDGE));
  float aRing = ringMask;
  float aBody = max(aPad, aRing);
  float softHalo = EDGE * 0.34 * halo(max(min(dPad, dRing), 0.0), 0.15);
  float a = max(aBody, softHalo);
  vec3 col = mix(padCol, c1, clamp(aRing / max(aBody, 1e-4), 0.0, 1.0));
  vec3 finalCol = mix(c1, col, clamp(aBody / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});
