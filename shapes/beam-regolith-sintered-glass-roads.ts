import { defineShape } from '../core/index.ts';

/**
 * Custom fragment shapes for `beam.regolith-sintered-glass-roads`.
 *
 * Strictly periodic over `U` (0..1) using integer cycle counts so sustained loops wrap cleanly,
 * paints exclusively with theme role slots (`c0`, `c1`, `c2`, `INK`), stays inside the quad via `quadMask`,
 * avoids translucent alpha in flat themes (`EDGE < 0.2`), and converts cleanly to WGSL.
 */

const COMMON = /* glsl */ `
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float denom = max(dot(ba, ba), 1e-4);
  float h = clamp(dot(pa, ba) / denom, 0.0, 1.0);
  return length(pa - ba * h);
}

float sdBox2(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0);
}
`;

/**
 * Foreshortened lunar regolith dust plain with a perspective-tapered zigzag laser-sintered glass roadbed
 * cooling behind the live sweeping beam impact spot.
 */
export const sinteredRoadbed = defineShape({
  name: 'beam-regolith-sintered-glass-roads-bed',
  about: 'Lunar regolith dust plain with perspective zigzag laser-sintered glass passes and a hot trailing melt line.',
  params: {
    cycles: 3,
    passes: 6,
    core: 1,
    open: 1,
  },
  glsl: /* glsl */ `
const float TAU = 6.2831853;
${COMMON}

vec4 shape(vec2 uv) {
  float quadMask = (1.0 - smoothstep(0.74, 0.94, max(abs(uv.x), abs(uv.y))));
  if (quadMask <= 0.001) return vec4(0.0);

  float softMode = smoothstep(0.10, 0.30, EDGE);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float phase = U * cyc * TAU;
  float passes = max(3.0, floor(p_passes + 0.5));
  float coreAmt = clamp(p_core, 0.35, 2.0);
  float openAmt = clamp(p_open, 0.0, 1.0);

  // Subtle highway foreshortening: narrower in the distance (top, y = +0.58), wider in foreground (bottom, y = -0.58).
  float yFore = clamp((0.58 - uv.y) / 1.16, 0.0, 1.0);
  float persp = 0.84 + 0.20 * yFore;

  // Active laser impact spot sweeps smoothly back and forth at y = +0.16, x in [-0.54, +0.54].
  float spotY = 0.16;
  float spotPersp = 0.84 + 0.20 * clamp((0.58 - spotY) / 1.16, 0.0, 1.0);
  float spotX = 0.54 * sin(phase);
  float sweepVel = cos(phase);
  float dirSign = sweepVel >= 0.0 ? 1.0 : -1.0;

  // Organic dusted lunar regolith plain pad with soft natural crater-rim contour well inside quadMask.
  float ang = atan(uv.y, uv.x);
  float craterRim = 0.036 * sin(ang * 5.0 + 0.6) + 0.018 * cos(ang * 9.0 - 1.1);
  float dPlain = length(vec2(uv.x / (0.76 * persp), (uv.y + 0.03) / 0.66)) - (0.94 + craterRim);
  float plainSoft = (1.0 - smoothstep(-0.05, 0.10, dPlain));
  float plainFlat = step(0.0, -dPlain);

  // Perspective-tapered sintered glass highway lane running inside roadHalfX = 0.54 * persp / spotPersp.
  float roadHalfX = 0.54 * (persp / spotPersp);
  float roadTop = mix(-0.46, spotY + 0.04, openAmt);
  float dRoadX = abs(uv.x) - roadHalfX;
  float dRoadY = max(uv.y - roadTop, -0.54 - uv.y);
  float dRoad = length(max(vec2(dRoadX, dRoadY), vec2(0.0))) + min(max(dRoadX, dRoadY), 0.0) - 0.015;
  float roadSoft = (1.0 - smoothstep(-0.02, 0.035, dRoad));
  float roadFlat = step(0.0, -dRoad) * step(0.05, openAmt);

  // Continuous zigzag laser raster track fused into the glass surface!
  float vNorm = clamp((spotY + 0.04 - uv.y) / 0.74, 0.0, 1.0);
  float nx = clamp(uv.x / max(roadHalfX, 0.05), -1.0, 1.0);
  // Zigzag sawtooth-sine pass lines with crisp alternating diagonal sweep angle on each row!
  float rasterCoord = vNorm * passes - U * cyc * 1.0;
  float rowIdx = floor(rasterCoord);
  float zigDir = mod(rowIdx, 2.0) < 0.5 ? 1.0 : -1.0;
  float zigPhase = (rasterCoord + 0.16 * nx * zigDir) * TAU;
  float passBand = 0.5 + 0.5 * sin(zigPhase);
  float passRidge = pow(passBand, 2.4);
  float glassSheen = 0.5 + 0.5 * sin(nx * 5.5 * zigDir - uv.y * 5.5 + phase);

  // Hot freshly fused zigzag trail right behind the moving laser spot along y = spotY!
  float behindDist = (spotX - uv.x) * dirSign;
  float trailLen = 0.58 + 0.28 * coreAmt;
  float inTrail = smoothstep(-0.04, 0.05, behindDist) * smoothstep(trailLen, 0.0, behindDist);
  float frontStrip = exp(-pow(abs((uv.y - spotY) / (0.062 + 0.032 * coreAmt)), 2.0));
  float beamTouch = smoothstep(0.55, 1.0, openAmt);
  float hotTrail = inTrail * frontStrip * beamTouch;

  // Residual cooling orange/accent glow along the two most recent zigzag passes directly behind the frontier.
  float coolDecay = exp(-vNorm * 3.8) * (0.45 + 0.55 * passRidge) * roadSoft * beamTouch;

  // Blazing circular melt-pool bead directly underneath the active laser spot.
  float dSpot = length((uv - vec2(spotX, spotY)) * vec2(1.0, 1.28));
  float spotHeat = exp(-pow(dSpot / (0.11 + 0.055 * coreAmt), 2.0)) * beamTouch;
  float hotBand = clamp(spotHeat * 1.18 + hotTrail * 0.94 + coolDecay * 0.62, 0.0, 1.0);

  // Lunar regolith dust craters & micro-grit outside the sintered glass highway.
  float crater1 = (1.0 - smoothstep(0.07, 0.14, length(uv - vec2(-0.68, 0.36))));
  float crater2 = (1.0 - smoothstep(0.06, 0.12, length(uv - vec2(0.66, 0.40))));
  float grit = 0.5 + 0.5 * sin(uv.x * 32.0 + sin(uv.y * 28.0)) * cos(uv.y * 30.0 - uv.x * 16.0);
  float kerbGlow = (1.0 - smoothstep(0.0, 0.045, abs(abs(uv.x) - roadHalfX))) * step(uv.y, roadTop) * step(-0.54, uv.y);

  // Colour roles:
  // c0 = secondary (loose dusty lunar regolith plain, craters & cooled glass shadows),
  // c1 = primary (glossy sintered glass highway passes & crisp kerb sheen),
  // c2 = accent (blazing white-hot laser spot, freshly fused zigzag trail & cooling thermal ridges).
  vec3 dustCol = mix(c0, mix(c0, INK, 0.48), clamp(0.24 + 0.24 * (1.0 - grit) + 0.32 * max(crater1, crater2), 0.0, 0.78));
  vec3 glassCol = mix(c0, c1, clamp(0.46 + 0.36 * passRidge + 0.22 * glassSheen, 0.0, 0.96));
  glassCol = mix(glassCol, c2, clamp(kerbGlow * 0.68 + pow(glassSheen, 3.0) * 0.32, 0.0, 0.85));

  float inRoad = mix(roadFlat, roadSoft, softMode);
  vec3 col = mix(dustCol, glassCol, inRoad);

  // Superheat the freshly fused zigzag pass & active melt spot in c2 (accent)!
  float heatMix = mix(step(0.38, hotBand), hotBand, softMode);
  col = mix(col, c2, clamp(heatMix * 0.96, 0.0, 0.98));

  // Crisp graphic ink border around roadbed & regolith plain in flat themes.
  float plainInk = step(-0.04, dPlain) * step(dPlain, 0.02);
  float roadInk = step(-0.024, dRoad) * step(dRoad, 0.016) * step(0.05, openAmt);
  float anyInk = clamp(plainInk + roadInk * 0.88, 0.0, 1.0);
  col = mix(col, INK, (1.0 - softMode) * anyInk * 0.84);

  float aSoft = clamp(plainSoft * 0.64 + roadSoft * 0.34 + hotBand * 0.68, 0.0, 1.0) * quadMask;
  float aFlat = max(max(plainFlat, roadFlat), step(0.5, anyInk)) * step(0.10, quadMask);

  float alpha = mix(aFlat, aSoft, softMode);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}
`,
});

