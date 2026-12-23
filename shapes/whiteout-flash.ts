// Screen-space shapes for screen.whiteout-flash: a blinding white flash that washes out colors and slowly clears
// through a high-key milky bleached veil, horizontal anamorphic starburst glare, organic retinal phosphene
// afterimage blotches and a bright washed peripheral exposure halo.
// uv spans -1..1 across the screen; (uv - ANCHOR) * vec2(ASPECT, 1.0) gives round, effect-centred coordinates.
import { defineShape } from '../core/define.ts';

const WHITEOUT_COMMON = `
float woLum(vec3 c) {
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

float woReach() {
  return length(vec2(ASPECT, 1.0) * (1.0 + abs(ANCHOR)));
}

// Wash role colours into blinding high-key overexposed white on plain dark/mid play while keeping subtle optical
// tint for hue/saturation shifts, maintaining crisp contrast on light backdrops, and keeping 100% colour fidelity
// when recoloured by the game or a variant.
vec3 woBleach(vec3 c, float amount, float recol, float onLight) {
  float a = clamp(amount, 0.0, 1.0);
  float l = woLum(c);
  // Strong high-key whiteout lift on dark/mid plain play; gentle pearl lift on light backdrops so it never vanishes.
  float liftScale = (1.0 - recol) * (1.0 - 0.74 * onLight);
  float hi = mix(l, 0.985, clamp(a * liftScale * 0.94, 0.0, 0.93));
  vec3 lifted = mix(c, vec3(hi), clamp(a * liftScale * 0.84, 0.0, 0.83));
  // Keep enough chromatic residual for tone-kept (hue/saturation) and natural photographic tinting.
  float satFloor = mix(0.28, 0.74, onLight);
  float sat = mix(1.0, satFloor, clamp(a * (1.0 - recol), 0.0, 1.0));
  return mix(vec3(woLum(lifted)), lifted, sat);
}

float woNoise(vec2 q, float drift) {
  float s1 = fract(SEED * 17.31 + PLAY * 9.73);
  float s2 = fract(SEED * 41.19 + PLAY * 5.29);
  vec2 rq = rot2(s1 * 6.2831853) * q;
  return fbm(rq * 1.85 + vec2(drift * 0.34 + s1 * 10.7, s2 * 7.9 - drift * 0.20));
}
`;

/**
 * Main blinding whiteout surge: floods the entire frame edge-to-edge with searing high-key white light and subtle
 * optical exposure sheen, then lifts off smoothly across the frame as the bleached haze takes over.
 * c0 = core (or primary when part-recoloured), c1 = primary (broad mid wash), c2 = secondary (outer edge sheen).
 */
