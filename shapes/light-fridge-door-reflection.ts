// Shapes for light.fridge-door-reflection: a tall brushed-steel appliance door, a warm flickering
// reflection smear on its face, a sliding brushed specular streak, a warm pool spilled on the floor,
// and a soft warm vapour wisp that falls back for the volume layer. All WGSL-portable: no loops, no
// non-portable builtins, and each shape switches between a soft glowing look (EDGE > 0.2) and a crisp
// flat-colour look (toon, pixel and every generated flat style) so no flat theme gets a grey ghost.
import { defineShape } from '../core/define.ts';

/** Rounded rectangle signed distance, negative inside. */
const RRECT = `float rrect(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}`;

/**
 * A tall brushed-steel appliance door: rounded panel, vertical brush grain, brushed highlight bands,
 * the horizontal seam between the upper door and lower freezer drawer, a chrome bar handle on its
 * mounting brackets, and a bevel catch along the rim.
 * Colours: c0 = dark brushed steel body (secondary), c1 = lit steel wash (primary), c2 = bevel,
 * handle and rim catchlight (accent).
 */
export const applianceDoor = defineShape({
  name: 'fridge-appliance-door',
  about: 'A tall brushed steel appliance door with a seam, a bar handle and a bevel rim.',
  params: {
    /** Door half width in q units (quad half height is 1). */
    halfW: 0.7,
    /** Door half height in q units. */
    halfH: 0.95,
    /** Vertical position of the seam between the doors in q units. */
    seamY: -0.33,
    /** Per-play brush grain offset, 0..1. */
    seed: 0.2,
    /** Warm light caught on the steel from the reflection, 0..1. */
    lit: 0.4,
    /** Strength of the brushed grain, 0..1. */
    brush: 0.6,
  },
  glsl: `${RRECT}
vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float asp = max(ASPECT, 0.25);
  vec2 q = vec2(uv.x * asp, uv.y);
  float hw = max(p_halfW, 0.12);
  float hh = max(p_halfH, 0.12);
  float corner = min(hw, hh) * 0.085;
  float dPanel = rrect(q, vec2(hw, hh), corner);
  float bodyA = fill(dPanel);

  vec2 np = q / vec2(hw, hh);
  float seed = fract(p_seed) * 19.0;
  float g1 = vnoise(vec2(q.x * 64.0 + seed, q.y * 2.2 + seed * 0.7));
  float g2 = vnoise(vec2(q.x * 138.0 + seed * 2.1, q.y * 4.4 + 1.7));
  float grain = clamp(0.62 * g1 + 0.38 * g2, 0.0, 1.0) - 0.5;
  float brush = clamp(p_brush, 0.0, 1.0);
  float lit = clamp(p_lit, 0.0, 1.0);

  // Broad soft lighting of the metal sheet: brighter upper-left, shaded lower-right.
  float sweep = clamp(0.56 - 0.34 * np.x + 0.40 * np.y, 0.0, 1.0);

  // Horizontal seam between the upper door and the lower freezer drawer.
  float seamHalf = max(hh * 0.016, PIXEL * 0.55);
  float dSeam = abs(q.y - p_seamY) - seamHalf;
  float seamMask = fillw(dSeam, 0.08);
  float lipUp = smoothstep(0.0, 0.028, q.y - p_seamY - seamHalf) * (1.0 - smoothstep(0.028, 0.055, q.y - p_seamY - seamHalf));

  // Vertical chrome bar handle on the right of the upper door.
  float hx = hw * 0.76;
  float hwHalf = hw * 0.056;
  float hTop = hh * 0.86;
  float hBot = p_seamY + hh * 0.17;
  float hMid = (hTop + hBot) * 0.5;
  float hHalfH = max((hTop - hBot) * 0.5, hwHalf * 1.4);
  float dHandle = rrect(q - vec2(hx, hMid), vec2(hwHalf, hHalfH), hwHalf * 0.95);
  float handleA = fillw(dHandle, 0.12);
  float dGap = rrect(q - vec2(hx, hMid), vec2(hwHalf + hw * 0.024, hHalfH + hh * 0.028), hwHalf * 0.95);
  float gapMask = fillw(dGap, 0.12) * (1.0 - handleA);
  float dCap = min(length(q - vec2(hx, hTop - hwHalf * 0.30)) - hwHalf * 0.44, length(q - vec2(hx, hBot + hwHalf * 0.30)) - hwHalf * 0.44);
  float capMask = fillw(dCap, 0.08);

  // Rounded rim bevel catchlight.
  float bevelIn = min(hw, hh) * 0.045;
  float rimBand = smoothstep(-bevelIn * 1.35, -bevelIn * 0.25, dPanel) * step(dPanel, 0.004);
  float rimTop = clamp(0.42 + 0.46 * np.y - 0.24 * np.x, 0.0, 1.0);
  // Broad brushed specular band sweeping the steel sheet, catching the warm flicker.
  float sheenBand = exp(-pow(abs((np.x + 0.64 - 0.08 * np.y) / 0.13), 2.0)) * (0.45 + 0.55 * sweep);
  float flatBand = step(abs(np.x + 0.64 - 0.08 * np.y), 0.11);

  // Soft theme colour: dark steel (c0), warm lit wash (c1), bright bevel and chrome catch (c2).
  float wash = clamp(sweep * 0.44 + lit * 0.34, 0.0, 0.86);
  vec3 metal = mix(c0, c1, wash);
  metal *= 0.80 + 0.42 * (0.5 + grain * 0.95 * brush);
  float handleShade = clamp(0.62 + 0.55 * (0.5 - (q.x - hx) / max(hwHalf, 1e-3) * 0.5) + 0.30 * lit, 0.0, 1.0);
  vec3 handleCol = mix(c1, c2, handleShade);
  handleCol *= 0.84 + 0.30 * (0.5 + (q.y - hMid) / max(hHalfH, 1e-3) * 0.5 + lit * 0.2);
  vec3 col = metal;
  col *= 1.0 - 0.22 * smoothstep(0.70, 1.0, abs(np.x)) * (1.0 - handleA);
  col = mix(col, c2, clamp(sheenBand * (0.18 + 0.38 * lit), 0.0, 0.55));
  col = mix(col, c0 * 0.44, gapMask * 0.85);
  col = mix(col, handleCol, handleA);
  col = mix(col, c2, capMask * 0.55);
  col = mix(col, c0 * 0.40, seamMask * 0.88);
  col = mix(col, c2, lipUp * (0.18 + 0.30 * lit));
  col = mix(col, c2, rimBand * rimTop * (0.26 + 0.46 * lit));

  // Flat themes: crisp cel-shaded steel with hard bands, handle and seam (never a translucent patch).
  float band = step(0.42, 0.5 - 0.34 * np.x + 0.38 * np.y + grain * 0.60 * brush);
  float hotBand = step(0.68, 0.5 - np.x * 0.42 + np.y * 0.34);
  vec3 flatCol = mix(c0, c1, clamp(0.30 + 0.42 * band + 0.26 * lit, 0.0, 1.0));
  flatCol = mix(flatCol, c1, 0.34 * hotBand);
  flatCol = mix(flatCol, c2, clamp(flatBand * (0.24 + 0.34 * lit), 0.0, 0.58));
  flatCol = mix(flatCol, c0 * 0.42, gapMask * 0.9);
  flatCol = mix(flatCol, c2, handleA * (0.52 + 0.34 * step(hMid, q.y)));
  flatCol = mix(flatCol, c1, capMask * 0.4);
  flatCol = mix(flatCol, c0 * 0.38, seamMask * 0.92);
  flatCol = mix(flatCol, c2, rimBand * rimTop * 0.58);
  flatCol = mix(flatCol, c2, lipUp * 0.34);

  vec3 outCol = mix(flatCol, col, soft);
  outCol = inked(outCol, dPanel);
  return vec4(outCol, bodyA);
}`,
});

