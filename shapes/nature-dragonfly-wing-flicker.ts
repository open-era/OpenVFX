// Custom shapes for nature.dragonfly-wing-flicker: a translucent veined dragonfly gauze wing that slides
// out of a shoulder seam and settles into a dusk sheen, and the pale shoulder-blade light seam itself.
import { defineShape } from '../core/define.ts';

/**
 * A single sculpted dragonfly gauze wing extending from its root hinge at `x = -0.76` to its rounded tip at `x = +0.76`.
 * `p_side` (-1 / +1) flips left vs right wing, `p_hind` (0 / 1) broadens the trailing edge for a hindwing,
 * `p_unfold` (0..1) draws the gauze out from the root seam like silk from a sleeve, `p_veins` sets cross-vein density,
 * `p_glow` drives dusk iridescence, `p_sheen` sweeps the sunset shimmer along the span, and `p_close` folds it cleanly away.
 * Colours: c0 = gauze membrane, c1 = costal spar & vein lattice, c2 = iridescent dusk sheen & rim glow.
 */
export const dragonflyGauzeWing = defineShape({
  name: 'dragonfly-gauze-wing',
  about: 'A veined translucent dragonfly gauze wing with costal spar, cross-vein lattice and sweeping dusk sheen.',
  params: {
    side: 1,
    hind: 0,
    unfold: 1,
    veins: 1,
    glowAmt: 1,
    sheen: 0.5,
    close: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float sClose = max(1.0 - p_close * 0.92, 0.001);
  // Mirror horizontally so root is at -0.76 and tip at +0.76, and scale around the root hinge (-0.76, 0) on close!
  float xMir = uv.x * (p_side < 0.0 ? -1.0 : 1.0);
  vec2 q = vec2((xMir + 0.76) / sClose - 0.76, uv.y / sClose);

  // Normalized root-to-tip coordinate t in [0, 1] scaled by p_unfold so wing slides out from the root seam
  float spanLen = 1.50 * max(p_unfold, 0.05);
  float xLocal = q.x + 0.76;
  float t = clamp(xLocal / spanLen, 0.0, 1.0);

  // Authentic dragonfly wing chord profile: slender petiole at root, fuller trailing sweep (broader on hindwing), rounded tip
  float leadY = 0.06 + 0.16 * sin(t * 3.14159) + 0.04 * smoothstep(0.55, 0.9, t);
  float hindBelly = mix(0.28, 0.39, p_hind);
  float trailY = -(0.05 + hindBelly * pow(sin(t * 3.14159), 0.76) * (1.0 - 0.20 * t));
  float midY = 0.5 * (leadY + trailY);
  float halfH = max(0.5 * (leadY - trailY), 0.015);

  // Taper smoothly at both ends (root hinge & rounded wingtip)
  float xLeft = -0.76;
  float xRight = -0.76 + spanLen;
  float dxEnd = max(xLeft - q.x, q.x - xRight);
  float endCap = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.86, 1.0, t));
  float yDist = abs(q.y - midY) - halfH * max(endCap, 0.08);
  float dWing = max(yDist, dxEnd) * sClose;

  // Bold leading costal spar clipped cleanly inside the rounded wingtip + crisp radial & cross-vein lattice
  float dSpar = max(max(abs(q.y - (leadY - 0.038)) - 0.036, dxEnd) * sClose, dWing);
  float dBorder = abs(dWing) - 0.032 * sClose;

  // Longitudinal radial veins fanning slightly from root to tip
  float vNorm = (q.y - trailY) / max(leadY - trailY, 0.05);
  float radialWave = abs(fract(vNorm * 3.0 + 0.5) - 0.5) / 3.0 * (leadY - trailY);
  // Transverse cross-vein grid scaled by p_veins
  float cellFreq = 6.0 + 5.0 * p_veins;
  float crossWave = abs(fract(t * cellFreq) - 0.5) / cellFreq * spanLen;
  float dVeinRaw = min(radialWave, crossWave) - 0.020;
  float dVeins = max(dVeinRaw * sClose, dWing + 0.01 * sClose);

  // Small dark pterostigma cell near the leading wingtip (iconic dragonfly mark!)
  vec2 pStigma = q - vec2(xRight - 0.21 * max(p_unfold, 0.2), leadY - 0.062);
  float dStigma = max(max(abs(pStigma.x) - 0.095, abs(pStigma.y) - 0.038) * sClose, dWing);

  float vis = step(0.06, p_unfold) * step(0.06, 1.0 - p_close);
  float cWing = fillw(dWing, max(0.06 * sClose, 0.03)) * vis;
  float cSpar = fillw(min(dSpar, dStigma), max(0.055 * sClose, 0.026)) * vis;
  float cBorder = fillw(dBorder, max(0.055 * sClose, 0.026)) * vis;
  float cVeins = fillw(dVeins, max(0.05 * sClose, 0.024)) * vis;

  // Iridescent dusk sheen wave sweeping along the wing span
  float sheenBand = exp(-pow(abs((t - p_sheen) / 0.27), 2.0));
  float iridescence = clamp((0.38 + 0.62 * sheenBand) * (0.55 + 0.45 * sin(t * 9.0 + vNorm * 5.0)) * p_glowAmt, 0.0, 1.0);

  // Soft themes: glowing translucent gossamer membrane; flat themes: crisp opaque cel/pixel wing
  float closeFade = mix(1.0 - smoothstep(0.58, 1.0, p_close), 1.0, flatMode);
  float memAlpha = mix(0.58 + 0.24 * iridescence, 1.0, flatMode);
  float haloSoft = (1.0 - flatMode) * EDGE * (0.28 + 0.26 * p_glowAmt) * vis
    * halo(max(dWing, 0.0), 0.10)
    * (1.0 - smoothstep(0.84, 0.96, max(abs(uv.x), abs(uv.y))));

  float structure = max(max(cSpar, cBorder), cVeins * (0.82 + 0.18 * flatMode));
  float cover = max(max(cWing * memAlpha, structure) * closeFade, haloSoft * closeFade);

  // Colour: gauze membrane (c0) washed with dusk iridescent sheen (c2), framed by costal spar & vein lattice (c1)
  vec3 memCol = mix(c0, c2, clamp(iridescence * (0.74 + 0.14 * flatMode), 0.0, 0.88));
  vec3 veinCol = mix(c1, c2, clamp(sheenBand * 0.24 * p_glowAmt, 0.0, 0.34));
  vec3 col = mix(memCol, veinCol, clamp(structure * (0.86 + 0.14 * flatMode), 0.0, 1.0));
  col = inked(col, dWing * 1.25);

  return vec4(col, clamp(cover, 0.0, 1.0));
}`,
});

/**
 * The vertical seam of pale light opening along the mirewing shapeshifter's shoulder blades.
 * Draws a slender luminous slit (`c1` hot core, `c0` body, `c2` dusk aura) that splits open as the wings
 * slide out and seals smoothly back to nothing once the wings settle.
 */
export const shoulderLightSeam = defineShape({
  name: 'shoulder-light-seam',
  about: 'A slender vertical seam of pale light splitting between shoulder blades as gauze wings emerge.',
  params: {
    open: 1,
    glowAmt: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float o = max(p_open, 0.001);

  // Tapered vertical diamond-slit seam strictly inside [-0.36, 0.36] x [-0.78, 0.78]
  float halfH = 0.72 * smoothstep(0.0, 0.25, o);
  float halfW = (0.09 + 0.14 * o) * max(0.0, 1.0 - pow(abs(uv.y) / max(halfH, 0.05), 1.6));
  float dOuter = max(abs(uv.x) - halfW, abs(uv.y) - halfH);
  float dCore = max(abs(uv.x) - halfW * 0.45, abs(uv.y) - halfH * 0.82);

  float vis = step(0.08, p_open);
  float cOuter = fillw(dOuter, 0.055) * vis;
  float cCore = fillw(dCore, 0.04) * vis;

  float haloSoft = (1.0 - flatMode) * EDGE * (0.42 + 0.35 * p_glowAmt) * vis
    * halo(max(dOuter, 0.0), 0.16)
    * (1.0 - smoothstep(0.80, 0.96, max(abs(uv.x), abs(uv.y))));

  float cover = max(max(cOuter, cCore), haloSoft);
  vec3 col = mix(c2, c0, clamp(cOuter, 0.0, 1.0));
  col = mix(col, c1, clamp(cCore, 0.0, 1.0));
  col = inked(col, dOuter * 1.35);

  return vec4(col, clamp(cover, 0.0, 1.0));
}`,
});