export const whiteoutWash = defineShape({
  name: 'whiteout-wash',
  about: 'A full-screen blinding whiteout flash wash with subtle optical sheen that floods and lifts cleanly.',
  params: {
    /** High-key bleaching intensity, 0.15..1. */
    bleach: 0.82,
    /** Number of subtle radial optical sheen lobes. */
    rays: 8,
    /** Clearance progress 0 (full blinding whiteout) to 1 (lifted off). */
    clear: 0,
    /** 1 when recoloured by the game or a variant. */
    recol: 0,
    /** 1 on light backdrops so the wash keeps contrast instead of vanishing into white. */
    onLight: 0,
    /** Art pixel size from theme (0 when smooth). */
    px: 0,
    /** Per-play angular seed, 0..1. */
    seed: 0,
  },
  glsl: `${WHITEOUT_COMMON}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float reach = woReach();
  float nd = length(q) / max(reach, 0.01);
  float ang = atan(q.y, q.x + 1e-5);
  float hard = step(0.5, p_px);
  float cel = step(EDGE, 0.2) * (1.0 - hard);

  // Broad, subtle overexposure sheen across the entire screen (no circular target edge at peak).
  float rCount = max(2.0, floor(p_rays + 0.5));
  float sheen = 0.5 + 0.5 * cos(ang * rCount + p_seed * 6.2831853);
  float n = woNoise(q * 0.85, p_clear * 0.9);

  // Full edge-to-edge blinding flood at clear=0, lifting smoothly with organic overexposure cloudiness.
  float liftWave = 1.0 - p_clear;
  float radialFade = mix(1.0 - 0.05 * nd, 1.0 - 0.30 * nd, p_clear);
  float softCov = liftWave * radialFade * (0.91 + 0.09 * sheen) * (0.90 + 0.10 * n);
  // Flat toon/pixel themes get clean bright overexposure bands as the whiteout lifts, full whiteout at peak.
  float bandCov = (step(0.18, softCov) + step(0.46, softCov) + step(0.74, softCov)) / 3.0;
  float cov = mix(softCov, max(bandCov, step(p_clear, 0.16) * 0.96), max(cel * 0.30, hard * 0.44));

  // Distinct spatial zones for c0 (blinding heart), c1 (broad mid wash) and c2 (outer corners & sheen).
  vec3 raw = mix(c0, c1, smoothstep(0.14, 0.58, nd));
  raw = mix(raw, c2, smoothstep(0.42, 0.95, nd) * 0.86);
  vec3 flatCol = mix(c0, c1, step(0.28, nd));
  flatCol = mix(flatCol, c2, step(0.62, nd) * 0.86);
  raw = mix(raw, flatCol, max(cel * 0.38, hard * 0.52));

  // Very high bleaching across the whole frame at peak so plain dark/mid play is unmistakably blinding white,
  // with a brighter luminous core lift on light backdrops too.
  float centerOnLight = p_onLight * (1.0 - smoothstep(0.0, 0.54, nd)) * 0.60;
  float bleachHere = clamp(p_bleach * (1.06 - 0.10 * nd), 0.0, 1.0);
  vec3 col = woBleach(raw, bleachHere, p_recol, max(0.0, p_onLight - centerOnLight));
  return vec4(col, clamp(cov, 0.0, 1.0));
}`,
});

/**
 * Anchored blinding focal overexposure burst: an intense white-hot bloom with a full-width horizontal anamorphic
 * lens flare streak and razor-fine optical starburst spikes.
 * c0 = core (or primary when part-recoloured), c1 = accent (starburst & anamorphic streak), c2 = primary (bloom halo).
 */
export const whiteoutGlare = defineShape({
  name: 'whiteout-glare',
  about: 'A blinding anchored focal bloom with a full-width horizontal anamorphic lens flare and crisp starburst rays.',
  params: {
    /** Overall glare reach, 0.2..1.6. */
    size: 1.0,
    /** Number of fine radial starburst spikes. */
    rays: 8,
    /** High-key bleaching intensity, 0.15..1. */
    bleach: 0.82,
    /** 1 when recoloured. */
    recol: 0,
    /** 1 on light backdrops. */
    onLight: 0,
    /** Art pixel size from theme. */
    px: 0,
    /** Per-play flare tilt and rotation seed, 0..1. */
    seed: 0,
  },
  glsl: `${WHITEOUT_COMMON}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float reach = woReach();
  float sc = max(0.18, p_size);
  vec2 qs = q / (max(reach, 0.01) * sc);
  float nd = length(qs);
  float ang = atan(qs.y, qs.x + 1e-5);
  float hard = step(0.5, p_px);
  float cel = step(EDGE, 0.2) * (1.0 - hard);

  // Blinding wide soft focal bloom (no hard circle cut-out).
  float softCore = exp(-nd * nd * 6.8);
  float flatCore = step(nd, 0.20) + 0.62 * step(nd, 0.35) * (1.0 - step(nd, 0.20));
  float core = mix(softCore, clamp(flatCore, 0.0, 1.0), max(cel * 0.34, hard * 0.52));

  // Razor-fine optical starburst spikes radiating outward.
  float rCount = max(3.0, floor(p_rays + 0.5));
  float rotOff = (p_seed - 0.5) * 0.55;
  float s1 = pow(0.5 + 0.5 * cos(ang * rCount + rotOff), 14.0);
  float s2 = pow(0.5 + 0.5 * cos(ang * rCount + rotOff + 3.14159265 / rCount), 22.0) * 0.55;
  float spoke = max(s1, s2);
  float rayReach = exp(-nd * 2.15);
  float softRays = spoke * rayReach * 0.92;
  float flatRays = smoothstep(0.18, 0.42, spoke * rayReach) * 0.82;
  float rays = mix(softRays, flatRays, max(cel * 0.35, hard * 0.48));

  // Wide sweeping horizontal anamorphic lens flare stretching across the screen.
  float tilt = (p_seed - 0.5) * 0.14;
  vec2 aq = rot2(tilt) * qs;
  float softBar = exp(-aq.y * aq.y * 95.0 - aq.x * aq.x * 0.95) * 0.95;
  float softBarHalo = exp(-aq.y * aq.y * 16.0 - aq.x * aq.x * 1.45) * 0.42;
  float barW = max(PIXEL * 1.3, 0.042 * (1.0 - min(0.82, abs(aq.x) * 0.75)));
  float flatBar = step(abs(aq.y), barW) * step(abs(aq.x), 1.05) * 0.86;
  float bar = mix(max(softBar, softBarHalo), flatBar, max(cel * 0.35, hard * 0.52));

  // Broad atmospheric overexposure bloom halo.
  float haloField = exp(-nd * nd * 1.85) * 0.62;
  float a = clamp(max(max(core, bar), max(rays, haloField)), 0.0, 1.0);

  // Colour roles: c0 blinding hot focal disc, c1 vivid accent starburst + anamorphic bar + inner bloom, c2 outer halo.
  float streakWeight = clamp(max(max(rays, bar), haloField * 0.92), 0.0, 1.0);
  vec3 raw = mix(c2, c1, smoothstep(0.04, 0.36, streakWeight));
  raw = mix(raw, c0, smoothstep(0.42, 0.88, core) * 0.85);

  // Keep the glare core & anamorphic bar blazing bright even on light backdrops so the flash heart reads hot white.
  float hotLift = max(core, softBar * 0.72);
  vec3 col = woBleach(raw, clamp(p_bleach * (0.76 + 0.30 * hotLift), 0.0, 1.0), p_recol, p_onLight * (1.0 - 0.62 * hotLift));
  return vec4(col, a);
}`,
});

