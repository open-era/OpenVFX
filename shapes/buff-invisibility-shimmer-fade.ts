// Shapes for buff.invisibility-shimmer-fade: a hooded wrenfeather-cloak silhouette dissolving from the boots
// upward into clear glass, a lingering glassy outline, a shoulder shimmer wisp, and a silhouette refraction warp.
// Every shape colours strictly from c0, c1, c2 (and inked() on flat themes), avoids breaks/while loops,
// and converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

// Shared smooth SDF for a hooded wrenfeather-cloaked scout silhouette inside uv (-1..1).
// Boots/hem near uv.y = -0.80, broad sloped shoulders near uv.y = +0.24, rounded hooded cowl near uv.y = +0.68.
const CLOAK_SDF_GLSL = `
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float cloakSdf(vec2 uv) {
  // Lower cloak drape: flared feathered hem at boots (-0.80), gently tapered waist, widening into cape mantle (+0.24).
  float yCloak = clamp((uv.y + 0.8) / 1.04, 0.0, 1.0);
  float waist = 0.07 * sin(yCloak * 3.1415926);
  float halfW = mix(0.54, 0.44, yCloak) - waist;
  // Softly scalloped wrenfeather hem along the bottom edge.
  float hemWave = 0.03 * cos(uv.x * 20.0 + PLAY * 6.2831853) * (1.0 - smoothstep(0.0, 0.24, yCloak));
  vec2 bodyC = vec2(0.0, -0.26);
  vec2 bodyQ = vec2(abs(uv.x) - halfW, abs(uv.y - bodyC.y) - (0.54 + hemWave));
  float dBody = length(max(bodyQ, 0.0)) + min(max(bodyQ.x, bodyQ.y), 0.0) - 0.05;

  // Sloped cloak shoulders / mantle at y = +0.22.
  vec2 shQ = vec2(uv.x / 0.5, (uv.y - 0.22) / 0.22);
  float dShoulders = (length(shQ) - 1.0) * 0.24;

  // Rounded hooded cowl nested smoothly into the cloak shoulders at y = +0.44 (no neck pinch).
  vec2 hd = uv - vec2(0.0, 0.44);
  float hoodTaper = 1.0 - 0.14 * clamp(hd.y / 0.24, -1.0, 1.0);
  vec2 hdQ = vec2(hd.x / max(0.26 * hoodTaper, 0.02), hd.y / 0.26);
  float dHood = (length(hdQ) - 1.0) * 0.22;

  return smin(smin(dBody, dShoulders, 0.12), dHood, 0.14);
}`;

/**
 * The painted cloak body losing its colour from the boots upward, slowing at the shoulders.
 * c0 is primary cloak body, c1 is secondary wrenfeather plumage shade, c2 is accent shimmer frontier.
 */
