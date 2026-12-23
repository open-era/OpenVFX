// Custom shapes for liquid.potting-resin-pour (Epoxy Cup Streak Swirl):
//  - resinCup: round rolled-rim workshop paper mixing cup seen from a benchtop 3/4 view,
//    with rolled paper rim lip, subtle interior measurement ticks, and tapered paper wall.
//  - resinPool: two-part epoxy liquid inside the cup that begins as two unmixed clear/tinted parts,
//    winds into long marbling streaks as the stick stirs, then softens and blends into one even
//    glassy liquid with a crisp curved bench-lamp specular crescent.
//  - resinStick: tapered wooden craft stir paddle with lengthwise wood grain, glossy dipped tip,
//    and a subtle surface meniscus ripple around the entry point.
//
// All colours come strictly from c0, c1, c2; all GLSL is WGSL-portable (no discard, loops <= 8).
import { defineShape } from '../core/define.ts';

/** Round rolled-rim paper mixing cup for two-part epoxy resin. */
export const resinCup = defineShape({
  name: 'resin-cup',
  about:
    'Round rolled-rim paper mixing cup: c0 paper rim and tapered outer wall, ' +
    'c1 wet resin meniscus inside the wall, c2 rim highlight and subtle rim crease.',
  params: {
    /** Outer rim radius as a fraction of the quad half-size (leaves margin for soft edge). */
    radius: 0.78,
    /** Rolled paper rim thickness in uv units. */
    rim: 0.105,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float r = length(uv);
  float outerR = p_radius;
  float innerR = p_radius - p_rim;

  // Tapered 3/4 paper cup wall peeking below the rolled top rim so it reads as a real cup on a bench.
  vec2 baseUv = uv - vec2(0.0, -0.105);
  float dBase = length(baseUv) - (outerR * 0.94);
  float dRimOuter = r - outerR;
  float dRimInner = r - innerR;
  float dCupOuter = min(dRimOuter, dBase);

  float cover = fillw(dCupOuter, 0.24);

  float inRim = fillw(dRimOuter, 0.22) * (1.0 - fillw(dRimInner, 0.22));
  float inBaseOnly = (1.0 - fillw(dRimOuter, 0.22)) * fillw(dBase, 0.22);

  // Subtle kraft-paper fibre texture around the rolled rim.
  float ang = atan(uv.y, uv.x);
  float paperGrain = 0.92 + 0.14 * vnoise(vec2(cos(ang) * 7.0 + PLAY * 5.0, sin(ang) * 7.0));

  // Rolled top rim: rounded highlight along its ridge (stronger on upper-left toward bench lamp).
  float rimMid = (outerR + innerR) * 0.5;
  float rimRound = clamp(1.0 - abs(r - rimMid) / max(p_rim * 0.5, 0.01), 0.0, 1.0);
  float lampSide = 0.55 + 0.45 * clamp(dot(normalize(uv + vec2(1e-4)), normalize(vec2(-0.6, 0.8))), -1.0, 1.0);
  vec3 rimCol = c0 * paperGrain * (0.78 + 0.28 * rimRound * lampSide);
  rimCol = mix(rimCol, c2, clamp(pow(rimRound, 2.0) * lampSide * (0.48 - 0.20 * flatMode), 0.0, 0.55));

  // Subtle printed cup seam mark on the outer rim lip.
  float seamMark = exp(-pow(abs(ang + 1.05) / 0.08, 2.0)) * inRim;
  rimCol *= 1.0 - 0.16 * seamMark;

  // Exterior tapered paper cup wall beneath the rolled rim lip (deeper shade for 3D depth).
  float wallShade = 0.58 + 0.24 * clamp(1.0 - abs(uv.x) / max(outerR, 0.1), 0.0, 1.0);
  vec3 wallCol = c0 * wallShade * paperGrain;

  // Inner cup well behind the resin pool.
  float meniscus = smoothstep(innerR - 0.12, innerR, r);
  vec3 wellCol = mix(c0 * 0.64, c1 * 0.78, 0.55 + 0.45 * meniscus);

  vec3 col = wellCol;
  col = mix(col, wallCol, inBaseOnly);
  col = mix(col, rimCol, inRim);

  // Crisp inner rim lip groove separating rolled paper rim from resin surface.
  float innerLip = exp(-pow(abs(dRimInner) / 0.018, 2.0)) * (1.0 - flatMode * 0.35);
  col *= 1.0 - 0.26 * innerLip;

  return vec4(inked(col, dCupOuter), cover);
}`,
});

/** Two-part clear & tinted epoxy resin swirling from sharp streaks into one even glassy liquid. */
export const resinPool = defineShape({
  name: 'resin-pool',
  about:
    'Two-part potting resin inside a cup: c0 base resin part, c1 tinted hardener part pulled into streaks ' +
    'and blended smoothly, c2 glassy bench-lamp specular crescent and meniscus sheen.',
  params: {
    /** Liquid pool radius matching resinCup's inner rim. */
    radius: 0.675,
    /** Cumulative stir turn angle in radians (animated by stirSpeed, slows smoothly toward end). */
    twist: 0,
    /** Blend progress 0..1: 0 sharp unmixed halves/streaks, 1 fully softened even glassy liquid. */
    blend: 0,
    /** Richness of the tinted Part B resin (0.2..1.0). */
    tint: 0.72,
    /** Number of spiral marbling bands (2..6). */
    bands: 3,
    /** Glossy bench-lamp reflection strength (0.3..2.0). */
    gloss: 1,
    /** 0 on dark backdrop, 1 on light backdrop (keeps glossy specular bright on light backdrops too). */
    lightBg: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float r = length(uv);
  float rn = r / max(p_radius, 0.1);
  float dPool = r - p_radius;
  float inside = fillw(dPool, 0.22);
  if (inside < 0.002) return vec4(0.0);

  float ang = atan(uv.y, uv.x);
  float seed = PLAY * 6.2831853;
  float bands = max(2.0, floor(p_bands + 0.5));

  // Differential vortex shear: inner resin winds faster than resin clinging to the paper cup wall.
  float shear = p_twist * (1.30 - 0.82 * pow(clamp(rn, 0.0, 1.0), 0.74));
  float swirlAng = ang - shear + seed;

  // Two unmixed halves pulled into long clean spiral marbling streaks as twist builds.
  float foldAmt = smoothstep(0.0, 3.0, abs(p_twist));
  float baseHalf = sin(swirlAng);
  float multiRibbon = sin(swirlAng * bands + rn * 2.1 * foldAmt + 0.5 * sin(swirlAng * 2.0 - rn * 3.0));
  float fineRibbon = cos(swirlAng * (bands * 2.0 - 1.0) - rn * 3.8 * foldAmt + seed);
  // Keep flat/pixel swirls crisp and uncluttered by toning down the high-frequency sub-harmonic there.
  float pattern = mix(baseHalf, multiRibbon * 0.76 + fineRibbon * (0.24 - 0.16 * flatMode), foldAmt);

  // Smooth organic viscous fold distortion (gentler on flat/pixel themes for clean graphic bands).
  vec2 warpUv = rot2(-p_twist * 0.35) * uv * 3.0 + vec2(PLAY * 7.3, PLAY * 4.1);
  float visc = vnoise(warpUv) - 0.5;
  pattern += visc * (0.48 - 0.24 * flatMode) * (1.0 - 0.75 * p_blend);

  // Sharp marbling edge early, progressively softening and evening out as p_blend -> 1.
  float edgeSharp = mix(0.14, 0.90, clamp(p_blend, 0.0, 1.0));
  float streakMask = smoothstep(-edgeSharp, edgeSharp, pattern);
  float flatMask = mix(step(0.0, pattern), 0.5, smoothstep(0.58, 0.90, p_blend));
  float streakVal = mix(streakMask, flatMask, flatMode);

  // Blend the streaks smoothly into one even glassy tinted liquid as p_blend reaches 1.
  float evenRatio = clamp(0.28 + 0.44 * p_tint, 0.15, 0.82);
  float mixFactor = mix(streakVal * clamp(p_tint * 1.15, 0.25, 1.0), evenRatio, smoothstep(0.18, 0.96, p_blend));

  // Shallow stirring dimple in the centre while moving, flattening to glassy smoothness at rest.
  float vortexDimple = (1.0 - p_blend) * exp(-rn * rn * 4.8) * 0.22;
  float depthShade = (0.86 + 0.16 * (1.0 - rn * rn)) * (1.0 - vortexDimple);

  vec3 liquidCol = mix(c0, c1, clamp(mixFactor, 0.0, 1.0)) * depthShade;

  // Glossy specular colour: bright c2 on dark backdrop, luminous lifted self-tint on light backdrop
  // (stays 100% faithful to any game recolour while avoiding a dark core smudge over glossy resin!).
  vec3 glossCol = mix(c2, clamp(liquidCol * 1.55 + (c0 + c1) * 0.34, 0.0, 1.0), p_lightBg);

  // Subtle luminous liquid rim meniscus catching the bench lamp.
  float meniscusRing = smoothstep(0.76, 0.96, rn) * (1.0 - smoothstep(0.96, 1.02, rn));
  liquidCol = mix(liquidCol, glossCol, clamp(meniscusRing * 0.34 * min(p_gloss, 1.6), 0.0, 0.48));

  // Curved glassy specular crescent reflection from the overhead workshop lamp (sharpens as liquid settles!).
  float settleGlass = 0.48 + 0.52 * smoothstep(0.22, 0.92, p_blend);
  float lampArcAngle = abs(atan(uv.y - 0.05, uv.x + 0.05) - 2.35);
  lampArcAngle = min(lampArcAngle, 6.2831853 - lampArcAngle);
  float cresDist = abs(rn - 0.64) - (0.072 + 0.018 * (1.0 - settleGlass));
  float cresArc = 1.0 - smoothstep(0.42, 0.92, lampArcAngle);
  float crescent = fillw(cresDist, 0.16) * cresArc;
  // Secondary small pinpoint reflection opposite the main crescent.
  float dotSpec = 1.0 - smoothstep(0.048, 0.098, length(uv - vec2(p_radius * 0.45, -p_radius * 0.38)));

  float specStrength = clamp((crescent * 0.78 + dotSpec * 0.54) * settleGlass * clamp(p_gloss * 0.72, 0.22, 1.15), 0.0, 0.92);
  liquidCol = mix(liquidCol, glossCol, specStrength);

  return vec4(liquidCol, inside);
}`,
});