/**
 * The warm flickering reflection on the brushed door: a vertically elongated smear broken up by
 * vertical brushed filaments, with a hot core that swells and dims with the flicker.
 * Colours: c0 = dim outer wash (secondary), c1 = warm reflected body (gold), c2 = hot heart (core).
 */
export const warmReflection = defineShape({
  name: 'fridge-warm-reflection',
  about: 'A warm flickering reflection smear with vertical brushed-steel filaments and a hot core.',
  params: {
    /** Flicker brightness, 0..1. */
    level: 1,
    /** Warmth of the hot core, 0..1. */
    heat: 0.6,
    /** Strength of the vertical brush filaments, 0..1. */
    grain: 0.6,
    /** Slight lean of the smear, radians. */
    lean: 0,
    /** Per-play seed, 0..1. */
    seed: 0.3,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float asp = max(ASPECT, 0.25);
  float level = clamp(p_level, 0.0, 1.0);
  float heat = clamp(p_heat, 0.0, 1.0);
  float grain = clamp(p_grain, 0.0, 1.0);
  // Tall narrow smear: brushed steel stretches a reflection vertically.
  vec2 c = rot2(p_lean) * (uv * vec2(1.22, 0.86));
  float rr = length(c);
  float rInner = length(c - vec2(0.0, 0.06));

  float seed = fract(p_seed) * 23.0;
  float s1 = vnoise(vec2(uv.x * asp * 24.0 + seed + level * 0.45, uv.y * 1.8 - seed * 0.4));
  float s2 = vnoise(vec2(uv.x * asp * 52.0 + seed * 2.3, uv.y * 3.2 + heat * 0.7));
  float streak = clamp(0.58 * s1 + 0.42 * s2, 0.0, 1.0);
  float patchN = vnoise(vec2(uv.x * 3.1 + seed * 0.3, uv.y * 5.2 - seed * 0.7));
  float filaments = mix(0.62, 1.46, clamp(pow(streak, 1.25) * grain + 0.5 * (1.0 - grain), 0.0, 1.0)) * (0.78 + 0.44 * patchN);

  float body = exp(-pow(rr / (0.52 + 0.16 * level), 2.1)) * filaments;
  float core = exp(-pow(rInner / (0.085 + 0.075 * heat), 2.0));
  float glowA = clamp(body * (0.46 + 0.54 * level) + core * 0.16 * heat, 0.0, 0.96);
  float fadeEdge = (1.0 - smoothstep(0.80, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.99, abs(uv.y)));
  glowA *= fadeEdge;

  vec3 col = mix(c0, c1, smoothstep(0.04, 0.44, body * (0.45 + 0.55 * level)));
  col = mix(col, c2, 0.84 * smoothstep(0.55, 1.15, core * (0.50 + 0.50 * heat) + body * 0.08 * heat));

  // Flat themes: crisp vertical warm bands and a narrow hot heart, binary coverage.
  float thresh = 0.18 + 0.26 * grain;
  float cut = step(thresh, streak);
  float dOut = rr - (0.78 + 0.06 * level);
  float dMid = rr - (0.56 + 0.06 * level);
  float dIn = rInner - (0.15 + 0.09 * heat);
  float aOut = fillw(dOut, 0.22) * cut;
  float aMid = fillw(dMid, 0.18) * cut;
  float aIn = fillw(dIn, 0.14);
  vec3 flatCol = mix(c0, c1, 0.25 + 0.75 * aMid);
  flatCol = mix(flatCol, c2, aIn);
  float flatA = max(max(aOut, aMid), aIn);

  return vec4(mix(flatCol, col, soft), mix(flatA, glowA, soft));
}`,
});

/**
 * A long brushed-steel specular streak sliding across the door: a soft vertical glint, a thinner
 * twin beside it and a hot spine, catching the warm flicker.
 * Colours: c0 = faint outer glint (secondary), c1 = warm streak (gold), c2 = hot spine (core).
 */
export const specularSheen = defineShape({
  name: 'fridge-specular-sheen',
  about: 'A sliding vertical brushed-steel specular streak with a thin twin and a hot spine.',
  params: {
    /** Half-thickness of the main streak in uv units. */
    width: 0.15,
    /** Horizontal offset of the thinner twin streak in uv units. */
    split: -0.34,
    /** Brightness of the streak, 0..1. */
    strength: 0.7,
    /** Strength of the brush grain along the streak, 0..1. */
    grain: 0.5,
    /** Vertical reach of the streak in uv units. */
    reach: 0.9,
    /** Per-play seed, 0..1. */
    seed: 0.4,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float asp = max(ASPECT, 0.25);
  float w = max(p_width, 0.03);
  float reach = clamp(p_reach, 0.3, 0.98);
  float strength = clamp(p_strength, 0.0, 1.0);
  float grain = clamp(p_grain, 0.0, 1.0);
  float ay = abs(uv.y);
  float along = max(1.0 - ay / reach, 0.0);
  float taper = pow(along, 0.72);
  float seed = fract(p_seed) * 17.0;
  float brushN = vnoise(vec2(uv.x * asp * 38.0 + seed, uv.y * 2.1 + seed * 0.6));
  float brush = mix(0.82, 1.22, brushN * grain + 0.5 * (1.0 - grain));

  float main = exp(-pow(abs(uv.x / w), 2.0)) * taper;
  float twin = exp(-pow(abs((uv.x - p_split) / (w * 0.52)), 2.0)) * pow(along, 1.05) * 0.62;
  float spine = exp(-pow(abs(uv.x / (w * 0.34)), 2.0)) * pow(along, 1.35);
  float s = clamp((main + twin) * brush * strength, 0.0, 1.0);

  vec3 col = mix(c0, c1, smoothstep(0.08, 0.62, s));
  col = mix(col, c2, smoothstep(0.38, 0.96, spine * strength * brush));
  float glowA = s * 0.92;

  // Flat themes: crisp tapered vertical bars with a hard hot spine.
  float hwAtY = w * (1.0 - 0.72 * (ay / max(reach, 0.3)) * (ay / max(reach, 0.3)));
  float dMain = max(abs(uv.x) - hwAtY, ay - reach);
  float dTwin = max(abs(uv.x - p_split) - hwAtY * 0.5, ay - reach * 0.9);
  float dSpine = max(abs(uv.x) - hwAtY * 0.36, ay - reach * 0.84);
  float aMain = fillw(dMain, 0.2);
  float aTwin = fillw(dTwin, 0.16);
  float aSpine = fillw(dSpine, 0.12);
  vec3 flatCol = mix(c1, c0, 0.30 * (1.0 - aMain));
  flatCol = mix(flatCol, c0, aTwin * 0.45 * (1.0 - aMain));
  flatCol = mix(flatCol, c2, aSpine);
  float flatA = max(aMain, aTwin * 0.85) * step(0.10, strength);

  return vec4(mix(flatCol, col, soft), mix(flatA, glowA, soft));
}`,
});

