// Custom WGSL-portable shapes for light.brake-disc-cherry-glow:
// - rotorDisc: precision vented steel brake rotor with center hub hat, 5 lug bolts, slanted cooling ribs/vent slots,
//   inside-out cherry-red thermal bloom, and staggered vent-by-vent cooldown.
// - brakeCaliper: sculpted racing brake caliper clamped over the outer rotor arc with glowing pad contact edge.
// - heatHalo: radiant thermal heat bloom aura expanding around the incandescent rotor ring.
import { defineShape } from '../core/define.ts';

/** Vented steel brake disc with lug hub, slanted vent slots, inside-out cherry bloom, and sequential vent cooldown. */
export const rotorDisc = defineShape({
  name: 'brake-vented-rotor',
  about: 'A vented steel brake rotor glowing cherry-hot from the inside out: c0 glowing ring, c1 white-hot vent ribs, c2 cool steel hub & dark cooled zones.',
  params: {
    /** Number of radial vent slots around the ring (6..16, rounded). */
    vents: 10,
    /** Inside-out thermal bloom progression (0 cold -> 1 full glowing ring). */
    bloom: 0.8,
    /** Richness/depth of cherry-red heat saturation across the ribs (0.25..1.0). */
    cherry: 0.85,
    /** Sequential vent-by-vent cooldown progress (0 all hot -> 1 all vents gone dark). */
    cool: 0,
    /** Per-play random cooldown order offset in 0..1. */
    phase: 0,
    /** 1 for flat/pixel themes. */
    solid: 0,
  },
  glsl: `
vec4 rotOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float nv = max(4.0, floor(p_vents + 0.5));
  float blm = clamp(p_bloom, 0.0, 1.4);
  float chr = clamp(p_cherry, 0.15, 1.0);
  float cl = clamp(p_cool, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Rotor outer rim sits at r = 0.76 (leaving generous halo margin inside quad [-1, 1]).
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float rOuter = 0.76;
  float rHat = 0.34;
  float rBore = 0.125;

  float dOuter = r - rOuter;
  float dBore = rBore - r;
  float dDisc = max(dOuter, dBore);
  float discA = fill(dDisc);

  // Soft radiant cherry glow just outside the hot rotor edge in soft themes.
  float heatAvg = clamp(blm * (1.0 - 0.85 * cl), 0.0, 1.0);
  float haloA = (1.0 - S) * EDGE * 0.42 * heatAvg * halo(max(dOuter, 0.0), 0.17);
  vec4 col = vec4(mix(c0, c1, 0.32 * heatAvg), haloA);

  // Slanted radial vent slots & cooling ribs across the annular braking track (r in 0.38..0.72).
  float slantAng = ang + (r - 0.36) * 1.15;
  float normA = fract(slantAng / TURN + 0.5);
  float cellId = floor(normA * nv);
  float cellF = fract(normA * nv) - 0.5; // -0.5..0.5 inside each sector

  // Deterministic staggered cooldown order spread evenly across the ring so vents visibly go dark one by one!
  float order = fract(hash21(vec2(cellId + 1.0, floor(p_phase * 37.0) + 3.0)) * 0.72 + (cellId / nv) * 0.28);
  float ventAlive = 1.0 - smoothstep(order * 0.86, order * 0.86 + 0.14, cl);
  float ventAliveFlat = step(cl, order * 0.88 + 0.06);
  float alive = mix(ventAlive, ventAliveFlat, S * 0.85);

  // Radial bloom wavefront travelling from inner vent root (r = 0.36) outward to outer rim (r = 0.76).
  float rNorm = clamp((r - rHat) / (rOuter - rHat), 0.0, 1.0);
  float front = clamp(blm * 1.18, 0.0, 1.35);
  float radialHeat = mix(smoothstep(front + 0.14, front - 0.22, rNorm), step(rNorm, front), S * 0.72);
  float localHeat = clamp(radialHeat * alive * (0.45 + 0.55 * chr), 0.0, 1.0);

  // Individual carved vent slot SDF inside each sector.
  float arcDist = abs(cellF) * (TURN * max(r, 0.2) / nv);
  float slotHalfW = max(0.022, 0.9 * px);
  float dSlotR = max(0.41 - r, r - 0.69);
  float dSlot = max(arcDist - slotHalfW, dSlotR);
  float inSlot = fillw(dSlot, 0.22);

  // Brushed machined steel concentric lathe rings on the annular braking face.
  float lathe = 0.5 + 0.5 * sin(r * 78.0);
  vec3 coolSteel = mix(c2, c0, 0.16 + 0.10 * lathe * (1.0 - S));
  // Incandescent cherry-red heat spreading along each rib toward bright inner vent core c1!
  vec3 cherryRing = mix(mix(c2, c0, 0.45 + 0.55 * chr), c0, 0.55 + 0.35 * radialHeat);
  vec3 hotCore = mix(c0, c1, clamp(0.32 + 0.52 * (1.0 - rNorm * 0.6) * chr, 0.0, 0.95));

  vec3 trackCol = mix(coolSteel, cherryRing, localHeat);
  // Hot glowing vent slots & adjacent cooling ribs catch the cherry bloom brightest from the inside out!
  float ribGlow = smoothstep(slotHalfW * 2.8, 0.0, arcDist) * step(0.37, r) * step(r, 0.73);
  trackCol = mix(trackCol, hotCore, clamp(inSlot * localHeat * 0.92 + ribGlow * localHeat * 0.48, 0.0, 0.96));
  // Darkened recessed vent slot interior once that vent cools off!
  trackCol = mix(trackCol, c2 * 0.72, inSlot * (1.0 - localHeat) * 0.78);

  // Outer perimeter bevel ring & inner hat step ridge.
  float outerBevel = 1.0 - smoothstep(0.0, max(0.03, 1.2 * px), abs(r - (rOuter - 0.025)));
  trackCol = mix(trackCol, mix(c0, c1, 0.45 * heatAvg), outerBevel * 0.55);

  // Center steel hub hat (r < rHat) with deeper machined dish and 5 crisp lug bolts!
  float inHat = fillw(r - rHat, 0.3);
  float hatRing = 1.0 - smoothstep(0.0, max(0.028, 1.2 * px), abs(r - rHat));
  vec3 hatCol = mix(c2 * 0.82, c0, 0.08 + 0.14 * smoothstep(rBore, rHat, r) + 0.12 * heatAvg * smoothstep(0.22, rHat, r));
  // 5 machined lug bolts around radius 0.235.
  float boltAng = fract(ang / TURN * 5.0 + 0.5) - 0.5;
  vec2 boltP = vec2(r - 0.235, boltAng * (TURN * 0.235 / 5.0));
  float dBolt = length(boltP) - max(0.036, 1.15 * px);
  hatCol = mix(hatCol, mix(c0, c1, 0.72), fillw(dBolt, 0.2) * 0.9);

  vec3 discCol = mix(trackCol, hatCol, inHat);
  discCol = mix(discCol, mix(c2, c1, 0.45), hatRing * 0.75);

  col = rotOver(vec4(inked(discCol, dDisc), discA), col);
  return col;
}`,
});