/**
 * Overexposed milky color-washing bleach veil that lingers after the peak blinding flash, washing out scene
 * colors into high-key white haze and lifting smoothly away as normal colors return.
 * c0 = primary (main bleached wash), c1 = secondary (outer haze), c2 = accent (luminous drifting veil wisps).
 */
export const whiteoutBleach = defineShape({
  name: 'whiteout-bleach',
  about: 'A milky high-key overexposed haze that washes out scene colors after a blinding flash and lifts cleanly.',
  params: {
    /** Bleach strength and haze fullness, 0.15..1. */
    bleach: 0.82,
    /** Clearance wave progress 0 (full washed haze) to 1 (lifted away). */
    clear: 0,
    /** Organic haze drift phase. */
    drift: 0,
    /** 1 when recoloured. */
    recol: 0,
    /** 1 on light backdrops. */
    onLight: 0,
    /** Art pixel size from theme. */
    px: 0,
    /** 1 in reduced motion for a still, non-flashing wash. */
    calm: 0,
  },
  glsl: `${WHITEOUT_COMMON}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float reach = woReach();
  float nd = length(q) / max(reach, 0.01);
  float hard = step(0.5, p_px);
  float cel = step(EDGE, 0.2) * (1.0 - hard);

  float n1 = woNoise(q * 0.85, p_drift);
  float n2 = woNoise(q * 1.75 + vec2(3.1, -2.4), -p_drift * 0.65);
  float haze = n1 * 0.60 + n2 * 0.40;

  // Milky washed-out exposure veil lifts smoothly across the frame with soft organic cloudiness.
  float lift = 1.0 - p_clear;
  float edgeSweep = smoothstep(mix(-0.4, 1.25, p_clear) - 0.45, mix(-0.4, 1.25, p_clear) + 0.40, nd + (haze - 0.5) * 0.42);
  float veil = p_calm > 0.5
    ? (0.72 + 0.28 * haze)
    : mix(0.88 + 0.12 * haze, edgeSweep * (0.55 + 0.45 * haze), smoothstep(0.15, 0.92, p_clear));
  float cov = clamp(veil * (0.55 + 0.45 * p_bleach) * (0.35 + 0.65 * lift), 0.0, 1.0);

  // Clean bright exposure bands in flat themes.
  float flatCov = (step(0.24, cov) + step(0.52, cov) + step(0.78, cov)) / 3.0;
  cov = mix(cov, flatCov, max(cel * 0.34, hard * 0.58));

  // Colour distribution: c0 primary main veil, c1 secondary outer half, c2 accent sweeping bleached clouds.
  vec3 raw = mix(c0, c1, smoothstep(0.22, 0.88, nd));
  raw = mix(raw, c2, smoothstep(0.28, 0.74, n2) * 0.62);

  vec3 col = woBleach(raw, clamp(p_bleach * 0.96, 0.0, 1.0), p_recol, p_onLight);
  return vec4(col, clamp(cov, 0.0, 1.0));
}`,
});

