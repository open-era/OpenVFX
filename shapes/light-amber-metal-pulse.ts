// Shapes for light.amber-metal-pulse: a brushed chamfered metal plate, an anisotropic metallic
// specular sheen flare, a recessed precision indicator lens core, and an expanding metallic reflection wave.
// All four shapes are WGSL-portable (no loops, no non-portable builtins) and adapt cleanly between
// soft glowing themes (EDGE > 0.2) and crisp solid flat themes (toon, pixel) with zero translucent ghosts.
import { defineShape } from '../core/define.ts';

/**
 * Brushed machined metal panel with chamfered corners, inset bevel groove, four corner rivets,
 * and a recessed centre bezel. Catches the pulsing light anisotropically along its brushed grain
 * and bevel edges.
 * Colours: c0 = machined metal body (secondary), c1 = lit metallic pulse wash (primary),
 * c2 = bevel catchlight & brushed specular highlights (accent).
 */
export const brushedMetalPlate = defineShape({
  name: 'brushed-metal-plate',
  about: 'A chamfered brushed metal plate with bevels, corner rivets and recessed housing catching a pulsing light.',
  params: {
    /** Current pulse swell, 0..1. */
    pulse: 0,
    /** Resting standby illumination, 0..1. */
    rest: 0.32,
    /** Half-width of the plate in quad uv (leaves margin for soft bounce). */
    halfW: 0.84,
    /** Half-height of the plate in quad uv. */
    halfH: 0.74,
    /** Chamfer corner cut size in uv. */
    chamfer: 0.14,
    /** Radius of the recessed central emitter housing collar in uv. */
    housing: 0.24,
    /** Subtle per-play grain offset seed, 0..1. */
    grainSeed: 0.25,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float asp = max(ASPECT, 0.5);
  vec2 b = vec2(p_halfW, p_halfH);
  vec2 p = abs(uv);

  // Aspect-corrected chamfered rectangle signed distance (true 45-degree corners in world space).
  vec2 pw = vec2(p.x * asp, p.y);
  vec2 bw = vec2(b.x * asp, b.y);
  vec2 q = pw - bw;
  float dBox = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0);
  float dCut = (pw.x + pw.y - (bw.x + bw.y - p_chamfer * 1.35)) * 0.70710678;
  float dPlate = max(dBox, dCut);

  float bodyA = fill(dPlate);

  // Light illumination level: moody metallic standby between beats, dramatic surge on each pulse peak.
  float lit = clamp(p_rest * 0.28 + p_pulse * 0.90, 0.0, 1.0);

  // Normalized coordinates inside the plate for brushed grain and anisotropic reflection.
  vec2 np = uv / max(b, vec2(0.15));
  float rAniso = length(vec2(np.x * 0.52, np.y * 1.55));
  float rIso = length(np * vec2(1.0, b.y / max(b.x, 0.15)));

  // Strong horizontal brushed-metal micro-grain (small wrapped noise coordinates for GPU stability).
  float seedOff = fract(p_grainSeed) * 11.0;
  float g1 = vnoise(vec2(np.x * 2.4 + seedOff, np.y * 38.0 + seedOff * 1.7));
  float g2 = vnoise(vec2(np.x * 6.5 + seedOff * 2.3, np.y * 74.0 + 3.1));
  float grain = clamp(0.62 * g1 + 0.38 * g2, 0.0, 1.0);
  float grainContrast = (grain - 0.5) * 2.0;

  // Recessed machined bevel seam inset uniformly in world-aspect units from the plate rim.
  float bevelInset = min(bw.x, bw.y) * 0.14;
  float dInner = dPlate + bevelInset;
  float bevelRing = clamp(1.0 - abs(dInner) / max(0.026, PIXEL * 1.25), 0.0, 1.0);

  // Top-left & bottom-right machined chamfer catchlights (directional light grazing metal bevels).
  float rimBand = smoothstep(-bevelInset, -0.008, dPlate) * step(dPlate, 0.004);
  float topCatch = smoothstep(-0.25, 0.72, np.y - np.x * 0.28);

  // Four true-circular recessed corner rivets positioned symmetrically inside the chamfered corners.
  vec2 rivetPosW = vec2(bw.x - bevelInset * 1.65, bw.y - bevelInset * 1.65);
  float rivetR = max(min(bw.x, bw.y) * 0.072, PIXEL * 1.2);
  float dRivet = length(pw - rivetPosW) - rivetR;
  float rivetRim = fillw(abs(dRivet) - max(0.014, PIXEL * 0.7), 0.08);
  float rivetInside = fillw(dRivet, 0.08);

  // Central true-circular machined housing collar hugging the indicator lens.
  float hR = clamp(p_housing, 0.16, min(bw.x, bw.y) * 0.68);
  float dCollar = abs(length(vec2(uv.x * asp, uv.y)) - hR) - max(0.028, PIXEL * 1.15);
  float collarMask = fillw(dCollar, 0.12);

  // Anisotropic radial light reflection spreading across the brushed metal surface.
  float spreadR = mix(0.46, 1.18, lit);
  float anisoGlow = exp(-pow(rAniso / max(spreadR, 0.18), 1.9)) * (0.20 + 0.80 * p_pulse + 0.18 * p_rest);
  float radialWash = exp(-pow(rIso / max(0.36 + 0.62 * lit, 0.18), 2.1)) * (0.16 + 0.78 * p_pulse + 0.22 * p_rest);
  float sheenRidge = exp(-pow(abs(np.y * 4.8), 2.0)) * exp(-pow(abs(np.x * 0.95), 2.0)) * (0.14 + 0.86 * p_pulse);

  // Flat theme (toon / pixel): crisp stepped cel-shaded metallic bands & diagonal brushed gloss bars.
  float diagBand1 = step(abs(np.x * 0.50 + np.y * 0.86 - 0.20), 0.09 + 0.08 * p_pulse);
  float diagBand2 = step(abs(np.x * 0.50 + np.y * 0.86 + 0.36), 0.045 + 0.035 * p_pulse);
  float celLit = step(0.46 - 0.30 * p_pulse, radialWash + anisoGlow * 0.42);
  float celHot = step(0.68 - 0.28 * p_pulse, anisoGlow + sheenRidge * 0.55);

  // Soft shading: dark brushed machined metal (c0) -> warm lit pulse reflection (c1) -> sharp specular bevel/grain catch (c2).
  float metalShade = 0.64 + 0.32 * topCatch + grainContrast * 0.20;
  vec3 baseCol = c0 * clamp(metalShade, 0.46, 1.12);
  float washMix = clamp(radialWash * 0.62 + anisoGlow * 0.54 * (0.68 + 0.55 * grain), 0.0, 0.86);
  vec3 softCol = mix(baseCol, c1, washMix);
  float accentCatch = clamp(
    sheenRidge * (0.48 + 0.52 * grain)
    + bevelRing * (0.18 + 0.72 * p_pulse + 0.14 * p_rest)
    + rimBand * topCatch * (0.20 + 0.56 * p_pulse + 0.12 * p_rest)
    + collarMask * (0.30 + 0.62 * lit)
    + rivetRim * (0.25 + 0.62 * lit),
    0.0,
    0.88
  );
  softCol = mix(softCol, c2, accentCatch);
  // Darkened recessed hardware wells inside rivets and inner housing groove.
  softCol = mix(softCol, c0 * 0.50, rivetInside * 0.65 * (1.0 - rivetRim));

  // Flat theme colouring: crisp cel bands using c0 (metal), c1 (lit plate), c2 (gloss & bevels).
  vec3 flatCol = c0;
  flatCol = mix(flatCol, c1, clamp(celLit * 0.88 + diagBand1 * (0.35 + 0.45 * p_pulse), 0.0, 1.0));
  flatCol = mix(flatCol, c2, clamp(
    celHot * 0.72
    + diagBand2 * (0.35 + 0.55 * p_pulse)
    + bevelRing * (0.32 + 0.58 * lit)
    + collarMask * 0.82
    + rivetRim * 0.78,
    0.0,
    1.0
  ));
  flatCol = mix(flatCol, c0 * 0.55, rivetInside * 0.65 * (1.0 - rivetRim));

  vec3 surfaceCol = mix(flatCol, softCol, soft);
  surfaceCol = inked(surfaceCol, dPlate);

  // Tight subtle light spill hugging the plate rim on soft themes only, keeping edges sharp on light backgrounds.
  float edgeFade = (1.0 - smoothstep(0.84, 0.99, p.x)) * (1.0 - smoothstep(0.84, 0.99, p.y));
  float spillA = soft * (0.06 + 0.24 * p_pulse) * halo(max(dPlate, 0.0), 0.08 + 0.05 * p_pulse) * edgeFade;
  float cover = max(bodyA, spillA);
  vec3 spillCol = mix(c1, c2, 0.30 + 0.40 * p_pulse);
  vec3 outCol = mix(spillCol, surfaceCol, clamp(bodyA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});

/**
 * Anisotropic brushed-metal specular sheen: a sleek horizontal light streak with twin bevel
 * catch-lines that swells across the metal grain with each pulse. Works over brushedMetalPlate
 * or standalone when objects: false.
 * Colours: c0 = main anisotropic sheen (accent), c1 = outer metallic glaze (primary),
 * c2 = razor-hot specular spine (core, or primary if part-recoloured).
 */
export const metalSpecularSheen = defineShape({
  name: 'metal-specular-sheen',
  about: 'Anisotropic brushed-metal specular flare and twin bevel catch-streaks pulsing horizontally.',
  params: {
    /** Current pulse swell, 0..1. */
    pulse: 0,
    /** Resting gleam level, 0..1. */
    rest: 0.32,
    /** Horizontal half-reach of the main specular streak in uv (<= 0.92). */
    reach: 0.78,
    /** Vertical half-thickness of the main streak at centre in uv. */
    thick: 0.14,
    /** Vertical offset of the twin bevel catch-lines in uv. */
    bevelY: 0.44,
    /** Slight angle tilt in radians for organic sheen variety. */
    tilt: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  vec2 q = rot2(-p_tilt) * uv;
  float ax = abs(q.x);
  float ay = abs(q.y);

  float lit = clamp(p_rest * 0.28 + p_pulse * 0.92, 0.0, 1.0);
  float len = clamp(p_reach * (0.40 + 0.60 * lit), 0.14, 0.93);
  float h = max(p_thick * (0.44 + 0.72 * lit), PIXEL * 0.9);

  // Sleek diamond-tapered horizontal anisotropic bar along the brushed metal grain.
  float xf = clamp(ax / max(len, 0.05), 0.0, 1.0);
  float taper = pow(1.0 - xf, 1.55);
  float halfH = max(h * taper, PIXEL * 0.70 * step(0.10, taper));
  float dMain = max(ay - halfH, ax - len);

  // Twin narrow bevel catch-streaks above and below where machined edges catch the pulse.
  float bLen = len * (0.62 + 0.24 * p_pulse);
  float bxf = clamp(ax / max(bLen, 0.05), 0.0, 1.0);
  float bTaper = pow(1.0 - bxf, 1.25);
  float bHalf = max(h * mix(0.42, 0.30, soft) * bTaper, PIXEL * 0.75 * step(0.18, bTaper));
  float dBevel = max(abs(ay - p_bevelY) - bHalf, ax - bLen);

  // Subtle vertical specular cross-glint right through the emitter axis.
  float vLen = clamp(h * (1.75 + 1.25 * p_pulse), 0.1, 0.56);
  float vyf = clamp(ay / max(vLen, 0.05), 0.0, 1.0);
  float vHalf = max(h * 0.30 * (1.0 - vyf), PIXEL * 0.60 * step(0.2, 1.0 - vyf));
  float dCross = max(ax - vHalf, ay - vLen);

  float dMainCross = min(dMain, dCross);
  float dAll = min(dMainCross, dBevel);
  float bodyA = fillw(dAll, max(h * 1.4, 0.05));

  // Hot inner specular spine along the main bar.
  float spineHalf = max(halfH * 0.34, PIXEL * 0.5);
  float dSpine = max(ay - spineHalf, ax - len * 0.74);
  float spineMask = fillw(dSpine, max(h * 0.8, 0.04));

  // Soft anisotropic light bloom around the streaks (soft themes only), restrained to avoid white blowout.
  float edgeFade = (1.0 - smoothstep(0.80, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.80, 0.98, abs(uv.y)));
  float mainGlow = soft * (0.20 + 0.54 * lit) * exp(-pow(ay / max(h * 1.65, 0.055), 1.9)) * exp(-pow(ax / max(len * 0.76, 0.14), 2.0)) * edgeFade;
  float bevelGlow = soft * (0.14 + 0.38 * p_pulse) * exp(-pow(abs(ay - p_bevelY) / max(h * 0.85, 0.04), 1.8)) * exp(-pow(ax / max(bLen * 0.78, 0.14), 2.0)) * edgeFade;
  float glowA = max(mainGlow, bevelGlow);

  float cover = max(bodyA, glowA);
  vec3 bodyCol = mix(c0, c2, spineMask * (0.45 + 0.45 * p_pulse));
  // Thin-band scaled ink on main bar & cross only; leave narrow bevel catch-streaks crisp & un-blacked in toon.
  float inkD = dMainCross * max(1.0, 0.09 / max(h, 0.02));
  bodyCol = inked(bodyCol, inkD);
  float isBevel = step(dBevel, dMainCross);
  bodyCol = mix(bodyCol, mix(c1, c0, 0.68), isBevel);

  vec3 glowCol = mix(c1, c0, smoothstep(h * 2.0, 0.0, ay) * 0.75 + 0.15);
  glowCol = mix(glowCol, c2, exp(-pow(ay / max(h * 0.5, 0.03), 2.0)) * exp(-pow(ax / max(len * 0.5, 0.1), 2.0)) * 0.42 * lit);

  vec3 outCol = mix(glowCol, bodyCol, clamp(bodyA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});

/**
 * Recessed precision indicator lens core at the heart of the metal pulse: machined bezel collar,
 * glowing amber lens body, and incandescent pulsing centre filament.
 * Colours: c0 = luminous lens body (primary), c1 = hot pulsing filament (core or primary),
 * c2 = outer machined bezel corona (accent).
 */
export const metalPulseCore = defineShape({
  name: 'metal-pulse-core',
  about: 'A recessed precision indicator lens and incandescent core pulsing from standby glow to peak brightness.',
  params: {
    /** Current pulse swell, 0..1. */
    pulse: 0,
    /** Resting standby level, 0..1. */
    rest: 0.32,
    /** Outer lens radius in uv (leaves room for soft bloom). */
    radius: 0.58,
    /** Share of radius used by the machined outer bezel rim. */
    bezel: 0.24,
    /** Constant per-play rotation angle for bezel notch ticks. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float r = length(uv);
  float ang = atan(uv.y, uv.x) - p_phase;
  float lit = clamp(p_rest * 0.30 + p_pulse * 0.90, 0.0, 1.0);

  // Subtle 8-notch machined bezel profile around the lens housing.
  float notch = 1.0 + 0.038 * cos(ang * 8.0);
  float outerR = p_radius * (0.84 + 0.18 * p_pulse) * notch;
  float lensR = outerR * (1.0 - p_bezel);
  float hotR = lensR * (0.28 + 0.34 * lit);

  float dOuter = r - outerR;
  float dLens = r - lensR;
  float dHot = r - hotR;

  // Horizontal precision filament slit inside the incandescent core.
  vec2 q = rot2(-p_phase * 0.25) * uv;
  float slitLen = lensR * (0.58 + 0.28 * p_pulse);
  float slitH = max(lensR * (0.12 + 0.09 * p_pulse), PIXEL * 0.7);
  float dSlit = max(abs(q.x) - slitLen, abs(q.y) - slitH);
  float dCore = min(dHot, dSlit);

  float bodyA = fill(dOuter);
  float lensMask = fillw(dLens, max(outerR * 0.5, 0.05));
  float coreMask = fillw(dCore, max(hotR * 0.85, 0.04));

  // Crisp cel-friendly shading from outer bezel (c2) -> glowing lens (c0) -> incandescent core (c1).
  vec3 col = mix(c2, c0, lensMask);
  col = mix(col, c1, coreMask * (0.56 + 0.42 * lit));
  // Subtle specular crescent at upper-left of the glass dome.
  float domeHighlight = fillw(length(uv - vec2(-lensR * 0.28, lensR * 0.28)) - lensR * 0.16, 0.06);
  col = mix(col, c1, domeHighlight * 0.40 * lensMask);
  col = inked(col, dOuter);

  // Warm radial bloom on soft themes only, restrained to keep lens & brushed grain crisp without white blowout.
  float edgeFade = 1.0 - smoothstep(0.80, 0.98, r);
  float glowA = soft * (0.26 + 0.48 * lit) * halo(max(dOuter, 0.0), 0.24 + 0.18 * p_pulse) * edgeFade;
  float cover = max(bodyA, glowA);
  vec3 glowCol = mix(c2, c0, smoothstep(outerR + 0.24, outerR, r));
  glowCol = mix(glowCol, c1, exp(-pow(r / max(lensR * 0.85, 0.1), 2.0)) * 0.30 * lit);
  vec3 outCol = mix(glowCol, col, clamp(bodyA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});

/**
 * Expanding anisotropic metallic light wave rippling outward from the emitter across the metal
 * surface on each pulse beat. Emphasizes horizontal brushed-metal reflection poles.
 * Colours: c0 = bright leading crest (accent), c1 = luminous wave body (primary),
 * c2 = trailing metallic roll-off (secondary).
 */
export const metalPulseWave = defineShape({
  name: 'metal-pulse-wave',
  about: 'An expanding anisotropic light wave rippling across brushed metal on each pulse beat.',
  thin: 'width',
  params: {
    /** Ring radius in uv (0..0.88). */
    radius: 0.5,
    /** Ring thickness in uv; 0 draws nothing. */
    width: 0.1,
    /** Horizontal-to-vertical aspect stretch (>1 makes a wide elliptical wave along brushed metal). */
    aniso: 1.25,
    /** Soft bloom intensity on soft themes, 0..1. */
    bloom: 0.85,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_width <= 0.002) return vec4(0.0);
  float soft = smoothstep(0.15, 0.4, EDGE);
  float invAniso = 1.0 / max(p_aniso, 0.5);
  vec2 eu = vec2(uv.x * invAniso, uv.y);
  float r = length(eu);
  // Modulate ring thickness slightly wider along horizontal brushed-metal reflection axis.
  float horizPole = abs(eu.x) / max(r, 1e-4);
  float localW = p_width * (0.78 + 0.42 * horizPole * horizPole);
  float d = abs(r - p_radius) - localW * 0.5;

  float bodyA = fill(d);
  float edgeFade = (1.0 - smoothstep(0.84, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.99, abs(uv.y)));
  float glowA = soft * 0.62 * p_bloom * halo(max(d, 0.0), localW * 1.9 + 0.04) * edgeFade;
  float cover = max(bodyA, glowA);

  // Inner trailing edge in c2 (secondary) -> middle body in c1 (primary) -> bright outer crest in c0 (accent).
  float radialPos = clamp((r - p_radius) / max(localW, 0.002) + 0.5, 0.0, 1.0);
  vec3 col = mix(c2, c1, smoothstep(0.0, 0.55, radialPos));
  col = mix(col, c0, smoothstep(0.45, 1.0, radialPos) * 0.85 + 0.15 * horizPole);

  // Scale ink distance on thin bands so flat/toon outlines stay crisp and never black out the ring.
  float inkD = d * max(1.0, 0.12 / max(localW, 1e-4));
  vec3 bodyCol = inked(col, inkD);
  vec3 glowCol = mix(c1, c0, 0.45 + 0.35 * horizPole);
  vec3 outCol = mix(glowCol, bodyCol, clamp(bodyA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});
