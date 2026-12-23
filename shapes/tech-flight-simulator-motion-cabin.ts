// Custom WGSL-portable shapes for tech.flight-simulator-motion-cabin: a hydraulic pivot cradle base,
// a cutaway flight-simulator motion cabin with dome glass, sliding horizon and seat backs, an amber
// interior seat-back sheen, and a curved nose-pitch attitude gauge arc.
import { defineShape } from '../core/define.ts';

const GEO_HELPERS = `
float sdBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - max(b - vec2(r), vec2(0.01));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}
`;

/** Heavy bay pedestal base, rear pivot fulcrum and telescoping front hydraulic pitch strut locked to the nose. */
export const simCradleBase = defineShape({
  name: 'sim-cradle-base',
  about: 'A flight-simulator bay pedestal with a brass pivot fulcrum and extending hydraulic pitch strut.',
  params: { pitch: 0.2, drag: 1, load: 0.5, jackX: 0.52, jackY: 0.14 },
  thin: '',
  glsl: `${GEO_HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);

  // Heavy floor plinth plate resting along the bottom of the bay.
  float dPlinth = sdBox(q - vec2(0.0, -0.70), vec2(0.82 * ASPECT, 0.12), 0.045);

  // Rear pivot yoke pedestal rising to the exact cabin fulcrum pin.
  vec2 pivotPt = vec2(-0.32 * ASPECT, -0.04);
  float dYoke = sdSeg(q, vec2(-0.48 * ASPECT, -0.64), pivotPt) - 0.09;
  float dBrace = sdSeg(q, vec2(-0.14 * ASPECT, -0.64), pivotPt) - 0.068;

  // Telescoping front hydraulic jack physically locked to the cabin's lifting underside attachment point.
  vec2 jackBase = vec2(0.46 * ASPECT, -0.64);
  vec2 jackTop = vec2(p_jackX * ASPECT, p_jackY);
  vec2 jackMid = mix(jackBase, jackTop, 0.54);
  float dCyl = sdSeg(q, jackBase, jackMid) - 0.088;
  float dRod = sdSeg(q, jackMid, jackTop) - 0.046;

  float dFrame = min(min(dPlinth, min(dYoke, dBrace)), min(dCyl, dRod));
  float frameCov = fillw(dFrame, 0.34);

  // Pivot brass bearing collar & upper jack knuckle pin.
  float dPin = length(q - pivotPt) - 0.11;
  float pinCov = fillw(dPin, 0.25);
  float dKnuckle = length(q - jackTop) - 0.08;
  float knuckleCov = fillw(dKnuckle, 0.25);

  // Highlight stripe along the extending hydraulic rod & floor plinth trim.
  float rodMask = fillw(dRod, 0.22);
  float plinthTrim = stroke(dPlinth + 0.032, PIXEL > 0.0 ? PIXEL * 0.46 : 0.022) * fillw(dPlinth, 0.3);

  vec3 col = c1;
  col = mix(col, c0, clamp(rodMask * 0.88 + plinthTrim * 0.78 + fillw(dCyl, 0.3) * 0.26, 0.0, 1.0));
  col = mix(col, c2, clamp(pinCov * 0.94 + knuckleCov * 0.9 + rodMask * 0.28 * p_load, 0.0, 1.0));

  float dAll = min(dFrame, min(dPin, dKnuckle));
  float cov = max(frameCov, max(pinCov, knuckleCov));
  float a = max(cov, EDGE * 0.28 * halo(max(dAll, 0.0), 0.1));
  vec3 outCol = cov > 0.05 ? inked(col, dAll) : c0;
  return vec4(outCol, a);
}`,
});

