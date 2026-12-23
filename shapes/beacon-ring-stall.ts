// Shapes for light.beacon-ring-stall: a segmented stalling beacon ring with fixed outer ticks and a glowing beacon hub.
import { defineShape } from '../core/define.ts';

/**
 * A segmented warning beacon ring with an inner structural track and stationary outer tick bezel.
 * c0 = primary/gold illuminated segments, c1 = hot core & stall jam flare, c2 = secondary track, bezel ticks & dimmed stalled segments.
 */
export const stallBeaconRing = defineShape({
  name: 'stall-beacon-ring',
  about: 'A segmented rotating beacon ring that visibly drops out and flares at a stall fault angle, framed by an inner track and outer tick bezel.',
  params: {
    radius: 0.68,
    width: 0.16,
    segments: 8,
    angle: 0,
    stall: 0,
    faultAngle: 0.8,
    power: 1,
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float theta = atan(uv.y, uv.x);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float n = max(4.0, floor(p_segments + 0.5));

  // Rotating segmented beacon band
  float turn = fract((theta - p_angle) / 6.2831853 + 10.0);
  float segId = floor(turn * n);
  float segLocal = abs(fract(turn * n) - 0.5) * 2.0;
  float segArc = 3.14159265 * p_radius / n;
  float dAng = (segLocal - 0.72) * segArc;

  // Stall fault sector: trailing segments drop out / collapse into thin recessed skeletons while the jam lip flares hot
  float segCenterA = p_angle + (segId + 0.5) * 6.2831853 / n;
  float relF = atan(sin(segCenterA - p_faultAngle), cos(segCenterA - p_faultAngle));
  float diffF = abs(relF);
  float hotLip = (1.0 - smoothstep(0.08, 0.52, diffF)) * p_stall;
  // Dead/stalled dropout spans ~110 degrees behind the jam lip so the broken ring reads immediately at every size
  float inDeadArc = (1.0 - smoothstep(0.42, 1.95, diffF)) * (1.0 - smoothstep(-0.15, 0.25, relF));
  float dropout = clamp(inDeadArc * (1.0 - hotLip) * p_stall, 0.0, 1.0);

  // Healthy segments stay full-bodied; stalled segments collapse cleanly to a thin recessed bar (or drop out at peak stall)
  float health = 1.0 - 0.82 * dropout;
  float halfW = p_width * 0.5 * health * (0.82 + 0.18 * p_power) * (1.0 + 0.24 * hotLip);
  float segW = max(halfW, 0.75 * PIXEL);
  float dRad = abs(r - p_radius) - segW;
  float dSeg = max(dRad, dAng);
  // Let fully dropped-out segments cut away cleanly during strong stall so the ring shows a real dark break
  float deadCut = 1.0 - smoothstep(0.62, 0.88, dropout);
  float segCov = fill(dSeg) * step(0.6 * px, halfW) * deadCut;

  // Inner structural guide ring (c2 = secondary), well separated from main band for pixel clarity
  float rInner = max(0.14, p_radius - p_width * 0.92);
  float wInnerRaw = max(p_width * 0.16, 0.024);
  float wInner = max(wInnerRaw, 0.85 * PIXEL);
  float dTrack = abs(r - rInner) - wInner;
  float trackCov = fillw(dTrack, 0.3) * step(0.55 * px, wInnerRaw);

  // Stationary outer bezel ticks (fixed to world so rotation and stall recoil read against a steady frame)
  float rOuter = min(0.92, p_radius + p_width * 0.82);
  float tickN = n;
  float fixedTurn = fract((theta - p_phase) / 6.2831853 + 10.0);
  float tickLocal = abs(fract(fixedTurn * tickN) - 0.5) * 2.0;
  float tickArc = 3.14159265 * rOuter / tickN;
  float wTickRaw = max(p_width * 0.19, 0.028);
  float wTick = max(wTickRaw, 0.9 * PIXEL);
  float dTick = max(abs(r - rOuter) - wTick, (tickLocal - 0.42) * tickArc);
  float tickCov = fillw(dTick, 0.3) * step(0.55 * px, wTickRaw);

  // Colour main segments: bright amber/gold body (c0), hot core band (c1) strongest at centerline & jam lip, secondary (c2) when dimming
  float centerRidge = smoothstep(segW, 0.0, abs(r - p_radius));
  float coreBand = centerRidge * (0.42 * p_power + 0.55 * hotLip) * (1.0 - 0.85 * dropout);
  vec3 segCol = mix(c0, c2, dropout * 0.8);
  segCol = mix(segCol, c1, clamp(coreBand, 0.0, 0.95));
  float inkSegD = dSeg * max(1.0, 0.11 / max(segW, 1e-4));
  segCol = inked(segCol, inkSegD);

  // Colour inner track and outer ticks with c2 (secondary), warming near the jam lip
  float dStruct = min(dTrack, dTick);
  float structCov = max(trackCov, tickCov);
  vec3 structCol = mix(c2, c0, 0.32 * hotLip);
  float inkStructD = dStruct * max(1.0, 0.12 / max(wInner, 1e-4));
  structCol = inked(structCol, inkStructD);

  // Soft bloom only in soft themes (EDGE > 0.2); zero semi-transparent ghost in flat themes
  float segGlow = EDGE * 0.62 * (0.45 + 0.55 * p_power) * deadCut * halo(max(dSeg, 0.0), p_width * 1.15 + 0.03);
  float hotGlow = EDGE * 0.82 * hotLip * halo(max(dSeg, 0.0), p_width * 1.6 + 0.05);
  float solidCov = max(segCov, structCov);
  vec3 glowCol = mix(c0, c1, clamp(hotLip * 0.85, 0.0, 0.88));

  vec3 bodyCol = mix(structCol, segCol, segCov);
  vec3 rgb = mix(glowCol, bodyCol, clamp(solidCov, 0.0, 1.0));
  float a = clamp(max(solidCov, max(segGlow, hotGlow)), 0.0, 1.0);
  return vec4(rgb, a);
}`,
});

/**
 * Central glowing beacon hub with a hot emitter lens and notched outer collar ring.
 * c0 = main amber/gold emitter body, c1 = hot core center, c2 = secondary collar and alignment fins.
 */
export const stallBeaconHub = defineShape({
  name: 'stall-beacon-hub',
  about: 'A central beacon emitter lens framed by a notched collar ring that dims and tightens during a stall.',
  params: {
    radius: 0.46,
    collar: 0.78,
    power: 1,
    stall: 0,
    angle: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float theta = atan(uv.y, uv.x);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Central beacon lens disc
  float orbR = p_radius * (0.86 + 0.14 * p_power);
  float dOrb = r - orbR;
  float orbCov = fill(dOrb);

  // Notched collar ring around the lens (4 gaps)
  float turn = fract((theta - p_angle) / 6.2831853 + 10.0);
  float notchLocal = abs(fract(turn * 4.0) - 0.5) * 2.0;
  float collarArc = 3.14159265 * p_collar / 4.0;
  float collarW = max(0.085, 0.9 * PIXEL);
  float dCollar = max(abs(r - p_collar) - collarW, (notchLocal - 0.68) * collarArc);
  float collarCov = fillw(dCollar, 0.32) * step(0.6 * px, 0.085);

  // Colour lens: c1 hot core fading into c0 body, shifting slightly cooler/dimmer on stall
  float coreT = smoothstep(orbR * (0.82 - 0.24 * p_stall), 0.0, r);
  vec3 orbCol = mix(c0, c1, coreT * (0.55 + 0.45 * p_power));
  orbCol = inked(orbCol, dOrb);

  vec3 collarCol = mix(c2, c0, 0.22 * p_power);
  float inkCollarD = dCollar * max(1.0, 0.12 / max(collarW, 1e-4));
  collarCol = inked(collarCol, inkCollarD);

  float orbGlow = EDGE * 0.62 * (0.45 + 0.55 * p_power) * halo(max(dOrb, 0.0), 0.34);
  float solidCov = max(orbCov, collarCov);
  vec3 bodyCol = mix(collarCol, orbCol, orbCov);
  vec3 rgb = mix(c0, bodyCol, clamp(solidCov, 0.0, 1.0));
  float a = clamp(max(solidCov, orbGlow), 0.0, 1.0);
  return vec4(rgb, a);
}`,
});
