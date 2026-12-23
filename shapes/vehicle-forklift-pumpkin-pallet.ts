// Shapes for vehicle.forklift-pumpkin-pallet: a side-view forklift rig with overhead guard and mast, its sliding
// fork carriage, and a wooden pallet carrying a pyramid of pumpkins. WGSL-portable SDF art.
import { defineShape } from '../core/define.ts';

const SD_HELPERS = `float sdBox(vec2 p, vec2 c, vec2 b, float r) {
  vec2 q = abs(p - c) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
`;

/**
 * The forklift body, overhead guard, wheels and upright mast. Drawn in scene units around its own centre:
 * c0 paints the body, c1 paints steel, trim and tyres, c2 paints highlights, the beacon and the hydraulic ram.
 */
export const forkliftRig = defineShape({
  name: 'forklift-rig',
  about: 'A side-view forklift with counterweight, cab guard, steel wheels, twin-rail mast and roof beacon.',
  params: {},
  glsl: `${SD_HELPERS}
float sdRing(vec2 p, vec2 c, float r, float w) {
  return abs(length(p - c) - r) - w;
}

vec4 paintWheel(vec2 p, vec2 c, float R) {
  vec2 v = p - c;
  float r = length(v);
  float dTyre = r - R;
  float dHub = r - R * 0.45;
  float dBolt = r - R * 0.17;
  float tread = abs(r - R * 0.75) - R * 0.080;
  vec3 col = mix(c1 * 0.20, c1 * 0.42, fillw(tread, 0.07));
  col = mix(col, c2 * 0.95, fillw(dHub, 0.10));
  col = mix(col, c1 * 0.28, fillw(dBolt, 0.05));
  float spec = length(vec2((v.x + R * 0.16) * 1.3, (v.y - R * 0.18) * 1.3)) - R * 0.15;
  col = mix(col, c2, fillw(spec, 0.05) * 0.85);
  return vec4(inked(col, dTyre * 1.55), fill(dTyre));
}

vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.30, 1.78);

  // ---- Mast: paired upright rails, cross ties, top cap and base bracket.
  float dRailA = sdBox(q, vec2(0.740, 0.015), vec2(0.055, 1.415), 0.020);
  float dRailB = sdBox(q, vec2(0.900, 0.015), vec2(0.055, 1.415), 0.020);
  float dTieA = sdBox(q, vec2(0.820, -1.10), vec2(0.140, 0.045), 0.016);
  float dTieB = sdBox(q, vec2(0.820, -0.35), vec2(0.140, 0.045), 0.016);
  float dTieC = sdBox(q, vec2(0.820, 0.38), vec2(0.140, 0.045), 0.016);
  float dTieD = sdBox(q, vec2(0.820, 1.18), vec2(0.140, 0.045), 0.016);
  float dCap = sdBox(q, vec2(0.820, 1.480), vec2(0.190, 0.065), 0.026);
  float dBase = sdBox(q, vec2(0.660, -0.97), vec2(0.160, 0.090), 0.026);
  float dMast = min(min(dRailA, dRailB), min(min(dTieA, dTieB), min(min(dTieC, dTieD), min(dCap, dBase))));
  float dRam = sdBox(q, vec2(0.820, 0.05), vec2(0.028, 1.28), 0.012);

  // ---- Body: main chassis, rounded rear counterweight and raised engine hood.
  float dMain = sdBox(q, vec2(-0.14, -0.77), vec2(0.76, 0.36), 0.08);
  float dWeight = sdBox(q, vec2(-0.80, -0.77), vec2(0.24, 0.44), 0.12);
  float dHood = sdBox(q, vec2(-0.50, -0.41), vec2(0.40, 0.15), 0.06);
  float dBody = min(min(dMain, dWeight), dHood);

  // ---- Cab frame: seat, steering column and wheel, twin posts and the overhead guard.
  float dSeatBase = sdBox(q, vec2(-0.12, -0.33), vec2(0.20, 0.06), 0.03);
  float dSeatBack = sdBox(q, vec2(-0.30, -0.13), vec2(0.07, 0.20), 0.04);
  float dCol = sdBox(q, vec2(0.35, -0.21), vec2(0.030, 0.17), 0.012);
  float dSteer = sdRing(q, vec2(0.43, -0.05), 0.100, 0.036);
  float dPostA = sdBox(q, vec2(-0.44, 0.0), vec2(0.065, 0.47), 0.022);
  float dPostB = sdBox(q, vec2(0.54, 0.0), vec2(0.065, 0.47), 0.022);
  float dRoof = sdBox(q, vec2(-0.51, 0.43), vec2(0.58, 0.085), 0.036);
  float dRib = min(sdBox(q, vec2(-0.80, 0.52), vec2(0.060, 0.050), 0.016),
                   sdBox(q, vec2(0.14, 0.52), vec2(0.060, 0.050), 0.016));
  float dCab = min(min(dSeatBase, dSeatBack), min(min(dCol, dSteer), min(min(dPostA, dPostB), min(dRoof, dRib))));

  // ---- Roof beacon.
  float dBeacon = length(q - vec2(-0.02, 0.59)) - 0.080;

  // Hydraulic ram sits between the rails; the mast union is drawn over its sides.
  vec3 col = mix(c1 * 0.72, c2 * 0.95, 0.55);
  float a = fill(dRam);

  // Mast steel: c1 mixed with c0 and a bright wear band near the top.
  vec3 mastCol = mix(c1 * 0.62, c0, 0.30 + 0.22 * smoothstep(-1.4, 0.4, q.y));
  mastCol = mix(mastCol, c2 * 0.82, fillw(abs(q.x - 0.820) - 0.070, 0.06) * 0.30);
  float mastA = fill(dMast);
  col = mix(col, inked(mastCol, dMast * 1.55), mastA);
  a = max(a, mastA);

  // Body paint: c0 with lit top, shaded underside, hazard stripes on the counterweight and a panel seam.
  float bodyLit = smoothstep(-1.18, -0.40, q.y);
  vec3 bodyCol = mix(c1 * 0.74, c0, 0.36 + 0.64 * bodyLit);
  float stripe = step(0.52, fract((q.x * 2.7 + q.y * 1.9) * 1.9));
  stripe *= step(-1.24, q.y) * step(q.y, -0.68) * step(q.x, -0.44);
  bodyCol = mix(bodyCol, c2 * 0.92, stripe * 0.58);
  bodyCol = mix(bodyCol, c1 * 0.42, fillw(abs(q.x + 0.10) - 0.014, 0.05) * step(-1.17, q.y) * step(q.y, -0.45) * 0.55);
  bodyCol = mix(bodyCol, c1 * 0.50, fillw(q.y + 1.10, 0.07) * 0.42);
  float bodyA = fill(dBody);
  col = mix(col, inked(bodyCol, dBody * 1.55), bodyA);
  a = max(a, bodyA);

  // Cabin: dark seat, bright body-coloured posts and roof, bright steering wheel.
  vec3 seatCol = mix(c1 * 0.50, c1 * 0.86, smoothstep(-0.47, -0.02, q.y));
  vec3 frameCol = mix(c1 * 0.82, c0, 0.34 + 0.66 * smoothstep(-0.47, 0.52, q.y));
  float inSeat = max(fill(dSeatBase), fill(dSeatBack));
  vec3 cabCol = mix(frameCol, seatCol, inSeat);
  cabCol = mix(cabCol, c2 * 0.94, fillw(dSteer, 0.06) * 0.90);
  cabCol = mix(cabCol, c1 * 0.45, fillw(dCol, 0.05) * 0.65);
  float cabA = fill(dCab);
  col = mix(col, inked(cabCol, dCab * 1.55), cabA);
  a = max(a, cabA);

  // Wheels on top of the chassis: big rear drive wheel, smaller front wheel.
  vec4 wRear = paintWheel(q, vec2(-0.54, -1.22), 0.330);
  vec4 wFront = paintWheel(q, vec2(0.38, -1.26), 0.290);
  col = mix(col, wRear.rgb, wRear.a);
  a = max(a, wRear.a);
  col = mix(col, wFront.rgb, wFront.a);
  a = max(a, wFront.a);

  // Amber beacon seated on the guard.
  vec3 beaCol = mix(c2, c0, 0.22);
  float beaA = fill(dBeacon);
  col = mix(col, inked(beaCol, dBeacon * 1.55), beaA);
  a = max(a, beaA);

  // Soft rim halo only where the theme has a soft edge.
  float dAll = min(dBody, min(dCab, min(dMast, min(length(q - vec2(-0.54, -1.22)) - 0.330, length(q - vec2(0.38, -1.26)) - 0.290))));
  dAll = min(dAll, dBeacon);
  float haloA = EDGE * 0.26 * halo(max(dAll, 0.0), 0.14);
  float keep = clamp(a / max(a + haloA, 1e-4), 0.0, 1.0);
  vec3 outCol = mix(mix(c0, c1, 0.42), col, keep);
  return vec4(outCol, clamp(max(a, haloA), 0.0, 1.0));
}`,
});