/** Cutaway flight-simulator motion cabin with dome glass, sliding horizon line and pilot seat backs. */
export const simMotionCabin = defineShape({
  name: 'sim-motion-cabin',
  about: 'A flight-simulator motion cabin pod in side cutaway with projection dome glass, sliding horizon and seat backs.',
  params: { horizon: 0, horGlow: 1, sheen: 0, sheenPos: 0 },
  thin: '',
  glsl: `${GEO_HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);

  // Outer curved simulator cabin hull (rounded nose dome facing +x, flat deck keel below).
  float dHullRear = sdBox(q - vec2(-0.18, -0.02), vec2(0.76, 0.58), 0.22);
  float dHullDome = length((q - vec2(0.34, 0.02)) * vec2(0.86, 1.0)) - 0.56;
  float dHull = min(dHullRear, dHullDome);
  dHull = max(dHull, -q.y - 0.56);

  float hullCov = fillw(dHull, 0.34);

  // Recessed wrap-around projection dome window on the upper front side.
  float dWinBox = sdBox(q - vec2(0.18, 0.11), vec2(0.58, 0.36), 0.18);
  float dWin = max(dWinBox, dHull + 0.085);
  float winCov = fillw(dWin, 0.28);

  // Sliding horizon line inside the dome glass: drops clearly from high sky to lower glass as nose lifts!
  float horY = 0.24 - p_horizon * 0.38;
  float aboveHor = smoothstep(horY - 0.025, horY + 0.025, q.y);
  float horLineW = PIXEL > 0.0 ? PIXEL * 0.55 : 0.042;
  float horLine = stroke(q.y - horY, horLineW) * winCov;
  // Crisp aviation pitch-ladder bars above and below the horizon line.
  float ladderUp = stroke(abs(q.y - (horY + 0.14)), PIXEL > 0.0 ? PIXEL * 0.42 : 0.018) * step(abs(q.x - 0.28), 0.22) * winCov;
  float ladderDn = stroke(abs(q.y - (horY - 0.14)), PIXEL > 0.0 ? PIXEL * 0.42 : 0.018) * step(abs(q.x - 0.28), 0.16) * winCov;

  // Two distinct pilot / instructor seat backs silhouetted inside the cabin cutaway.
  float dSeat1 = sdBox(q - vec2(-0.14, -0.10), vec2(0.11, 0.24), 0.045);
  float dSeat2 = sdBox(q - vec2(0.14, -0.13), vec2(0.10, 0.20), 0.045);
  float dSeats = min(dSeat1, dSeat2);
  float seatsCov = fillw(dSeats, 0.26) * winCov;

  // Instrument glare-shield dash at the nose end of the cockpit.
  float dDash = sdBox(q - vec2(0.48, -0.18), vec2(0.17, 0.11), 0.04);
  float dashCov = fillw(dDash, 0.26) * winCov;

  // Hull seam trim & dome frame bezel.
  float trimW = PIXEL > 0.0 ? PIXEL * 0.48 : 0.028;
  float winRim = stroke(dWin, trimW) * hullCov;
  float hullStripe = stroke(q.y + 0.36, trimW * 0.9) * hullCov * step(-0.78, q.x) * step(q.x, 0.72);

  // Soft amber sheen gliding across the seat backs while the pitch holds.
  float seatSheen = (1.0 - smoothstep(0.0, 0.38, abs(q.x - p_sheenPos))) * seatsCov * clamp(p_sheen, 0.0, 1.5);

  // Soft atmospheric horizon glow band & vivid horizon line inside the dome glass.
  float horBand = (1.0 - smoothstep(0.0, 0.16, abs(q.y - horY))) * winCov * (0.45 + 0.25 * p_horGlow);

  // Dome interior sky (c0) above horizon, deeper terrain (c1) below, vivid accent horizon glow & bar (c2 = accent).
  vec3 domeCol = mix(c1, c0, 0.18 + aboveHor * 0.68);
  domeCol = mix(domeCol, c2, clamp(horBand + horLine * (0.85 + 0.15 * p_horGlow) + max(ladderUp, ladderDn) * 0.68, 0.0, 1.0));

  // Seat backs catch the warm accent sheen as it passes over them.
  vec3 seatCol = mix(c1, c2, clamp(0.56 + seatSheen * 0.44, 0.0, 1.0));
  vec3 interiorCol = mix(domeCol, seatCol, seatsCov);
  interiorCol = mix(interiorCol, c0, clamp(dashCov * 0.72, 0.0, 1.0));

  // Outer hull in c1 with c0 frame trim & bold c2 livery stripe along the fuselage belly.
  float bellyStripe = stroke(q.y + 0.35, PIXEL > 0.0 ? PIXEL * 0.65 : 0.044) * hullCov * step(-0.78, q.x) * step(q.x, 0.72);
  vec3 hullCol = mix(c1, c0, clamp(winRim * 0.92 + smoothstep(0.16, 0.58, q.y) * 0.24, 0.0, 1.0));
  hullCol = mix(hullCol, c2, clamp(max(hullStripe, bellyStripe) * 0.92, 0.0, 1.0));

  vec3 col = mix(hullCol, interiorCol, winCov);
  float a = max(hullCov, EDGE * 0.30 * halo(max(dHull, 0.0), 0.11));
  vec3 outCol = hullCov > 0.05 ? inked(col, dHull) : c0;
  return vec4(outCol, a);
}`,
});

