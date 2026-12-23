// Custom WGSL-portable fragment shapes for earth.copper-edged-stones:
// chiseled dark faceted stone slabs, matching gleaming metallic copper edge rims,
// and an architectural stone-chamber surround whose warm inner light dims smoothly to the edge.
import { defineShape } from '../core/define.ts';

/** Shared 6-plane smooth-convex chiseled stone SDF snippet (inlined per shader for WGSL portability). */
const STONE_SDF_HELPER = `
float stoneSmax(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / max(k, 1e-4);
  return max(a, b) + h * h * k * 0.25;
}

float stoneSdf(vec2 p, float shapeSeed, float sharpness) {
  float k = mix(0.24, 0.02, clamp(sharpness, 0.0, 1.0));
  float d = -10.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float ang = fi * 1.04719755 + shapeSeed * 6.2831853 + 0.15 * sin(fi * 2.3 + shapeSeed * 9.0);
    vec2 n = vec2(cos(ang), sin(ang));
    float dist = 0.62 + 0.08 * sin(fi * 1.9 + shapeSeed * 11.3) + 0.04 * cos(fi * 3.1 - shapeSeed * 7.1);
    float plane = dot(p, n) - dist;
    d = (i == 0) ? plane : stoneSmax(d, plane, k);
  }
  return d;
}
`;

/**
 * A chiseled dark faceted basalt/slate stone slab (the object layer).
 * Features a raised flat-topped chiseled table crown, sloped bevel facets, and subtle mineral grain.
 * c0 is the dark stone body (secondary), c1 the metallic copper bounce (gold), c2 the accent bevel tint.
 */
export const facetedDarkStone = defineShape({
  name: 'faceted-dark-stone',
  about: 'A chiseled dark polygonal basalt stone with a cut table crown, sloped bevels and subtle mineral grain.',
  params: {
    scale: 1,
    sharpness: 0.65,
    rimHeat: 1,
    shapeSeed: 0.2,
    calm: 0,
  },
  glsl: `${STONE_SDF_HELPER}
vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = max(p_scale, 0.0);
  float live = step(max(0.75 * px, 0.05), sc);

  vec2 p = uv / max(sc, 1e-3);
  float d = stoneSdf(p, p_shapeSeed, p_sharpness) * sc;

  float ang = atan(p.y, p.x);
  // 6 chiseled bevel planes + a raised flat table crown with crisp inner bevel ridge.
  float sector = floor(mod((ang + 3.14159265) / 1.04719755 + p_shapeSeed * 3.0, 6.0));
  float lightDir = 0.5 + 0.5 * cos(ang - 0.85);
  float planeTone = mix(0.30, 0.56, lightDir) + 0.09 * fract(sin(sector * 12.9898 + p_shapeSeed * 78.233) * 43758.5453);

  float bevelDepth = mix(0.16, 0.22, p_sharpness) * sc;
  float crownMask = 1.0 - smoothstep(-bevelDepth - 0.03 * sc, -bevelDepth + 0.02 * sc, d);
  float bevelRidge = exp(-pow(abs((d + bevelDepth) / max(0.03 * sc, 0.008)), 2.0));
  float outerSlope = smoothstep(-bevelDepth, -0.015 * sc, d);

  // Subtle dark slate texture (wrapped inputs for GPU precision).
  float grain = vnoise(fract(p * 0.42 + 0.5) * 14.0 + vec2(p_shapeSeed * 5.0, p_shapeSeed * 3.0));
  float flatTheme = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float grainAmt = mix(grain * 0.11 - 0.055, (step(0.54, grain) - 0.5) * 0.07, flatTheme);

  // Traveling metallic bounce along the chiseled outer bevel slope.
  float sweepAng = mix(U * 6.2831853, 0.85, p_calm) + p_shapeSeed * 6.2831853;
  float bevelCatch = pow(0.5 + 0.5 * cos(ang - sweepAng), 2.4) * outerSlope;
  float ridgeGlint = bevelRidge * (0.34 + 0.48 * lightDir) * (0.45 + 0.55 * p_sharpness);

  // Dark basalt body: clearly darker than the bright copper rim while preserving secondary chroma.
  float crownTone = 0.36 + 0.09 * lightDir;
  float shade = clamp(mix(planeTone, crownTone, crownMask * 0.68) + grainAmt, 0.26, 0.62);
  vec3 stoneCol = c0 * shade;
  // Crisp inner cut bevel ridge & outer slope catch warm metallic copper (c1) and opposing bevel accent (c2).
  stoneCol = mix(stoneCol, c1 * 0.88, clamp(bevelCatch * 0.34 * p_rimHeat + ridgeGlint * 0.28, 0.0, 0.48));
  float accentBevel = clamp((1.0 - lightDir) * outerSlope * 0.52 + ridgeGlint * 0.34 + (1.0 - crownMask) * 0.16, 0.0, 0.56);
  stoneCol = mix(stoneCol, c2 * 0.72, accentBevel);

  float inkD = d * max(1.0, 0.10 / max(sc * 0.45, 1e-3));
  float bodyA = fillw(d, max(sc * 0.45, 0.05)) * live;
  return vec4(inked(stoneCol, inkD), bodyA);
}`,
});

