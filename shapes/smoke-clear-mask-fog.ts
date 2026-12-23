// Shapes for the clear mask breathing fog effect: a transparent contoured polycarbonate face mask with
// translucent silicone perimeter gasket, side strap fasteners, subtle nose-cup arch and curved acrylic glare,
// plus a rhythmic warm-breath condensation cloud that blooms outward on each exhale and evaporates inward on inhale.
import { defineShape } from '../core/define.ts';

// Shared ergonomic clear face-mask SDF: contoured transparent face shield with wide curved brow,
// subtle temple/cheek taper, and rounded ergonomic chin — unmistakably a wearable clear face mask.
const CLEAR_MASK_SDF_GLSL = `
float clearMaskSdf(vec2 uv, float hw, float hh) {
  float yNorm = clamp(uv.y / max(hh, 0.05), -1.0, 1.0);
  // Broad forehead/brow shield (+0.14 at top), subtle cheekbone contour, ergonomic tapered chin (-0.18 at bottom).
  float wAtY = hw * (0.94 + 0.14 * yNorm - 0.06 * yNorm * yNorm - 0.04 * (1.0 - smoothstep(-0.95, -0.15, yNorm)));
  vec2 q = abs(vec2(uv.x / max(wAtY, 0.05), uv.y / max(hh, 0.05))) + vec2(0.0001);
  // Slightly squarer brow arch (higher exponent on top) and smoother rounded chin (lower exponent on bottom).
  float pExp = mix(2.15, 2.85, smoothstep(-0.2, 0.65, yNorm));
  float r = pow(pow(q.x, pExp) + pow(q.y, pExp), 1.0 / pExp);
  return (r - 1.0) * min(hw, hh);
}`;