/** Tapered wooden craft stir stick dipping into the epoxy resin with a glossy wet-dipped tip. */
export const resinStick = defineShape({
  name: 'resin-stick',
  about:
    'Tapered wooden craft stir paddle dipping into resin: c0 pale wood grain, ' +
    'c1 glossy resin coating clinging to the dipped lower tip, c2 specular wet highlight.',
  params: {
    /** How deeply the stick tip is submerged in the resin (1 = dipped while stirring, 0.2 = lifted out). */
    dip: 1,
    /** Glossy wet highlight strength along the dipped tip (0.3..2.0). */
    gloss: 1,
  },
  glsl: `float sdStickCapsule(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  // Longer, unmistakable flat wooden craft paddle running from dipped tip (-0.26, -0.28) to handle (+0.68, +0.66).
  vec2 tip = vec2(-0.26, -0.28);
  vec2 handle = vec2(0.68, 0.66);
  float dStick = sdStickCapsule(uv, tip, handle, 0.115, 0.155);
  float cover = fillw(dStick, 0.22);
  if (cover < 0.002) return vec4(0.0);

  vec2 dir = normalize(handle - tip);
  vec2 perp = vec2(-dir.y, dir.x);
  float along = clamp(dot(uv - tip, dir) / max(length(handle - tip), 0.1), 0.0, 1.0);
  float across = dot(uv - tip, perp);

  // Warm wooden paddle grain running lengthwise along the craft stick.
  float grain = vnoise(vec2(along * 4.5 + PLAY * 6.0, across * 42.0));
  float woodShade = mix(0.80 + 0.30 * grain - 0.18 * clamp(across * 3.0, -0.4, 0.4), 0.88 + 0.18 * step(0.45, grain), flatMode);
  vec3 dryWood = c0 * woodShade;

  // Glossy wet resin coat clinging to the lower dipped section of the stick.
  float wetLine = 0.22 + 0.22 * clamp(p_dip, 0.0, 1.0) + 0.028 * sin(across * 22.0 + PLAY * 5.0);
  float wetMask = 1.0 - smoothstep(wetLine - 0.06, wetLine + 0.045, along);
  wetMask = mix(wetMask, step(along, wetLine), flatMode);

  // Wet resin bead gleaming along the upper edge of the dipped tip.
  float wetGlint = exp(-pow(abs((across - 0.042) / 0.034), 2.0)) * wetMask * clamp(p_gloss * 0.72, 0.2, 1.0);
  vec3 wetTip = mix(dryWood * 0.72, c1, 0.72);
  wetTip = mix(wetTip, c2, clamp(wetGlint * 0.82, 0.0, 0.85));

  vec3 col = mix(dryWood, wetTip, wetMask);
  float handleEdge = smoothstep(0.04, 0.11, across) * (1.0 - wetMask);
  col = mix(col, c2, clamp(handleEdge * 0.24 * (1.0 - flatMode * 0.4), 0.0, 0.32));

  return vec4(inked(col, dStick), cover);
}`,
});