/** Soft amber sheen band gliding across the cabin seat backs and dome rim while pitch holds. */
export const simAmberSweep = defineShape({
  name: 'sim-amber-sweep',
  about: 'A soft warm amber sheen sweeping diagonally across the simulator cabin seat backs and window.',
  params: { sweepX: 0, strength: 1, width: 0.36 },
  thin: '',
  glsl: `${GEO_HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);

  // Masked strictly to the cockpit window & seat-back interior area.
  float dMask = sdBox(q - vec2(0.14, 0.05), vec2(0.55, 0.34), 0.16);
  float maskCov = fillw(dMask, 0.3);

  // Diagonal warm sheen band gliding smoothly across the seat backs.
  float diag = (q.x - p_sweepX) * 0.88 - q.y * 0.32;
  float halfW = max(p_width * 0.5, PIXEL * 0.9);
  float dBand = abs(diag) - halfW;
  float bandCore = smoothstep(halfW * 1.15, 0.0, abs(diag));
  float flatCov = fillw(dBand, 0.28);

  float eff = clamp(p_strength, 0.0, 1.8);
  float aCore = EDGE < 0.2
    ? flatCov * maskCov * step(0.28, eff)
    : bandCore * maskCov * clamp(0.72 * eff, 0.0, 0.95);
  float softHalo = EDGE * 0.48 * clamp(eff, 0.0, 1.2) * bandCore * halo(max(dMask, 0.0), 0.12);

  vec3 col = mix(c1, c0, clamp(smoothstep(halfW * 0.38, 0.0, abs(diag)) * 0.36, 0.0, 1.0));
  return vec4(col, max(aCore, softHalo));
}`,
});

/** Bold curved attitude sweep arc & nose-pitch degree gauge floating ahead of the lifting cabin nose. */
export const simPitchGauge = defineShape({
  name: 'sim-pitch-gauge',
  about: 'A curved attitude pitch arc with degree ticks and live nose-angle pointer ahead of the simulator cabin.',
  params: { pitch: 0.25, maxPitch: 0.58, radius: 0.92 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  // Arc centred left of the quad so a bold curved bow sweeps smoothly right in front of the nose.
  vec2 c = vec2(-0.62, -0.28);
  vec2 d = q - c;
  float r = length(d);
  float ang = atan(d.y, d.x);

  float minA = -0.14;
  float maxA = max(p_maxPitch + 0.16, 0.44);
  float inSpan = step(minA, ang) * step(ang, maxA);

  float railW = PIXEL > 0.0 ? PIXEL * 0.55 : 0.036;
  float rail = stroke(r - p_radius, railW) * inSpan;

  // Filled live sweep band from level (0) up to current pitch angle.
  float activeSpan = step(-0.02, ang) * step(ang, max(p_pitch, 0.04));
  float sweepW = PIXEL > 0.0 ? PIXEL * 0.92 : 0.072;
  float sweep = stroke(r - p_radius, sweepW) * activeSpan;

  // Crisp degree tick marks along the outer edge of the attitude arc.
  float tickStep = 0.14;
  float tickDist = abs(fract(ang / tickStep + 0.5) - 0.5) * tickStep * r;
  float ticks = stroke(tickDist, PIXEL > 0.0 ? PIXEL * 0.48 : 0.02) * stroke(r - (p_radius + 0.07), 0.07) * inSpan;

  // Live nose-angle pointer disc sitting right on the arc at ang = p_pitch.
  vec2 tip = c + vec2(cos(p_pitch), sin(p_pitch)) * p_radius;
  float dDot = length(q - tip) - (PIXEL > 0.0 ? PIXEL * 1.15 : 0.095);
  float dotCov = fillw(dDot, 0.25);

  float cov = max(max(rail, sweep), max(ticks, dotCov));
  float softHalo = EDGE * 0.55 * halo(max(abs(r - p_radius) - sweepW, 0.0), 0.12) * activeSpan;

  vec3 col = mix(c0, c1, clamp(sweep * 0.88 + ticks * 0.4, 0.0, 1.0));
  col = mix(col, c2, clamp(dotCov * 0.95, 0.0, 1.0));
  float a = max(cov, softHalo);
  return vec4(col, a);
}`,
});