/** Clear contoured face mask shell: c0 perimeter gasket & brow band, c1 inner bevel & nose-cup, c2 curved glass sheen. */
export const clearMaskShell = defineShape({
  name: 'clear-mask-shell',
  about: 'A transparent contoured protective face mask with brow band, silicone perimeter gasket, temple strap anchors, lower nose-bridge contour and curved acrylic reflection.',
  params: {
    /** Outer mask half-width in uv units (leave margin for temple strap anchors and soft halo). */
    halfW: 0.58,
    /** Outer mask half-height in uv units. */
    halfH: 0.74,
    /** Perimeter silicone gasket thickness multiplier. */
    rimSeal: 0.85,
    /** Sweeping specular gleam during stop clear-out (0 idle .. 1 bright clear sweep). */
    clearGleam: 0,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
    /** Per-play random glare offset. */
    phase: 0,
  },
  glsl: `${CLEAR_MASK_SDF_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float flatStep = step(0.5, S);
  float hw = p_halfW;
  float hh = p_halfH;

  float dMask = clearMaskSdf(uv, hw, hh);
  // Temple elastic strap anchor clips angled gently at the upper sides so it immediately reads as a wearable mask.
  vec2 lugP = vec2(abs(uv.x) - hw * 1.03, uv.y - hh * 0.24);
  vec2 lugQ = abs(lugP) - vec2(0.068, 0.072);
  float dLug = length(max(lugQ, 0.0)) + min(max(lugQ.x, lugQ.y), 0.0) - 0.022;
  // Compact lower chin exhale-valve baffle tab at the bottom rim.
  vec2 chinP = vec2(uv.x, uv.y + hh * 0.98);
  vec2 chinQ = abs(chinP) - vec2(0.11, 0.036);
  float dChin = length(max(chinQ, 0.0)) + min(max(chinQ.x, chinQ.y), 0.0) - 0.018;
  float dOuter = min(min(dMask, dLug), dChin);

  // Thicker ergonomic forehead brow-band across the top, sleek translucent silicone gasket along cheeks & chin.
  float browExtra = 0.055 * smoothstep(hh * 0.35, hh * 0.85, uv.y);
  float rimThick = 0.064 + 0.028 * clamp(p_rimSeal, 0.3, 1.6) + browExtra;
  float dInner = clearMaskSdf(uv, hw - (0.064 + 0.028 * clamp(p_rimSeal, 0.3, 1.6)), hh - rimThick);
  float dGasket = max(dOuter, -dInner);

  // Crisp inner silicone seal lip.
  float dBevel = abs(dInner) - max(0.019, 0.72 * PIXEL);

  // Subtle translucent sculpted nose-bridge arch (gentle upper arc only, never a closed loop) inside the lower mask.
  vec2 cupP = (uv - vec2(0.0, -hh * 0.56)) / vec2(hw * 0.58, hh * 0.36);
  float dCup = abs(length(cupP) - 0.85) * (hw * 0.42) - max(0.013, 0.55 * PIXEL);
  float cupArc = step(-hh * 0.48, uv.y) * step(uv.y, -hh * 0.2) * step(abs(uv.x), hw * 0.44) * fillw(dInner, hh * 0.65);

  // Small twin exhale-vent louvers on the lower chin baffle.
  float inVent = step(abs(uv.x), 0.09) * step(-hh * 1.03, uv.y) * step(uv.y, -hh * 0.92);
  float ventSlit = inVent * step(abs(fract(uv.x * 24.0 + 0.5) - 0.5), 0.24);

  // Sleek curved acrylic glass specular reflection nestled cleanly inside the upper-left dome of the clear shield.
  float inWindow = fillw(dInner, hh * 0.75);
  float sweepOn = step(0.01, p_clearGleam);
  vec2 arcC = (uv - vec2(-hw * 0.02, hh * 0.04)) / vec2(hw * 0.78, hh * 0.78);
  float arcR = length(arcC);
  float ang = atan(arcC.y, arcC.x);
  // Upper-left quadrant around 2.22 rad (~127 deg), cleanly inset from the forehead brow band.
  float angOff = ang - (2.22 + 0.08 * sin(6.2831853 * (U + p_phase)));
  float arcSpan = 1.0 - smoothstep(0.18, 0.52, abs(angOff));
  float arcMain = (1.0 - smoothstep(0.018, 0.068, abs(arcR - 0.66))) * arcSpan;
  float arcDot = (1.0 - smoothstep(0.015, 0.052, abs(arcR - 0.66))) * (1.0 - smoothstep(0.06, 0.16, abs(angOff - 0.56)));
  float idleGlare = max(arcMain, arcDot * 0.9);

  // Stop clear-out: crisp diagonal gleam sweeping smoothly across the freshly cleared mask glass.
  float diag = uv.x * 0.76 + uv.y * 0.42 - 0.12 * uv.y * uv.y;
  float sweepX = -0.82 + 1.64 * p_clearGleam;
  float sweepBand = (1.0 - smoothstep(0.02, 0.13, abs(diag - sweepX))) * (1.0 - smoothstep(hh * 0.36, hh * 0.82, abs(uv.y)));
  float glareField = mix(idleGlare, max(idleGlare * 0.45, sweepBand), sweepOn);

  float inGasket = fill(dGasket);
  float onBevel = fillw(dBevel, 0.06);
  float onCup = fillw(dCup, 0.05) * cupArc;
  float onLug = fillw(dLug, 0.08) * (1.0 - fillw(dMask, 0.08));
  float onChin = fillw(dChin, 0.08) * (1.0 - fillw(dMask, 0.08));

  // Clear acrylic Fresnel rim tint: nearly invisible in the clean middle, gentle edge sheen near the rim (soft themes only).
  float distFromRim = max(-dInner, 0.0);
  float fresnel = (1.0 - smoothstep(0.0, 0.28, distFromRim)) * inWindow;
  float softGlassA = (1.0 - flatStep) * inWindow * (0.06 + 0.34 * fresnel);

  float glareA = mix(glareField * mix(0.62, 0.88, sweepOn), step(0.42, glareField), flatStep) * inWindow;
  // Keep nose-cup subtle in soft/toon and skip cluttered sub-pixel lines in pixel art.
  float cupA = mix(onCup * 0.34, onCup * step(PIXEL, 0.012) * 0.72, flatStep);

  // Colour painting across c0 (silicone gasket, brow band, glass Fresnel edge & outer halo), c1 (inner bevel, strap accents, nose cup), c2 (glass glare).
  float shade = 0.84 + 0.26 * smoothstep(-hh, hh, uv.y - uv.x * 0.22);
  vec3 gasketCol = mix(c0 * shade, c1 * (0.88 + 0.14 * shade), clamp(onLug * 0.55 + onBevel * 0.42 + onChin * 0.4, 0.0, 1.0));
  gasketCol = mix(gasketCol, c2, ventSlit * 0.65);
  vec3 glassCol = mix(c0 * 0.96, c2, clamp(glareField * 0.88 + sweepOn * 0.2, 0.0, 1.0));

  float windowPartA = max(max(softGlassA, glareA), cupA);
  float bodyA = max(max(inGasket, onBevel * 0.92), windowPartA);

  float haloA = (1.0 - flatStep) * smoothstep(0.15, 0.3, EDGE) * 0.34 * halo(max(dOuter, 0.0), 0.12);
  float edgeMask = 1.0 - smoothstep(0.88, 0.995, max(abs(uv.x), abs(uv.y)));
  float a = max(bodyA, haloA * edgeMask);

  vec3 baseCol = mix(glassCol, gasketCol, clamp(inGasket / max(bodyA, 1e-4), 0.0, 1.0));
  baseCol = mix(baseCol, c1, clamp(onCup * 0.68 * (1.0 - inGasket), 0.0, 1.0));
  baseCol = mix(baseCol, c2, clamp(glareA * 0.85 * (1.0 - inGasket), 0.0, 1.0));

  // Ink the solid outer gasket, brow band and strap fasteners while keeping interior glass reflections crisp.
  float inkMask = clamp(inGasket + onLug + onChin, 0.0, 1.0);
  vec3 solidCol = mix(baseCol, inked(baseCol, dOuter), inkMask);
  vec3 outCol = mix(c0, solidCol, clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, clamp(a, 0.0, 1.0));
}`,
});

