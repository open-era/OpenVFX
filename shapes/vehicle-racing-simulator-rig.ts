// Custom shapes for vehicle.racing-simulator-rig: the heavy floor motion base with telemetry bar, the telescoping
// hydraulic actuator struts that compress and extend with pitch, the pitching side-profile racing simulator cockpit
// (bucket seat, tubular chassis, direct-drive wheel, dash screen and pedal box), and the acoustic servo whine arcs.
// All geometry stays inside the quad borders so halos never clip, and flat themes draw solid bands.
import { defineShape } from '../core/define.ts';

/**
 * Heavy steel sim-rig motion platform floor base with mounting pads, rear/front anchor blocks, and a glowing
 * segmented brake-load LED telemetry bar across the base rail.
 * Paint with color 'secondary' (steel base), color2 'primary' (brake telemetry bar), color3 'accent' (machined bevel & peak).
 */
export const simRigBasePlatform = defineShape({
  name: 'sim-rig-base-platform',
  about: 'A heavy motion-simulator steel floor base with anchor feet and a glowing brake-load telemetry bar.',
  params: { scale: 1, mass: 1, load: 1, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sc = clamp(p_scale, 0.0, 1.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  if (sc <= (cel > 0.5 ? 0.22 : 0.04)) return vec4(c0, 0.0);

  vec2 p = uv / max(sc, 0.1);
  if (abs(p.x) > 0.92 || abs(p.y) > 0.92) return vec4(c0, 0.0);

  // Platform thickness grows visibly with platformMass (0.5..1.8).
  float mH = mix(0.068, 0.125, clamp((p_mass - 0.5) / 1.3, 0.0, 1.0));
  float baseY = -0.58;

  // 1) Main horizontal low-profile steel base plate (x in [-0.68, +0.68]).
  vec2 dPlate = abs(p - vec2(0.0, baseY)) - vec2(0.64, mH);
  float sdPlate = length(max(dPlate, vec2(0.0))) + min(max(dPlate.x, dPlate.y), 0.0) - 0.03;

  // 2) Two heavy rubber isolation feet at left and right ends under the plate.
  vec2 dFoot = abs(vec2(abs(p.x) - 0.52, p.y - (baseY - mH - 0.035))) - vec2(0.11, 0.035);
  float sdFeet = length(max(dFoot, vec2(0.0))) + min(max(dFoot.x, dFoot.y), 0.0) - 0.015;

  // 3) Rear, centre and front actuator clevis mounting blocks atop the base plate.
  float blockY = baseY + mH + 0.03;
  vec2 dSide = abs(vec2(abs(p.x) - 0.44, p.y - blockY)) - vec2(0.085, 0.048);
  float sdSide = length(max(dSide, vec2(0.0))) + min(max(dSide.x, dSide.y), 0.0) - 0.015;
  vec2 dMid = abs(p - vec2(0.0, blockY)) - vec2(0.075, 0.042);
  float sdMid = length(max(dMid, vec2(0.0))) + min(max(dMid.x, dMid.y), 0.0) - 0.015;

  float dAll = min(min(sdPlate, sdFeet), min(sdSide, sdMid));
  float maskAll = mix(fillw(dAll, 0.24), step(dAll, 0.0), hard);

  float edgeFade = (1.0 - smoothstep(0.78, 0.92, abs(p.x))) * (1.0 - smoothstep(0.78, 0.92, abs(p.y)));
  float haloAmt = (1.0 - cel) * halo(max(dAll, 0.0), 0.12) * 0.42 * edgeFade;
  float a = clamp(max(maskAll, haloAmt), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);

  // Segmented brake-load LED telemetry strip embedded across the centre of the steel base plate.
  float loadFill = clamp(0.28 + 0.40 * p_load, 0.22, 0.96);
  float barU = clamp((p.x + 0.52) / 1.04, 0.0, 1.0);
  float barSlot = mix(fillw(max(abs(p.x) - 0.52, abs(p.y - baseY) - mH * 0.42), 0.24),
                      step(abs(p.x), 0.52) * step(abs(p.y - baseY), mH * 0.42), hard);
  float segGap = step(0.14, fract(barU * 8.0));
  float lit = step(barU, loadFill) * segGap * barSlot;
  float peakTip = step(abs(barU - loadFill), 0.09) * barSlot;

  // Machined steel bevel along upper edge of the base plate.
  float topBevel = smoothstep(baseY - 0.02, baseY + mH, p.y) * maskAll;
  vec3 col = mix(c0 * 0.72, mix(c0, c2, 0.28), mix(topBevel, step(0.55, topBevel), cel));
  col = mix(col, c0 * 0.46, barSlot * (1.0 - lit));
  col = mix(col, c1, lit * 0.92);
  col = mix(col, c2, peakTip * 0.85);

  if (uStyle.z > 0.0 && maskAll > 0.05) {
    col = inked(col, dAll);
  }
  return vec4(col, a);
}`,
});

/**
 * Telescoping front, centre and rear linear hydraulic actuator legs linking the fixed base plate to the pitching
 * cockpit chassis. Front strut compresses and rear strut extends on forward braking pitch, reversing on rebound.
 * Paint with color 'secondary' (outer sleeves), color2 'accent' (chrome rods), color3 'primary' (loaded servo collars).
 */
export const simRigActuators = defineShape({
  name: 'sim-rig-actuators',
  about: 'Telescoping linear hydraulic actuator legs compressing and extending as the simulator frame pitches.',
  params: { scale: 1, pitch: 0.25, mass: 1, load: 1, px: 0 },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b, out float h) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float sc = clamp(p_scale, 0.0, 1.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  if (sc <= (cel > 0.5 ? 0.22 : 0.04)) return vec4(c0, 0.0);

  vec2 p = uv / max(sc, 0.1);
  if (abs(p.x) > 0.92 || abs(p.y) > 0.92) return vec4(c0, 0.0);

  // Pitching upper mount points rotated by -p_pitch around cockpit pivot (0, -0.06).
  vec2 pivot = vec2(0.0, -0.06);
  float ca = cos(-p_pitch);
  float sa = sin(-p_pitch);
  float baseTop = -0.58 + mix(0.068, 0.125, clamp((p_mass - 0.5) / 1.3, 0.0, 1.0)) + 0.05;

  // Three actuator pairs: rear (-0.44), centre (0.0), front (+0.44).
  vec2 b0 = vec2(-0.44, baseTop);
  vec2 b1 = vec2(0.0, baseTop);
  vec2 b2 = vec2(0.44, baseTop);

  vec2 u0L = vec2(-0.38, -0.10);
  vec2 u1L = vec2(0.0, -0.10);
  vec2 u2L = vec2(0.40, -0.10);
  vec2 u0 = pivot + vec2(u0L.x * ca - u0L.y * sa, u0L.x * sa + u0L.y * ca);
  vec2 u1 = pivot + vec2(u1L.x * ca - u1L.y * sa, u1L.x * sa + u1L.y * ca);
  vec2 u2 = pivot + vec2(u2L.x * ca - u2L.y * sa, u2L.x * sa + u2L.y * ca);

  float massW = mix(0.85, 1.25, clamp((p_mass - 0.5) / 1.3, 0.0, 1.0));
  float sleeveR = max(0.062 * massW, hard > 0.5 ? PIXEL * 1.35 : 0.0);
  float rodR = max(0.036 * massW, hard > 0.5 ? PIXEL * 1.15 : 0.0);

  float h0; float d0 = segDist(p, b0, u0, h0);
  float h1; float d1 = segDist(p, b1, u1, h1);
  float h2; float d2 = segDist(p, b2, u2, h2);

  // Outer lower cylinder sleeve occupies h in [0, 0.55], inner chrome piston rod occupies h in [0.45, 1.0].
  float sdSleeve = min(min(d0 - sleeveR + step(0.56, h0) * 0.5, d1 - sleeveR * 0.85 + step(0.56, h1) * 0.5),
                       d2 - sleeveR + step(0.56, h2) * 0.5);
  float sdRod = min(min(d0 - rodR, d1 - rodR * 0.85), d2 - rodR);
  float sdJoints = min(min(min(length(p - b0), length(p - b2)), min(length(p - u0), length(p - u2))),
                       min(length(p - b1), length(p - u1))) - 0.062;

  // Hydraulic servo collar ring sitting right at the cylinder mouth (h ≈ 0.52).
  float collarBand = max(max(step(abs(h0 - 0.52), 0.10) * step(d0, sleeveR * 1.18),
                             step(abs(h1 - 0.52), 0.10) * step(d1, sleeveR * 1.02)),
                         step(abs(h2 - 0.52), 0.10) * step(d2, sleeveR * 1.18));

  float dAll = min(min(sdSleeve, sdRod), sdJoints);
  float maskAll = mix(fillw(dAll, 0.25), step(dAll, 0.0), hard);
  float maskSleeve = mix(fillw(sdSleeve, 0.25), step(sdSleeve, 0.0), hard);
  float maskJoint = mix(fillw(sdJoints, 0.25), step(sdJoints, 0.0), hard);

  float edgeFade = (1.0 - smoothstep(0.78, 0.92, abs(p.x))) * (1.0 - smoothstep(0.78, 0.92, abs(p.y)));
  float haloAmt = (1.0 - cel) * halo(max(dAll, 0.0), 0.10) * 0.42 * edgeFade;
  float a = clamp(max(maskAll, haloAmt), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);

  // Subtle metallic highlight across rods (c1) and sleeves (c0), plus glowing pressure collar (c2) strongest on front leg!
  float frontBoost = step(0.15, p.x) * clamp(0.45 + 0.45 * p_load, 0.35, 1.0);
  vec3 col = mix(c1, c0, maskSleeve * 0.85);
  col = mix(col, c2, clamp(collarBand * 0.90 + frontBoost * maskSleeve * 0.42, 0.0, 0.95));
  col = mix(col, mix(c0, c1, 0.5), maskJoint * 0.7);

  if (uStyle.z > 0.0 && maskAll > 0.05) {
    col = inked(col, dAll);
  }
  return vec4(col, a);
}`,
});

/**
 * Side-profile sim-racing cockpit frame pitching forward under braking: tubular chassis beam, sculpted racing
 * bucket seat on the left, angled direct-drive steering column, wheel & glowing dash screen, and front brake pedal box.
 * Paint with color 'primary' (bucket seat & wheel), color2 'secondary' (tubular frame & pedals), color3 'accent' (dash, harness & brake LED).
 */
export const simRigCockpit = defineShape({
  name: 'sim-rig-cockpit',
  about: 'A side-profile racing simulator cockpit with bucket seat, steering wheel, dash screen and pedal box.',
  params: { scale: 1, pitch: 0.25, load: 1, wheel: 1, px: 0 },
  glsl: `float segD(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float sc = clamp(p_scale, 0.0, 1.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  if (sc <= (cel > 0.5 ? 0.22 : 0.04)) return vec4(c0, 0.0);

  vec2 p = uv / max(sc, 0.1);
  if (abs(p.x) > 0.92 || abs(p.y) > 0.92) return vec4(c0, 0.0);

  // Transform into pitching chassis-local coordinates (positive p_pitch dips front-right nose downward!).
  vec2 pivot = vec2(0.0, -0.06);
  vec2 q = p - pivot;
  float ca = cos(p_pitch);
  float sa = sin(p_pitch);
  vec2 lp = vec2(q.x * ca - q.y * sa, q.x * sa + q.y * ca);

  float wt = clamp((p_wheel - 0.4) / 1.4, 0.0, 1.0);
  float deckH = mix(0.24, 0.42, wt);
  float strokeMin = hard > 0.5 ? PIXEL * 1.2 : 0.0;

  // 1) Main horizontal extruded-aluminium chassis rail: x in [-0.52, +0.56], y around -0.08.
  vec2 dRail = abs(lp - vec2(0.02, -0.08)) - vec2(0.54, 0.055);
  float sdRail = length(max(dRail, vec2(0.0))) + min(max(dRail.x, dRail.y), 0.0) - 0.02;

  // 2) Sculpted racing bucket seat on the left side (facing right).
  float sdSeatPan = segD(lp, vec2(-0.42, 0.03), vec2(-0.08, 0.01)) - 0.078;
  float sdSeatBack = segD(lp, vec2(-0.40, 0.04), vec2(-0.54, 0.49)) - 0.088;
  float sdHeadrest = length(lp - vec2(-0.55, 0.56)) - 0.105;
  float sdBolster = segD(lp, vec2(-0.34, 0.05), vec2(-0.43, 0.34)) - 0.062;
  float sdSeat = min(min(sdSeatPan, sdSeatBack), min(sdHeadrest, sdBolster));

  // 3) Steering gantry upright, direct-drive wheelbase block, bold angled wheel rim and glowing telemetry dash screen.
  float sdPost = segD(lp, vec2(0.22, -0.05), vec2(0.16, deckH)) - max(0.052, strokeMin);
  vec2 dBase = abs(lp - vec2(0.21, deckH)) - vec2(0.105, 0.062);
  float sdWheelBase = length(max(dBase, vec2(0.0))) + min(max(dBase.x, dBase.y), 0.0) - 0.02;
  float sdWheelRim = segD(lp, vec2(0.04, deckH - 0.14), vec2(0.11, deckH + 0.12)) - max(0.044, strokeMin);
  float sdDash = segD(lp, vec2(0.27, deckH + 0.04), vec2(0.39, deckH + 0.19)) - max(0.048, strokeMin);

  // 4) Front brake pedal box & upright brake pedal lever at right nose.
  float sdPedalDeck = segD(lp, vec2(0.38, -0.04), vec2(0.58, 0.13)) - max(0.044, strokeMin);
  float sdBrakePedal = segD(lp, vec2(0.47, 0.03), vec2(0.43, 0.23)) - max(0.038, strokeMin);

  float sdFrame = min(min(sdRail, sdPost), min(sdWheelBase, sdPedalDeck));
  float sdHero = min(sdSeat, sdWheelRim);
  float sdAccent = min(sdDash, sdBrakePedal);
  float dAll = min(min(sdFrame, sdHero), sdAccent);

  float maskAll = mix(fillw(dAll, 0.24), step(dAll, 0.0), hard);
  float maskHero = mix(fillw(sdHero, 0.24), step(sdHero, 0.0), hard);
  float maskDash = mix(fillw(sdDash, 0.24), step(sdDash, 0.0), hard);
  float maskBrake = mix(fillw(sdBrakePedal, 0.24), step(sdBrakePedal, 0.0), hard);

  float edgeFade = (1.0 - smoothstep(0.78, 0.92, abs(p.x))) * (1.0 - smoothstep(0.78, 0.92, abs(p.y)));
  float haloAmt = (1.0 - cel) * halo(max(dAll, 0.0), 0.11) * 0.44 * edgeFade;
  float a = clamp(max(maskAll, haloAmt), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);

  // Racing shoulder harness stripe across the upper bucket seat & side chassis accent stripe.
  float harnessStripe = step(abs(lp.y - 0.36), 0.055) * step(lp.x, -0.34) * maskHero;
  float railStripe = step(abs(lp.y + 0.075), 0.022) * step(abs(lp.x - 0.02), 0.46);
  float seatShade = smoothstep(-0.56, -0.18, lp.x);
  float loadGlow = clamp(0.45 + 0.45 * p_load, 0.35, 1.0);

  vec3 frameCol = mix(c1 * 0.78, mix(c1, c2, 0.30), smoothstep(-0.14, 0.25, lp.y));
  frameCol = mix(frameCol, c0, railStripe * 0.72);

  vec3 heroCol = mix(c0, mix(c0, c1, 0.48), mix(seatShade * 0.55, step(0.5, seatShade) * 0.48, cel));
  heroCol = mix(heroCol, c2, harnessStripe * 0.88);

  vec3 col = mix(frameCol, heroCol, maskHero);
  col = mix(col, c2, clamp(maskDash * 0.95 + maskBrake * 0.78 * loadGlow, 0.0, 0.96));

  if (uStyle.z > 0.0 && maskAll > 0.05) {
    col = inked(col, dAll);
  }
  return vec4(col, a);
}`,
});

/**
 * Acoustic servo whine arcs radiating softly outward and downward from beneath the loaded linear actuators.
 * Paint with color 'accent', color2 'primary', color3 'secondary'.
 */
export const actuatorWhineRings = defineShape({
  name: 'actuator-whine-rings',
  about: 'Pulsing acoustic servo whine arcs humming beneath the loaded motion-platform actuators.',
  params: { phase: 0, strength: 1, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float st = clamp(p_strength, 0.0, 1.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  if (st <= (cel > 0.5 ? 0.18 : 0.04)) return vec4(c0, 0.0);

  float r = length(uv);
  if (r > 0.92) return vec4(c0, 0.0);

  // Lower acoustic fan cone (downward and outward beneath the actuator base); hard binary cutoff in flat themes.
  float ny = uv.y / max(r, 0.05);
  float cone = mix((1.0 - smoothstep(-0.25, 0.05, ny)), step(ny, -0.10), cel);
  if (cone <= 0.01) return vec4(c0, 0.0);

  float lead = 0.0;
  float trail = 0.0;
  float glowSum = 0.0;
  float baseW = (0.070 + 0.048 * st) * (hard > 0.5 ? 1.25 : 1.0);

  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float u = fract(p_phase + fi / 3.0);
    float ri = mix(0.20, 0.84, u);
    float rawW = baseW * (1.0 - 0.50 * u) * st;
    float uFade = mix(1.0 - smoothstep(0.72, 0.92, u), step(u, 0.78), cel);
    float ok = step(cel > 0.5 ? 0.036 : 0.008, rawW) * uFade;
    float wi = hard > 0.5 ? max(rawW, PIXEL * 1.25) : rawW;
    float di = abs(r - ri) - wi * 0.5;
    float mi = mix(fillw(di, 0.28), step(di, 0.0), hard) * ok * cone;
    float gi = (1.0 - cel) * halo(max(di, 0.0), 0.12) * 0.48 * ok * cone;
    if (i == 0) lead = max(lead, mi);
    else trail = max(trail, mi);
    glowSum = max(glowSum, gi);
  }

  float edgeFade = 1.0 - smoothstep(0.76, 0.92, r);
  float mask = max(lead, trail);
  float a = clamp(max(mask, glowSum * edgeFade), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);

  vec3 col = mix(c2, c1, clamp(trail + glowSum * 0.7, 0.0, 1.0));
  col = mix(col, c0, clamp(lead * 0.90 + trail * 0.40, 0.0, 1.0));
  return vec4(col, a);
}`,
});
