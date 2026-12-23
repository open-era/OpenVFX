import { defineShape } from '../core/index.ts';

/**
 * Custom fragment shapes for `shield.sonic-barrier-air-dome`.
 *
 * Strictly periodic over `U` (0..1) using integer cycle counts so the loop wraps cleanly,
 * paints exclusively with theme colour slots (`c0`, `c1`, `c2`, `INK`), stays inside the quad via `quadMask`,
 * avoids translucent alpha in flat themes (`EDGE < 0.2`), and converts cleanly to WGSL.
 */

/**
 * Arched protective air dome and hooded cloak shell of visibly vibrating concentric shimmer rings,
 * meeting the ground in a sharp acoustic edge.
 */
export const sonicAirDome = defineShape({
  name: 'shield-sonic-barrier-air-dome-shell',
  about: 'Protective arched dome of vibrating air with concentric shimmer rings, harmonic rim tremor and sharp ground lip.',
  params: {
    pitch: 3,
    ripples: 4,
    tremor: 1,
    rim: 1,
  },
  glsl: /* glsl */ `
const float PI = 3.14159265;
const float TAU = 6.2831853;

vec4 shape(vec2 uv) {
  float quadMask = (1.0 - smoothstep(0.80, 0.97, max(abs(uv.x), abs(uv.y))));
  if (quadMask <= 0.001) return vec4(0.0);

  float softMode = smoothstep(0.10, 0.30, EDGE);
  float mode = max(1.0, floor(p_pitch + 0.5));
  float rc = max(2.0, floor(p_ripples + 0.5));
  float trem = clamp(p_tremor, 0.2, 2.0);
  float rimW = clamp(p_rim, 0.4, 2.0);

  // Two smooth lute-pluck swells per 2s loop (C1-periodic at U = 0 and U = 1).
  float t2 = fract(U * 2.0 + 0.18);
  float pluck = smoothstep(0.0, 0.12, t2) * exp(-t2 * 2.3) * (1.0 - smoothstep(0.84, 1.0, t2));
  float act = 0.30 + 0.70 * pluck;

  // Dome arch coordinates: sharp flat ground edge at y = -0.60, dome crown at y = +0.74.
  float yGround = -0.60;
  float ySpan = 1.34;
  float ny = (uv.y - yGround) / ySpan;
  float cloakFlare = 1.0 + 0.08 * exp(-max(ny, 0.0) * 4.5);
  float nx = uv.x / (0.76 * cloakFlare);

  float ang = atan(max(ny, 0.0), nx);
  float rBase = length(vec2(nx, max(ny, 0.0)));

  // Harmonic standing-wave shiver rippling the outer dome skin on each pluck.
  float harmWave = sin(ang * (mode * 2.0 + 2.0)) * sin(U * 4.0 * TAU);
  float breathe = 0.022 * trem * pluck;
  float shiver = 0.028 * trem * act * harmWave;
  float rDome = rBase - breathe + shiver;

  float dArch = rDome - 1.0;
  float dGround = yGround - uv.y;
  float dDome = max(dArch, dGround);
  float insideSoft = (1.0 - smoothstep(-0.02, 0.04, dDome));
  float insideFlat = step(0.0, -dDome);

  // Concentric acoustic shimmer rings travelling outward strictly inside the curved air dome.
  float wavePhase = rDome * rc * TAU - U * 2.0 * TAU + 0.30 * trem * sin(ang * (mode + 2.0) + U * 2.0 * TAU);
  float wave = 0.5 + 0.5 * sin(wavePhase);
  float ringBandSoft = pow(wave, 2.7) * smoothstep(0.14, 0.42, rDome) * insideSoft;

  // In flat themes, keep crisp open-air negative space inside the dome so it reads as vibrating air rings,
  // not an opaque striped beehive, framing the plucked lute string clearly across the centre!
  float ringThresh = clamp(0.84 - 0.11 * rimW - 0.05 * act, 0.58, 0.88);
  float ringBandFlat = step(ringThresh, wave) * step(0.46, rDome) * insideFlat;

  // Sharp protective outer shell rim + crisp horizontal ground-contact cut edge.
  float outerThick = (0.044 + 0.026 * rimW) * (0.90 + 0.22 * act);
  float outerRimSoft = exp(-pow(abs(dArch / max(outerThick, 0.02)), 2.0)) * smoothstep(yGround - 0.04, yGround + 0.03, uv.y);
  float outerRimFlat = step(-outerThick * 1.25, dArch) * step(dArch, 0.015) * step(yGround - 0.01, uv.y);

  // Secondary inner cloak-shoulder lining tucked neatly behind the outer rim in flat themes.
  float cloakBandFlat = step(-outerThick * 2.45, dArch) * step(dArch, -outerThick * 1.25) * step(0.16, ny) * insideFlat;

  float baseThick = 0.036 + 0.022 * rimW;
  float baseSpan = (1.0 - smoothstep(0.94, 1.06, abs(nx)));
  float baseLipSoft = exp(-pow(abs((uv.y - yGround) / max(baseThick, 0.018)), 2.0)) * baseSpan;
  float baseLipFlat = step(abs(uv.y - yGround), baseThick * 0.90) * step(abs(nx), 1.01);

  // Harmonic nodal crest glints along the outer arch (reacting to humPitch).
  float nodeWave = pow(0.5 + 0.5 * cos(ang * (mode * 2.0 + 2.0) - U * 2.0 * TAU), 3.0);
  float fresnel = pow(clamp(rDome, 0.0, 1.0), 2.2) * insideSoft;

  // Vertical refractive cloak folds (subtle light-bending curtain lines inside the dome).
  float fold = 0.5 + 0.5 * sin(nx * (6.0 + mode * 1.5) + 0.6 * sin(ny * 5.0 - U * 2.0 * TAU));
  float cloakVeil = (0.14 + 0.28 * fresnel + 0.16 * fold * act) * insideSoft;

  // Colour composition across all three main roles:
  // c0 = primary (protective air rim & main shimmer rings),
  // c1 = secondary (shadowed interior cloak lining & acoustic depth),
  // c2 = accent (harmonic nodal crests, upper shimmer ridges & sharp ground lip).
  vec3 colSoft = mix(c1, c0, clamp(0.32 + 0.58 * ringBandSoft + 0.55 * outerRimSoft, 0.0, 1.0));
  float accentSoft = clamp(
    nodeWave * (0.58 * outerRimSoft + 0.45 * ringBandSoft) +
    0.80 * baseLipSoft +
    0.26 * fold * fresnel,
    0.0,
    0.92
  );
  colSoft = mix(colSoft, c2, accentSoft);

  // Flat theme (toon / pixel): open-air concentric rings + two-tone hooded dome rim + sharp ground bar.
  float flatMask = clamp(outerRimFlat + cloakBandFlat + baseLipFlat + ringBandFlat, 0.0, 1.0);
  float flatMaskSolid = step(0.45, flatMask);

  vec3 colFlat = c1;
  colFlat = mix(colFlat, c0, step(0.45, max(ringBandFlat, outerRimFlat)));
  float flatAccent = clamp(baseLipFlat + step(0.55, nodeWave) * outerRimFlat + step(0.70, nodeWave) * ringBandFlat, 0.0, 1.0);
  colFlat = mix(colFlat, c2, step(0.45, flatAccent));

  // Crisp graphic ink border around the outer shell and base lip in flat themes.
  float inkBorder = step(-0.028, dArch) * step(dArch, 0.026) * step(yGround - 0.02, uv.y);
  float baseBorder = step(abs(uv.y - (yGround - baseThick * 0.90)), 0.022) * step(abs(nx), 1.02);
  float anyInk = clamp(inkBorder + baseBorder, 0.0, 1.0);
  colFlat = mix(colFlat, INK, anyInk * 0.86);

  float aSoft = clamp(cloakVeil + 0.52 * ringBandSoft + 0.84 * outerRimSoft + 0.86 * baseLipSoft, 0.0, 1.0) * quadMask;
  float aFlat = max(flatMaskSolid, step(0.5, anyInk)) * step(0.10, quadMask);

  vec3 col = mix(colFlat, colSoft, softMode);
  float alpha = mix(aFlat, aSoft, softMode);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}
`,
});