/**
 * Lingering organic retinal phosphene afterimage: soft drifting bleached burn-in clouds and a faint chromatic
 * optical ghost halo floating across the view as colors return (never a geometric bull's-eye target).
 * c0 = accent (primary phosphene cloud), c1 = secondary (drifting outer ghost blotch), c2 = primary (inner bright spot).
 */
export const whiteoutAfterimage = defineShape({
  name: 'whiteout-afterimage',
  about: 'Organic drifting retinal burn-in blotches and soft chromatic phosphene glow after a blinding flash.',
  params: {
    /** Gentle expansion progress, 0..1. */
    expand: 0.4,
    /** Afterimage prominence and size scale, 0..1.2. */
    strength: 0.68,
    /** Harmonic shimmer count matching flash rays. */
    rays: 8,
    /** Gentle retinal eye-drift progress, 0..1. */
    drift: 0,
    /** 1 when recoloured. */
    recol: 0,
    /** 1 on light backdrops. */
    onLight: 0,
    /** Art pixel size from theme. */
    px: 0,
    /** 1 in reduced motion (stationary calm glow). */
    calm: 0,
  },
  glsl: `${WHITEOUT_COMMON}
vec4 shape(vec2 uv) {
  if (p_strength <= 0.005) return vec4(c0, 0.0);
  float reach = woReach();
  float hard = step(0.5, p_px);
  float cel = step(EDGE, 0.2) * (1.0 - hard);

  float aSeed = fract(SEED * 23.71 + PLAY * 11.17) * 6.2831853;
  vec2 dir1 = vec2(cos(aSeed), sin(aSeed));
  vec2 dir2 = vec2(-sin(aSeed), cos(aSeed));
  float driftAmt = p_calm > 0.5 ? 0.0 : (0.04 + 0.16 * p_drift);

  // Soft primary retinal burn-in cloud drifting slightly off-anchor with organic stretched silhouette.
  vec2 q1 = (uv - ANCHOR - dir1 * driftAmt) * vec2(ASPECT, 1.0) / max(reach, 0.01);
  vec2 rq1 = rot2(aSeed * 0.5) * q1;
  float n = woNoise(q1 * 2.4, p_drift * 0.8);
  float rA = (0.24 + 0.14 * p_expand) * (0.75 + 0.25 * p_strength);
  float d1 = length(rq1 * vec2(0.82, 1.18)) + (n - 0.5) * 0.12;
  float softBlob1 = exp(-pow(max(d1, 0.0) / max(rA, 0.08), 2.1));

  // Secondary offset chromatic phosphene ghost cloud drifting opposite.
  vec2 q2 = (uv - ANCHOR + dir1 * (driftAmt * 0.85) + dir2 * (0.07 + 0.06 * p_expand)) * vec2(ASPECT, 1.0) / max(reach, 0.01);
  float rB = (0.20 + 0.12 * p_expand) * (0.72 + 0.28 * p_strength);
  float d2 = length(q2 * vec2(1.12, 0.86)) + (n - 0.5) * 0.10;
  float softBlob2 = exp(-pow(max(d2, 0.0) / max(rB, 0.08), 2.0)) * 0.82;

  // Delicate wide optical lens-halo crescent (soft and airy, never a hard target ring).
  vec2 q0 = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(reach, 0.01);
  float nd0 = length(q0);
  float ang = atan(q0.y, q0.x + 1e-5);
  float rCount = max(3.0, floor(p_rays + 0.5));
  float arcMod = 0.55 + 0.45 * cos(ang * 2.0 + aSeed) * (0.7 + 0.3 * cos(ang * rCount * 0.5));
  float haloR = mix(0.32, 0.66, p_expand);
  float haloW = 0.14 + 0.05 * p_strength;
  float softHalo = exp(-pow(abs((nd0 - haloR) / haloW), 2.0)) * arcMod * 0.52;

  // Clean banded glow in toon/pixel so flat styles read as soft luminous clouds rather than dark smudgy outlines.
  float blob1 = mix(softBlob1, (step(0.32, softBlob1) + step(0.66, softBlob1)) * 0.5, max(cel * 0.30, hard * 0.42));
  float blob2 = mix(softBlob2, (step(0.30, softBlob2) + step(0.62, softBlob2)) * 0.44, max(cel * 0.30, hard * 0.42));
  float halo = mix(softHalo, step(0.26, softHalo) * 0.44, max(cel * 0.28, hard * 0.40));

  float a = clamp(max(max(blob1, blob2), halo) * min(1.0, 0.54 + 0.46 * p_strength), 0.0, 1.0);

  // Colour roles: c0 accent main phosphene blotch & optical halo, c1 secondary offset ghost, c2 primary inner glint.
  vec3 raw = mix(c1, c0, clamp(max(blob1 * 1.15, halo * 1.25), 0.0, 1.0));
  raw = mix(raw, c2, clamp(pow(blob1, 2.6) * 0.52, 0.0, 1.0));

  // Luminous pale bleach keeps the afterimage airy and glowing on dark/mid while staying chromatic for tone & light bg.
  vec3 col = woBleach(raw, 0.62, p_recol, p_onLight);
  return vec4(col, a);
}`,
});