/** Sculpted performance brake caliper clamped firmly over the right-hand arc of the rotor. */
export const brakeCaliper = defineShape({
  name: 'brake-caliper-jaw',
  about: 'A performance brake caliper gripping the outer right arc of the rotor: c0 caliper housing, c1 friction pad heat & bolts, c2 cast recess.',
  params: {
    /** Friction contact heat glow along the inner pad jaw (0..1.2). */
    heat: 0.9,
    /** 1 for flat/pixel themes. */
    solid: 0,
  },
  glsl: `
vec4 calOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float ht = clamp(p_heat, 0.0, 1.2);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Curved sector housing hugging the rotor outer rim on the +x side (angle in [-0.76, 0.76], radius in [0.45, 0.85]).
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float dRad = max(0.45 - r, r - 0.85);
  float dAng = (abs(ang) - 0.76) * max(r, 0.3);
  float dCal = length(max(vec2(dRad, dAng), 0.0)) + min(max(dRad, dAng), 0.0) - 0.035;

  // Soft warm caliper bounce glow in soft themes (inset cleanly inside quad).
  float haloA = (1.0 - S) * EDGE * 0.36 * ht * halo(max(dCal, 0.0), 0.10);
  vec4 col = vec4(mix(c0, c1, 0.36), haloA);

  float calA = fill(dCal);
  float radialT = clamp((r - 0.45) / 0.40, 0.0, 1.0);
  float angT = clamp(abs(ang) / 0.76, 0.0, 1.0);

  // Painted performance caliper shell c0 with cast recess c2 and bright machined rib bevels.
  vec3 bodyC = mix(c0, c2, 0.20 * radialT + 0.18 * angT);
  // Twin piston bosses & bridge cross-ribs.
  float dRib1 = abs(ang - 0.24) * r - max(0.028, 1.1 * px);
  float dRib2 = abs(ang + 0.24) * r - max(0.028, 1.1 * px);
  float dCenterSlot = max(abs(ang) * r - 0.08, max(0.56 - r, r - 0.74));
  bodyC = mix(bodyC, mix(c2, c1, 0.55 * ht), fillw(dCenterSlot, 0.25) * 0.72);
  bodyC = mix(bodyC, mix(c0, c1, 0.52), max(fillw(dRib1, 0.22), fillw(dRib2, 0.22)) * 0.55);

  // Two bright caliper bridge bolts near outer edge.
  float dBolt1 = length(uv - vec2(0.70 * cos(0.42), 0.70 * sin(0.42))) - max(0.036, 1.1 * px);
  float dBolt2 = length(uv - vec2(0.70 * cos(-0.42), 0.70 * sin(-0.42))) - max(0.036, 1.1 * px);
  bodyC = mix(bodyC, c1, max(fillw(dBolt1, 0.2), fillw(dBolt2, 0.2)) * 0.9);

  // Hot glowing friction pad contact lip along the inner gripping edge of the caliper!
  float dPadGlow = abs(r - 0.49) - 0.032;
  float padGlow = max(fillw(dPadGlow, 0.25), (1.0 - S) * EDGE * 0.6 * halo(max(dPadGlow, 0.0), 0.08)) * step(abs(ang), 0.62);
  bodyC = mix(bodyC, c1, clamp(padGlow * (0.45 + 0.5 * ht), 0.0, 0.92));

  col = calOver(vec4(inked(bodyC, dCal), calA), col);
  return col;
}`,
});