/**
 * Gleaming metallic copper rim tracing the exact contour of a faceted dark stone.
 * Draws ONLY the rim band and outer edge glow (no solid interior) so objects:false overlays cleanly.
 * c0 is main copper rim (gold), c1 is outer bevel accent (accent), c2 is hot specular crest (core).
 */
export const copperStoneRim = defineShape({
  name: 'copper-stone-rim',
  about: 'A gleaming metallic copper edge highlight and outer rim halo tracing a faceted stone contour.',
  params: {
    scale: 1,
    rimWidth: 0.085,
    sharpness: 0.65,
    rimHeat: 1,
    shapeSeed: 0.2,
    calm: 0,
    glow: 0.7,
  },
  glsl: `${STONE_SDF_HELPER}
vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = max(p_scale, 0.0);
  float w = max(p_rimWidth, 0.0) * sc;
  float live = step(max(0.65 * px, 0.015), w) * step(0.05, sc);

  vec2 p = uv / max(sc, 1e-3);
  float dStone = stoneSdf(p, p_shapeSeed, p_sharpness) * sc;
  // Hug the stone's chiseled rim slightly outward so the dark stone slab remains crisp.
  float dRim = abs(dStone - w * 0.12) - w * 0.5;

  float ang = atan(p.y, p.x);
  float sweepAng = mix(U * 6.2831853, 0.75, p_calm) + p_shapeSeed * 6.2831853;
  float glintA = pow(0.5 + 0.5 * cos(ang - sweepAng), 3.0);
  float glintB = pow(0.5 + 0.5 * cos(ang - sweepAng + 2.7), 3.2);
  // Corner highlights where the chiseled stone facets meet sharply.
  float corners = pow(abs(cos(ang * 3.0 - p_shapeSeed * 3.14159)), 4.0) * (0.35 + 0.65 * p_sharpness);
  float across = clamp((dStone + w * 0.38) / max(w, 1e-3), 0.0, 1.0);

  // Two-tone beveled metallic rim: inner copper crest (c0) shifting cleanly to outer burnished bevel (c1), flaring to c2.
  float outerChamfer = smoothstep(0.32, 0.88, across);
  vec3 rimCol = mix(c0, c1, clamp(outerChamfer * 0.68 + glintB * 0.38, 0.0, 0.82));
  float spec = clamp((glintA * 0.74 + corners * 0.36) * clamp(p_rimHeat, 0.4, 1.8) * 0.68, 0.0, 0.88);
  rimCol = mix(rimCol, c2, spec);

  // Scale ink distance so flat themes keep a bright copper rim with a crisp fine outline.
  float inkD = dRim * max(1.0, 0.14 / max(w, 1e-4));
  float bandA = fillw(dRim, max(w * 1.4, 0.035)) * live;
  float haloR = max(w * 1.3 + 0.025, 0.048) * (0.65 + 0.35 * clamp(p_rimHeat, 0.4, 1.8));
  float haloA = EDGE * 0.52 * p_glow * clamp(p_rimHeat * 0.7, 0.25, 1.1) * halo(max(dRim, 0.0), haloR) * live;
  float alpha = max(bandA, haloA);
  return vec4(inked(rimCol, inkD), alpha);
}`,
});

/**
 * Architectural dark stone-chamber surround behind the stones whose warm inner light dims smoothly toward the outer edge.
 * Soft themes draw a glowing recessed chamber interior dimming monotonically into deep octagonal stone shadow at the edge;
 * flat themes draw a grounded dark recessed stone plinth with subtle inner accent step so the bright copper rim pops.
 * c0 is dark chamber stone (secondary), c1 is warm inner chamber bounce (accent), c2 is fine inner copper seam (gold).
 */
