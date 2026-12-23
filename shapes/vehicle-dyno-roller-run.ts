// Shapes for vehicle.dyno-roller-run: a recessed steel dyno twin-roller bed with low ramp, and a spoked rolling car tyre.
import { defineShape } from '../core/define.ts';

/**
 * Side-profile garage chassis dyno bed: low approach ramp on the left leading into a flush bay pit
 * holding two knurled steel roller drums side by side, with a warm wheel-seat glow rising from the groove between them.
 * Colours: c0 = machined steel rollers & ramp (primary), c1 = recessed bay pit housing & drum shade (secondary), c2 = drum gloss & seat groove glow (core).
 */
export const dynoRollerBed = defineShape({
  name: 'dyno-roller-bed',
  about:
    'A side-view chassis dyno bed with a low left approach ramp and two flush rotating steel roller drums separated by a glowing wheel-seat groove.',
  params: {
    /** Rotation angle of both steel roller drums in radians. */
    spin: 0,
    /** Intensity of the glowing wheel-seat cradle between the two steel drums, 0..1.8. */
    seatGlow: 0.6,
    /** Overall reveal scale 0..1 so flat themes close cleanly with no ghosting. */
    open: 1,
  },
  glsl: `vec4 dynoOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float openS = clamp(p_open, 0.0, 1.0);
  if (openS < (EDGE < 0.2 ? 0.34 : 0.04)) return vec4(0.0);

  // Scale coordinates cleanly around the pit center.
  vec2 q = uv / openS;
  float drumR = 0.22;
  float drumY = -0.18;
  float drumX = 0.30;

  // 1. Recessed bay floor pit frame and low left approach ramp + right exit deck.
  float dPit = sdBox(q - vec2(0.0, -0.34), vec2(0.64, 0.16)) - 0.025;
  // Low slanted left approach ramp from (-0.90, -0.36) up to (-0.50, -0.14).
  float dRampLine = sdSeg(q, vec2(-0.90, -0.36), vec2(-0.50, -0.14)) - 0.06;
  float dDeckR = sdBox(q - vec2(0.72, -0.24), vec2(0.18, 0.065)) - 0.02;
  float dFrame = min(dPit, min(dRampLine, dDeckR));

  // 2. Twin knurled steel dyno roller drums at (-drumX, drumY) and (+drumX, drumY).
  vec2 pL = q - vec2(-drumX, drumY);
  vec2 pR = q - vec2(drumX, drumY);
  float rL = length(pL);
  float rR = length(pR);
  float dDrumL = rL - drumR;
  float dDrumR = rR - drumR;
  float dDrums = min(dDrumL, dDrumR);

  // Scale SDFs back into uv units.
  dFrame *= openS;
  dDrums *= openS;

  float inkScale = max(1.0, 0.10 / max(drumR * openS, 0.04));
  float edgeMask = 1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y)));

  // Glowing wheel-seat cradle energy rising from the V-groove between the twin rollers.
  float seatAmt = clamp(p_seatGlow, 0.0, 1.8);
  vec2 seatP = (q - vec2(0.0, drumY + 0.14)) * vec2(1.4, 1.8);
  float seatR = length(seatP);
  float seatHalo = EDGE * (0.35 + 0.45 * seatAmt) * exp(-seatR * 3.2) * edgeMask;
  float drumHalo = EDGE * 0.28 * halo(max(dDrums, 0.0), 0.10) * edgeMask;
  vec4 outCol = vec4(mix(c0, c2, 0.55), clamp(max(seatHalo, drumHalo), 0.0, 1.0));

  // Draw bay pit housing & ramp deck (c1 secondary pit with c0 machined top edge).
  float aFrame = fillw(dFrame, 0.14 * openS);
  float topSheen = smoothstep(-0.28, -0.14, q.y);
  vec3 frameCol = inked(mix(c1, c0, 0.35 + 0.45 * topSheen), dFrame * inkScale);
  outCol = dynoOver(vec4(frameCol, aFrame), outCol);

  // Draw glowing groove strip right between the two steel drums (visible in flat & soft themes!).
  float dGroove = sdBox(q - vec2(0.0, drumY + 0.06), vec2(0.11, 0.055 * (0.5 + 0.5 * min(1.5, seatAmt)))) * openS;
  float aGroove = fillw(dGroove, 0.08 * openS) * smoothstep(0.05, 0.35, seatAmt);
  vec3 grooveCol = mix(c0, c2, 0.72);
  outCol = dynoOver(vec4(grooveCol, aGroove), outCol);

  // Draw twin rotating knurled steel roller drums (c0 steel body, c1 inner hub & knurl ticks, c2 top metallic sheen).
  bool isLeft = dDrumL < dDrumR;
  vec2 dp = isLeft ? pL : pR;
  float dr = isLeft ? rL : rR;
  float dang = atan(dp.y, dp.x) - p_spin;
  float knurl = 0.5 + 0.5 * cos(dang * 8.0);
  float rimBand = smoothstep(drumR * 0.52, drumR * 0.92, dr);
  float hubCore = 1.0 - smoothstep(drumR * 0.22, drumR * 0.34, dr);
  float drumTop = smoothstep(-drumR * 0.2, drumR * 0.85, dp.y);

  vec3 drumCol = mix(c0, c1, rimBand * knurl * 0.55 + (1.0 - drumTop) * 0.35);
  drumCol = mix(drumCol, c2, clamp(drumTop * 0.55 + hubCore * 0.75 + 0.25 * seatAmt * smoothstep(0.0, drumR, isLeft ? dp.x : -dp.x), 0.0, 1.0));
  float aDrums = fillw(dDrums, drumR * openS * 1.1);
  vec3 drumFinal = inked(drumCol, dDrums * inkScale);
  outCol = dynoOver(vec4(drumFinal, aDrums), outCol);

  return outCol;
}`,
});