/** Radiant thermal heat bloom aura expanding around the incandescent rotor ring. */
export const heatHalo = defineShape({
  name: 'brake-heat-halo',
  about: 'A radial thermal bloom ring surrounding the hot brake disc: c0 glowing ring, c1 hot inner core, c2 outer accent shimmer.',
  params: {
    /** Outward bloom spread factor (0..1.5). */
    spread: 1,
    /** Intensity of the glowing halo (0..1.8). */
    strength: 1,
    /** 1 for flat/pixel themes. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float sp = clamp(p_spread, 0.05, 1.5);
  float st = clamp(p_strength, 0.1, 2.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float ringR = mix(0.42, 0.64, clamp(sp, 0.0, 1.0));

  // Soft radiant annular heat bloom kept cleanly inside r < 0.94 so quad edges never clip!
  float dRing = abs(r - ringR);
  float softA = (1.0 - S) * halo(dRing, 0.26 * (0.7 + 0.3 * clamp(st, 0.3, 1.5))) * (1.0 - smoothstep(0.76, 0.95, r)) * 0.68;

  // Flat/pixel themes: crisp dashed thermal shimmer arcs orbiting just outside the rotor rim.
  float arcR = 0.78;
  float dArc = abs(r - arcR) - max(0.026 * (0.65 + 0.35 * st), 1.3 * px);
  float dash = step(0.48, fract(ang / 6.2831853 * 8.0 + U * 0.25));
  float flatA = S * fillw(dArc, 0.25) * dash * step(0.15, sp);

  float a = max(softA, flatA * 0.85);
  vec3 rgb = mix(mix(c2, c0, 0.42), c1, clamp(1.0 - dRing * 3.5, 0.0, 1.0));
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});
