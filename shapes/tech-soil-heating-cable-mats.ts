// Shapes for tech.soil-heating-cable-mats: a colony regolith soil plot with serpentine heating cables
// lighting up behind a rolling cable-laying drum, plus the industrial cable-spool crawler drum itself.
// Every shape colours strictly from c0, c1, c2, avoids breaks/while loops, and converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/**
 * Off-world regolith soil plot with raked ground furrows, retreating frost ahead of the crawler, copper bus
 * bars, and glowing serpentine heating cable runs that ignite progressively from left to right behind the drum.
 * c0 is secondary regolith soil bed, c1 is primary glowing heating cables & warm thermal lanes, c2 is accent bus bars & hot wake.
 */
export const regolithBed = defineShape({
  name: 'regolith-bed',
  about: 'A raked regolith soil plot where serpentine heating cables light up behind a rolling crawler drum.',
  params: {
    roll: 0.5,
    gap: 0.28,
    glowW: 1.0,
    fade: 1.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float isSoft = smoothstep(0.08, 0.3, EDGE);
  float quadFade = (1.0 - smoothstep(0.82, 0.95, abs(uv.x))) * (1.0 - smoothstep(0.78, 0.94, abs(uv.y)));
  if (quadFade <= 0.001 || p_fade <= 0.001) return vec4(c0, 0.0);

  // Rounded rectangular colony regolith soil bed (|x| <= 0.74, |y| <= 0.64).
  vec2 bedHalf = vec2(0.74, 0.64);
  vec2 qBed = abs(uv) - (bedHalf - vec2(0.05));
  float dBed = length(max(qBed, 0.0)) + min(max(qBed.x, qBed.y), 0.0) - 0.05;

  float bedCov = fillw(dBed, max(PIXEL * 1.4, 0.04));
  float bedHalo = isSoft * 0.22 * halo(max(dBed, 0.0), 0.065);

  // Advancing roll-out front sweeping left (-0.70) to right (+0.70).
  float rollX = -0.70 + 1.40 * clamp(p_roll, 0.0, 1.0);
  float laid = smoothstep(rollX + 0.035, rollX - 0.055, uv.x);
  // Bright freshly-energized wake pulse trailing right behind the rolling drum.
  float wakeBand = exp(-pow(abs((uv.x - (rollX - 0.08)) / 0.13), 2.0)) * step(uv.x, rollX + 0.02) * smoothstep(0.02, 0.12, p_roll);

  // Darkened raked soil ground (pure c0 hue, slightly deeper so the glowing cables pop boldly).
  float furrows = 0.5 + 0.5 * sin(uv.y * 52.0 + sin(uv.x * 8.0) * 0.5);
  float frostGrid = step(0.86, abs(sin((uv.x + uv.y) * 24.0))) * (1.0 - laid);
  vec3 coldSoil = c0 * (0.56 + 0.12 * furrows);
  vec3 warmSoil = c0 * (0.72 + 0.12 * furrows);
  vec3 soilCol = mix(coldSoil, warmSoil, laid);
  // Retreating hoarfrost micro-lines ahead of the rolling drum.
  soilCol = mix(soilCol, mix(c0, c1, 0.45), frostGrid * 0.35);

  // Top and bottom copper bus-bar rails + corner survey brackets & clamp nodes framing the mat.
  float inBusY = step(0.555, abs(uv.y)) * step(abs(uv.y), 0.64) * step(abs(uv.x), 0.74);
  float inEndBracket = step(0.67, abs(uv.x)) * step(abs(uv.x), 0.74) * step(abs(uv.y), 0.64);
  float clampNodes = step(0.75, abs(sin(uv.x * 16.0))) * inBusY;
  float busRail = max(inBusY, inEndBracket * 0.78);
  vec3 railCol = mix(c0 * 0.85, c2, 0.45 + 0.48 * laid + clampNodes * 0.25);

  // Parallel serpentine heating cable lanes spaced by p_gap inside |y| <= 0.50.
  float stepY = clamp(p_gap, 0.15, 0.48);
  float laneCoord = uv.y / stepY;
  float laneDist = abs(fract(laneCoord + 0.5) - 0.5) * stepY;
  float laneIdx = floor(laneCoord + 0.5);
  float inCableZone = step(abs(uv.y), 0.50) * step(abs(uv.x), 0.65);

  // Alternating hairpin U-turn links tucked neatly inside the left/right bus frame margins.
  float halfStep = stepY * 0.5;
  float arcR = min(halfStep, 0.115);
  float pairIdx = floor((uv.y + halfStep) / stepY);
  float isRightEnd = mod(pairIdx + 8.0, 2.0);
  float turnCenterY = (pairIdx - 0.5) * stepY + halfStep;
  float turnCenterX = mix(-0.65 + arcR, 0.65 - arcR, isRightEnd);
  vec2 tp = uv - vec2(turnCenterX, turnCenterY);
  float outerSide = mix(-tp.x, tp.x, isRightEnd);
  float dArc = abs(length(vec2(tp.x / max(arcR, 0.04), tp.y / max(halfStep, 0.04))) - 1.0) * arcR;
  float inArc = step(0.0, outerSide) * step(abs(uv.y), 0.51) * step(abs(uv.x), 0.67);
  float inCableSpan = step(abs(uv.y), 0.50) * step(abs(uv.x), 0.65 - arcR * 0.85);

  float wireW = max(0.020 + 0.015 * p_glowW, PIXEL * 0.95);
  float dWire = min(
    inCableSpan > 0.5 ? (laneDist - wireW) : 1.0,
    inArc > 0.5 ? (dArc - wireW * 0.85) : 1.0
  );
  float wireCov = fillw(dWire, max(wireW * 1.9, 0.03));
  float innerFilament = fillw(dWire + wireW * 0.48, max(wireW * 1.2, 0.02));

  // Wide thermal glow band warming the regolith along each laid heating lane (driven by p_glowW).
  float glowBandR = clamp(0.045 + 0.065 * p_glowW, 0.04, 0.18);
  float thermalAura = smoothstep(glowBandR, 0.0, max(dWire, 0.0)) * laid * step(abs(uv.y), 0.54) * step(abs(uv.x), 0.70);
  float thermalHalo = isSoft * 0.62 * halo(max(dWire, 0.0), glowBandR) * laid * step(abs(uv.y), 0.54);

  // Travelling live current wave along the lit lanes.
  float hum = 0.84 + 0.16 * sin(U * 14.0 - uv.x * 7.5 + laneIdx * 1.4);
  float litWire = wireCov * laid;
  float previewTrench = wireCov * (1.0 - laid) * 0.42;

  // Compose crisp high-contrast soil -> warm thermal halo -> bus bars -> bright heated wire filament.
  vec3 col = mix(soilCol, c1, clamp(thermalAura * 0.68, 0.0, 0.85));
  col = mix(col, c0 * 0.38, previewTrench);
  col = mix(col, railCol, busRail * 0.92);
  vec3 wireBase = mix(c1, c2, clamp(0.22 + wakeBand * 0.65, 0.0, 0.92));
  vec3 wireHot = mix(wireBase, c2, clamp(innerFilament * 0.78 * hum, 0.0, 0.95));
  col = mix(col, wireHot, clamp(litWire, 0.0, 1.0));
  col = mix(col, c2, clamp(wakeBand * inCableZone * 0.34, 0.0, 0.5));
  col = inked(col, dBed * 1.4);

  float a = max(max(bedCov, bedHalo), thermalHalo) * quadFade * p_fade;
  if (a <= 0.001) return vec4(c0, 0.0);
  return vec4(col, a);
}`,
});

/**
 * Industrial cylindrical cable-spool drum and crawler tread yoke rolling across the regolith bed to unspool
 * the heating cable mat.
 * c0 is secondary crawler treads & frame, c1 is primary wound heating-cable cylinder, c2 is accent end-flanges & emitter bar.
 */
export const loomDrum = defineShape({
  name: 'loom-drum',
  about: 'An industrial crawler cable-spool drum rolling across the ground to lay a heating mat.',
  params: {
    spin: 0.0,
    glowW: 1.0,
    fade: 1.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float isSoft = smoothstep(0.08, 0.3, EDGE);
  float quadFade = (1.0 - smoothstep(0.80, 0.95, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.96, abs(uv.y)));
  if (quadFade <= 0.001 || p_fade <= 0.001) return vec4(c0, 0.0);

  // Main wound cable spool cylinder (|x| <= 0.34, |y| <= 0.56).
  vec2 qDrum = abs(uv) - vec2(0.30, 0.52);
  float dDrum = length(max(qDrum, 0.0)) + min(max(qDrum.x, qDrum.y), 0.0) - 0.04;

  // Heavy top & bottom drum end-flanges (|x| <= 0.44, 0.53 <= |y| <= 0.66).
  vec2 qFlange = abs(vec2(uv.x, abs(uv.y) - 0.60)) - vec2(0.42, 0.055);
  float dFlange = length(max(qFlange, 0.0)) + min(max(qFlange.x, qFlange.y), 0.0) - 0.02;

  // Overhanging top & bottom crawler track pods (|x| <= 0.56, 0.67 <= |y| <= 0.80).
  vec2 qTread = abs(vec2(uv.x, abs(uv.y) - 0.735)) - vec2(0.52, 0.06);
  float dTread = length(max(qTread, 0.0)) + min(max(qTread.x, qTread.y), 0.0) - 0.025;

  // Bright glowing trailing energizer bar along the rear (left) edge of the drum (x = -0.46).
  vec2 qBar = abs(uv - vec2(-0.46, 0.0)) - vec2(0.065, 0.50);
  float dBar = length(max(qBar, 0.0)) + min(max(qBar.x, qBar.y), 0.0) - 0.02;

  float dAll = min(min(dDrum, dFlange), min(dTread, dBar));
  float covAll = fillw(dAll, max(PIXEL * 1.4, 0.04));
  float covDrum = fillw(dDrum, max(PIXEL * 1.2, 0.035));
  float covFlange = fillw(dFlange, max(PIXEL * 1.2, 0.035));
  float covTread = fillw(dTread, max(PIXEL * 1.2, 0.035));
  float covBar = fillw(dBar, max(PIXEL * 1.2, 0.035));
  float barHalo = isSoft * 0.72 * halo(max(dBar, 0.0), 0.095 + 0.04 * p_glowW);

  // Rotating wound-cable ribbing across the cylinder and moving tread lugs on the crawler tracks.
  float cylShade = sqrt(max(0.0, 1.0 - pow(abs(clamp(uv.x / 0.36, -1.0, 1.0)), 2.0)));
  float coils = 0.5 + 0.5 * sin(uv.y * 36.0);
  float rollRib = 0.5 + 0.5 * sin(uv.x * 22.0 - p_spin * 20.0);
  vec3 drumCol = mix(c0 * 0.65, c1, 0.38 + 0.45 * coils * cylShade + 0.17 * rollRib);

  float treadLug = step(0.45, fract(uv.x * 5.0 - p_spin * 3.0));
  vec3 treadCol = mix(c0 * 0.52, c2, treadLug * 0.42);

  vec3 col = c0 * 0.7;
  col = mix(col, treadCol, covTread);
  col = mix(col, drumCol, covDrum);
  col = mix(col, c2, covFlange * 0.94);
  col = mix(col, mix(c1, c2, 0.78), covBar);
  col = inked(col, dAll * 1.5);

  float a = max(covAll, barHalo) * quadFade * p_fade;
  if (a <= 0.001) return vec4(c0, 0.0);
  vec3 finalCol = mix(c2, col, clamp(covAll / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});