/**
 * Tight pivoting sintering laser beam connecting the overhead emitter lens straight to the
 * sweeping molten impact spot on the regolith plain.
 */
export const sinterBeam = defineShape({
  name: 'beam-regolith-sintered-glass-roads-beam',
  about: 'Tight sweeping laser beam pivoting from overhead lens to an incandescent impact flash on the ground.',
  params: {
    cycles: 3,
    core: 1,
    open: 1,
  },
  glsl: /* glsl */ `
const float TAU = 6.2831853;
${COMMON}

vec4 shape(vec2 uv) {
  float quadMask = (1.0 - smoothstep(0.80, 0.97, max(abs(uv.x), abs(uv.y))));
  if (quadMask <= 0.001) return vec4(0.0);

  float softMode = smoothstep(0.10, 0.30, EDGE);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float phase = U * cyc * TAU;
  float coreAmt = clamp(p_core, 0.35, 2.0);
  float openAmt = clamp(p_open, 0.0, 1.0);
  if (openAmt <= 0.01) return vec4(0.0);

  // Exact emitter lens origin (0, +0.76) -> live sweeping roadbed impact spot (0.54*sin(phase), -0.76).
  vec2 pStart = vec2(0.0, 0.76);
  vec2 pTarget = vec2(0.54 * sin(phase), -0.76);
  vec2 pEnd = mix(pStart, pTarget, openAmt);

  float dRay = sdSeg(uv, pStart, pEnd);
  vec2 along = pEnd - pStart;
  float rayLen = max(length(along), 1e-4);
  float tAlong = clamp(dot(uv - pStart, along) / (rayLen * rayLen), 0.0, 1.0);
  float pulse = 0.86 + 0.14 * sin(tAlong * 24.0 - phase * 4.0);

  float coreW = (0.022 + 0.018 * coreAmt) * pulse;
  float sheathW = (0.068 + 0.048 * coreAmt) * pulse;

  float coreSoft = exp(-pow(abs(dRay / max(coreW, 0.012)), 2.0));
  float sheathSoft = exp(-pow(abs(dRay / max(sheathW, 0.03)), 2.0)) * 0.75;
  float coreFlat = step(dRay, coreW * 1.15);
  float sheathFlat = step(dRay, sheathW * 0.78);

  // Blazing impact sinter star right where the laser hits the regolith dust!
  vec2 impP = uv - pEnd;
  float rImp = length(impP);
  float flareH = exp(-abs(impP.y) * 20.0) * exp(-abs(impP.x) * (5.0 / max(coreAmt, 0.5)));
  float flareCore = exp(-pow(rImp / (0.09 + 0.05 * coreAmt), 2.0));
  float impSoft = (flareCore + 0.75 * flareH) * smoothstep(0.75, 1.0, openAmt);

  // Crisp 4-point impact diamond star in flat themes.
  float starD = min(abs(impP.x) * 0.45 + abs(impP.y) * 1.6, abs(impP.x) * 1.4 + abs(impP.y) * 0.65) - (0.09 + 0.04 * coreAmt);
  float impFlat = step(0.0, -starD) * step(0.75, openAmt);

  // Colour roles:
  // c0 = core/primary (blazing tight laser core & impact flash heart),
  // c1 = primary (luminous plasma beam sheath & outer flash glow),
  // c2 = accent (hot sintering impact rays & coherent beam pulse highlights).
  vec3 colSoft = mix(c1, c2, clamp(flareH * 0.85 + 0.28 * pulse, 0.0, 0.90));
  colSoft = mix(colSoft, c0, clamp(coreSoft * 0.95 + flareCore * 0.92, 0.0, 0.98));

  vec3 colFlat = c1;
  colFlat = mix(colFlat, c2, step(0.45, impFlat));
  colFlat = mix(colFlat, c0, step(0.45, coreFlat));

  float flatBody = clamp(sheathFlat + impFlat, 0.0, 1.0);
  float inkBeam = step(sheathW * 0.78, dRay) * step(dRay, sheathW * 0.78 + 0.022);
  colFlat = mix(colFlat, INK, inkBeam * 0.80);

  float aSoft = clamp(sheathSoft + coreSoft + impSoft, 0.0, 1.0) * quadMask;
  float aFlat = max(step(0.45, flatBody), step(0.5, inkBeam)) * step(0.10, quadMask);

  vec3 col = mix(colFlat, colSoft, softMode);
  float alpha = mix(aFlat, aSoft, softMode);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}
`,
});