/**
 * The sliding fork carriage: a steel mounting plate on the mast with twin rollers, a heel and long flat tines
 * whose top edge meets the pallet base. c0 paints steel, c1 its bevels, c2 the roller hubs.
 */
export const forkCarriage = defineShape({
  name: 'fork-carriage',
  about: 'A sliding mast carriage plate with twin roller hubs and long flat steel fork tines.',
  params: {},
  glsl: `${SD_HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.06, 0.55);

  float dPlate = sdBox(q, vec2(-0.66, 0.00), vec2(0.15, 0.34), 0.040);
  float dHeel = sdBox(q, vec2(-0.47, -0.17), vec2(0.090, 0.17), 0.030);
  float dTine = sdBox(q, vec2(0.20, -0.070), vec2(0.660, 0.070), 0.030);
  float dAll = min(min(dPlate, dHeel), dTine);

  // Steel shading: bright c0 running surface fading to c1 deck shadow, c2 roller hubs.
  vec3 col = mix(c1 * 0.82, c0, smoothstep(-0.16, 0.02, q.y));
  col = mix(col, c0, fillw(abs(q.y + 0.014) - 0.018, 0.04) * step(-0.44, q.x) * 0.55);
  col = mix(col, c1 * 0.62, fillw(dTine + 0.016, 0.06) * 0.55);
  float dRecess = sdBox(q, vec2(-0.66, 0.00), vec2(0.080, 0.265), 0.022);
  col = mix(col, c1 * 0.72, fillw(dRecess, 0.10) * 0.55);
  float dRoller = min(length(q - vec2(-0.66, 0.255)) - 0.075, length(q - vec2(-0.66, -0.255)) - 0.075);
  col = mix(col, c2 * 0.95, fillw(dRoller, 0.07));
  float dBolt = min(length(q - vec2(-0.66, 0.255)) - 0.028, length(q - vec2(-0.66, -0.255)) - 0.028);
  col = mix(col, c1 * 0.40, fillw(dBolt, 0.04));

  float a = fill(dAll);
  float haloA = EDGE * 0.28 * halo(max(dAll, 0.0), 0.10);
  float keep = clamp(a / max(a + haloA, 1e-4), 0.0, 1.0);
  vec3 outCol = mix(mix(c0, c1, 0.45), inked(col, dAll * 1.55), keep);
  return vec4(outCol, clamp(max(a, haloA), 0.0, 1.0));
}`,
});

