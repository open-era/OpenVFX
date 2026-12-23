// Custom WGSL-portable shapes for ambient.blue-dusk-cliff-fade:
// 1. cliffDuskSky: a wide panoramic twilight sky canopy with a sinking horizon sun, fading dusk afterglow, and layered evening clouds.
// 2. duskCliffFace: a sheer faceted coastal cliff headland, terraced rock ledges, twilight cove reflection, and sea-stack spire.
import { defineShape } from '../core/define.ts';

/**
 * Wide panoramic twilight sky canopy behind the coastal cliff headland.
 * c0 = blue-hour twilight sky (primary), c1 = deep evening zenith dusk (secondary), c2 = fading horizon afterglow & sinking disc (accent).
 */
export const cliffDuskSky = defineShape({
  name: 'cliff-dusk-sky',
  about:
    'A wide panoramic twilight sky canopy whose sinking horizon disc and dusk afterglow fade into deep evening twilight with drifting cloud bands.',
  thin: '',
  params: {
    /** Dusk fade progress 0..1 (0 = bright late-sunset horizon glow, 1 = deep blue hour). */
    fade: 0.35,
    /** Depth and contrast of the deepening blue-hour sky sweep. */
    depth: 1,
    /** Strength and thickness of the fading horizon glow band. */
    glow: 1,
    /** Normalized height of the sinking twilight disc above the horizon (-0.28..0.55). */
    sunY: 0.18,
    /** Opening/closing reveal envelope 0..1. */
    open: 1,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft styles. */
    solid: 0,
    /** 1 for reduced-motion calm sky, 0 for gently drifting dusk clouds. */
    calm: 0,
    /** Per-play random seed 0..1 for cloud variation. */
    seed: 0.25,
  },
  glsl: `
// Organic asymmetric twilight sky silhouette: sculpted cloud deck sweeping open over the seaward horizon and tapering smoothly to both wings.
float duskSkyTop(float x, float drift, float sd) {
  float x2 = x * x;
  float pan = max(0.0, 1.0 - x2 * 1.12);
  // Sweeping asymmetric horizon canopy (higher over the open right-side dusk sky, tapered cleanly at both wings).
  float asym = 1.0 + 0.12 * x;
  float arch = -0.58 + 1.38 * pow(pan, 0.56) * asym;
  float cloud = 0.068 * sin(x * 4.4 - drift + sd * 6.28318)
              + 0.040 * cos(x * 8.6 - drift * 1.35 - sd * 4.2)
              + 0.022 * sin(x * 13.0 - drift * 1.8 + sd * 2.7);
  return arch + cloud * pow(pan, 0.55);
}

vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.015) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float motion = 1.0 - clamp(p_calm, 0.0, 1.0);
  float fadeP = clamp(p_fade, 0.0, 1.0);
  float depth = clamp(p_depth, 0.3, 1.9);
  float hGlow = clamp(p_glow, 0.25, 1.9);
  float drift = U * 2.2 * motion;

  // Uniform smooth contraction toward the horizon center on open/close so flat themes leave zero ghost.
  vec2 q = uv;
  float sc = mix(0.24, 1.0, open);
  q.y = (q.y + 0.56) / sc - 0.56;
  q.x /= mix(0.38, 1.0, open);

  float baseY = -0.60 + 0.22 * q.x * q.x;
  float topY = duskSkyTop(q.x, drift, p_seed);
  float dSky = max(max(q.y - topY, baseY - q.y), abs(q.x) - 0.92);

  float span = max(topY - baseY, 0.08);
  float h = clamp((q.y - baseY) / span, 0.0, 1.0);

  // Sinking twilight disc positioned cleanly over the open right-side coastal cove.
  vec2 sunPos = vec2((0.35 + 0.07 * sin(p_seed * 6.28318)) * ASPECT, baseY + 0.06 + p_sunY * span * 0.78);
  vec2 qp = vec2(q.x * ASPECT, q.y);
  float sunR = (0.19 + 0.06 * hGlow) * mix(1.08, 0.68, fadeP);
  float dSun = length(qp - sunPos) - sunR;
  float aboveHorizon = smoothstep(baseY - 0.03, baseY + 0.06, q.y);

  // Dramatic dusk progression: early warm/bright horizon c2 recedes as deep twilight c1 descends across the sky.
  float duskDrop = clamp(fadeP * (0.74 + 0.26 * depth), 0.0, 0.98);
  float zenithFront = mix(0.84, 0.16, duskDrop);
  float horizonBandH = mix(0.50, 0.10, fadeP) * clamp(0.62 + 0.38 * hGlow, 0.42, 1.40);

  // Long horizontal twilight cloud streaks drifting across the panoramic sky.
  float waveA = sin(q.x * 4.6 - drift + p_seed * 6.28318) * 0.045;
  float waveB = cos(q.x * 7.8 - drift * 1.45 - p_seed * 5.2) * 0.028;
  float stratus1 = exp(-pow(abs((h - 0.34 - waveA) * 12.5), 2.0)) * (1.0 - smoothstep(0.28, 0.94, abs(q.x)));
  float stratus2 = exp(-pow(abs((h - 0.60 - waveB) * 14.0), 2.0)) * (1.0 - smoothstep(0.22, 0.88, abs(q.x)));
  float stratus3 = exp(-pow(abs((h - 0.78 + waveA * 0.6) * 15.0), 2.0)) * (1.0 - smoothstep(0.18, 0.80, abs(q.x)));
  float clouds = clamp(stratus1 * 0.75 + stratus2 * 0.55 + stratus3 * 0.40, 0.0, 1.0);

  // ---- Soft atmospheric twilight rendering (neon & soft generated styles)
  float zenithMix = smoothstep(zenithFront - 0.22, zenithFront + 0.26, h + waveA * 0.7);
  float glowBand = exp(-h / max(horizonBandH, 0.07)) * mix(1.0, 0.20, fadeP) * clamp(0.55 + 0.45 * hGlow, 0.35, 1.38);
  float sunCov = fillw(dSun, 0.40) * aboveHorizon * mix(1.0, 0.18, fadeP);
  float sunHalo = halo(max(dSun, 0.0), 0.56) * aboveHorizon * mix(0.92, 0.16, fadeP) * clamp(0.6 + 0.4 * hGlow, 0.4, 1.35);

  vec3 softRgb = mix(c0, c1, clamp(zenithMix * (0.62 + 0.36 * depth), 0.0, 0.97));
  float accentShare = clamp(glowBand * 0.84 + sunHalo * 0.58 + sunCov * 0.96 + stratus1 * 0.26 * (1.0 - 0.62 * fadeP), 0.0, 0.97);
  softRgb = mix(softRgb, c2, accentShare);
  softRgb = mix(softRgb, c1, (stratus2 * 0.36 + stratus3 * 0.28) * (0.45 + 0.55 * fadeP));

  float edgeX = 1.0 - smoothstep(0.62, 0.95, abs(q.x));
  float edgeTop = 1.0 - smoothstep(-0.22, 0.14, q.y - topY);
  float edgeBot = smoothstep(-0.08, 0.18, q.y - baseY);
  float softMask = edgeX * edgeTop * edgeBot;
  float softAlpha = softMask * clamp(0.64 + 0.24 * glowBand + 0.18 * clouds + sunCov * 0.35, 0.46, 0.95)
                  * smoothstep(0.015, 0.15, open);

  // ---- Flat / cel-shaded twilight rendering (toon, pixel & flat generated styles)
  float flatMask = fill(dSky) * smoothstep(0.015, 0.08, open);

  float yZenith = baseY + span * mix(0.80, 0.22, duskDrop) + waveA * 0.65;
  float yGlow = baseY + span * clamp(mix(0.42, 0.10, fadeP) * (0.72 + 0.28 * hGlow), 0.07, 0.56) + waveB * 0.45;
  float inZenith = fillw(yZenith - q.y, 0.14);
  float inGlow = fillw(q.y - yGlow, 0.14);

  float dSunFlat = max(dSun, baseY - q.y);
  float flatSun = fillw(dSunFlat, 0.34) * step(0.16, 1.0 - fadeP * 0.86);

  // Two sculpted horizontal dusk cloud shelves in flat themes.
  float band1D = abs(q.y - (baseY + span * 0.46 + waveA)) - (0.032 + 0.010 * hGlow);
  float band2D = abs(q.y - (baseY + span * 0.68 + waveB)) - 0.024;
  float flatCloud1 = fillw(band1D, 0.13) * step(abs(q.x + 0.12), 0.58) * step(0.14, h) * step(h, 0.86);
  float flatCloud2 = fillw(band2D, 0.13) * step(abs(q.x - 0.18), 0.46) * step(0.24, h) * step(h, 0.88);

  vec3 flatRgb = c0;
  flatRgb = mix(flatRgb, c1, clamp(inZenith + flatCloud2 * 0.85, 0.0, 1.0));
  flatRgb = mix(flatRgb, c2, clamp(inGlow + flatSun + flatCloud1 * (1.0 - 0.45 * fadeP), 0.0, 1.0));
  flatRgb = inked(flatRgb, dSky);

  vec3 finalRgb = mix(softRgb, flatRgb, S);
  float finalAlpha = mix(softAlpha, flatMask, S);
  return vec4(finalRgb, clamp(finalAlpha, 0.0, 1.0));
}
`,
});