/**
 * Compact overhead colony sintering laser emitter pod with swivelling focusing optics.
 */
export const laserHeadUnit = defineShape({
  name: 'beam-regolith-sintered-glass-roads-emitter',
  about: 'Industrial colony laser sintering emitter housing with glowing aperture tracking the beam sweep.',
  params: {
    cycles: 3,
    core: 1,
    open: 1,
  },
  glsl: /* glsl */ `
const float TAU = 6.2831853;
${COMMON}

vec4 shape(vec2 uv) {
  float quadMask = (1.0 - smoothstep(0.82, 0.97, max(abs(uv.x), abs(uv.y))));
  if (quadMask <= 0.001) return vec4(0.0);

  float softMode = smoothstep(0.10, 0.30, EDGE);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float phase = U * cyc * TAU;
  float coreAmt = clamp(p_core, 0.35, 2.0);
  float openAmt = clamp(p_open, 0.0, 1.0);

  // Industrial bevelled emitter carriage box at top + downward focusing nozzle cone.
  float dBody = sdBox2(uv - vec2(0.0, 0.14), vec2(0.58, 0.28)) - 0.08;
  float dNozzle = sdBox2(uv - vec2(0.0, -0.24), vec2(0.24, 0.16)) - 0.04;
  float dHousing = min(dBody, dNozzle);

  // Cooling fin ribs on both sides of the carriage.
  float finMask = step(0.22, abs(uv.x)) * step(abs(uv.x), 0.54) * step(abs(uv.y - 0.14), 0.20) * step(0.35, sin(uv.x * 36.0));

  // Glowing focusing lens right at the bottom tip (0, -0.40), shifting slightly with sweep angle!
  vec2 lensP = uv - vec2(0.06 * sin(phase), -0.40);
  float dLens = length(vec2(lensP.x * 0.85, lensP.y * 1.4)) - (0.14 + 0.04 * coreAmt);

  // Status visor bar across the middle of the housing.
  float dVisor = sdBox2(uv - vec2(0.0, 0.14), vec2(0.20, 0.065)) - 0.02;

  float dAll = min(dHousing, dLens);
  float ew = mix(0.015, 0.04, softMode);
  float bodySoft = smoothstep(ew, -ew, dHousing);
  float bodyFlat = step(0.0, -dHousing);
  float lensSoft = smoothstep(ew * 1.5, -ew, dLens);
  float lensFlat = step(0.0, -dLens);

  // Colour roles:
  // c0 = secondary (armoured colony gantry pod housing),
  // c1 = primary (emitter optics glow & visor rail),
  // c2 = accent (active laser aperture flare & cooling status vents).
  vec3 podCol = mix(c0, mix(c0, INK, 0.45), (1.0 - smoothstep(-0.35, 0.35, uv.y)) * 0.45 + finMask * 0.35);
  float visorMask = mix(step(0.0, -dVisor), (1.0 - smoothstep(-0.02, 0.03, dVisor)), softMode);
  podCol = mix(podCol, c1, visorMask * 0.90);

  vec3 lensCol = mix(c1, c2, 0.65 + 0.25 * (0.5 + 0.5 * sin(phase * 2.0)));
  float lMix = mix(lensFlat, lensSoft, softMode);
  vec3 col = mix(podCol, lensCol, lMix);

  float outline = step(-0.04, dAll) * step(dAll, 0.018);
  col = mix(col, INK, (1.0 - softMode) * outline * 0.88);

  float aSoft = clamp(max(bodySoft, lensSoft), 0.0, 1.0) * openAmt * quadMask;
  float aFlat = max(max(bodyFlat, lensFlat), outline) * step(0.05, openAmt) * step(0.10, quadMask);

  float alpha = mix(aFlat, aSoft, softMode);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}
`,
});
