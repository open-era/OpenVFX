// Shaders for ambient.soil-mist: a broad, crumbly bare tilled soil bed with organic loam clods and broken furrows,
// plus seamless looping stratified mist ribbons drifting and curling low over the soil surface.
import { defineShape } from '../core/define.ts';

const NOISE = `float smHash(vec2 c, float per) {
  vec2 w = vec2(mod(c.x, per), mod(c.y, 32.0));
  return hash21(w + 17.3);
}
float smNoise(vec2 p, float per) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = smHash(i, per);
  float b = smHash(i + vec2(1.0, 0.0), per);
  float c = smHash(i + vec2(0.0, 1.0), per);
  float d = smHash(i + vec2(1.0, 1.0), per);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
`;

/**
 * Bare tilled soil bed: broad gently rolling earth bank with cloddy topsoil silhouette,
 * broken organic earth furrows, crumbly loam grain, scattered small clods/pebbles, and a mist-dampened crest.
 * c0: main rich soil body, c1: lighter dry clod/ridge highlights, c2: cool mist-damp topsoil rim.
 */
export const soilBed = defineShape({
  name: 'soil-bed',
  about:
    'A broad grounded bed of bare tilled soil with an uneven cloddy crest, broken earth furrows, crumbly loam grain, and scattered soil clods. ' +
    'c0 is the main earth body, c1 lighter dry clods and broken ridges, c2 the cool mist-dampened surface.',
  params: {
    /** Vertical fullness of the bare soil bed (0.55..1.55). */
    depth: 1,
    /** Per-play random offset so each seed draws a distinct soil contour and clod layout. */
    phase: 0,
    /** Dissolution factor animated from 1 to 0 on stop() so the soil clears cleanly. */
    thin: 1,
    /** 1 on flat themes (fx.look.solid > 0) for crisp cel/pixel earth tones with zero ghosts. */
    flat: 0,
  },
  glsl: `${NOISE}
vec4 shape(vec2 uv) {
  float flatMode = step(0.5, p_flat);
  float thin = clamp(p_thin, 0.0, 1.0);
  if (thin <= 0.04) return vec4(c0, 0.0);

  float sx = uv.x * 2.5 + p_phase * 12.0;
  float h1 = smNoise(vec2(sx, 1.7 + p_phase * 3.1), 16.0);
  float h2 = smNoise(vec2(sx * 2.8 + 4.3, 5.2 + p_phase * 5.7), 32.0);
  float h3 = smNoise(vec2(sx * 7.6 + 9.1, 9.4 + p_phase * 7.3), 48.0);

  // Broad, gently rolling bare earth bed (flatter across the middle, tapering softly at the edges)
  // with organic soil clods protruding along the topsoil horizon.
  float spanMask = 1.0 - smoothstep(0.56, 0.96, abs(uv.x));
  float depthScale = clamp(p_depth, 0.5, 1.6);
  float broadHill = (1.0 - pow(abs(uv.x), 2.6) * 0.52) * (0.40 + 0.30 * depthScale);
  float ridgeWave = (h1 - 0.48) * 0.22 + (h2 - 0.5) * 0.14;
  float clodProfile = max(0.0, h3 - 0.44) * 0.17;
  float topY = -0.52 + (broadHill + ridgeWave + clodProfile) * (0.30 + 0.70 * spanMask);

  // Gently curved grounded earth base.
  float botY = -0.88 + 0.24 * pow(abs(uv.x), 2.4) + (h2 - 0.5) * 0.04;
  float midY = 0.5 * (topY + botY);
  float halfH = max(0.08, 0.5 * (topY - botY)) * mix(0.18, 1.0, thin);

  float dTop = uv.y - (midY + halfH);
  float dBot = (midY - halfH) - uv.y;
  float dSide = abs(uv.x) - (0.94 - (h2 - 0.5) * 0.05);
  float d = max(max(dTop, dBot), dSide);

  // Normalized depth from the bare topsoil crest downward (0 at surface, 1 at base).
  float depthNorm = clamp(((midY + halfH) - uv.y) / max(halfH * 2.0, 0.14), 0.0, 1.0);

  // Crumbly multi-scale loam grain + broken horizontal earth ridges (NOT uniform zebra stripes).
  float loam = smNoise(vec2(uv.x * ASPECT * 3.8 + p_phase * 8.0, uv.y * 5.8 + 3.1), 32.0);
  float clodTex = smNoise(vec2(uv.x * ASPECT * 7.4 + 4.7 + p_phase * 5.0, uv.y * 10.5 + 1.9), 48.0);
  float grit = smNoise(vec2(uv.x * ASPECT * 13.0 + 2.3 + p_phase * 11.0, uv.y * 17.0 + 6.7), 48.0);

  // Subtle broken furrow pockets modulated strongly by horizontal loam patches.
  float ridgeBreak = smoothstep(0.30, 0.72, loam);
  float furrowWave = 0.5 + 0.5 * sin(depthNorm * 10.5 + (h1 - 0.5) * 3.2 + (loam - 0.5) * 2.8);
  float furrowCrest = smoothstep(0.58, 0.90, furrowWave) * ridgeBreak * (1.0 - depthNorm * 0.55);
  float furrowTrough = (1.0 - smoothstep(0.12, 0.48, furrowWave)) * (0.45 + 0.55 * (1.0 - ridgeBreak));

  // Scattered rounded soil clods & small surface stones across the upper earth layer.
  vec2 pGrid = vec2(uv.x * ASPECT * 4.8 + p_phase * 6.0, uv.y * 6.2);
  vec2 pCell = floor(pGrid);
  vec2 pFrac = fract(pGrid) - 0.5;
  float pRand = smHash(pCell, 32.0);
  float pOffX = (smHash(pCell + vec2(3.0, 1.0), 32.0) - 0.5) * 0.34;
  float pOffY = (smHash(pCell + vec2(1.0, 5.0), 32.0) - 0.5) * 0.30;
  float pebbleDist = length((pFrac - vec2(pOffX, pOffY)) * vec2(1.0, 1.35));
  float pebble = step(0.46, pRand) * (1.0 - smoothstep(0.16, 0.27, pebbleDist)) * (1.0 - smoothstep(0.55, 0.94, depthNorm));
  float pebbleShade = step(0.46, pRand) * (1.0 - smoothstep(0.16, 0.28, length((pFrac - vec2(pOffX, pOffY - 0.06)) * vec2(1.0, 1.35))));

  // Damp cool mist-kissed sheen along the uneven topsoil crust.
  float dampRim = (1.0 - smoothstep(0.0, 0.22, depthNorm)) * (0.48 + 0.52 * clodTex);

  if (flatMode > 0.5) {
    // Organic cel/pixel bare soil: dark deep subsoil, broken loam patches, chunky clods/pebbles, crisp inked outline.
    float deepEarth = step(0.46, depthNorm * 0.72 + (1.0 - loam) * 0.34 + furrowTrough * 0.24);
    float dryPatch = step(0.64, loam * 0.54 + clodTex * 0.36 + furrowCrest * 0.28) * step(depthNorm, 0.68);
    float clodDot = step(0.52, pRand) * step(pebbleDist, 0.24) * step(depthNorm, 0.76);
    float rimStep = step(depthNorm, 0.10 + (h3 - 0.5) * 0.05) * step(0.36, clodTex);

    vec3 col = mix(c0, c0 * 0.62, deepEarth * 0.68);
    col = mix(col, c1, clamp(dryPatch * 0.44 + clodDot * 0.72, 0.0, 1.0));
    col = mix(col, c2, rimStep * 0.46);
    float cover = fillw(d, 0.12) * step(0.12, thin);
    return vec4(inked(col, d * 1.15), cover);
  }

  // Soft-theme crumbly dark loamy earth with organic clod grain, broken furrows, stones, and cool damp topsoil rim.
  vec3 col = mix(c0, c0 * 0.52, clamp(depthNorm * 0.52 + furrowTrough * 0.36 + (1.0 - loam) * 0.26 + pebbleShade * 0.22, 0.0, 1.0));
  col = mix(col, c1, clamp(furrowCrest * 0.34 + (clodTex - 0.44) * 0.34 + pebble * 0.62, 0.0, 0.82));
  col *= 0.84 + 0.32 * grit;
  col = mix(col, c2, dampRim * 0.42);

  float edgeSoft = mix(0.055, 0.022, spanMask);
  float cover = smoothstep(edgeSoft, -edgeSoft * 0.6, d) * (1.0 - smoothstep(0.74, 0.98, abs(uv.x))) * thin;
  return vec4(col, clamp(cover, 0.0, 0.97));
}`,
});