export const cloakBody = defineShape({
  name: 'cloak-body',
  about: 'A hooded cloak silhouette dissolving upward from the boots into a bright glassy shimmer frontier.',
  params: {
    sweep: 0.5,
    tintDrop: 0.85,
    shimmer: 1,
  },
  glsl: `${CLOAK_SDF_GLSL}
vec4 shape(vec2 uv) {
  float d = cloakSdf(uv);
  float inCloak = fill(d);
  if (inCloak <= 0.001) return vec4(c0, 0.0);

  // Normalised height from boots (0 at y = -0.84) to hood crown (1 at y = +0.78).
  float h = clamp((uv.y + 0.84) / 1.62, 0.0, 1.0);
  float ph = PLAY * 6.2831853;
  // Wavy organic dissolve line climbing from boots upward.
  float wave = 0.042 * sin(uv.x * 10.5 + ph + U * 6.2831853) + 0.022 * cos(uv.x * 21.0 - ph);
  float front = h - (p_sweep + wave);

  // Wrenfeather plumage texture and draped mantle fold across the cloak.
  vec2 fUv = vec2(uv.x * 7.2 + PLAY * 9.0, uv.y * 4.8 - abs(uv.x) * 3.2);
  float plume = vnoise(fUv) * 0.65 + vnoise(fUv * 2.1 + 4.3) * 0.35;
  float fold = 0.5 + 0.5 * sin(uv.x * 9.0 - uv.y * 2.0);
  float shade = smoothstep(-0.4, 0.48, -uv.x * 0.55 + (h - 0.36) * 0.55 + (fold - 0.5) * 0.25);
  vec3 cloakCol = mix(c1, c0, 0.26 + 0.74 * mix(step(0.44, shade), shade, clamp(EDGE * 2.4, 0.0, 1.0)));
  cloakCol = mix(cloakCol, c1, smoothstep(0.55, 0.74, plume) * 0.44);

  // Above the rising frontier: painted cloak. Below: drained to clear glass (controlled by p_tintDrop).
  float remain = smoothstep(-0.08, 0.09, front);
  float flatRemain = step(0.0, front);
  float solidPart = mix(flatRemain, remain, smoothstep(0.08, 0.3, EDGE));

  // Residual faint glassy tint below the frontier before the cloak completely clears (controlled by 1 - p_tintDrop).
  float glassResidue = (1.0 - p_tintDrop) * smoothstep(-0.68, 0.0, front) * (1.0 - solidPart) * (1.0 - smoothstep(0.82, 1.18, p_sweep));
  float flatGlass = step(0.26, glassResidue) * (1.0 - solidPart) * smoothstep(0.15, 0.85, plume);
  float belowA = mix(flatGlass * 0.85, glassResidue * 0.64, smoothstep(0.08, 0.3, EDGE));

  // Bright luminous shimmer band riding right along the rising dissolve edge.
  float bandW = 0.068 + 0.03 * clamp(p_shimmer, 0.2, 2.0);
  float band = exp(-front * front / max(bandW * bandW, 0.0008)) * (1.0 - smoothstep(0.92, 1.16, p_sweep)) * smoothstep(-0.04, 0.08, p_sweep);
  float flatBand = fillw(abs(front) - bandW * 0.44, 0.06) * (1.0 - smoothstep(0.95, 1.12, p_sweep)) * smoothstep(-0.02, 0.06, p_sweep);
  float edgeBand = mix(flatBand, band * clamp(0.68 + 0.34 * p_shimmer, 0.0, 1.2), smoothstep(0.08, 0.3, EDGE));

  float a = inCloak * clamp(max(solidPart, max(belowA, edgeBand)), 0.0, 1.0);
  vec3 glassyCol = mix(c1, c2, 0.48);
  vec3 bodyCol = mix(glassyCol, cloakCol, clamp(solidPart / max(solidPart + belowA, 1e-4), 0.0, 1.0));
  vec3 col = mix(inked(bodyCol, d), c2, clamp(edgeBand * 0.92, 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * The clear glassy shimmering outline left behind after the painted cloak dissolves upward.
 * Lingers around the shoulders and hood, then thins smoothly away from the boots upward.
 * c0 is accent glassy rim, c1 is core specular glints, c2 is primary outer refraction halo.
 */
export const glassOutline = defineShape({
  name: 'glass-outline',
  about: 'A shimmering translucent glass outline tracing a cloaked silhouette as it fades from boots to shoulders.',
  params: {
    rim: 0.056,
    fadeUp: 0,
    shimmer: 1,
    phase: 0,
  },
  glsl: `${CLOAK_SDF_GLSL}
vec4 shape(vec2 uv) {
  float h = clamp((uv.y + 0.84) / 1.62, 0.0, 1.0);
  float ph = PLAY * 6.2831853;
  // Gentle glass-bend wobble along the outline.
  float wob = 0.017 * clamp(p_shimmer, 0.2, 2.0) * sin(uv.y * 12.0 - p_phase * 6.2831853 + ph);
  float d = cloakSdf(uv + vec2(wob, 0.0));

  // Bottom-up vanish of the glassy rim itself: clears boots first, lingers longest at shoulders & hood.
  float keep = smoothstep(p_fadeUp - 0.14, p_fadeUp + 0.12, h);
  float flatKeep = step(p_fadeUp, h);
  float maskH = mix(flatKeep, keep, smoothstep(0.08, 0.3, EDGE));

  float w = max(p_rim * (0.65 + 0.35 * maskH), PIXEL * 0.85) * step(0.01, maskH);
  float dRim = abs(d) - w * 0.5;
  float strokeA = fillw(dRim, max(w * 2.2, 0.05)) * maskH;
  float haloA = EDGE * clamp(p_shimmer, 0.2, 2.0) * 0.48 * halo(max(dRim, 0.0), w * 2.8 + 0.06) * maskH * (1.0 - smoothstep(0.88, 1.0, length(uv)));
  float a = max(strokeA, haloA);

  // Specular refractive glints sliding up the rim, brightest along the shoulders.
  float glint = pow(0.5 + 0.5 * sin(uv.y * 14.0 - p_phase * 12.56637 + uv.x * 5.0 + ph), 4.0);
  float shoulderBoost = exp(-pow(abs((h - 0.66) / 0.22), 2.0));
  vec3 rimCol = mix(c0, c1, clamp(glint * 0.72 + shoulderBoost * 0.35, 0.0, 1.0));
  vec3 col = mix(c2, rimCol, clamp(strokeA / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * The thin lingering wisp of shimmer that hangs on at the shoulders for a moment before the shape goes.
 * Draws layered curved crescent shimmer arcs lifting gracefully outward and upward off the shoulders.
 * c0 is secondary mist tone, c1 is accent shimmer crest, c2 is core glint.
 */
export const shoulderWisp = defineShape({
  name: 'shoulder-wisp',
  about: 'Delicate curved shimmer wisps lingering around the shoulders before dissolving into air.',
  params: {
    spread: 0.82,
    width: 0.095,
    strength: 1,
    drift: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float env = 1.0 - smoothstep(0.48, 0.96, r);
  if (env <= 0.001) return vec4(c0, 0.0);

  float ph = PLAY * 6.2831853;
  // Two graceful shoulder-draped shimmer ribbons curling outward and lifting gently upward.
  vec2 q = uv - vec2(0.0, p_drift * 0.26);
  float wingLift = 0.26 * q.x * q.x;
  float arcY1 = -0.14 + wingLift + 0.065 * sin(q.x * 7.5 + p_drift * 6.283 + ph);
  float arcY2 = 0.16 + 0.16 * (1.0 - q.x * q.x * 1.6) + 0.05 * cos(q.x * 9.5 - p_drift * 6.283 + ph);
  float xFade1 = smoothstep(p_spread, p_spread * 0.16, abs(q.x));
  float xFade2 = smoothstep(p_spread * 0.76, p_spread * 0.14, abs(q.x));

  float w1 = max(p_width * xFade1, 0.0);
  float w2 = max(p_width * 0.78 * xFade2, 0.0);
  float d1 = abs(q.y - arcY1) - w1 * 0.5;
  float d2 = abs(q.y - arcY2) - w2 * 0.5;
  float d = min(mix(10.0, d1, step(0.14, xFade1)), mix(10.0, d2, step(0.14, xFade2)));

  float flatA = fillw(d, max(PIXEL * 1.2, 0.05)) * step(0.14, env);
  float softA = max(
    exp(-pow(abs((q.y - arcY1) / max(w1 * 1.45 + 0.036, 0.02)), 2.0)) * xFade1,
    exp(-pow(abs((q.y - arcY2) / max(w2 * 1.45 + 0.032, 0.02)), 2.0)) * xFade2 * 0.88
  ) * env * clamp(0.48 + 0.36 * p_strength, 0.0, 0.96);
  float a = mix(flatA, softA, smoothstep(0.08, 0.3, EDGE));

  float coreMask = 1.0 - smoothstep(0.0, max(p_width * 0.72, 0.03), max(d, 0.0));
  vec3 col = mix(c0, c1, smoothstep(-0.32, 0.34, q.y) * 0.65 + 0.35 * coreMask);
  col = mix(col, c2, coreMask * 0.56);
  return vec4(col, a);
}`,
});

/**
 * Refractive scene warp inside the cloaked scout's silhouette: bends the background behind the glassy figure
 * as its painted colour drains away from the boots upward.
 */
export const cloakWarp = defineShape({
  name: 'cloak-warp',
  about: 'Bends the scene behind a cloaked silhouette like clear rippled glass.',
  params: {
    size: 1.06,
    lift: 0.86,
    strength: 0.095,
    fadeUp: 0,
    phase: 0,
  },
  warp: true,
  glsl: `${CLOAK_SDF_GLSL}
vec2 warp(vec2 uv) {
  vec2 world = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001);
  vec2 q = (world - vec2(0.0, p_lift)) / max(p_size, 0.05);
  if (abs(q.x) > 1.1 || abs(q.y) > 1.1) return vec2(0.0);
  float d = cloakSdf(q);
  float inside = (1.0 - smoothstep(-0.06, 0.14, d));
  if (inside <= 0.001) return vec2(0.0);
  float h = clamp((q.y + 0.84) / 1.62, 0.0, 1.0);
  float keep = smoothstep(p_fadeUp - 0.16, p_fadeUp + 0.1, h);
  float rimBoost = 0.45 + 0.95 * exp(-d * d / 0.025);
  vec2 nAt = q * 3.8 - vec2(0.0, p_phase * 2.4) + PLAY * 29.0;
  vec2 bend = (vec2(vnoise(nAt), vnoise(nAt + vec2(13.1, 7.7))) - 0.5) * 2.0;
  return bend * inside * keep * rimBoost * p_strength * UNIT * 0.5;
}`,
});
