// Shapes for tech.packet-convoy-lanes: open floor-grid data lane, evenly spaced sliding parcels that rise at start and sink at end, and synchronized end port beacons.
import { defineShape } from '../core/define.ts';

/** Straight open floor-grid data lane with parallel guide rails, crisp grid crossbars, scrolling chevrons and recessed end port sockets. */
export const convoyLaneGrid = defineShape({
  name: 'convoy-lane-grid',
  about: 'An open floor-grid data lane with guide rails, crisp grid crossbars, scrolling chevrons and start/end port sockets.',
  params: { span: 0.82, halfH: 0.48, cycles: 3, pulse: 0.5 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float hw = max(0.001, p_span);
  float hh = max(0.001, p_halfH);
  float on = smoothstep(0.04, 0.12, hw) * smoothstep(0.03, 0.1, hh);

  vec2 q = abs(uv) - vec2(hw - 0.03, hh - 0.03);
  float dBox = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.03;
  // Crisp parallel outer guide rails along top and bottom edges.
  float railW = hh * 0.18;
  float dRails = max(abs(abs(uv.y) - (hh - railW * 0.55)) - railW * 0.5, abs(uv.x) - hw);

  // Open floor grid ribs (vertical crossbars + slender center track rail).
  float cellPeriod = max(hw, 0.2) / 4.5;
  float dGridX = max(abs(fract((uv.x + hw) / cellPeriod) - 0.5) * cellPeriod - 0.018, max(abs(uv.x) - hw, abs(uv.y) - (hh - railW * 0.6)));
  float dSpine = max(abs(uv.y) - 0.024, abs(uv.x) - (hw - 0.06));

  // Scrolling directional chevrons along the lane floor, synced cleanly to integer cycles per period U.
  float chevPeriod = max(hw, 0.2) / 3.2;
  float chevArg = fract((uv.x + hw) / chevPeriod - U * p_cycles - abs(uv.y) * 1.15) - 0.5;
  float dChev = max(abs(chevArg) * chevPeriod - 0.016, max(abs(uv.x) - (hw - 0.14), abs(uv.y) - hh * 0.56));

  // Recessed floor intake grille slats at right end (+hw) and glowing emitter pad at left end (-hw).
  float startPad = max(abs(uv.x + hw - 0.1) - 0.085, abs(uv.y) - hh * 0.68);
  float endPad = max(abs(uv.x - (hw - 0.1)) - 0.085, abs(uv.y) - hh * 0.68);
  float dSlats = max(endPad, abs(fract((uv.y + hh) * 5.0 / max(hh, 0.2)) - 0.5) * (max(hh, 0.2) / 5.0) - 0.022);

  float dTrack = min(dRails, min(dGridX, dSpine));
  float aTrack = fillw(dTrack, 0.22);
  float aChev = fillw(dChev, 0.18);
  float aStart = fillw(startPad, 0.22);
  float aEnd = fillw(dSlats, 0.2);
  // Subtle recessed dark-grid backing inside the lane in soft themes only, keeping crisp contrast for bright parcels.
  float backing = fillw(dBox, 0.3) * mix(0.0, 0.22, smoothstep(0.15, 0.55, EDGE));

  float aLines = max(aTrack, max(aChev * 0.85, max(aStart, aEnd)));
  float aOut = max(aLines, backing);

  vec3 trackCol = mix(c0, c1, clamp(aEnd * 0.45, 0.0, 1.0));
  vec3 accentCol = mix(c1, c2, 0.55 + 0.45 * p_pulse);
  vec3 col = mix(c0, trackCol, clamp(aTrack / max(aOut, 1e-4), 0.0, 1.0));
  col = mix(col, accentCol, clamp(max(aChev * 0.65, aStart * (0.65 + 0.35 * p_pulse)), 0.0, 1.0));
  // Scale ink distance on slender rails/ribs so flat inked themes show crisp painted guide rails instead of solid ink.
  float inkD = min(dTrack, min(startPad, dSlats)) * 2.4;
  col = inked(col, inkD);

  float edgeMask = (1.0 - smoothstep(0.88, 0.98, max(abs(uv.x), abs(uv.y))));
  float haloA = EDGE * 0.22 * halo(max(min(dRails, startPad), 0.0), 0.08);
  return vec4(col, on * edgeMask * max(aOut, haloA));
}`,
});

/** Evenly spaced glowing data parcels gliding along +x; each pops up & lights up at start, trails a crisp wake, and dims & sinks into the end floor grille. */
export const convoyParcels = defineShape({
  name: 'convoy-parcels',
  about: 'Evenly spaced glowing data parcels that light up at the lane start, glide smoothly with wakes, and dim and sink at the end.',
  params: { span: 0.78, count: 5, cycles: 3, glowAmt: 1, wake: 0.65, parcelH: 0.36 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float hw = max(0.001, p_span);
  float n = max(1.0, floor(p_count + 0.5));
  float asp = max(0.4, ASPECT);
  float on = smoothstep(0.02, 0.08, p_parcelH);

  float uLane = (uv.x + hw) / (2.0 * hw);
  float shift = uLane * n - U * p_cycles;
  float slot = floor(shift + 0.5);
  float s = (slot + U * p_cycles) / n;
  float inLane = step(-0.02, s) * step(s, 1.02);

  // Lifecycle along the lane: rise & flash bright at start (0..0.15), glide smoothly, dim & sink into floor at end (0.80..1.0).
  float emerge = smoothstep(0.0, 0.14, s);
  float sink = (1.0 - smoothstep(0.8, 1.0, s));
  float lifeScale = inLane * emerge * sink;
  float spawnFlash = (1.0 - smoothstep(0.03, 0.18, s)) * emerge;
  float dimEnd = smoothstep(0.74, 0.98, s);

  float cx = -hw + s * (2.0 * hw);
  // Subtle vertical rise out of start pad and sink down into the right intake grille.
  float sinkShiftY = -0.14 * smoothstep(0.76, 1.0, s) - 0.1 * (1.0 - emerge);
  vec2 q = vec2((uv.x - cx) * asp, uv.y - sinkShiftY);
  // Generous inter-parcel spacing (0.28 of cell pitch) and balanced aspect cap so short wide lanes still draw crisp parcels.
  float maxCellW = (2.0 * hw / n) * asp * 0.28;
  float ph = min(p_parcelH, maxCellW * 1.35) * (0.4 + 0.6 * lifeScale);
  float pw = min(ph * 1.15, maxCellW) * (0.4 + 0.6 * lifeScale);

  // Crisp beveled rectangular data parcel SDF.
  vec2 pq = abs(q) - vec2(max(0.0, pw - 0.055), max(0.0, ph - 0.055));
  float dParcel = length(max(pq, 0.0)) + min(max(pq.x, pq.y), 0.0) - 0.055;
  // Bright glowing interior core bar inside each parcel.
  vec2 cq = abs(q) - vec2(max(0.0, pw * 0.56), max(0.0, ph * 0.34));
  float dCore = length(max(cq, 0.0)) + min(max(cq.x, cq.y), 0.0) - 0.02;

  // Tapered slipstream wake trailing cleanly behind (-x) this parcel through the open gap.
  float wakeMax = (2.0 * hw / n) * asp * min(0.68, max(0.14, p_wake * 0.64)) * lifeScale;
  float behind = -q.x - pw * 0.72;
  float wt = clamp(behind / max(wakeMax, 0.02), 0.0, 1.0);
  float wakeH = ph * 0.46 * pow(1.0 - wt, 1.35);
  float dWake = max(max(-behind, behind - wakeMax), abs(q.y) - wakeH);

  float vis = smoothstep(0.04, 0.16, lifeScale);
  float aParcel = vis * fillw(dParcel, 0.26);
  float aCore = vis * fillw(dCore, 0.18) * aParcel;
  float wakeAlpha = mix(1.0, pow(1.0 - wt, 1.2), smoothstep(0.15, 0.55, EDGE));
  float aWake = vis * fillw(dWake, 0.2) * wakeAlpha * smoothstep(0.01, 0.036, wakeH) * (1.0 - 0.68 * dimEnd);

  float bright = clamp((0.66 + 0.34 * clamp(p_glowAmt, 0.35, 1.6)) * (1.0 - 0.62 * dimEnd), 0.22, 1.0);
  float parcelTrim = smoothstep(-0.075, -0.015, dParcel);
  vec3 hull = mix(c0, c1, clamp(parcelTrim * 0.72 + (1.0 - bright) * 0.85, 0.0, 1.0));
  hull = mix(hull, c2, clamp(aCore * (0.76 + 0.24 * spawnFlash) + spawnFlash * 0.48, 0.0, 1.0));
  vec3 parcelCol = inked(hull, dParcel);
  vec3 wakeCol = mix(c2, c0, wt * 0.65);

  float dMin = min(dParcel, dWake);
  float haloA = vis * EDGE * (0.24 + 0.36 * clamp(p_glowAmt, 0.35, 1.5)) * (1.0 - 0.72 * dimEnd) * halo(max(dMin, 0.0), 0.13);
  float aOut = max(max(aParcel, aWake), haloA);
  vec3 col = mix(wakeCol, parcelCol, clamp(aParcel / max(aOut, 1e-4), 0.0, 1.0));
  float edgeMask = (1.0 - smoothstep(0.88, 0.98, max(abs(uv.x), abs(uv.y))));
  return vec4(col, on * edgeMask * aOut);
}`,
});