/**
 * Seamless looping stratified drifting mist bank: long horizontal curling mist ribbons and wispy veils
 * that weave and part over the bare soil surface, closing bit-exact at U = 1.
 * c0: main cool mist body, c1: bright pale upper vapor crests, c2: deeper mist trough.
 */
export const soilMistBank = defineShape({
  name: 'soil-mist-bank',
  about:
    'A seamless looping stratified bank of low drifting mist with curling laminar ribbons and parting clearings over bare soil. ' +
    'c0 is the main mist veil, c1 bright upper crests, c2 cooler shadowed underside.',
  params: {
    /** Horizontal drift in whole periodic tile cycles per loop; rounded so U = 0 matches U = 1 identically. */
    scroll: 1,
    /** Horizontal curl/billow frequency (higher = finer tendrils). */
    scale: 1,
    /** Mist thickness / coverage strength. */
    density: 1,
    /** How widely the mist parts into clear openings over the soil (0..1). */
    parting: 0.48,
    /** Per-bank and per-seed phase offset (0..1). */
    phase: 0,
    /** Independent noise offset per stacked mist layer. */
    seed: 0,
    /** Dissolution factor animated from 1 to 0 on stop(). */
    thin: 1,
    /** Highlight softness lifting crests toward c1 (0..1). */
    pale: 0.55,
    /** 1 on flat themes (fx.look.solid > 0) for crisp tapered cel/pixel mist ribbons. */
    flat: 0,
  },
  glsl: `${NOISE}
vec4 shape(vec2 uv) {
  float ny = uv.y * 0.5 + 0.5;
  float sc1 = floor(p_scroll + 0.5);
  float sc2 = sc1 + (sc1 > 0.5 ? 1.0 : (sc1 < -0.5 ? -1.0 : 0.0));
  float ang = 6.2831853 * (U + p_phase);
  float swayY = 0.12 * sin(ang);
  float rollY = 0.15 * cos(ang);

  // Horizontally stretched multi-octave periodic noise for graceful laminar mist streams.
  float sx = uv.x * p_scale;
  float n1 = smNoise(vec2(sx * 1.10 - sc1 * 6.0 * U + p_phase * 6.0, ny * 2.3 + swayY + p_seed * 4.3), 6.0);
  float n2 = smNoise(vec2(sx * 2.25 - sc2 * 12.0 * U + p_phase * 12.0 + 2.7, ny * 4.0 + rollY + p_seed * 7.1), 12.0);
  float n3 = smNoise(vec2(sx * 4.60 - sc1 * 24.0 * U + p_phase * 24.0 + 5.9, ny * 6.4 - swayY + p_seed * 11.3), 24.0);

  // Horizontal laminar ribbons: gentle undulating vapour sheets drifting across the earth.
  float waveY = ny + (n1 - 0.5) * 0.26 + (n2 - 0.5) * 0.13;
  float strata = 0.5 + 0.5 * sin((waveY * 2.6 + p_seed * 1.9) * 6.2831853);
  float billow = n1 * 0.45 + n2 * 0.27 + n3 * 0.12 + strata * 0.16;

  // Periodic clearings that drift and open wide pockets so the soil bed peeks through.
  float gap = smNoise(vec2(sx * 1.05 - sc1 * 4.0 * U + p_phase * 4.0 + 1.9, ny * 1.1 + 0.18 * sin(ang) + p_seed * 2.9), 4.0);

  // Soft wide lateral feathering so mist sweeps cleanly across the full soil width without boxy clipping.
  float xEdge = (1.0 - smoothstep(0.34, 0.97, abs(uv.x) + (0.5 - n1) * 0.24));
  float botSoft = smoothstep(0.02 + n2 * 0.05, 0.20 + n1 * 0.08, ny);
  float topSoft = (1.0 - smoothstep(0.16, 0.97, ny + (0.45 - n1) * 0.18));
  float env = xEdge * botSoft * topSoft;

  float heightFall = 1.0 - smoothstep(0.04, 0.90, ny + (0.46 - billow) * 0.44);
  float field = heightFall * (0.48 + 0.64 * billow) - p_parting * 0.48 * (1.0 - gap);

  if (p_flat > 0.5) {
    // Sleek cohesive cel/pixel mist ribbons: slender undulating horizontal wisps with tapered ends, no stray top crumbs.
    float bandWave = 0.5 + 0.5 * sin((ny * 2.6 + (n1 - 0.5) * 0.85 - 0.09 * sin(ang)) * 6.2831853 + p_seed * 6.2831853);
    float ribbon = smoothstep(0.22, 0.84, bandWave);
    float flatFall = 1.0 - smoothstep(0.06, 0.80, ny + (0.48 - n1) * 0.30);
    float flatField = (flatFall * (0.32 + 0.44 * ribbon + 0.28 * n1) - p_parting * 0.42 * (1.0 - gap)) * xEdge * botSoft;
    float thresh = mix(0.45, 0.22, clamp(p_density * 0.56, 0.0, 1.0)) + (1.0 - p_thin) * 0.58;
    float d = (thresh - flatField) * 0.92;
    float cover = fillw(d, 0.20) * step(0.16, p_thin);
    float crest = step(0.50, bandWave * 0.65 + ny * 0.35);
    float belly = step(ny, 0.26 + (1.0 - n1) * 0.12);
    vec3 col = mix(c0, c2, belly * 0.42);
    col = mix(col, c1, crest * p_pale * 0.68);
    float inkScale = mix(1.85, 1.35, clamp(p_thin, 0.0, 1.0));
    return vec4(inked(col, d * inkScale), cover);
  }

  // Soft-theme velvety drifting mist: wispy stratified bands, thickest low over the soil, curling softly upward.
  float mist = smoothstep(0.08, 0.58, field) * env;
  float cover = clamp(mist * (0.54 * p_density + 0.16) * p_thin, 0.0, 0.74);
  vec3 col = mix(c2, c0, smoothstep(0.05, 0.48, ny + billow * 0.28));
  col = mix(col, c1, smoothstep(0.44, 0.84, billow) * p_pale);
  return vec4(col, cover);
}`,
});
