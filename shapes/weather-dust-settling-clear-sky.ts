// Shapes for weather.dust-settling-clear-sky: an organic domed sky-clearing arch over a desert mesa ridge,
// radial fanning sunlight shafts breaking down from an upper-left sun gap, and billowy settling ochre
// dust drifts thinning toward the horizon. All three are WGSL-portable.
import { defineShape } from '../core/define.ts';

/**
 * Organic arched sky-clearing canopy over a sculpted desert mesa horizon (no rectangular frame).
 * As `clearAmt` rises, the clear upper sky band (c0 accent) opens from the top down while the rust/ochre
 * haze (c1 secondary) drains toward pale gold (c2 core) along the thinning crest.
 */
export const skyBand = defineShape({
  name: 'sky-band',
  about: 'Organic arched sky clearing over a desert horizon (c0 clear sky, c1 draining ochre haze, c2 pale gold horizon).',
  params: {
    /** How far the clear sky band has opened from the top down (0..1). */
    clearAmt: 0.65,
    /** Gold-shift brightness along the thinning haze boundary (0.25..2.0). */
    gold: 1,
    /** Haze layer height & thickness (0.35..1.85). */
    haze: 1,
    /** Gentle atmospheric wave phase in radians. */
    phase: 0,
  },
  thin: '',
  glsl: `float sminSky(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float softOn = smoothstep(0.15, 0.35, EDGE);

  // Organic wide domed sky canopy tucked well inside the quad so soft glow stays 100% rounded with zero box edges.
  float domeC = length(vec2(uv.x * 0.78, (uv.y + 0.14) * 0.98)) - 0.62;
  float domeL = length(vec2((uv.x + 0.38) * 1.0, (uv.y + 0.24) * 1.18)) - 0.37;
  float domeR = length(vec2((uv.x - 0.38) * 1.0, (uv.y + 0.24) * 1.18)) - 0.37;
  float dArch = sminSky(domeC, min(domeL, domeR), 0.16);
  // Gently curved desert plain floor along the bottom so the canopy sits organically over the landscape.
  float baseCurve = -0.50 + 0.12 * uv.x * uv.x;
  float dSky = max(dArch, baseCurve - uv.y);
  float bodyA = fill(dSky);

  // Sculpted desert mesa & dune horizon silhouette rising cleanly along the base.
  float mesa = baseCurve + 0.13 + 0.055 * sin(uv.x * 4.4 + 0.5) + 0.035 * cos(uv.x * 8.2 - 0.7);
  float isMesa = mix(step(uv.y, mesa), smoothstep(mesa + 0.03, mesa - 0.02, uv.y), softOn);

  // Top-down thinning ochre haze boundary waving gently across the open dome.
  float wave = 0.045 * sin(uv.x * 4.2 + p_phase);
  float hazeLine = mix(0.28, -0.14, clamp(p_clearAmt, 0.0, 1.0)) + (clamp(p_haze, 0.35, 1.85) - 1.0) * 0.13 + wave;

  // Upper clear blue/accent sky band (c0), pale-gold thinning transition belt (c2), draining ochre haze (c1).
  float aboveHaze = mix(step(hazeLine, uv.y), smoothstep(hazeLine - 0.16, hazeLine + 0.16, uv.y), softOn);
  float goldBelt = exp(-pow(abs((uv.y - hazeLine) * 4.2), 2.0)) * clamp(0.48 + 0.40 * p_gold, 0.25, 1.0);
  float flatGold = step(abs(uv.y - hazeLine), 0.075 + 0.035 * min(p_gold, 1.8));
  float goldMask = mix(flatGold * 0.85, goldBelt, softOn);

  vec3 skyCol = mix(c1, c0, aboveHaze);
  skyCol = mix(skyCol, c2, clamp(goldMask * 0.84, 0.0, 0.92));

  // Sharp sunlit desert mesa horizon in deep c1 (secondary) with a glowing pale-gold crest (c2).
  float ridgeRim = fillw(abs(uv.y - mesa) - 0.022, 0.14) * clamp(0.45 + 0.35 * p_gold, 0.3, 0.9);
  vec3 col = mix(skyCol, c1, isMesa * 0.92);
  col = mix(col, c2, ridgeRim * 0.76);

  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float haloA = softOn * (0.26 + 0.22 * clamp(p_gold, 0.3, 1.8)) * halo(max(dSky, 0.0), 0.14) * edgeFade;
  float alpha = max(bodyA, haloA);
  vec3 haloCol = mix(c0, c2, 0.42);
  vec3 rgb = mix(haloCol, inked(col, dSky * 1.4), clamp(bodyA / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(rgb, alpha * edgeFade);
}`,
});