/**
 * Bright washed-out peripheral overexposure halo hugging the screen edges as normal color returns to the centre,
 * and serving as the calm peripheral exposure frame in reduced motion.
 * c0 = secondary (outer border wash), c1 = accent (inner chromatic bleed), c2 = primary (mid frame glow).
 */
export const whiteoutRim = defineShape({
  name: 'whiteout-rim',
  about: 'A bright washed-out peripheral overexposure halo framing the screen as a blinding flash clears.',
  params: {
    /** Inward reach of the peripheral halo, 0.2..0.85. */
    width: 0.54,
    /** High-key bleaching intensity, 0.15..1. */
    bleach: 0.82,
    /** 1 when recoloured. */
    recol: 0,
    /** 1 on light backdrops. */
    onLight: 0,
    /** Art pixel size from theme. */
    px: 0,
    /** Per-play directional shimmer seed, 0..1. */
    seed: 0,
  },
  glsl: `${WHITEOUT_COMMON}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float maxR = length(vec2(ASPECT, 1.0));
  float r = length(q) / max(maxR, 0.01);
  float squircle = pow(pow(abs(uv.x), 3.4) + pow(abs(uv.y), 3.4), 1.0 / 3.4);
  float edge = mix(r, squircle, 0.62);
  float inner = clamp(0.76 - p_width * 0.52, 0.24, 0.72);
  float hard = step(0.5, p_px);
  float cel = step(EDGE, 0.2) * (1.0 - hard);

  float softMask = smoothstep(inner, 1.04, edge);
  float midEdge = mix(inner, 1.0, 0.52);
  float flatMask = (step(inner + 0.08, edge) * 0.5 + step(midEdge + 0.08, edge) * 0.5);
  float mask = mix(pow(softMask, 1.35), flatMask, max(cel * 0.42, hard * 0.70));

  float ang = atan(q.y, q.x + 1e-5);
  float glowVar = 0.86 + 0.14 * cos(ang * 2.0 + p_seed * 6.2831853);

  // Colour roles: c1 accent inner-mid luminous bleed, c2 subtle primary transition, c0 outer secondary wash.
  vec3 raw = mix(c1, c2, smoothstep(0.32, 0.62, softMask) * 0.45);
  raw = mix(raw, c0, smoothstep(0.56, 0.94, softMask));

  vec3 col = woBleach(raw, clamp(p_bleach * 0.78, 0.0, 1.0), p_recol, p_onLight);
  return vec4(col, clamp(mask * glowVar, 0.0, 1.0));
}`,
});