export const stoneChamberRim = defineShape({
  name: 'stone-chamber-rim',
  about: 'An octagonal dark stone-chamber surround whose warm inner glow dims steadily toward the outer edge.',
  params: {
    scale: 1,
    chamberDim: 0.35,
    rimHeat: 1,
    calm: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = max(p_scale, 0.0);
  float live = step(max(0.75 * px, 0.06), sc);

  vec2 p = uv / max(sc, 1e-3);
  // Octagonal stone-chamber distance matching the chiseled angular stones.
  vec2 ap = abs(p);
  float rOct = max(max(ap.x, ap.y), (ap.x + ap.y) * 0.70710678);
  float rCirc = length(p);
  float r = mix(rCirc, rOct, 0.65);
  float ang = atan(p.y, p.x);

  float breath = 0.5 - 0.5 * cos(U * 6.2831853);
  float pulseAmt = mix(breath, 0.5, p_calm);
  float dimAmt = clamp(p_chamberDim, 0.1, 1.0);

  // Subtle carved masonry block seams along the dark chamber perimeter.
  float joints = smoothstep(0.88, 0.99, abs(cos(ang * 4.0 + 0.3927)));
  float outerRad = mix(0.64, 0.92, dimAmt);
  float innerRad = mix(0.28, 0.42, dimAmt);

  float softTheme = smoothstep(0.15, 0.35, EDGE);

  // Soft themes: warm recessed chamber centre dimming monotonically into dark masonry shadow toward the outer edge.
  float fadeOut = 1.0 - smoothstep(outerRad * 0.54, outerRad + 0.03, r);
  float centerGlow = exp(-pow(abs(r / max(innerRad * 1.15, 0.22)), 2.0)) * (0.34 + 0.18 * pulseAmt) * clamp(p_rimHeat, 0.4, 1.6);
  float chamberWall = smoothstep(innerRad * 0.25, outerRad * 0.62, r) * fadeOut * (0.42 + 0.46 * dimAmt);
  float innerSeam = exp(-pow(abs((r - mix(0.36, 0.52, dimAmt)) * 18.0), 2.0)) * (0.20 + 0.20 * dimAmt);
  float softA = clamp(max(max(centerGlow, chamberWall), innerSeam), 0.0, 0.84) * live;

  // Flat themes: dark recessed stone plinth hugging the cluster + optional dark stepped masonry frame at high chamberDim.
  float plinthR = mix(0.56, 0.76, dimAmt);
  float dPlinth = (r - plinthR) * sc;
  float frameW = max(mix(0.05, 0.10, dimAmt), 0.8 * px / max(sc, 1e-3));
  float dOuterFrame = (abs(r - (outerRad - frameW * 0.5)) - frameW * 0.45) * sc;
  float flatPlinth = fillw(dPlinth, max(sc * 0.35, 0.05));
  float flatFrame = fillw(dOuterFrame, max(frameW * sc * 1.8, 0.04)) * step(0.50, dimAmt);
  float flatA = max(flatPlinth, flatFrame) * live;

  // Dim monotonically from warm inner chamber core (c1/c2) out to dark shadowed masonry (c0 * 0.18) at the edge.
  float radialT = clamp(r / max(outerRad, 0.1), 0.0, 1.0);
  vec3 darkChamber = c0 * mix(0.46, 0.18, smoothstep(0.15, 0.92, radialT)) * (1.0 - joints * 0.22 * dimAmt);
  float warmInner = (1.0 - smoothstep(0.18, 0.76, radialT)) * mix(0.62, 0.82, softTheme);
  vec3 col = mix(darkChamber, c1 * 0.76, warmInner);
  float seamMix = clamp(innerSeam * 1.15 * softTheme + (1.0 - softTheme) * (1.0 - smoothstep(0.25, 0.44, radialT)) * 0.35, 0.0, 0.65);
  col = mix(col, c2 * 0.85, seamMix);

  float inkD = dPlinth * max(1.0, 0.12 / max(sc * 0.4, 1e-3));
  vec3 outCol = mix(inked(col, inkD), col, softTheme);
  float a = mix(flatA, softA, softTheme);
  return vec4(outCol, a);
}`,
});
