// Custom shapes for reward.gacha-capsule-reveal:
// 1. gachaCapsule: a glossy two-tone hemisphere gacha capsule with an equatorial latch seam,
//    a sweeping curved specular catch-of-light sheen, and smooth split-open animation into
//    parting top and bottom domes with a bright inner seam flash.
// 2. revealRays: celebratory rotating prize-reveal sunbeam shafts with an incandescent centre bloom.
import { defineShape } from '../core/define.ts';

/** Glossy two-part gacha capsule that rolls sealed, catches a curved glint, then splits cleanly into two halves. */
export const gachaCapsule = defineShape({
  name: 'reward-gacha-capsule',
  about:
    'A glossy two-part hemisphere gacha capsule: c0 upper dome, c2 lower dome, c1 specular sheen, latch ring and ' +
    'splitting inner seam light. Animate split from 0 (sealed) to 0.5 (popped open).',
  params: {
    /** Capsule radius inside the quad (0.48 leaves generous room for parting halves and soft rim halo). */
    radius: 0.48,
    /** How far the two hemispheres have popped apart, 0 (sealed) to 0.65 (wide open). */
    split: 0,
    /** Progress of the curved specular catch-of-light sweep across the dome, -0.5 to 1.5. */
    glint: -0.5,
    /** Glow intensity of the equatorial seam crack just before and during pop, 0..1.5. */
    seamGlow: 0,
    /** Overall shrink factor as the opened halves clear out cleanly (1 full, 0 gone). */
    scale: 1,
  },
  thin: 'scale',
  glsl: `float hemiDist(vec2 p, float r, float topSign) {
  // Smooth rounded hemisphere SDF (flat base at y = 0, dome on topSign side).
  float dCircle = length(p) - r;
  float dCut = -p.y * topSign;
  return max(dCircle, dCut);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float rad = p_radius * p_scale;
  if (rad < 0.85 * px || p_scale <= 0.01) return vec4(0.0);

  // Split separation and playful counter-tilt for the top lid popping up and bottom bowl rocking down.
  float gap = p_split * rad * 0.92;
  float tilt = p_split * 0.72;
  vec2 pTop = rot2(tilt) * (uv - vec2(-gap * 0.12, gap));
  vec2 pBot = rot2(-tilt) * (uv - vec2(gap * 0.12, -gap));

  float dTop = hemiDist(pTop, rad, 1.0);
  float dBot = hemiDist(pBot, rad, -1.0);
  float dShell = min(dTop, dBot);

  // Equatorial seam band & central round latch button on the sealed/splitting capsule.
  float seamW = rad * 0.11;
  float dSeamTop = max(abs(pTop.y) - seamW, length(pTop) - rad * 1.01);
  float dSeamBot = max(abs(pBot.y) - seamW, length(pBot) - rad * 1.01);
  float dSeam = min(dSeamTop, dSeamBot);
  float dLatch = length(pTop - vec2(0.0, 0.0)) - rad * 0.22;
  float dLatchIn = length(pTop - vec2(0.0, 0.0)) - rad * 0.11;

  // Curved glossy highlight arc on the upper-left shell curve + travelling catch-of-light glint.
  vec2 pShine = pTop / max(rad, 1e-4);
  float glossArc = (1.0 - smoothstep(0.02, 0.14, abs(length(pShine - vec2(-0.1, 0.08)) - 0.68)))
    * smoothstep(0.15, 0.45, pShine.y) * (1.0 - smoothstep(-0.35, 0.35, pShine.x));
  // Sweeping diagonal sheen across the whole shell when glint sweeps 0..1.
  float diag = (pTop.x + pTop.y * 0.6) / max(rad, 1e-4) * 0.5 + 0.5;
  float sweepGlint = (1.0 - smoothstep(0.0, 0.28, abs(diag - p_glint)));

  // Inner seam light pouring out of the gap as the shell prepares to pop and splits open.
  float dGapBar = max(abs(uv.y) - max(gap * 0.72, rad * 0.09), abs(uv.x) - rad * (0.95 + 0.35 * p_split));
  float gapLight = p_seamGlow * (EDGE < 0.2 ? fill(dGapBar) : max(fill(dGapBar), EDGE * 0.85 * halo(max(dGapBar, 0.0), rad * 0.42)));

  float isTop = step(dTop, dBot);
  vec2 pLoc = isTop > 0.5 ? pTop : pBot;
  // Subtle spherical shading across each dome (brighter upper-left, deeper lower-right).
  float shade = clamp(0.76 + 0.34 * (-pLoc.x * 0.55 + pLoc.y * 0.75) / max(rad, 1e-4), 0.55, 1.15);
  vec3 domeCol = mix(c2, c0, isTop) * shade;

  // Seam band and latch styling.
  float seamMask = fillw(dSeam, max(seamW * 2.0, 0.06));
  float latchRing = fillw(dLatch, max(rad * 0.25, 0.08));
  float latchCenter = fillw(dLatchIn, max(rad * 0.16, 0.06));

  if (EDGE < 0.2) {
    // Flat/pixel themes: crisp cel-shaded two-tone capsule with bold latch button and sweeping sheen.
    float shellA = fill(dShell);
    float a = max(shellA, gapLight * step(0.15, p_seamGlow));
    if (a <= 0.01) return vec4(0.0);
    vec3 col = domeCol;
    col = mix(col, c1, max(seamMask * 0.65, latchRing * 0.85));
    col = mix(col, mix(c0, c2, 0.5), latchCenter * 0.6);
    col = mix(col, c1, step(0.35, max(glossArc * 0.9, sweepGlint * 1.1)) * shellA);
    col = mix(col, c1, gapLight * step(0.15, p_seamGlow) * (1.0 - shellA * 0.25));
    float dOut = p_seamGlow > 0.15 ? min(dShell, dGapBar) : dShell;
    float inkD = dOut * max(1.0, 0.14 / max(rad, 0.05));
    return vec4(inked(col, inkD), a);
  }

  // Soft themes: luminous glossy two-tone capsule with soft rim glow and bright splitting core.
  float edgeMask = (1.0 - smoothstep(0.76, 0.98, max(abs(uv.x), abs(uv.y))));
  float shellA = fill(dShell);
  float rimGlow = EDGE * 0.32 * halo(max(dShell, 0.0), 0.14) * p_scale;
  float a = clamp(max(max(shellA, rimGlow), gapLight) * edgeMask, 0.0, 1.0);

  vec3 col = domeCol;
  col = mix(col, c1, clamp(seamMask * (0.45 + 0.55 * p_seamGlow) + latchRing * 0.75, 0.0, 1.0));
  col = mix(col, c0, latchCenter * 0.45);
  col = mix(col, c1, clamp((glossArc * 0.82 + sweepGlint * 0.95) * shellA, 0.0, 1.0));
  col = mix(col, c1, clamp(gapLight * (1.0 - shellA * 0.3), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/** Celebratory rotating sunbeam rays and core burst fanning out when the gacha capsule pops open. */
export const revealRays = defineShape({
  name: 'reward-reveal-rays',
  about:
    'Alternating celebratory prize-reveal light shafts fanning out from a bright core: c0 primary rays, ' +
    'c2 alternating rays, c1 blinding core bloom.',
  params: {
    /** Outer reach of the rays inside the quad (kept <= 0.88 so rays fade before the quad edge). */
    radius: 0.82,
    /** Number of light rays around the circle. */
    rays: 10,
    /** Core flash radius as a fraction of the quad. */
    core: 0.24,
    /** Width / fullness of each ray beam, 0 (gone) to 1 (bold). */
    width: 0.65,
    /** Rotation offset in turns. */
    turn: 0,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (p_width <= 0.01 || p_radius <= 0.02) return vec4(0.0);

  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float nRays = max(4.0, floor(p_rays + 0.5));
  float aTurn = ang / 6.2831853 + p_turn + fract(SEED);
  float idx = floor(aTurn * nRays);
  float odd = mod(idx, 2.0);
  float frac = abs(fract(aTurn * nRays) - 0.5) * 2.0;

  // Alternating tapered celebratory starburst wedges (broad near core, pointed at tips, never thin wheel spokes).
  float rayReach = p_radius * mix(1.0, 0.72, odd);
  float rayTaper = clamp(1.0 - r / max(rayReach, 0.05), 0.0, 1.0);
  float wedge = p_width * (0.14 + 0.72 * pow(rayTaper, 0.85));
  float dBeam = (frac - wedge) * (r * 0.58 + 0.06);
  float dOuter = r - rayReach;
  float dRay = max(dBeam, dOuter);
  float dCore = r - p_core;

  vec3 rayCol = mix(c0, c2, odd);

  if (EDGE < 0.2) {
    // Flat/pixel themes: crisp alternating comic starburst wedges & bright prize core; vanishes cleanly before becoming hairlines.
    if (p_width < 0.24 || rayReach < 2.2 * px) return vec4(0.0);
    float rayA = fill(dRay);
    float coreA = fill(dCore);
    float a = max(rayA, coreA);
    if (a <= 0.01) return vec4(0.0);
    vec3 col = mix(rayCol, c1, coreA);
    float dOut = min(dRay, dCore);
    float inkD = dOut * max(1.0, 0.14 / max(p_core + 0.06, 0.06));
    return vec4(inked(col, inkD), a);
  }

  // Soft themes: radiant translucent prize sunbeam wedges and soft radial core bloom (no hard grey disc while fading).
  float edgeMask = (1.0 - smoothstep(0.74, 0.98, max(abs(uv.x), abs(uv.y))));
  float rayA = smoothstep(wedge + 0.18, max(wedge - 0.16, 0.0), frac) * pow(rayTaper, 1.15) * clamp(p_width * 1.25, 0.0, 1.0);
  float coreRad = max(p_core * 1.9, 0.02);
  float coreSoft = p_core > 0.01 ? pow(clamp(1.0 - r / coreRad, 0.0, 1.0), 2.0) * clamp(p_core * 4.0, 0.0, 1.0) : 0.0;
  float a = clamp(max(rayA * 0.86, coreSoft) * edgeMask, 0.0, 1.0);
  vec3 col = mix(rayCol, c1, clamp(coreSoft * 0.92, 0.0, 1.0));
  return vec4(col, a);
}`,
});