/**
 * Plucked lute string vibrating in standing-wave harmonic bellies across the heart of the sonic dome.
 */
export const luteStringWave = defineShape({
  name: 'shield-sonic-barrier-air-dome-string',
  about: 'Vibrating plucked lute string standing wave with harmonic overtone ghost curve and resonant anchor pins.',
  params: {
    pitch: 3,
    tremor: 1,
    rim: 1,
  },
  glsl: /* glsl */ `
const float PI = 3.14159265;
const float TAU = 6.2831853;

vec4 shape(vec2 uv) {
  float quadMask = (1.0 - smoothstep(0.82, 0.97, max(abs(uv.x), abs(uv.y))));
  if (quadMask <= 0.001) return vec4(0.0);

  float softMode = smoothstep(0.10, 0.30, EDGE);
  float mode = max(1.0, floor(p_pitch + 0.5));
  float trem = clamp(p_tremor, 0.2, 2.0);
  float wScale = clamp(p_rim, 0.4, 2.0);

  // Synced to the same two plucks per 2s period.
  float t2 = fract(U * 2.0 + 0.18);
  float pluck = smoothstep(0.0, 0.10, t2) * exp(-t2 * 2.0) * (1.0 - smoothstep(0.84, 1.0, t2));
  float act = 0.34 + 0.66 * pluck;

  float span = 0.74;
  float s = clamp((uv.x + span) / (2.0 * span), 0.0, 1.0);
  float inSpanSoft = smoothstep(span + 0.05, span - 0.02, abs(uv.x));
  float inSpanFlat = step(abs(uv.x), span);

  // Pinned endpoints at x = +-span; bold standing-wave harmonic oscillation.
  float pin = sin(s * PI);
  float amp = (0.22 + 0.20 * trem) * act;
  float osc1 = cos(U * 6.0 * TAU);
  float osc2 = sin(U * 6.0 * TAU);

  float y1 = amp * pin * sin(s * mode * PI) * osc1;
  float y2 = -amp * 0.76 * pin * sin(s * (mode + 1.0) * PI) * osc2;
  float yEnv = amp * pin * abs(sin(s * mode * PI));

  float dStr1 = abs(uv.y - y1);
  float dStr2 = abs(uv.y - y2);
  float dEnv = abs(uv.y) - yEnv;

  float lineW = 0.030 + 0.020 * wScale;
  float str1Soft = exp(-pow(dStr1 / max(lineW, 0.018), 2.0)) * inSpanSoft;
  float str2Soft = exp(-pow(dStr2 / max(lineW * 1.15, 0.02), 2.0)) * inSpanSoft * 0.80;
  float envGlow = (1.0 - smoothstep(-0.02, 0.07, dEnv)) * inSpanSoft * 0.32 * act;

  float str1Flat = step(dStr1, lineW * 1.15) * inSpanFlat;
  float str2Flat = step(dStr2, lineW * 0.85) * inSpanFlat;

  // Resonant diamond anchor pins at both ends of the lute string.
  vec2 pL = uv - vec2(-span, 0.0);
  vec2 pR = uv - vec2(span, 0.0);
  float pinSize = 0.088 + 0.026 * wScale + 0.024 * pluck;
  float dPin = min(abs(pL.x) + abs(pL.y), abs(pR.x) + abs(pR.y)) - pinSize;
  float pinSoft = (1.0 - smoothstep(-0.015, 0.03, dPin));
  float pinFlat = step(0.0, -dPin);

  // Colour roles:
  // c0 = core/primary (hot vibrating main lute string),
  // c1 = accent (harmonic anchor pins & resonant overtone crest),
  // c2 = secondary (companion counter-phase harmonic shadow string & vibration blur).
  vec3 colSoft = c2;
  colSoft = mix(colSoft, c1, clamp(str2Soft * 0.60 + pinSoft * 0.94, 0.0, 1.0));
  colSoft = mix(colSoft, c0, clamp(str1Soft * 0.96, 0.0, 1.0));

  vec3 colFlat = c2;
  colFlat = mix(colFlat, c1, step(0.45, pinFlat));
  colFlat = mix(colFlat, c0, step(0.45, str1Flat));

  float flatBody = clamp(str1Flat + str2Flat + pinFlat, 0.0, 1.0);
  float strInk = step(dStr1, lineW * 1.55) * step(lineW * 1.15, dStr1) * inSpanFlat;
  float pinInk = step(-0.026, dPin) * step(dPin, 0.026);
  float anyInk = clamp(strInk * 0.65 + pinInk, 0.0, 1.0);
  colFlat = mix(colFlat, INK, anyInk * 0.85);

  float aSoft = clamp(str1Soft + str2Soft + envGlow + pinSoft, 0.0, 1.0) * quadMask;
  float aFlat = max(step(0.45, flatBody), step(0.5, anyInk)) * step(0.10, quadMask);

  vec3 col = mix(colFlat, colSoft, softMode);
  float alpha = mix(aFlat, aSoft, softMode);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}
`,
});

