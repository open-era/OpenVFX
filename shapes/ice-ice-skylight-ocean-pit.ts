// Shapes for ice.ice-skylight-ocean-pit: a round skylight cut through pack ice over a deep ocean pit,
// with undulating refracted caustics below, a backlit cut-ice rim gleam, and jagged frost creeping inward.
//
// All looping motion reads U (0..1) with integer cycle counts and a constant per-play phase, never T or SEED,
// so sustained loops wrap seamlessly without a jump. Written in WGSL-portable GLSL ES 3.00.
import { defineShape } from '../core/define.ts';

/**
 * The circular deep-ocean pit beneath the ice skylight.
 * c0: deep ocean water (secondary), c1: lit skylight shaft & caustic net (primary), c2: inner ice-wall refraction (accent).
 */
export const skylightOceanWell = defineShape({
  name: 'skylight-ocean-well',
  about:
    'Deep circular ocean pit viewed through an ice skylight: layered c0 ocean depths, undulating c1 caustic filaments and c2 inner refraction.',
  params: {
    /** Pit aperture radius in quad half-size units. */
    radius: 0.72,
    /** Strength of the rippling skylight caustic net, 0..2. */
    caustics: 1,
    /** Whole caustic ripple cycles per period (0 holds still for opening or reduced motion). */
    cycles: 1,
    /** Constant per-play phase offset, 0..1. */
    phase: 0,
    /** 1 for flat/solid themes (no see-through paint, crisp stepped water bands); 0 for soft glowing themes. */
    solid: 0,
    /** Brightness multiplier for the backlit glow near the pit rim. */
    gleam: 1,
  },
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float R = max(p_radius, 0.05);
  float len = length(uv);
  float d = len - R;
  float body = fill(d) * (1.0 - smoothstep(0.88, 0.98, len));
  float rn = clamp(len / R, 0.0, 1.2);
  vec2 w = uv / R;

  // Seamless periodic phase for caustic waves and gentle skylight sway (0 cycles holds still).
  float cyc = max(0.0, floor(p_cycles + 0.5));
  float ph = TURN * (U * cyc + p_phase);
  vec2 drift1 = vec2(cos(ph), sin(ph)) * 0.52;
  vec2 drift2 = vec2(sin(ph), -cos(ph)) * 0.44;

  // Two rotated warped noise fields forming crisp organic refracted caustic ribbons.
  vec2 q1 = rot2(0.52) * w * 3.6 + drift1 + 2.3;
  vec2 q2 = rot2(-0.88) * w * 4.8 + drift2 + 5.7;
  float n1 = vnoise(q1 + vec2(vnoise(q2 * 0.65), vnoise(q1 * 0.65 + 4.1)) * 0.85);
  float n2 = vnoise(q2 - vec2(n1 * 1.05, n1 * 0.7));
  float r1 = 1.0 - abs(n1 * 2.0 - 1.0);
  float r2 = 1.0 - abs(n2 * 2.0 - 1.0);
  float caustRaw = clamp(r1 * 0.64 + r2 * 0.58, 0.0, 1.0);
  float caustSoft = pow(caustRaw, 2.7);
  // Flat themes get crisp cel-shaded/pixel caustic ribbons instead of noisy gradients.
  float caustFlat = smoothstep(0.66, 0.74, caustRaw);
  float caust = mix(caustSoft, caustFlat, S) * clamp(p_caustics, 0.0, 2.5);

  // Subtle concentric water swell rings rising from the deep pit.
  float swell = 0.5 + 0.5 * sin(rn * 14.0 - ph);
  float ringBand = mix(pow(swell, 4.0) * 0.22, smoothstep(0.82, 0.9, swell) * 0.2, S)
    * smoothstep(0.08, 0.6, rn) * (1.0 - smoothstep(0.75, 0.96, rn));

  // Slanted cyan skylight beam pool falling off-center into the ocean pit.
  vec2 shaftPos = w - vec2(-0.16 + 0.04 * cos(ph), 0.18 + 0.04 * sin(ph));
  float shaft = clamp(1.0 - length(shaftPos) * 0.92, 0.0, 1.0);
  shaft = mix(shaft * shaft, smoothstep(0.36, 0.44, shaft) * 0.68, S);

  // Deep abyssal ocean pit: dark c0 center well rising to richer c0 outer water so the hole reads with real depth.
  float depthSoft = smoothstep(0.08, 0.95, rn);
  float depthFlat = smoothstep(0.36, 0.42, rn) * 0.45 + smoothstep(0.68, 0.74, rn) * 0.55;
  float depthBand = mix(depthSoft, depthFlat, S);
  vec3 deepWater = mix(c0 * 0.34, c0, 0.25 + 0.75 * depthBand);

  // Upwelling skylight glow & caustic net in c1 (primary).
  float rimLight = smoothstep(0.52, 0.97, rn) * (0.38 + 0.32 * clamp(p_gleam, 0.2, 2.0));
  float litMix = clamp(
    shaft * 0.34 * (0.35 + 0.65 * clamp(p_caustics, 0.0, 2.0))
    + caust * 0.64
    + ringBand * clamp(p_caustics, 0.2, 2.0)
    + rimLight * 0.55,
    0.0,
    0.92
  );
  vec3 col = mix(deepWater, c1, litMix);

  // Crisp refracted inner bevel meniscus in c2 (accent) right beneath the cut-ice lip.
  float meniscus = smoothstep(0.84, 0.96, rn) * (0.32 + 0.38 * caust);
  col = mix(col, c2, clamp(meniscus * 0.48, 0.0, 0.65));

  return vec4(inked(col, d), body);
}`,
});

/**
 * The glowing cut-ice lip around the skylight rim catching cyan light from below,
 * with a sweeping specular edge gleam and soft outer bloom on glowing themes.
 * c0: cut-ice glow (primary), c1: hot edge gleam (core), c2: outer bevel edge (secondary).
 */
export const skylightRimGleam = defineShape({
  name: 'skylight-rim-gleam',
  about:
    'Backlit cut-ice lip around the skylight opening: c0 glowing rim, c1 sweeping edge gleam, c2 outer ice bevel.',
  params: {
    /** Rim radius in quad half-size units. */
    radius: 0.72,
    /** Band width in quad half-size units. */
    width: 0.06,
    /** Edge gleam strength & bloom scale, 0.2..2. */
    gleam: 1,
    /** Whole gleam sweeps per period (0 holds still for opening or reduced motion). */
    cycles: 1,
    /** Constant per-play angle offset, 0..1. */
    phase: 0,
    /** 1 for flat/solid themes; 0 for soft glowing themes. */
    solid: 0,
  },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float R = max(p_radius, 0.05);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = max(p_width, 0.0);
  float on = step(mix(1e-4, 0.75 * px, S), w);
  float len = length(uv);
  float ang = atan(uv.y, uv.x);

  // Main cut-ice lip straddling the rim, catching cyan light from below.
  float rOff = len - R;
  float hw = max(w * 0.5, 0.75 * PIXEL * S);
  float dBand = abs(rOff) - hw;
  float coreBand = fill(dBand);

  // Sweeping specular gleam running smoothly round the cut-ice lip (two opposing highlights) + breathing brighten.
  float cyc = max(0.0, floor(p_cycles + 0.5));
  float ph = TURN * (U * cyc + p_phase);
  float sweepAng = ang - ph;
  float g1 = pow(0.5 + 0.5 * cos(sweepAng), 5.0);
  float g2 = pow(0.5 + 0.5 * cos(sweepAng + 2.6), 9.0) * 0.65;
  float surge = cyc > 0.5 ? (0.78 + 0.22 * (0.5 - 0.5 * cos(TURN * U * cyc))) : 0.9;
  float gleamWave = clamp((g1 + g2) * surge * clamp(p_gleam, 0.2, 2.2), 0.0, 1.0);

  // Soft outer & inner halo on glowing themes only, safely tapered before the quad edge so it never clips.
  float haloR = min(0.14, max(w * (1.7 + 0.7 * clamp(p_gleam, 0.2, 2.0)), 0.045));
  float edgeGuard = (1.0 - smoothstep(0.84, 0.97, len));
  float glowA = (1.0 - S) * EDGE * (0.48 + 0.32 * clamp(p_gleam, 0.2, 2.0)) * surge * halo(max(dBand, 0.0), haloR) * edgeGuard;
  float a = max(coreBand * (1.0 - smoothstep(0.9, 0.98, len)), glowA) * on;

  // Color: c2 outer cut bevel, c0 glowing cut-ice body, c1 hot sweeping gleam along the inner crest.
  float innerCrest = 1.0 - smoothstep(0.0, max(hw * 1.05, 0.01), abs(rOff + hw * 0.22));
  vec3 col = mix(c0, c2, smoothstep(0.0, max(hw, 0.01), rOff) * 0.5);
  float hotMix = clamp(innerCrest * (0.35 + 0.55 * gleamWave) + gleamWave * 0.45, 0.0, 1.0);
  col = mix(col, c1, hotMix);

  float inkD = dBand * max(1.0, 0.1 / max(hw, 1e-4));
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});

/**
 * Jagged crystalline frost crust creeping inward from the circular skylight rim.
 * c0: frost crust body (accent), c1: bright rime crystal ridge highlights (core), c2: backlit cyan ice underside (primary).
 */
export const skylightFrostCrust = defineShape({
  name: 'skylight-frost-crust',
  about:
    'Jagged crystalline frost crust creeping inward from a round ice skylight rim: c0 rime body, c1 crystal spines, c2 backlit edge.',
  params: {
    /** Rim radius in quad half-size units. */
    radius: 0.72,
    /** Radial inward reach of the frost crust, in quad half-size units. */
    creep: 0.36,
    /** Number of main crystalline frost teeth around the rim. Rounded to a whole number. */
    facets: 10,
    /** Whole inward creep pulse cycles per period (0 holds still for opening or reduced motion). */
    cycles: 1,
    /** Constant per-play angle offset, 0..1. */
    phase: 0,
    /** Strength of the backlit cyan refraction along the creeping inner frost edge. */
    gleam: 1,
    /** 1 for flat/solid themes; 0 for soft glowing themes. */
    solid: 0,
    /** Amplitude of the cyclic inward creep surge (0..1; 0 during opening ramp, >0 while sustained). */
    surge: 0.26,
  },
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float R = max(p_radius, 0.05);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float creep = max(p_creep, 0.0);
  float on = step(mix(1e-3, 1.1 * px, S), creep);

  float len = length(uv);
  float ang = atan(uv.y, uv.x);
  float a0 = ang + p_phase * TURN;
  float facets = max(4.0, floor(p_facets + 0.5));

  // Primary bold jagged ice-crystal teeth pointing sharply inward toward the pit center.
  float f1 = fract(a0 * facets / TURN);
  float tooth1 = 1.0 - abs(f1 * 2.0 - 1.0);
  float spike1 = pow(tooth1, 1.55);
  // Left/right facet side of each tooth (0 or 1) for crisp crystalline bevel shading.
  float facetSide = step(0.5, f1);

  // Secondary finer frost needles emerging in the valleys between main crystal teeth.
  float f2 = fract(a0 * facets * 2.0 / TURN + 0.42);
  float tooth2 = 1.0 - abs(f2 * 2.0 - 1.0);
  float spike2 = pow(tooth2, 1.9);

  // Smooth organic per-tooth length modulation (periodic in a0 so no seam at -pi/pi).
  float macroVar = 0.62 + 0.38 * sin(a0 * 3.0 + 0.8) * cos(a0 * 2.0 - 0.5);
  float fineVar = 0.74 + 0.26 * cos(a0 * 5.0 - 1.9);

  // Seamless inward frost creep surge: the crust thickens & creeps inward smoothly, then relaxes.
  float cyc = max(0.0, floor(p_cycles + 0.5));
  float creepTide = cyc > 0.5 ? (0.5 - 0.5 * cos(TURN * U * cyc)) : 0.0;
  float ripple = cyc > 0.5 ? (0.5 + 0.5 * cos(TURN * U * cyc - a0 * 2.0)) : 0.5;
  float liveCreep = creep * (1.0 - p_surge * 0.42 + p_surge * 0.84 * creepTide);

  // Outer pack-ice frost overhang stays safely inside 0.84 so halos never clip the quad edge.
  float outerLip = min(0.09, liveCreep * 0.22 + 0.025) * (0.68 + 0.32 * spike1);
  float rOuter = min(0.84, R + outerLip);

  // High valley-to-tip contrast: deep angular notches near R (0.16) and bold jagged spikes reaching inward (up to 1.18).
  float reach = liveCreep * (0.16 + 0.76 * spike1 * macroVar + 0.28 * spike2 * fineVar + 0.1 * ripple * spike1);
  float rInner = max(R * 0.22, R - reach);

  // Signed distance to the jagged frost crust annulus (negative inside the frost).
  float dOuter = len - rOuter;
  float dInner = (rInner - len) * 0.78;
  float d = max(dOuter, dInner);
  float mask = fill(d) * on;

  // Fine granular frost rime texture + crystalline bevel facets + sharp spine ridges down each crystal tooth.
  float grain = vnoise(uv * 16.0 + vec2(3.1, 7.4));
  float spine = smoothstep(0.7, 0.97, tooth1) * smoothstep(rOuter, rInner, len);
  float innerGlow = (1.0 - smoothstep(0.0, max(liveCreep * 0.34, 0.03), len - rInner)) * clamp(p_gleam, 0.25, 2.0);

  // Color composition:
  // - c0 (accent): frosted rime crust body with faceted crystal shading
  // - c1 (core): crisp crystalline spine ridges along each tooth and frosted rim crest
  // - c2 (primary): bright upwelling light refracting through the translucent creeping frost tips
  float bevel = mix(0.84, 1.06, facetSide);
  float grainTone = mix((0.88 + 0.2 * grain) * bevel, (0.9 + 0.14 * facetSide), S);
  vec3 col = c0 * grainTone;

  float crestAmt = clamp(spine * (0.52 + 0.24 * creepTide) + smoothstep(0.72, 0.98, spike2) * 0.22, 0.0, 0.88);
  col = mix(col, c1, mix(crestAmt, step(0.45, crestAmt) * 0.75, S));

  float underLit = clamp(innerGlow * (0.4 + 0.26 * creepTide + 0.14 * ripple), 0.0, 0.76);
  col = mix(col, c2, mix(underLit, step(0.4, underLit) * 0.58, S));

  // Soft icy glow along the jagged crystal tips on glowing themes, safely guarded from the quad border.
  float edgeGuard = (1.0 - smoothstep(0.85, 0.97, len));
  float tipHalo = (1.0 - S) * EDGE * 0.34 * clamp(p_gleam, 0.25, 2.0) * (0.75 + 0.25 * creepTide) * halo(max(d, 0.0), 0.06) * edgeGuard * on;
  float a = max(mask * (1.0 - smoothstep(0.9, 0.98, len)), tipHalo);

  float inkD = d * max(1.0, 0.075 / max(liveCreep * 0.45, 1e-4));
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});