/**
 * Radial fanning golden sunlight shafts breaking downward from an upper-left sun gap across the clearing plain.
 * Painted in c0 (primary) warm sunbeams, c1 (secondary) dusty outer flanks, and c2 (core) sunlit breakthrough.
 */
export const sunShafts = defineShape({
  name: 'sun-shafts',
  about: 'Radial fanning sunlight shafts breaking down from an upper sun gap (c0 primary, c1 dusty edge, c2 sunlit core).',
  params: {
    /** Number of fanning sunlight shafts (2..6). */
    rays: 4,
    /** Beam width and glow strength (0.35..1.9). */
    glow: 1,
    /** Gold-shift core intensity (0.25..2.0). */
    gold: 1,
    /** Gentle atmospheric shimmer phase in radians. */
    phase: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float softOn = smoothstep(0.15, 0.35, EDGE);

  // Fan radially downward-right from the breaking sun nested cleanly inside the upper-left sky dome (-0.36, 0.46).
  vec2 sun = vec2(-0.36, 0.46);
  vec2 rel = uv - sun;
  float dist = length(rel);
  float ang = atan(rel.y, rel.x);

  // Fan sector spans from -1.48 rad (steep down) to -0.32 rad (sweeping across the right plain).
  float aMin = -1.48;
  float aMax = -0.32;
  float fanSpan = aMax - aMin;
  float n = max(floor(p_rays + 0.5), 2.0);
  float cellA = fanSpan / n;
  float shifted = ang - aMin;
  float idx = floor(shifted / cellA);
  float inFan = step(0.0, idx) * step(idx, n - 0.5);
  float localA = abs((fract(shifted / cellA) - 0.5) * cellA);

  // Organic per-ray shimmer and natural radial reach ending cleanly above the curved horizon.
  float pulse = 0.86 + 0.14 * sin(p_phase + idx * 1.7);
  float rayReach = 1.05 + 0.14 * cos(idx * 2.1);
  float halfAng = (0.042 + 0.036 * clamp(p_glow, 0.35, 1.9)) * pulse;
  float dAng = (localA - halfAng) * max(dist, 0.15);
  float dTip = dist - rayReach;
  float dStart = 0.08 - dist;
  float dRay = max(dAng, max(dTip, dStart));

  // Crop softly above the curved desert base so beams bathe the plain without poking below it.
  float baseCurve = -0.44 + 0.12 * uv.x * uv.x;
  float aboveBase = mix(step(baseCurve, uv.y), smoothstep(baseCurve - 0.04, baseCurve + 0.12, uv.y), softOn);

  float aNorm = clamp(localA / max(halfAng, 0.005), 0.0, 1.0);
  float rNorm = clamp((dist - 0.08) / max(rayReach - 0.08, 0.1), 0.0, 1.0);
  float softRay = pow(1.0 - aNorm, 1.55) * smoothstep(0.0, 0.12, rNorm) * (1.0 - 0.55 * rNorm) * clamp(0.48 + 0.36 * p_glow, 0.3, 0.94);
  float flatRay = fill(dRay);
  float rayA = mix(flatRay, softRay, softOn) * inFan * aboveBase;

  // Warm c0 (primary) beam body, c1 (secondary) dusty edge flank, blazing c2 (core) near the sun break.
  float coreMask = mix(step(aNorm, 0.44), pow(1.0 - aNorm, 2.5), softOn) * (1.0 - 0.45 * rNorm);
  vec3 edgeCol = mix(c1, c0, mix(step(aNorm, 0.72), 1.0 - aNorm * 0.6, softOn));
  vec3 col = mix(edgeCol, c2, clamp(coreMask * (0.48 + 0.38 * min(p_gold, 1.8)), 0.0, 0.94));

  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float alpha = rayA * edgeFade;
  // Light subtle outline on flat shafts so they read as airy light beams rather than dark wooden bars.
  vec3 rgb = mix(inked(col, dRay * 3.2), col, softOn);
  return vec4(rgb, alpha);
}`,
});

/**
 * Billowy, wind-draped sheets of settling ochre dust sinking smoothly along the desert horizon.
 * Built from smooth-minned drifting dust lobes (zero rigid rectangular planks!).
 */
export const dustVeil = defineShape({
  name: 'weather-dust-settling-clear-sky-dust-veil',
  about: 'Billowy settling ochre dust sheets sinking over the horizon (c0 secondary body, c1 primary crest, c2 gold rim).',
  params: {
    /** Haze density controlling dust sheet fullness (0.35..1.85). */
    haze: 1,
    /** Settling drift phase in radians. */
    phase: 0,
    /** Gold-shift sheen strength (0.25..2.0). */
    gold: 1,
  },
  thin: '',
  glsl: `float sminDust(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float softOn = smoothstep(0.15, 0.35, EDGE);
  float hz = clamp(p_haze, 0.35, 1.85);
  float sw1 = 0.06 * sin(p_phase);
  float sw2 = 0.06 * cos(p_phase);
  float rScale = 0.76 + 0.24 * hz;

  // Five smooth-blended drifting dust mounds draping softly across the desert plain.
  float d1 = length(vec2((uv.x + 0.52 - sw1) * 0.85, (uv.y + 0.14) * 1.45)) - 0.24 * rScale;
  float d2 = length(vec2((uv.x + 0.22 + sw2) * 0.80, (uv.y + 0.02) * 1.35)) - 0.28 * rScale;
  float d3 = length(vec2((uv.x - 0.08 - sw2) * 0.78, (uv.y + 0.08) * 1.40)) - 0.27 * rScale;
  float d4 = length(vec2((uv.x - 0.38 + sw1) * 0.82, (uv.y + 0.04) * 1.38)) - 0.26 * rScale;
  float d5 = length(vec2((uv.x - 0.62 - sw1) * 0.90, (uv.y + 0.18) * 1.50)) - 0.20 * rScale;

  float d = sminDust(d1, d2, 0.14);
  d = sminDust(d, d3, 0.14);
  d = sminDust(d, d4, 0.14);
  d = sminDust(d, d5, 0.14);
  // Gently tapered underside hugging the desert plain.
  d = max(d, -0.34 + 0.10 * uv.x * uv.x - uv.y);
  float bodyA = fill(d);

  // Rich c0 (secondary) settling dust base, c1 (primary) sunlit ochre upper drift, c2 (core) pale-gold top crest.
  float topGrad = clamp((uv.y + 0.32) / 0.56, 0.0, 1.0);
  vec3 col = mix(c0, c1, mix(step(0.44, topGrad), smoothstep(0.16, 0.76, topGrad), softOn));
  float crest = mix(step(0.74, topGrad), smoothstep(0.55, 0.95, topGrad), softOn) * clamp(0.38 + 0.38 * p_gold, 0.25, 0.92);
  col = mix(col, c2, clamp(crest * 0.72, 0.0, 0.82));

  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float haloA = softOn * clamp(0.28 + 0.22 * hz, 0.2, 0.70) * halo(max(d, 0.0), 0.18) * edgeFade;
  float alpha = max(bodyA, haloA);
  vec3 haloCol = mix(c0, c1, 0.5);
  vec3 rgb = mix(haloCol, inked(col, d * 1.5), clamp(bodyA / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(rgb, alpha * edgeFade);
}`,
});