/**
 * A crisp side-profile spoked alloy car wheel & grooved rubber tyre that rolls up the ramp and settles into the rollers.
 * Colours: c0 = alloy wheel rim & spokes (accent), c1 = grooved rubber tyre carcass (secondary), c2 = spinning metallic hub & rim glint (core).
 */
export const dynoWheel = defineShape({
  name: 'dyno-wheel',
  about:
    'A side-view car wheel with grooved rubber tread, spoked alloy rim and spinning hub that creeps onto the dyno rollers and rocks to rest.',
  params: {
    /** Wheel rotation angle in radians (negative rolls forward along +x). */
    rot: 0,
    /** Number of alloy wheel spokes, 4..10. Rounded to a whole number. */
    spokes: 6,
    /** Contact bite highlight along the lower tyre tread where it meets the drums, 0..1.5. */
    bite: 0.4,
    /** Overall reveal scale 0..1 so flat themes shrink shut cleanly. */
    open: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float openS = clamp(p_open, 0.0, 1.0);
  if (openS < (EDGE < 0.2 ? 0.34 : 0.04)) return vec4(0.0);

  float R = 0.72 * openS;
  float r = length(uv);
  float ang = atan(uv.y, uv.x) - p_rot;

  // Subtle exterior tyre tread lugs around the outer circumference.
  float treadWave = 0.5 + 0.5 * cos(ang * 18.0);
  float rOuter = R + 0.022 * openS * smoothstep(0.35, 0.85, treadWave);
  float dWheel = r - rOuter;

  // Regions: outer rubber tyre (rRim..rOuter), bright alloy rim ring, spoked inner dish, central hub.
  float rRimOut = R * 0.66;
  float rRimIn = R * 0.52;
  float rHub = R * 0.20;

  float spokes = clamp(floor(p_spokes + 0.5), 4.0, 10.0);
  float cell = 6.2831853 / spokes;
  float localA = mod(ang + cell * 0.5 + 6.2831853 * 4.0, cell) - cell * 0.5;
  float spokeW = max(0.052 * openS, PIXEL * 0.8);
  float dSpoke = abs(sin(localA)) * r - spokeW * 0.5;
  float inSpoke = (1.0 - smoothstep(-0.015, 0.015, dSpoke)) * step(rHub * 0.8, r) * step(r, rRimOut);
  float inRim = smoothstep(rRimIn - 0.02, rRimIn + 0.01, r) * (1.0 - smoothstep(rRimOut - 0.01, rRimOut + 0.02, r));
  float inHub = 1.0 - smoothstep(rHub - 0.015, rHub + 0.015, r);
  float inTyre = smoothstep(rRimOut - 0.01, rRimOut + 0.02, r);

  // Inner brake rotor / dark recess behind spokes uses deeper c1 (secondary), alloy rim & spokes use c0 (accent)!
  vec3 col = mix(c1 * 0.72, c1, inTyre);
  // Subtle sidewall tread band highlight on the rubber tyre.
  float sidewall = exp(-pow(abs((r - R * 0.82) / max(0.07 * openS, 0.01)), 2.0)) * inTyre;
  col = mix(col, c0, sidewall * 0.28);

  // Lower tread bite glow where the tyre seats against the twin rollers.
  float bottomContact = (1.0 - smoothstep(-0.78, -0.1, uv.y / max(R, 0.05))) * inTyre * clamp(p_bite, 0.0, 1.5);
  col = mix(col, c2, clamp(bottomContact * 0.55, 0.0, 0.78));

  // Bright alloy rim ring and crisp radial spokes in c0 (accent) with specular c2 (core) sheen!
  float alloyMask = clamp(max(inRim, inSpoke), 0.0, 1.0);
  float rimSheen = 0.35 + 0.65 * exp(-pow(abs((uv.y - R * 0.25) / max(R * 0.5, 0.05)), 2.0));
  vec3 alloyCol = mix(c0, c2, rimSheen * 0.45);
  col = mix(col, alloyCol, alloyMask);

  // Central gleaming alloy hub cap in c2 (core) + c0 tint.
  col = mix(col, mix(c0, c2, 0.75), inHub);

  float inkScale = max(1.0, 0.11 / max(R * 0.5, 0.04));
  float aFill = fillw(dWheel, R * 0.8);
  float edgeMask = 1.0 - smoothstep(0.86, 1.0, length(uv));
  float bloom = EDGE * (0.28 + 0.32 * clamp(p_bite, 0.0, 1.5)) * halo(max(dWheel, 0.0), 0.12) * edgeMask;
  float cover = clamp(max(aFill, bloom), 0.0, 1.0);

  vec3 fillCol = inked(col, dWheel * inkScale);
  vec3 finalRgb = mix(mix(c0, c2, 0.35), fillCol, clamp(aFill / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