/**
 * Dramatic angular coastal cliff headland with terraced ledges, sheer vertical drop, twilight cove water shelf, and jagged sea-stack spire.
 * c0 = cool blue-dusk lit rock ledges & cove sheen (primary), c1 = deep shadowed cliff mass (secondary), c2 = fading grazing dusk crest rim & water reflection (accent).
 */
export const duskCliffFace = defineShape({
  name: 'dusk-cliff-face',
  about:
    'A sheer terraced coastal cliff headland, twilight cove waterline and sea-stack spire as a rising blue-hour shadow climbs the rock face.',
  thin: '',
  params: {
    /** Dusk shadow climb progress 0..1 (0 = bright dusk rim & lit rock ledges, 1 = deep blue twilight silhouette). */
    fade: 0.35,
    /** Contrast and depth of the rising cliff shadow. */
    depth: 1,
    /** Thickness and intensity of the grazing dusk crest rim light. */
    rim: 1,
    /** Opening/closing scale envelope 0..1. */
    open: 1,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft styles. */
    solid: 0,
    /** Per-play random seed 0..1 for subtle crag & strata variation. */
    seed: 0.25,
  },
  glsl: `
// Angular terraced cliff headland silhouette across x in [-1, 1]:
// High stepped rock plateau on the left, jagged overhanging brow near x = -0.06, sheer stepped drop into a flat twilight cove, plus a sharp sea-stack spire at x = +0.62.
float cliffProfileY(float x, float sd) {
  float crag = 0.026 * sin(x * 11.0 + sd * 6.28318) + 0.018 * cos(x * 19.0 - sd * 4.5);
  // Crisp angular terraced headland top on the left (flat plateau with a higher summit step near the precipice).
  float outerStep = smoothstep(-0.88, -0.74, x) * 0.42;
  float midTerrace = smoothstep(-0.62, -0.48, x) * 0.28;
  float browPeak = smoothstep(-0.34, -0.20, x) * 0.18;
  float plateau = -0.34 + outerStep + midTerrace + browPeak;

  // Dramatic sheer cliff drop-off between x = -0.04 and x = +0.16, with a jutting mid-cliff rock ledge at x = +0.12.
  float sheer = smoothstep(-0.04, 0.14, x);
  float midLedge = 0.34 * exp(-pow(abs((x - 0.13) * 9.5), 2.0));
  float footBoulders = 0.14 * exp(-pow(abs((x - 0.28) * 11.0), 2.0));

  // Flat twilight cove waterline on the right (y = -0.52) broken by a sharp, unmistakable coastal sea-stack spire at x = +0.62.
  float coveY = -0.52;
  float spireBody = 0.66 * exp(-pow(abs((x - 0.62) * 9.2), 2.0));
  float spireShoulder = 0.26 * exp(-pow(abs((x - 0.72) * 12.0), 2.0));

  float body = mix(plateau, coveY, sheer) + midLedge + footBoulders + spireBody + spireShoulder;
  // Keep cove waterline clean and horizontal while cragging the rock edges.
  float isRock = clamp((1.0 - sheer) + step(0.10, spireBody + midLedge), 0.0, 1.0);
  return body + crag * isRock;
}

float cliffBaseY(float x) {
  return -0.82 + 0.08 * pow(abs(x), 1.8);
}

vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.02) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float fadeP = clamp(p_fade, 0.0, 1.0);
  float depth = clamp(p_depth, 0.3, 1.9);
  float rimStr = clamp(p_rim, 0.25, 1.9);

  // Uniform smooth contraction into the cliff base on open/close (avoids pancake squashing).
  float sc = mix(0.26, 1.0, open);
  vec2 q = vec2(uv.x / mix(0.42, 1.0, open), (uv.y + 0.78) / sc - 0.78);

  float foot = cliffBaseY(q.x);
  float crest = cliffProfileY(q.x, p_seed);
  float span = max(crest - foot, 0.04);
  float wingHalf = 0.93;

  float dCliff = max(max(q.y - crest, foot - q.y), abs(q.x) - wingHalf);
  float cov = fill(dCliff) * smoothstep(0.02, 0.12, open);
  if (cov <= 0.001 && S > 0.5) return vec4(0.0);

  // Relative height up the cliff face (0 at foot, 1 at crest).
  float h = clamp((q.y - foot) / span, 0.0, 1.0);

  // Horizontal sedimentary rock strata & jagged vertical fracture facets on the cliff mass.
  float sShift = 0.028 * sin(q.x * 6.4 + p_seed * 6.28318);
  float strataA = 1.0 - smoothstep(0.0, 0.044, abs(q.y - (crest - 0.18 + sShift)));
  float strataB = 1.0 - smoothstep(0.0, 0.040, abs(q.y - (crest - 0.38 - sShift * 0.8)));
  float strataC = 1.0 - smoothstep(0.0, 0.036, abs(q.y - (crest - 0.58 + sShift * 0.6)));
  float rockMask = 1.0 - smoothstep(0.18, 0.44, q.x) * (1.0 - smoothstep(0.48, 0.56, q.x));
  float strata = clamp((strataA * 0.85 + strataB * 0.65 + strataC * 0.45) * rockMask, 0.0, 1.0);

  // Sheer seaward cliff wall (around x = -0.10..+0.20) and sea-stack face catch the grazing sunset/dusk light.
  float sheerFace = smoothstep(-0.24, 0.02, q.x) * (1.0 - smoothstep(0.14, 0.34, q.x));
  float stackFace = smoothstep(0.50, 0.74, q.x);
  float coveWater = smoothstep(0.18, 0.32, q.x) * (1.0 - smoothstep(0.52, 0.62, q.x)) * step(q.y, -0.44);
  float litBias = 0.18 * sheerFace + 0.14 * stackFace;

  // Rising blue-hour dusk shadow line: climbs strongly from the foot (0.14) up to the crest (0.90) as fadeP goes 0..1.
  float shadowLine = mix(0.14, 0.90, clamp(fadeP * (0.78 + 0.24 * depth), 0.0, 0.98));
  float aboveShadow = smoothstep(shadowLine - 0.16, shadowLine + 0.14, h + litBias);

  // Grazing twilight rim hugging the cliff crest, sheer bluff lip, sea-stack tip, and twilight cove water reflection.
  float crestDist = max(0.0, crest - q.y);
  float rimThick = mix(0.17, 0.06, fadeP) * clamp(0.62 + 0.38 * rimStr, 0.4, 1.38);
  float rimSoft = (1.0 - smoothstep(0.0, rimThick, crestDist)) * mix(1.0, 0.30, fadeP) * clamp(0.55 + 0.45 * rimStr, 0.35, 1.38);
  float rimExposure = smoothstep(-0.84, -0.35, q.x);
  float waterShimmer = coveWater * (0.55 + 0.45 * sin(q.x * 26.0 + U * 4.0)) * (1.0 - 0.68 * fadeP);
  float rimMask = clamp(rimSoft * rimExposure + sheerFace * strataA * 0.50 * (1.0 - 0.62 * fadeP) + waterShimmer * 0.75, 0.0, 1.0);

  // ---- Soft cliff shading
  vec3 softRgb = mix(c1, c0, clamp(aboveShadow * (0.82 - 0.26 * fadeP) + strata * 0.30 + coveWater * 0.38, 0.0, 0.94));
  softRgb = mix(softRgb, c2, clamp(rimMask * 0.94, 0.0, 0.96));

  float edgeFade = (1.0 - smoothstep(0.84, 0.97, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.97, abs(uv.y)));
  float rimHalo = EDGE * 0.40 * rimStr * mix(0.96, 0.26, fadeP) * halo(max(dCliff, 0.0), 0.13)
                * smoothstep(-0.40, 0.38, q.y) * edgeFade * smoothstep(0.06, 0.20, open);
  float softAlpha = max(cov, rimHalo);

  // ---- Flat / cel-shaded cliff shading (crisp colour bands + ink outline)
  float flatLit = step(shadowLine, h + litBias * 0.92);
  float flatRim = step(crestDist, rimThick * 0.75) * step(-0.80, q.x) * step(0.14, rimStr) * step(fadeP, 0.88);
  float flatStrata = step(0.46, strataA + strataB * 0.7) * step(fadeP, 0.78);
  float flatWater = coveWater * step(0.35, 1.0 - fadeP);
  vec3 flatRgb = mix(c1, c0, clamp(flatLit + flatStrata * 0.55 + flatWater * 0.75, 0.0, 1.0));
  flatRgb = mix(flatRgb, c2, clamp(flatRim + flatWater * step(0.55, 1.0 - fadeP) * 0.85, 0.0, 1.0));
  flatRgb = inked(flatRgb, dCliff);

  vec3 outSoft = mix(c2, softRgb, smoothstep(0.0, 0.35, cov));
  vec3 finalRgb = mix(outSoft, flatRgb, S);
  float finalAlpha = mix(softAlpha, cov, S);
  return vec4(finalRgb, clamp(finalAlpha, 0.0, 1.0));
}
`,
});