/** Rhythmic breathing fog cloud condensing on the inside of the clear mask: c0 main fog, c1 damp mist border, c2 warm exhale core. */
export const maskBreathCloud = defineShape({
  name: 'mask-breath-cloud',
  about: 'A warm-breath condensation cloud blooming upward from the lower mouth/nose zone inside a clear mask and evaporating back on each inhale.',
  params: {
    /** Outer mask half-width matching clearMaskShell. */
    halfW: 0.58,
    /** Outer mask half-height matching clearMaskShell. */
    halfH: 0.74,
    /** Perimeter gasket thickness matching clearMaskShell. */
    rimSeal: 0.85,
    /** Fog thickness and opacity. */
    density: 1,
    /** How far upward and outward across the clear mask each exhale spreads. */
    spread: 0.9,
    /** Whole exhale-inhale cycles per layer period (0 holds steady condensation mist). */
    cycles: 2,
    /** Opening bloom progress 0..1. */
    grow: 1,
    /** Evaporation clear-out progress on stop (0 fogged .. 1 fully evaporated). */
    clearEvap: 0,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
    /** Per-play random noise seed. */
    phase: 0,
  },
  glsl: `${CLEAR_MASK_SDF_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float flatStep = step(0.5, S);
  float hw = p_halfW;
  float hh = p_halfH;
  float browExtra = 0.055 * smoothstep(hh * 0.35, hh * 0.85, uv.y);
  float rimThick = 0.064 + 0.028 * clamp(p_rimSeal, 0.3, 1.6);
  float dInner = clearMaskSdf(uv, hw - rimThick * 0.95, hh - (rimThick + browExtra) * 0.98);
  float insideMask = fillw(dInner, hh * 0.65);

  // Per-play organic drift and slight breath asymmetry without shifting loop phase at U = 0 / 1.
  vec2 seedOff = vec2(fract(p_phase * 13.7) * 5.5, fract(p_phase * 7.9) * 5.5);
  float biasX = (fract(p_phase * 5.3) - 0.5) * 0.06;

  // Natural asymmetric breathing rhythm: quick warm exhale surge, brief hold, gradual inhale evaporation.
  // Strictly 0 at fract(cyc * U) = 0 and 1 so loop seams and opening handoff stay completely invisible.
  float cyc = floor(p_cycles + 0.5);
  float ph = fract(cyc * U);
  float exhaleIn = smoothstep(0.0, 0.32, ph);
  float inhaleOut = 1.0 - smoothstep(0.4, 1.0, ph);
  float breath = cyc < 0.5 ? 0.58 : exhaleIn * inhaleOut;

  float grow = clamp(p_grow, 0.0, 1.0);
  float evap = clamp(p_clearEvap, 0.0, 1.0);
  float alive = grow * (1.0 - evap);

  // Multi-scale misty condensation texture: billowing warm vapour + fine frosted micro-droplet grain.
  float nBillow = fbm(uv * 3.8 + seedOff + vec2(0.0, -0.36 * breath));
  float nGrain = vnoise(uv * 11.0 - seedOff * 0.75 + vec2(0.14 * breath, 0.0));
  float nFine = vnoise(uv * 22.0 + seedOff * 1.3);

  // Breath fan geometry anchored at the lower mouth/nose chamber, fanning upward across the clear glass on exhale.
  vec2 mouthP = (uv - vec2(biasX, -hh * 0.34)) / vec2(hw * 0.64, hh * 0.48);
  vec2 noseL = (uv - vec2(-hw * 0.25 + biasX * 0.5, -hh * 0.04)) / vec2(hw * 0.52, hh * 0.58);
  vec2 noseR = (uv - vec2(hw * 0.25 + biasX * 0.5, -hh * 0.04)) / vec2(hw * 0.52, hh * 0.58);
  float dMouth = length(mouthP);
  float dNostrils = min(length(noseL), length(noseR));
  float h = clamp(0.5 + 0.5 * (dNostrils - dMouth) / 0.26, 0.0, 1.0);
  float dBreath = mix(dNostrils, dMouth, h) - 0.26 * h * (1.0 - h);

  // Strong breathing contrast: leaves clear upper glass on inhale (0.34) and blooms wide across the mask on exhale (1.08).
  float baseReach = clamp(p_spread, 0.4, 1.45) * (0.34 + 0.74 * breath) * alive;
  float fogField = (baseReach - dBreath) + 0.32 * (nBillow - 0.46) + 0.13 * (nGrain - 0.5) - evap * 0.46;

  // Lower-cheek condensation border clinging to the cold inner gasket rim.
  float sealDist = max(-dInner, 0.0);
  float lowerBias = smoothstep(hh * 0.36, -hh * 0.55, uv.y);
  float rimMist = smoothstep(0.15 * clamp(p_rimSeal, 0.35, 1.55) + 0.055 * nGrain, 0.0, sealDist)
    * (0.28 + 0.72 * lowerBias) * (0.36 + 0.64 * breath) * alive;

  float dens = clamp(p_density, 0.35, 1.8);
  float softCloud = smoothstep(-0.18, 0.36, fogField) * clamp(0.46 + 0.32 * dens, 0.34, 0.9);
  float softRim = rimMist * clamp(0.42 + 0.24 * dens, 0.3, 0.8);

  float flatThreshold = 0.09 - 0.14 * (dens - 1.0) + 0.22 * evap;
  float flatCloud = step(flatThreshold, fogField);
  float flatRim = step(0.48 + 0.25 * evap, rimMist);

  float cloudMask = mix(softCloud, flatCloud, flatStep);
  float rimMask = mix(softRim, flatRim, flatStep);
  float cover = max(cloudMask, rimMask) * insideMask;

  // Crisp opaque patches in flat themes so toon/pixel never draw muddy alpha ghosts or checkerboard dither.
  float a = mix(clamp(cover * (0.86 + 0.14 * nFine), 0.0, 0.92), step(0.35, cover), flatStep);
  a *= step(0.02, alive);

  // Colour painting: rich c0 breath fog cloud, generous c1 damp outer mist & rim border, warm c2 dense exhale core.
  float outerBand = (1.0 - smoothstep(-0.04, 0.42, fogField)) * (0.52 + 0.48 * nGrain);
  float coreHot = smoothstep(0.24, 0.76, fogField + 0.2 * breath - 0.16 * dMouth);
  vec3 col = mix(c0 * 0.94, c1, clamp(max(rimMask * 0.85, outerBand * 0.64), 0.0, 1.0));
  col = mix(col, c2, clamp(coreHot * (0.44 + 0.28 * breath), 0.0, 0.8));

  // Crisp inked perimeter contour on flat themes so the cloud reads cleanly over light and mid backdrops.
  float cloudD = flatThreshold - fogField;
  vec3 flatCol = mix(col, inked(col, cloudD * 0.45), flatStep * step(0.5, flatCloud) * (1.0 - rimMask * 0.5));

  return vec4(flatCol, clamp(a, 0.0, 1.0));
}`,
});