/**
 * A wooden pallet carrying three stacked pumpkins. The quad's design origin sits at the pallet base (fork top),
 * with the pallet filling y 0..0.22 and the pumpkin pyramid rising to about y 1.28.
 * c0 paints the pumpkins, c1 the pallet wood and pumpkin shade, c2 the highlights and wood sheen.
 */
export const pumpkinPallet = defineShape({
  name: 'pumpkin-pallet',
  about: 'A slatted wooden pallet stack of three ribbed pumpkins with crooked stems resting on the fork tines.',
  params: {},
  glsl: `${SD_HELPERS}
float sdPump(vec2 q, vec2 r) {
  float mid = (length(q / vec2(r.x * 0.62, r.y)) - 1.0) * r.y;
  vec2 off = vec2(r.x * 0.38, 0.0);
  float left = (length((q + off) / vec2(r.x * 0.63, r.y * 0.93)) - 1.0) * r.y * 0.93;
  float right = (length((q - off) / vec2(r.x * 0.63, r.y * 0.93)) - 1.0) * r.y * 0.93;
  return min(mid, min(left, right));
}

float rotBox(vec2 p, vec2 c, float ang, vec2 hs) {
  vec2 q = rot2(-ang) * (p - c);
  vec2 v = abs(q) - hs + vec2(0.018);
  return length(max(v, 0.0)) + min(max(v.x, v.y), 0.0) - 0.018;
}

vec4 paintPumpkin(vec2 p, vec2 c, vec2 r) {
  vec2 q = p - c;
  float d = sdPump(q, r);
  float nx = clamp(q.x / r.x, -1.0, 1.0);
  float ny = clamp(q.y / r.y, -1.0, 1.0);
  // Rib shadows in vertical bands and a warm top-left key light.
  float groove = (1.0 - smoothstep(0.03, 0.22, abs(abs(nx) - 0.45)));
  float ribLit = 0.68 + 0.32 * cos(nx * 6.2831853 * 1.5);
  float lit = clamp(0.64 + 0.42 * (ny * 0.85 - nx * 0.30), 0.0, 1.0);
  vec3 col = mix(c1 * 0.52, c0, 0.24 + 0.76 * lit * ribLit);
  col = mix(col, c1 * 0.34, groove * 0.40);
  col = mix(col, c1 * 0.32, smoothstep(-r.y * 0.30, -r.y * 0.96, q.y) * 0.40);
  // Soft glossy highlight on the upper-left shoulder.
  vec2 hp = vec2((q.x + r.x * 0.34) * 1.15, q.y - r.y * 0.44);
  float dHi = (length(hp / vec2(r.x * 0.30, r.y * 0.18)) - 1.0) * r.y * 0.18;
  col = mix(col, c2, fillw(dHi, 0.08) * 0.88);
  return vec4(inked(col, d * 1.55), fill(d));
}

vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(0.84, 0.86);
  vec2 b = p + vec2(0.0, 0.635);

  // ---- Pallet: three deck boards, three stringers and three bottom runners with open gaps between them.
  float dDeck = min(
    sdBox(b, vec2(-0.420, 0.175), vec2(0.170, 0.040), 0.014),
    min(sdBox(b, vec2(0.000, 0.175), vec2(0.170, 0.040), 0.014),
        sdBox(b, vec2(0.420, 0.175), vec2(0.170, 0.040), 0.014)));
  float dString = min(
    sdBox(b, vec2(-0.500, 0.105), vec2(0.085, 0.060), 0.014),
    min(sdBox(b, vec2(0.000, 0.105), vec2(0.085, 0.060), 0.014),
        sdBox(b, vec2(0.500, 0.105), vec2(0.085, 0.060), 0.014)));
  float dRun = min(
    sdBox(b, vec2(-0.420, 0.030), vec2(0.170, 0.028), 0.012),
    min(sdBox(b, vec2(0.000, 0.030), vec2(0.170, 0.028), 0.012),
        sdBox(b, vec2(0.420, 0.030), vec2(0.170, 0.028), 0.012)));
  float dPallet = min(dDeck, min(dString, dRun));

  vec3 wood = mix(c1 * 0.64, c1, smoothstep(0.0, 0.22, b.y));
  wood = mix(wood, c2 * 0.86, fillw(abs(b.y - 0.200) - 0.016, 0.05) * 0.62);
  wood = mix(wood, c1 * 0.34, fillw(abs(b.y - 0.132) - 0.014, 0.04) * 0.60);
  float nail = min(length(b - vec2(-0.42, 0.175)), length(b - vec2(0.42, 0.175)));
  wood = mix(wood, c2 * 0.92, fillw(nail - 0.018, 0.045) * 0.85);
  float palletA = fill(dPallet);
  vec3 col = inked(wood, dPallet * 1.55);
  float a = palletA;

  // ---- Pumpkin pyramid: two broad pumpkins below and one resting across their shoulders.
  vec4 pL = paintPumpkin(b, vec2(-0.320, 0.480), vec2(0.335, 0.285));
  vec4 pR = paintPumpkin(b, vec2(0.320, 0.485), vec2(0.330, 0.280));
  vec4 pT = paintPumpkin(b, vec2(0.000, 0.880), vec2(0.300, 0.255));
  col = mix(col, pL.rgb, pL.a);
  a = max(a, pL.a);
  col = mix(col, pR.rgb, pR.a);
  a = max(a, pR.a);
  col = mix(col, pT.rgb, pT.a);
  a = max(a, pT.a);

  // ---- Crooked stems on each pumpkin crown.
  float dStem = min(
    rotBox(b, vec2(-0.290, 0.775), 0.22, vec2(0.048, 0.092)),
    min(rotBox(b, vec2(0.355, 0.775), -0.18, vec2(0.046, 0.090)),
        rotBox(b, vec2(0.035, 1.160), 0.26, vec2(0.052, 0.100))));
  vec3 stemCol = mix(c1 * 0.42, c0 * 0.48, 0.42);
  stemCol = mix(stemCol, c2 * 0.80, fillw(rotBox(b, vec2(0.045, 1.170), 0.26, vec2(0.020, 0.070)), 0.03) * 0.55);
  float stemA = fill(dStem);
  col = mix(col, inked(stemCol, dStem * 1.55), stemA);
  a = max(a, stemA);

  // Soft rim halo only where the theme has a soft edge.
  float dPump = min(sdPump(b - vec2(-0.320, 0.480), vec2(0.335, 0.285)),
                    min(sdPump(b - vec2(0.320, 0.485), vec2(0.330, 0.280)),
                        sdPump(b - vec2(0.000, 0.880), vec2(0.300, 0.255))));
  float dAll = min(dPallet, min(dPump, dStem));
  float haloA = EDGE * 0.30 * halo(max(dAll, 0.0), 0.11);
  float keep = clamp(a / max(a + haloA, 1e-4), 0.0, 1.0);
  vec3 outCol = mix(mix(c0, c1, 0.44), col, keep);
  return vec4(outCol, clamp(max(a, haloA), 0.0, 1.0));
}`,
});