/** Synchronized emitter & sink port brackets at the start and end of the lane, pulsing each time a parcel spawns and sinks. */
export const lanePortGate = defineShape({
  name: 'lane-port-gate',
  about: 'Twin start-emitter and end-sink brackets pulsing in lockstep as parcels light up and drop into the floor.',
  params: { span: 0.82, halfH: 0.54, pulse: 0.5, glowAmt: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float hw = max(0.001, p_span);
  float hh = max(0.001, p_halfH);
  float on = smoothstep(0.04, 0.12, hw) * smoothstep(0.04, 0.12, hh);
  float bx = abs(uv.x) - hw;
  float barW = 0.04 + 0.02 * p_pulse;
  float dBar = max(abs(bx) - barW * 0.5, abs(uv.y) - hh);
  float dHooks = max(abs(abs(uv.y) - hh) - 0.036, max(bx - 0.02, -bx - 0.14));
  float dGate = min(dBar, dHooks);
  float isStart = step(uv.x, 0.0);
  float aGate = fillw(dGate, 0.22);
  float haloA = EDGE * (0.3 + 0.38 * p_pulse) * clamp(p_glowAmt, 0.35, 1.4) * halo(max(dGate, 0.0), 0.11);
  vec3 col = inked(mix(c1, mix(c0, c2, 0.45 + 0.48 * isStart * p_pulse), 0.55 + 0.45 * p_pulse), dGate);
  float edgeMask = (1.0 - smoothstep(0.88, 0.98, max(abs(uv.x), abs(uv.y))));
  return vec4(col, on * edgeMask * max(aGate, haloA));
}`,
});