/**
 * The warm pool of reflected light spilled onto the floor in front of the door: a soft elliptical
 * glow with a warmer heart, pooling and dimming with the flicker.
 * Colours: c0 = dim outer pool (secondary), c1 = warm pool (gold), c2 = bright heart (accent).
 */
export const floorSpillGlow = defineShape({
  name: 'fridge-floor-spill',
  about: 'A soft warm pool of reflected light spilled on the floor in front of the door.',
  params: {
    /** Flicker brightness, 0..1. */
    level: 0.8,
    /** Warmth of the heart, 0..1. */
    heat: 0.6,
    /** Per-play seed, 0..1. */
    seed: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float level = clamp(p_level, 0.0, 1.0);
  float heat = clamp(p_heat, 0.0, 1.0);
  vec2 q = uv * vec2(1.0, 1.08);
  float r = length(q);
  float seed = fract(p_seed) * 11.0;
  float n = 0.84 + 0.32 * vnoise(vec2(uv.x * 5.5 + seed, uv.y * 4.0 - seed * 0.5));

  float body = exp(-pow(r / (0.62 + 0.12 * level), 2.0));
  float heart = exp(-pow(r / (0.28 + 0.08 * heat), 2.0));
  float glowA = clamp((body * (0.42 + 0.44 * level) + heart * 0.28 * heat) * n, 0.0, 0.86);
  float fadeEdge = (1.0 - smoothstep(0.80, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.99, abs(uv.y)));
  glowA *= fadeEdge;

  vec3 col = mix(c0, c1, smoothstep(0.10, 0.62, body * (0.5 + 0.5 * level)));
  col = mix(col, c2, smoothstep(0.34, 0.95, heart * (0.55 + 0.45 * heat)));

  // Flat themes: crisp nested ellipses of warm light.
  float dOut = r - (0.86 + 0.06 * level);
  float dMid = r - (0.62 + 0.08 * level);
  float dIn = r - (0.30 + 0.10 * heat);
  float aOut = fillw(dOut, 0.22);
  float aMid = fillw(dMid, 0.18);
  float aIn = fillw(dIn, 0.14);
  vec3 flatCol = mix(c0, c1, aMid);
  flatCol = mix(flatCol, c2, aIn);
  float flatA = aOut;

  return vec4(mix(flatCol, col, soft), mix(flatA, glowA, soft));
}`,
});

/**
 * Ordinary shape fallback for the warm vapour volume: a soft drifting wisp of kitchen warmth crossing
 * the lower door, warmed by the flicker. Written with periodic U motion only, so a loop closes cleanly.
 * Colours: c0 = cool shade (secondary), c1 = lit vapour (primary), c2 = warm crest (accent).
 */
export const warmHazeWisp = defineShape({
  name: 'fridge-warm-haze',
  about: 'A soft drifting wisp of warm vapour across the lower door.',
  params: {
    /** Phase offset of the wisp orbit, 0..1. */
    phase: 0.2,
    /** Orbit amplitude of the wisp, 0..1. */
    drift: 0.7,
    /** Warmth of the crest, 0..1. */
    heat: 0.6,
    /** Visible thickness of the wisp, 0..1. */
    swell: 0.8,
    /** Per-play seed, 0..1. */
    seed: 0.35,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float asp = max(ASPECT, 0.25);
  float seed = fract(p_seed) * 13.0;
  float phase = 6.2831853 * (U + p_phase);
  vec2 orbit = vec2(0.22 * sin(phase), 0.16 * sin(phase * 2.0 + 1.3)) * p_drift;
  float swell = clamp(p_swell, 0.0, 1.0);
  float heat = clamp(p_heat, 0.0, 1.0);
  if (swell < 0.02) return vec4(c1, 0.0);

  float n1 = fbm(vec2(uv.x * asp * 2.4 + seed + orbit.x, uv.y * 2.1 - orbit.y + seed * 0.5));
  float n2 = vnoise(vec2(uv.x * asp * 5.4 - orbit.x * 1.3 + seed * 2.0, uv.y * 4.2 + orbit.y + 1.7));
  float cloud = clamp(0.68 * n1 + 0.32 * n2, 0.0, 1.0);
  float env = 1.0 - smoothstep(0.54, 0.98, length(uv * vec2(0.90, 0.82)));

  float body = smoothstep(0.46 - 0.20 * swell, 0.82 - 0.04 * swell, cloud + 0.12 * swell) * env;
  float glowA = clamp(body * (0.30 + 0.44 * swell) * (0.70 + 0.30 * heat), 0.0, 0.62);

  // c0 = warm crest (accent), c1 = lit vapour (primary), c2 = cool shade (secondary).
  vec3 col = mix(c2, c1, smoothstep(0.10, 0.62, body * (0.55 + 0.45 * heat)));
  col = mix(col, c0, smoothstep(0.56, 0.98, body * (0.45 + 0.55 * heat) + 0.10 * heat));

  // Flat themes: two crisp wispy lumps with cel bands, coverage 1 inside (no translucent cloud patch).
  float radA = 0.46 * (0.44 + 0.56 * swell);
  float radB = 0.34 * (0.44 + 0.56 * swell);
  float dLumpA = length((uv - vec2(-0.20 + 0.16 * orbit.x, -0.08 + 0.10 * orbit.y)) * vec2(1.0, 0.84)) - radA;
  float dLumpB = length((uv - vec2(0.22 + 0.14 * orbit.x, 0.10 - 0.12 * orbit.y)) * vec2(1.0, 0.82)) - radB;
  float aLumpA = fillw(dLumpA, 0.30);
  float aLumpB = fillw(dLumpB, 0.26) * step(0.40, n2 + 0.22 * swell);
  float flatA = max(aLumpA, aLumpB);
  float bandCut = step(0.46, n2 + 0.22 * heat + 0.16 * swell);
  float hotCut = step(0.68, n2 + 0.26 * heat) * aLumpA;
  vec3 flatCol = mix(c2, c1, bandCut);
  flatCol = mix(flatCol, c0, hotCut);

  return vec4(mix(flatCol, col, soft), mix(flatA, glowA, soft));
}`,
});
