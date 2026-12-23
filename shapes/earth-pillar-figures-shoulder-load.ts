// Shapes for earth.pillar-figures-shoulder-load: carved stone balcony bearer bust with tensing shoulders
// and two shallow stone eyes catching sliding lamplight glints in a seamless 2 s loop.
import { defineShape } from '../core/define.ts';

/**
 * A sculpted architectural stone bearer (atlas/caryatid) pillar figure bracing a heavy bevelled balcony lintel
 * across its broad shoulders and raised forearms, with carved facial planes, fluted column torso, and
 * glowing structural load seams pulsing on each weight shift.
 * c0 = primary carved sandstone head, shoulders & lintel, c1 = secondary fluted column base, brow & frieze,
 * c2 = accent raking lamplight rim, lintel rune band & glowing shoulder strain seams.
 */
export const bearerBust = defineShape({
  name: 'bearer-bust',
  about: 'Carved stone balcony bearer figure with tensing shoulders: c0 stone body, c1 pillar/frieze, c2 lamplight & strain seams.',
  params: {
    cycles: 2,
    warmth: 1,
    strain: 1,
    shiver: 1,
    solid: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float cyc = max(1.0, floor(p_cycles + 0.5));
  float breath = 0.5 - 0.5 * cos(TURN * U * cyc);
  float shiftY = clamp(p_shiver, 0.0, 2.0) * 0.02 * breath;
  float shiftX = clamp(p_shiver, 0.0, 2.0) * 0.008 * sin(TURN * U * cyc);

  // Local stone coordinate shifted subtly as the bearer braces under the balcony load.
  vec2 p = uv - vec2(shiftX, shiftY);
  vec2 pa = vec2(abs(p.x), p.y);

  // 1. Heavy bevelled balcony lintel slab resting on top (y = +0.52 .. +0.74, x = -0.68 .. +0.68).
  vec2 qLintel = abs(p - vec2(0.0, 0.64)) - vec2(0.65, 0.09);
  float dLintel = length(max(qLintel, vec2(0.0))) + min(max(qLintel.x, qLintel.y), 0.0) - 0.02;
  // Underside corbel moulding frieze along bottom of lintel.
  vec2 qFrieze = abs(p - vec2(0.0, 0.525)) - vec2(0.56, 0.032);
  float dFrieze = length(max(qFrieze, vec2(0.0))) + min(max(qFrieze.x, qFrieze.y), 0.0) - 0.012;

  // 2. Sculpted fluted stone column torso anchored below (y = -0.74 .. -0.18).
  float colTaper = mix(0.28, 0.35, clamp((p.y + 0.74) / 0.56, 0.0, 1.0));
  vec2 qCol = abs(p - vec2(0.0, -0.46)) - vec2(colTaper, 0.26);
  float dCol = length(max(qCol, vec2(0.0))) + min(max(qCol.x, qCol.y), 0.0) - 0.024;
  // Wide stepped pedestal plinth at bottom of column.
  vec2 qBase = abs(p - vec2(0.0, -0.715)) - vec2(0.43, 0.044);
  float dBase = length(max(qBase, vec2(0.0))) + min(max(qBase.x, qBase.y), 0.0) - 0.015;

  // 3. Broad, chiseled trapezoidal shoulders & braced forearms pressing upward into the balcony lintel.
  float shT = clamp((p.y + 0.22) / 0.26, 0.0, 1.0);
  float shW = mix(0.36, 0.56, shT);
  vec2 qSh = abs(p - vec2(0.0, -0.09)) - vec2(shW - 0.04, 0.115);
  float dShoulders = length(max(qSh, vec2(0.0))) + min(max(qSh.x, qSh.y), 0.0) - 0.045;

  // Raised muscular forearms & flat stone palms bracing the lintel underside (pa.x = 0.45, y = 0.02 .. 0.49).
  vec2 qArm = abs(pa - vec2(0.45, 0.26)) - vec2(0.092, 0.22);
  float dArms = length(max(qArm, vec2(0.0))) + min(max(qArm.x, qArm.y), 0.0) - 0.028;

  // 4. Sculpted stone neck & monumental chiseled head centered cleanly between the braced arms.
  vec2 qNeck = abs(p - vec2(0.0, 0.055)) - vec2(0.115, 0.065);
  float dNeck = length(max(qNeck, vec2(0.0))) + min(max(qNeck.x, qNeck.y), 0.0) - 0.018;

  vec2 headRel = (p - vec2(0.0, 0.265)) / vec2(0.215, 0.205);
  float dHead = (length(headRel) - 1.0) * 0.205;
  // Chiseled squared jawline and classical stone brow crown.
  vec2 qJaw = abs(p - vec2(0.0, 0.145)) - vec2(0.142, 0.082);
  float dJaw = length(max(qJaw, vec2(0.0))) + min(max(qJaw.x, qJaw.y), 0.0) - 0.03;
  vec2 qCrown = abs(p - vec2(0.0, 0.425)) - vec2(0.195, 0.036);
  float dCrown = length(max(qCrown, vec2(0.0))) + min(max(qCrown.x, qCrown.y), 0.0) - 0.014;
  float dFace = min(min(dHead, dJaw), dCrown);

  float dUpper = min(min(dShoulders, dArms), min(dNeck, dFace));
  float dPillar = min(dCol, dBase);
  float dTop = min(dLintel, dFrieze);
  float dAll = min(min(dUpper, dPillar), dTop);

  float covLintel = fillw(dLintel, 0.1);
  float covFrieze = fillw(dFrieze, 0.1);
  float covPillar = fillw(dPillar, 0.1);
  float covShoulders = fillw(min(min(dShoulders, dArms), dNeck), 0.1);
  float covFace = fillw(dFace, 0.1);
  float tot = max(max(covLintel, covFrieze), max(covPillar, max(covShoulders, covFace)));

  // Architectural carving details: vertical column flutes, carved chest crest, brow shadow & recessed eye orbits.
  float flutes = 0.5 + 0.5 * cos(p.x * 38.0);
  float rakingLight = clamp(0.68 + 0.38 * (0.45 - p.x * 0.72 + p.y * 0.35), 0.46, 1.16);
  float warmGain = clamp(p_warmth, 0.2, 1.8);

  // Recessed eye sockets & heavy stone brow so the shallow eyes stand out boldly in every theme.
  vec2 orbL = (p - vec2(-0.105, 0.275)) / vec2(0.095, 0.062);
  vec2 orbR = (p - vec2(0.105, 0.275)) / vec2(0.095, 0.062);
  float eyeHollow = 1.0 - smoothstep(0.65, 1.05, min(length(orbL), length(orbR)));
  float browShadow = 1.0 - smoothstep(0.018, 0.044, abs(p.y - 0.345));
  float noseRidge = (1.0 - smoothstep(0.016, 0.036, pa.x)) * step(0.16, p.y) * step(p.y, 0.34);
  float mouthLine = (1.0 - smoothstep(0.009, 0.02, abs(p.y - 0.125))) * (1.0 - smoothstep(0.055, 0.092, pa.x));
  float collarBand = 1.0 - smoothstep(0.028, 0.06, abs(p.y + 0.185));

  // Crisp angular structural load-strain fracture seams on shoulders & lintel joint + carved keystone & lintel trim.
  float zig1 = abs(fract(pa.x * 5.5) - 0.5) * 0.055;
  float crackPath1 = abs((p.y + 0.055) - zig1 - 0.05 * pa.x);
  float crack1 = (1.0 - smoothstep(0.01, 0.023, crackPath1)) * step(0.14, pa.x) * step(pa.x, 0.54);
  float zig2 = abs(fract(p.x * 4.5 + 0.25) - 0.5) * 0.024;
  float crackPath2 = abs(p.y - 0.525 - zig2);
  float crack2 = (1.0 - smoothstep(0.011, 0.024, crackPath2)) * step(pa.x, 0.56);
  // Carved diamond load-keystone inlaid on the stone chest + carved lintel trim stripe.
  float chestGem = 1.0 - smoothstep(0.068, 0.09, abs(p.x) * 0.9 + abs(p.y + 0.08) * 1.15);
  float lintelBand = (1.0 - smoothstep(0.02, 0.038, abs(p.y - 0.64))) * step(pa.x, 0.6);

  float strainAmt = clamp(p_strain, 0.15, 1.8) * (0.52 + 0.48 * breath);
  float strainGlow = clamp(max(max(crack1, crack2), max(chestGem * 0.9, lintelBand * 0.78)) * clamp(strainAmt, 0.45, 1.4), 0.0, 1.0);

  // Layer colours keeping primary (c0), secondary (c1), and accent (c2) crisp and distinct in every theme.
  vec3 pillarCol = mix(c1 * 0.85, mix(c1, c0, 0.24), flutes) * (0.82 + 0.22 * rakingLight);
  vec3 shoulderCol = mix(c0, c1, clamp(collarBand * 0.82 + 0.16 * (1.0 - rakingLight), 0.0, 0.85)) * rakingLight;
  vec3 faceCol = mix(c0 * 1.05, c1, clamp(browShadow * 0.55 + mouthLine * 0.58 + eyeHollow * 0.65, 0.0, 0.82)) * rakingLight;
  faceCol = mix(faceCol, mix(c0, c2, 0.48), noseRidge * 0.55);
  vec3 lintelCol = mix(c0 * 0.96, c1, 0.34) * rakingLight;
  vec3 friezeCol = mix(c1 * 0.92, c2, 0.42 * clamp(warmGain, 0.4, 1.35));

  vec3 col = pillarCol;
  col = mix(col, shoulderCol, covShoulders);
  col = mix(col, faceCol, covFace);
  col = mix(col, lintelCol, covLintel);
  col = mix(col, friezeCol, covFrieze);

  // Warm raking lamplight grazing the upper rim + glowing structural load-strain inlays in c2 (accent).
  float rimLamp = smoothstep(-0.08, 0.0, dAll) * clamp(0.35 + 0.65 * (0.5 - p.x * 0.65 + p.y * 0.45), 0.0, 1.0);
  col = mix(col, c2, clamp(strainGlow * 0.94 + rimLamp * 0.38 * clamp(warmGain, 0.3, 1.5), 0.0, 1.0));

  float quadFade = (1.0 - smoothstep(0.82, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.98, abs(uv.y)));
  float edgeGlow = (1.0 - S) * EDGE * (0.24 + 0.16 * strainAmt) * halo(max(dAll, 0.0), 0.11) * quadFade;
  float aSoft = clamp(max(tot * 0.98, edgeGlow), 0.0, 1.0);
  float aFlat = tot * step(2.0 * px, 0.4);

  vec3 softRgb = mix(c2, col, clamp(tot / max(aSoft, 1e-4), 0.0, 1.0));
  vec3 outRgb = mix(softRgb, inked(col, dAll), S);
  return vec4(outRgb, mix(aSoft, aFlat, S));
}`,
});

/**
 * The carved bearer's two shallow stone eyes catching raking lamplight, with a crisp thin glint sliding
 * smoothly across both eyes and flaring into a 4-point star catch-light on each weight-shift breath.
 * c0 = accent warm lamplight eye bowl, c1 = core dazzling sliding glint & star flare, c2 = primary carved eye rim.
 */
export const bearerEyes = defineShape({
  name: 'bearer-eyes',
  about: 'Two shallow carved stone eyes with sliding lamplight glints: c0 warm eye bowl, c1 sliding glint & star flare, c2 rim.',
  params: {
    cycles: 2,
    eyeSize: 1,
    warmth: 1,
    shiver: 1,
    solid: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float cyc = max(1.0, floor(p_cycles + 0.5));
  float breath = 0.5 - 0.5 * cos(TURN * U * cyc);
  float shiftY = clamp(p_shiver, 0.0, 2.0) * 0.02 * breath;
  float shiftX = clamp(p_shiver, 0.0, 2.0) * 0.008 * sin(TURN * U * cyc);

  vec2 p = uv - vec2(shiftX, shiftY);
  float es = clamp(p_eyeSize, 0.5, 1.7);
  float warm = clamp(p_warmth, 0.25, 1.8);

  // Two symmetrical shallow almond stone eyes nestled directly inside the carved brow sockets.
  vec2 eyeL = p - vec2(-0.105, 0.275);
  vec2 eyeR = p - vec2(0.105, 0.275);
  vec2 eLocal = (p.x < 0.0) ? eyeL : eyeR;
  vec2 eNorm = eLocal / (vec2(0.084, 0.042) * es);

  // Almond lens SDF: crisp carved inner & outer corners.
  float pinch = 1.0 - 0.24 * clamp(eNorm.x * eNorm.x, 0.0, 1.0);
  float dEye = (length(vec2(eNorm.x, eNorm.y / max(pinch, 0.35))) - 1.0) * 0.042 * es;
  float covEye = fillw(dEye, 0.12);

  // Sliding lamplight glint band traversing across both eyes seamlessly on each cycle.
  float phase = fract(U * cyc + 0.2);
  float sweepCenter = mix(-1.45, 1.45, smoothstep(0.1, 0.9, phase));
  float glintBand = exp(-pow(abs((eNorm.x - sweepCenter) * 2.4 + eNorm.y * 0.65), 2.0));
  float glintEnv = sin(clamp((phase - 0.06) / 0.88, 0.0, 1.0) * 3.14159265);
  float glint = glintBand * glintEnv;

  // Dazzling 4-point star catch-light flare peaking as the lamplight glint crosses each eye center.
  float flarePeak = exp(-pow(abs(sweepCenter * 1.45), 2.0)) * glintEnv;
  float starRad = length(eLocal) / max(0.11 * es, 0.02);
  float crossH = exp(-abs(eLocal.y) / max(0.012 * es, 0.004)) * exp(-abs(eLocal.x) / max(0.19 * es, 0.02));
  float crossV = exp(-abs(eLocal.x) / max(0.012 * es, 0.004)) * exp(-abs(eLocal.y) / max(0.12 * es, 0.02));
  float starCore = exp(-starRad * starRad * 3.0);
  float starFlare = clamp((crossH + crossV * 0.85 + starCore) * flarePeak * (0.65 + 0.45 * warm), 0.0, 1.0);

  // Crisp 4-point cross-star glint on flat themes so toon/pixel catch the sweeping glint dramatically.
  float dStarH = (abs(eLocal.x) * 0.48 + abs(eLocal.y) * 1.65) - 0.075 * es * flarePeak;
  float dStarV = (abs(eLocal.x) * 1.55 + abs(eLocal.y) * 0.72) - 0.075 * es * flarePeak;
  float dStarFlat = min(dStarH, dStarV);
  float covStarFlat = fillw(dStarFlat, 0.1) * step(0.24, flarePeak);

  // Warm shallow eye bowl shading: carved rim (c2), warm lamplight stone bowl (c0), hot glint streak (c1).
  float rim = smoothstep(0.58, 0.96, length(eNorm));
  vec3 eyeCol = mix(c0 * (0.78 + 0.35 * warm), c2, rim * 0.48);
  float glintAmt = clamp(glint * (0.82 + 0.34 * warm) + starCore * flarePeak * 0.68, 0.0, 1.0);
  eyeCol = mix(eyeCol, c1, clamp(mix(glintAmt, step(0.34, glintAmt) * 0.96, S), 0.0, 1.0));

  float quadFade = (1.0 - smoothstep(0.82, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.98, abs(uv.y)));
  float lampHalo = (1.0 - S) * EDGE * (0.48 + 0.34 * warm) * (0.45 + 0.55 * flarePeak) * halo(max(dEye, 0.0), 0.15 * es) * quadFade;
  float aSoft = clamp(max(max(covEye * 0.97, starFlare * quadFade), lampHalo), 0.0, 1.0);
  float totFlat = max(covEye, covStarFlat);
  float aFlat = totFlat * step(2.0 * px, 0.4);

  vec3 softRgb = mix(mix(c0, c1, clamp(starFlare * 1.15, 0.0, 1.0)), eyeCol, clamp(covEye / max(aSoft, 1e-4), 0.0, 1.0));
  vec3 flatCol = mix(eyeCol, c1, covStarFlat);
  float dFlat = min(dEye, dStarFlat);
  vec3 outRgb = mix(softRgb, inked(flatCol, dFlat), S);
  return vec4(outRgb, mix(aSoft, aFlat, S));
}`,
});
