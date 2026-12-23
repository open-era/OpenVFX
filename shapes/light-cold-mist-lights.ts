// Custom shapes for light.cold-mist-lights: a luminous faceted cold light orb with a crystalline 4-point
// frost glint and outer chill corona, plus a softly billowing multi-strata cold mist veil.
// Every animated term reads U with integer cycles (never T or SEED) so the loop closes seamlessly.
import { defineShape } from '../core/define.ts';

export const coldLightOrb = defineShape({
  name: 'cold-light-orb',
  about:
    'A luminous floating cold light orb: c1 crisp icy inner heart, c0 glowing chill sphere, and c2 frosted outer ' +
    'corona with delicate 4-point crystalline glint rays.',
  params: {
    /** Base orb radius in uv units (leaves generous margin for star glints and soft halo). */
    radius: 0.26,
    /** Constant per-orb phase offset in turns, 0..1. */
    phase: 0,
    /** Brightness modulation 0.4..1.0 driven by the orb's float height. */
    bright: 1,
    /** 1 for flat themes (crisp opaque 3-tone orb with ink outline, no soft halo); 0 for soft themes. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float ph = TURN * (U + p_phase);
  float b = clamp(p_bright, 0.4, 1.0);

  // Subtle crystalline shimmer rotation so each floating cold light feels alive without spinning wildly.
  vec2 q = rot2(0.14 * sin(ph)) * uv;
  float r = length(q);
  float R = p_radius * (0.94 + 0.06 * sin(ph));

  // Smooth 4-point cold star glint rays (sleek crystalline arms, well inside the quad border).
  float rayScale = 0.76 + 0.08 * sin(ph * 2.0);
  float rayThick = max(R * 0.62, 0.85 * PIXEL);
  float dRayX = length(vec2(q.x * 0.44, q.y * 2.85)) - max(R * rayScale, rayThick);
  float dRayY = length(vec2(q.x * 2.85, q.y * 0.44)) - max(R * rayScale, rayThick);
  float dStar = min(dRayX, dRayY);

  // Main chilled orb sphere and outer frosted corona rim.
  float dOrb = r - R;
  float dOuter = min(r - R * 1.22, dStar);
  float outerA = fill(dOuter);
  float orbA = fill(dOrb);

  // Hot crystalline inner core in c1 (core), diamond-faceted like cold starlight.
  float dCore = mix(r, (abs(q.x) + abs(q.y)) * 0.84, 0.42) - R * 0.48;
  float coreA = fillw(dCore, 0.42);

  // Layer the three distinct tones: c2 frosted corona & glint rays -> c0 luminous sphere -> c1 icy white-hot core.
  vec3 col = mix(c2 * (0.88 + 0.22 * b), c0 * (0.90 + 0.20 * b), orbA);
  col = mix(col, mix(c0, c1, 0.84 + 0.16 * b), coreA);

  // Soft themes radiate a chilled misty halo fading cleanly to zero well before the quad border.
  float edgeFade = (1.0 - smoothstep(0.68, 0.96, max(abs(uv.x), abs(uv.y))));
  float haloA = (1.0 - S) * EDGE * (0.66 * b) * halo(max(dOuter, 0.0), 0.22) * edgeFade;
  float fillA = max(outerA, orbA);
  float a = max(fillA, haloA);
  vec3 outRgb = mix(mix(c2, c0, 0.48), inked(col, dOuter), fillA);
  return vec4(outRgb, clamp(a, 0.0, 1.0));
}`,
});

export const coldMistVeil = defineShape({
  name: 'cold-mist-veil',
  about:
    'Layered drifting cold mist wisps beneath floating lights: c0 deep lower vapour, c1 mid-body mist curls, ' +
    'and c2 upper chill crests rim-lit by the floating lights.',
  params: {
    /** Horizontal reach of the mist wisps as a share of the quad half-width, 0.4..0.82. */
    spread: 0.74,
    /** Vertical undulation amplitude of the drifting mist layers in uv units. */
    wave: 0.12,
    /** Thickness multiplier of the mist wisps, 0.5..1.25. */
    thickness: 0.82,
    /** 1 for flat themes (crisp inked stylized mist clouds, zero semi-transparent wash); 0 for soft themes. */
    solid: 0,
  },
  glsl: `
// Organic billowing mist cloud cluster built from three overlapping rounded vapour puffs (reads as soft mist in neon
// and stylized cloud puffs in toon/pixel, never sharp needles or flat bars).
float mistBank(vec2 q, float x0, float y0, float span, float puffR, float ph) {
  float dy = 0.055 * sin(ph + x0 * 3.0);
  vec2 cA = vec2(x0 - span * 0.46, y0 - 0.03 + dy);
  vec2 cB = vec2(x0,               y0 + 0.05 - dy * 0.6);
  vec2 cC = vec2(x0 + span * 0.44, y0 - 0.02 + dy * 0.8);
  float dA = length(vec2((q.x - cA.x) * 0.62, (q.y - cA.y) * 1.25)) - puffR * 0.86;
  float dB = length(vec2((q.x - cB.x) * 0.56, (q.y - cB.y) * 1.12)) - puffR * 1.05;
  float dC = length(vec2((q.x - cC.x) * 0.64, (q.y - cC.y) * 1.28)) - puffR * 0.82;
  return min(dA, min(dB, dC));
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float ph = TURN * U;
  float sp = clamp(p_spread, 0.35, 0.82);
  float th = clamp(p_thickness, 0.45, 1.3);
  float amp = clamp(p_wave, 0.02, 0.24);

  // Three staggered drifting mist banks in opposing gentle currents (strictly periodic in U).
  float dLow = mistBank(uv, -0.14 * sp + 0.10 * sin(ph), -0.36 + amp * 0.35 * cos(ph), 0.72 * sp, 0.22 * th, ph);
  float dMid = mistBank(uv,  0.20 * sp - 0.11 * sin(ph), -0.05 + amp * 0.35 * sin(ph), 0.64 * sp, 0.19 * th, -ph + 1.5);
  float dTop = mistBank(uv, -0.08 * sp + 0.09 * cos(ph),  0.24 - amp * 0.30 * sin(ph), 0.52 * sp, 0.16 * th, ph + 2.8);

  float dAll = min(dLow, min(dMid, dTop));

  // Colour strata: c0 deep chill mist below, c1 mid drifting vapour, c2 upper crests lit by cold orbs.
  float midMix = fillw(dMid, 0.38);
  float topMix = fillw(dTop, 0.38);
  vec3 col = mix(c0, c1, midMix * 0.74);
  col = mix(col, c2, topMix * 0.80);

  if (S > 0.5) {
    // Flat themes (toon / pixel): crisp opaque stylized cloud wisps with ink outline, zero grey ghosts.
    float body = fillw(dAll, 0.42);
    return vec4(inked(col, dAll), body);
  }

  // Soft themes: silky layered translucent chill mist with feathered edges that vanish cleanly inside the quad.
  float bodySoft = fillw(dAll, 0.58) * 0.44;
  float haze = EDGE * 0.42 * halo(max(dAll, 0.0), 0.26);
  float edgeFade = (1.0 - smoothstep(0.66, 0.98, max(abs(uv.x), abs(uv.y))));
  float a = max(bodySoft, haze) * edgeFade;
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