/**
 * Ground-plane sharp acoustic boundary seal and nested floor shimmer rings beneath the dome.
 */
export const sonicGroundSeal = defineShape({
  name: 'shield-sonic-barrier-air-dome-ground',
  about: 'Sharp ground-plane acoustic pressure ring with nested pulsing floor ripples beneath the sonic dome.',
  params: {
    pitch: 3,
    ripples: 4,
    tremor: 1,
    rim: 1,
  },
  glsl: /* glsl */ `
const float TAU = 6.2831853;

vec4 shape(vec2 uv) {
  float quadMask = (1.0 - smoothstep(0.80, 0.97, max(abs(uv.x), abs(uv.y))));
  if (quadMask <= 0.001) return vec4(0.0);

  float softMode = smoothstep(0.10, 0.30, EDGE);
  float mode = max(1.0, floor(p_pitch + 0.5));
  float rc = max(2.0, floor(p_ripples + 0.5));
  float trem = clamp(p_tremor, 0.2, 2.0);
  float rimW = clamp(p_rim, 0.4, 2.0);

  float t2 = fract(U * 2.0 + 0.18);
  float pluck = smoothstep(0.0, 0.12, t2) * exp(-t2 * 2.3) * (1.0 - smoothstep(0.84, 1.0, t2));
  float act = 0.32 + 0.68 * pluck;

  float r = length(uv);
  float ang = atan(uv.y, uv.x);

  // Subtle harmonic standing-wave edge tremor around the sharp ground perimeter.
  float edgeR = 0.76 + 0.018 * trem * act * sin(ang * (mode * 2.0 + 2.0)) * sin(U * 4.0 * TAU);
  float dOuter = r - edgeR;

  float thick = 0.044 + 0.024 * rimW;
  float outerSoft = exp(-pow(abs(dOuter / max(thick, 0.02)), 2.0));
  float outerFlat = step(abs(dOuter), thick * 0.92);

  // Nested expanding acoustic ripples travelling out to the sharp perimeter edge.
  float inDiscSoft = smoothstep(edgeR + 0.03, edgeR - 0.03, r);
  float inDiscFlat = step(r, edgeR);
  float ripWave = 0.5 + 0.5 * sin(r * rc * 1.15 * TAU - U * 2.0 * TAU);
  float ripSoft = pow(ripWave, 2.8) * inDiscSoft * smoothstep(0.08, 0.25, r);
  float ripFlat = step(clamp(0.78 - 0.10 * rimW, 0.52, 0.82), ripWave) * inDiscFlat * step(0.18, r);

  // Resonant compass ticks around the sharp perimeter.
  float nodeTicks = pow(0.5 + 0.5 * cos(ang * (mode * 2.0 + 2.0) - U * 2.0 * TAU), 4.0);

  // Colour roles:
  // c0 = primary (sharp outer ground-contact edge),
  // c1 = accent (nested acoustic ripples & perimeter nodal ticks),
  // c2 = secondary (ground shadow pressure plate inside the seal).
  float floorShadow = smoothstep(edgeR + 0.02, 0.12, r) * (0.24 + 0.22 * act);
  vec3 colSoft = mix(c2, c0, clamp(outerSoft * 0.90 + ripSoft * 0.35, 0.0, 1.0));
  colSoft = mix(colSoft, c1, clamp(ripSoft * 0.78 + nodeTicks * outerSoft * 0.75, 0.0, 1.0));

  vec3 colFlat = c2;
  colFlat = mix(colFlat, c0, step(0.45, outerFlat));
  colFlat = mix(colFlat, c1, step(0.45, max(ripFlat, step(0.55, nodeTicks) * outerFlat)));

  float innerPlateFlat = step(0.76, sin(r * rc * 1.15 * TAU - U * 2.0 * TAU + 3.14159)) * inDiscFlat * step(0.24, r);
  float flatBody = clamp(outerFlat + ripFlat + innerPlateFlat, 0.0, 1.0);
  float inkEdge = step(abs(dOuter - thick * 0.92), 0.022);
  colFlat = mix(colFlat, INK, inkEdge * 0.85);

  float aSoft = clamp(floorShadow + 0.58 * ripSoft + 0.92 * outerSoft, 0.0, 1.0) * quadMask;
  float aFlat = max(step(0.45, flatBody), step(0.5, inkEdge)) * step(0.10, quadMask);

  vec3 col = mix(colFlat, colSoft, softMode);
  float alpha = mix(aFlat, aSoft, softMode);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}
`,
});
