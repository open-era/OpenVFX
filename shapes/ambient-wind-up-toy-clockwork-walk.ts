import { defineShape } from '../core/define.ts';

/**
 * Vintage riveted tinplate toy housing with a large circular cutaway revealing the tightening coiled mainspring.
 * c0: tinplate shell & spring drum (secondary), c1: bright coiled mainspring wire (primary), c2: warm tension glow & rivets (accent).
 */
export const tinplateMainspring = defineShape({
  name: 'tinplate-mainspring',
  about: 'A riveted tinplate cutaway housing showing a flat-wire mainspring coiling tighter with a warm line of tension.',
  params: {
    turns: 3.2,
    wind: 0.0,
    tension: 0.5,
    glow: 0.75,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Keep outer housing inside [-0.62, +0.62] so soft halos never touch the quad border even while shrinking.
  vec2 bq = abs(uv) - vec2(0.49, 0.46);
  float dShell = length(max(bq, vec2(0.0))) + min(max(bq.x, bq.y), 0.0) - 0.12;

  // Four corner tinplate rivets + machined side keyhole bushing on the right wall where the brass key seats.
  vec2 rq = abs(uv) - vec2(0.46, 0.43);
  float dRivet = length(rq) - 0.048;
  float rivetMask = fillw(dRivet, 0.16);
  vec2 khq = abs(uv - vec2(0.57, 0.0)) - vec2(0.052, 0.11);
  float dKeyhole = length(max(khq, vec2(0.0))) + min(max(khq.x, khq.y), 0.0) - 0.022;
  float keyholeMask = fillw(dKeyhole, 0.16);

  // Generous circular cutaway window into the mainspring barrel.
  float r = length(uv);
  float drumR = 0.47;
  float dDrum = r - drumR;
  float dRim = abs(dDrum) - 0.032;
  float rimMask = fillw(dRim, 0.16);

  // Coiled flat-wire Archimedean mainspring rotating and tightening inward with p_wind.
  float windAmt = clamp(p_wind, 0.0, 1.0);
  float ca = cos(windAmt * 2.8);
  float sa = sin(windAmt * 2.8);
  vec2 su = vec2(uv.x * ca - uv.y * sa, uv.x * sa + uv.y * ca);
  float ang = atan(su.y, su.x) / 6.2831853 + 0.5;

  float totalTurns = clamp(p_turns, 1.5, 5.5) + windAmt * 1.15;
  float rInner = 0.18;
  float rOuter = mix(0.43, 0.365, windAmt * 0.55);
  float pitch = (rOuter - rInner) / max(totalTurns, 1.0);
  float coilIdx = clamp(floor((r - rInner) / max(pitch, 1e-4) - ang + 0.5), 0.0, floor(totalTurns));
  float rCoil = rInner + pitch * (coilIdx + ang);

  float wireHalf = clamp(pitch * 0.28, 0.015, 0.033);
  float dSpring = abs(r - rCoil) - wireHalf;
  float inDrum = step(rInner - 0.01, r) * step(r, rOuter + wireHalf + 0.018);
  float springMask = fillw(dSpring, 0.13) * inDrum;

  // Warm line of tension surging outward along the coiled spring wire, brightening with p_tension & p_wind.
  float coilProgress = clamp((r - rInner) / max(rOuter - rInner, 0.05), 0.0, 1.0);
  float tensionFront = smoothstep(coilProgress - 0.20, coilProgress + 0.08, windAmt * 1.15 + 0.16);
  float tensionStrength = clamp(p_tension * (0.40 + 0.65 * windAmt) * tensionFront, 0.0, 1.0);
  float coreWireMask = fillw(abs(r - rCoil) - wireHalf * 0.54, 0.11) * inDrum * tensionStrength;

  // Tinplate bevel shading: crisp metallic plate outside, deep cutaway recess inside so bright coils pop.
  float shellShade = 0.22 * smoothstep(-0.50, 0.50, uv.x - uv.y * 0.5);
  vec3 plateCol = mix(c0, c1, 0.18 - shellShade * 0.45);
  plateCol = mix(plateCol, c2, max(rivetMask * 0.94, keyholeMask * 0.85));
  plateCol = mix(plateCol, c1, rimMask * 0.78);

  vec3 drumBg = c0 * mix(0.42, 0.52, smoothstep(0.15, 0.35, EDGE));
  vec3 wireCol = mix(c1, c2, clamp(0.24 + 0.76 * tensionStrength, 0.0, 1.0));
  vec3 drumCol = mix(drumBg, wireCol, springMask);
  drumCol = mix(drumCol, c2, coreWireMask * 0.95);

  float insideDrumMask = fillw(dDrum, 0.20);
  vec3 col = mix(plateCol, drumCol, insideDrumMask);
  col = inked(col, dShell);

  float aShell = fillw(dShell, 0.34);
  float softHalo = EDGE * 0.34 * p_glow * halo(max(dShell, 0.0), 0.13);
  float a = max(aShell, softHalo);
  vec3 finalCol = mix(c2, col, clamp(aShell / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/**
 * Sawtooth clockwork ratchet wheel and spring-loaded click pawl perched on the upper rim.
 * Compact wheel radius lets the surrounding coiled mainspring show clearly while keeping teeth & pawl bold.
 * c0: brass ratchet wheel (primary), c1: central arbor collar & pawl arm (secondary), c2: tooth-catch gleam (accent).
 */
export const clockworkRatchet = defineShape({
  name: 'clockwork-ratchet',
  about: 'A stepped sawtooth ratchet gear wheel with a clicking spring pawl that catches each tooth.',
  params: {
    angle: 0.0,
    pawlLift: 0.0,
    teeth: 10.0,
    flash: 0.0,
    glow: 0.75,
  },
  glsl: `vec4 shape(vec2 uv) {
  float ca = cos(p_angle);
  float sa = sin(p_angle);
  vec2 ru = vec2(uv.x * ca - uv.y * sa, uv.x * sa + uv.y * ca);
  float r = length(ru);
  float ang = atan(ru.y, ru.x);
  float nTeeth = clamp(floor(p_teeth + 0.5), 6.0, 14.0);

  // Smooth asymmetric sawtooth ratchet profile (gentle ramp up, sharp drop back).
  float phase = fract(ang * nTeeth / 6.2831853);
  float rampUp = smoothstep(0.0, 0.76, phase);
  float dropBack = 1.0 - smoothstep(0.76, 0.95, phase);
  float tooth = rampUp * dropBack;
  float wheelR = 0.33 + 0.13 * tooth;
  float dWheel = r - wheelR;

  // Inner keyhole arbor hub and square winding shaft slot.
  float dHub = r - 0.17;
  vec2 sqSlot = abs(ru) - vec2(0.072, 0.072);
  float dSlot = length(max(sqSlot, vec2(0.0))) + min(max(sqSlot.x, sqSlot.y), 0.0) - 0.012;

  // Pivoted spring-loaded click pawl on the upper-right rim catching visibly into the ratchet teeth.
  vec2 pivot = vec2(0.56, 0.44);
  float liftAng = clamp(p_pawlLift, 0.0, 1.0) * 0.42;
  float cp = cos(liftAng);
  float sp = sin(liftAng);
  vec2 pq = uv - pivot;
  vec2 pr = vec2(pq.x * cp - pq.y * sp, pq.x * sp + uv.y * 0.0 + pq.y * cp);
  vec2 seg = vec2(-0.38, -0.07);
  float h = clamp(dot(pr, seg) / max(dot(seg, seg), 1e-4), 0.0, 1.0);
  float dPawlArm = length(pr - seg * h) - mix(0.072, 0.044, h);
  float dPivotPin = length(pq) - 0.092;
  float dPawl = min(dPawlArm, dPivotPin);

  // Bright catch flash right where the pawl tip snaps into the ratchet tooth.
  vec2 catchPos = vec2(0.18, 0.37);
  float dCatch = length(uv - catchPos) - (0.065 + 0.10 * clamp(p_flash, 0.0, 1.0));
  float catchMask = fillw(dCatch, 0.18) * clamp(p_flash, 0.0, 1.0);

  vec3 wheelCol = mix(c0, c1, 0.22 * smoothstep(0.16, 0.46, r));
  wheelCol = mix(wheelCol, c2, fillw(abs(r - 0.31) - 0.026, 0.14) * 0.68);
  wheelCol = mix(wheelCol, c1, fillw(dHub, 0.16) * 0.85);
  wheelCol = mix(wheelCol, c2, fillw(dSlot, 0.14) * 0.92);
  wheelCol = inked(wheelCol, dWheel);

  vec3 pawlCol = mix(c1, c2, 0.38 + 0.48 * fillw(dPivotPin, 0.16));
  pawlCol = inked(pawlCol, dPawl);

  float aWheel = fillw(dWheel, 0.24);
  float aPawl = fillw(dPawl, 0.22);
  float aBody = max(aWheel, aPawl);
  vec3 col = mix(wheelCol, pawlCol, clamp(aPawl / max(aBody, 1e-4), 0.0, 1.0));
  col = mix(col, c2, catchMask * 0.96);

  float aCatch = catchMask * 0.96;
  float aSolid = max(aBody, aCatch);
  float softHalo = EDGE * 0.44 * p_glow * max(halo(max(dWheel, 0.0), 0.15), clamp(p_flash, 0.0, 1.0) * halo(max(dCatch, 0.0), 0.24));
  float a = max(aSolid, softHalo);
  vec3 finalCol = mix(c2, col, clamp(aSolid / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/**
 * Vintage wing-bow brass wind-up key that slides into the toy side and turns in 3D foreshortened clicks.
 * Bold wing loops stay crisp and readable in neon, toon, and pixel themes.
 * c0: brass key wings (primary), c1: shaft & shadow edge (secondary), c2: lamp specular glint (core / primary).
 */
export const brassWindingKey = defineShape({
  name: 'brass-winding-key',
  about: 'A vintage winged brass clockwork winding key with 3D turning foreshortening and metallic sheen.',
  params: {
    turn: 0.0,
    sheen: 1.0,
    glow: 0.75,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Horizontal barrel shaft entering the toy keyhole on the left (-0.56 .. +0.34).
  vec2 sq = abs(uv - vec2(-0.12, 0.0)) - vec2(0.42, 0.082);
  float dShaft = length(max(sq, vec2(0.0))) + min(max(sq.x, sq.y), 0.0) - 0.026;
  // Machined collar ring where the shaft meets the butterfly bow.
  vec2 cq = abs(uv - vec2(0.08, 0.0)) - vec2(0.052, 0.148);
  float dCollar = length(max(cq, vec2(0.0))) + min(max(cq.x, cq.y), 0.0) - 0.026;

  // 3D foreshortening of the twin butterfly wing loops as the key turns round the x-axis.
  float cosT = cos(p_turn);
  float absC = abs(cosT);
  float fore = 0.22 + 0.78 * absC;
  // Smoothly collapse wing offset when edge-on so the turning bow forms one unified brass wing bar.
  float wingY = 0.28 * absC;
  vec2 wq = vec2(uv.x - 0.34, abs(uv.y) - wingY);
  float wingRx = 0.25;
  float wingRy = max(0.085, 0.24 * fore);
  float outerE = length(vec2(wq.x / wingRx, wq.y / wingRy)) - 1.0;
  float dWingOuter = outerE * mix(wingRy, wingRx, 0.45);
  // Crisp finger cutouts inside each brass wing loop (fade out cleanly as the wings turn edge-on).
  float holeScale = smoothstep(0.32, 0.68, absC);
  float holeRx = 0.12 * holeScale;
  float holeRy = max(0.03, 0.11 * fore * holeScale);
  float dHole = (holeScale > 0.05) ? (length(vec2(wq.x / max(holeRx, 1e-4), wq.y / max(holeRy, 1e-4))) - 1.0) * min(holeRx, holeRy) : 1.0;
  float dWings = max(dWingOuter, -dHole);

  float dKey = min(min(dShaft, dCollar), dWings);

  // Brass shading + moving lamp glint across the turning wing face.
  float sideShade = 0.22 * smoothstep(-0.35, 0.50, uv.x) + 0.16 * (1.0 - fore);
  vec3 col = mix(c0, c1, sideShade);
  col = mix(col, c1, fillw(dShaft, 0.18) * 0.44);

  // Specular highlight stripe along the shaft and upper wing rim.
  float dSpecShaft = abs(uv.y - 0.032) - 0.024;
  float specShaft = fillw(max(dSpecShaft, abs(uv.x + 0.14) - 0.34), 0.14);
  float wingGlint = smoothstep(0.45, 0.96, absC) * smoothstep(0.04, 0.40, uv.y) * (1.0 - smoothstep(0.14, 0.60, uv.x));
  float spec = max(specShaft * 0.74, wingGlint * 0.88) * clamp(p_sheen * 0.85, 0.3, 1.0);
  col = mix(col, c2, clamp(spec, 0.0, 0.92));
  col = inked(col, dKey);

  float aKey = fillw(dKey, 0.26);
  float softHalo = EDGE * 0.42 * p_glow * halo(max(dKey, 0.0), 0.16);
  float a = max(aKey, softHalo);
  vec3 finalCol = mix(c0, col, clamp(aKey / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});
