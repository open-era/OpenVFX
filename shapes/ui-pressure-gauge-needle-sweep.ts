// Shapes for ui.pressure-gauge-needle-sweep: round brass gauge housing & wiped face,
// O(1) polar chalk-ringed dial ticks revealed clockwise, and pivoting pressure needle.
import { defineShape } from '../core/define.ts';

const SDF_HELPERS = `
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
`;

/**
 * Round machined brass gauge housing with beveled rim, four cardinal rivets,
 * recessed dial face, inner pressure band, and clockwise wipe-clean sheen.
 * c0: recessed dial face (secondary), c1: machined brass bezel & rivets (primary),
 * c2: safe pressure arc & wipe-clean edge highlight (accent).
 */
export const gaugeBrassFace = defineShape({
  name: 'gauge-brass-face',
  about: 'A round machined brass gauge face with beveled bezel, cardinal rivets, pressure arc and clockwise wipe-clean sheen.',
  thin: '',
  params: {
    wipe: 0,
    span: 1.0,
    inkFade: 0.35,
  },
  glsl: `${SDF_HELPERS}
vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.004);
  float r = length(uv);
  float outerR = 0.84;
  float bezelInR = 0.72;
  float dOuter = r - outerR;
  float flatMode = step(EDGE, 0.2);

  float a = fillw(dOuter, 0.28);

  // Clockwise angle from 12 o'clock (0..1 around the full circle).
  float cw = mod(1.5707963 - atan(uv.y, uv.x), 6.2831853) / 6.2831853;
  float sweepHead = clamp(p_wipe * p_span, 0.0, 1.0);
  float wiped = step(cw, sweepHead);
  float wipeGlow = (1.0 - smoothstep(0.0, 0.09, abs(cw - sweepHead))) * step(0.01, p_wipe) * step(p_wipe, 0.99);

  // Recessed dial face in c0 (secondary): dusty dim before wipe, crisp clean face after wipe.
  float radialGrad = clamp(1.0 - 0.28 * (r / bezelInR), 0.65, 1.0);
  float dustDim = mix(0.46, 0.62, 1.0 - p_inkFade * 0.45);
  float cleanTone = mix(0.76, 0.56, p_inkFade * 0.52);
  vec3 faceRgb = c0 * radialGrad * mix(dustDim, cleanTone, wiped);

  // Inner concentric pressure-band ring cleanly inside the chalk ticks in c2 (accent).
  float bandR = 0.45;
  float dBand = abs(r - bandR) - max(0.036, px * 1.1);
  float inBandArc = step(0.08, cw) * step(cw, 0.76 * p_span + 0.08);
  float bandCov = fillw(dBand, 0.14) * inBandArc * (0.45 + 0.55 * wiped);
  faceRgb = mix(faceRgb, c2 * 0.88, bandCov * 0.82);

  // Subtle wipe-clean edge sheen sweeping across the dial face.
  faceRgb = mix(faceRgb, mix(c2, c1, 0.45), wipeGlow * 0.55 * fillw(r - bezelInR, 0.14));

  // Concentric inner hairline trim groove inside the bezel.
  float innerTrim = fillw(abs(r - (bezelInR - 0.035)) - max(0.012, px * 0.65), 0.12);
  faceRgb = mix(faceRgb, c1 * 0.9, innerTrim * 0.75);

  // Machined outer brass bezel ring in c1 (primary) with directional top-left sheen.
  float inBezel = fillw(bezelInR - r, 0.16) * a;
  float bezelLit = clamp(0.68 + 0.32 * dot(normalize(uv + vec2(1e-4)), vec2(-0.55, 0.83)), 0.52, 1.0);
  vec3 bezelCol = c1 * bezelLit;
  // Machined outer lip highlight ring.
  float lipLine = fillw(abs(r - (outerR - 0.025)) - max(0.013, px * 0.7), 0.12);
  bezelCol = mix(bezelCol, c2 * 0.95, lipLine * 0.45);

  // Four cardinal brass rivets seated around the bezel.
  vec2 absUv = abs(uv);
  vec2 rivetPt = absUv.x > absUv.y ? vec2(0.78, 0.0) : vec2(0.0, 0.78);
  float dRivet = length(absUv - rivetPt) - max(0.030, px * 1.15);
  float rivetCov = fillw(dRivet, 0.12);
  bezelCol = mix(bezelCol, c0 * 0.45, rivetCov * 0.75);
  bezelCol = mix(bezelCol, c2, fillw(dRivet + 0.012, 0.1) * 0.65);

  vec3 rgb = mix(faceRgb, bezelCol, inBezel);
  return vec4(inked(rgb, dOuter), a);
}`,
});

/**
 * Ring of fine chalk ticks painted evenly around the round brass dial face.
 * Computed in O(1) polar sector math (no loop limit), revealing one by one clockwise.
 * c0: chalk tick marks (core), c1: fresh-sweep flare & major ticks (accent), c2: engraved tick seat (primary).
 */
export const gaugeDialTicks = defineShape({
  name: 'gauge-dial-ticks',
  about: 'A ring of evenly spaced chalk dial ticks revealed one by one in a steady clockwise sweep.',
  thin: '',
  params: {
    ticks: 16,
    tickLen: 0.16,
    sweep: 1.0,
    span: 1.0,
    inkFade: 0.35,
  },
  glsl: `${SDF_HELPERS}
vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.004);
  float flatMode = step(EDGE, 0.2);
  float n = clamp(floor(p_ticks + 0.5), 8.0, 24.0);
  float stepAng = 6.2831853 / n;

  // Clockwise angle from 12 o'clock (0..TAU).
  float cwAng = mod(1.5707963 - atan(uv.y, uv.x), 6.2831853);
  float idx = floor(cwAng / stepAng);
  float tickFrac = (idx + 0.5) / n;

  // Center angle of this tick in standard math coordinates.
  float centerAng = 1.5707963 - (idx + 0.5) * stepAng;
  vec2 dir = vec2(cos(centerAng), sin(centerAng));
  vec2 tanDir = vec2(-dir.y, dir.x);

  // Radial & tangential coordinates relative to this tick line.
  float rad = dot(uv, dir);
  float tang = dot(uv, tanDir);

  // Every 4th tick is a slightly longer & bolder major calibration mark.
  float isMajor = 1.0 - step(0.5, mod(idx, 4.0));
  float outerEdge = 0.69;
  float len = clamp(p_tickLen, 0.07, 0.30) * mix(0.76, 1.18, isMajor);
  float innerEdge = outerEdge - len;
  float halfW = max(mix(0.017, 0.027, isMajor) * (flatMode > 0.5 ? 1.18 : 1.0), px * 1.0);

  float midR = 0.5 * (outerEdge + innerEdge);
  float halfL = 0.5 * (outerEdge - innerEdge);
  float dTick = sdBox(vec2(rad - midR, tang), vec2(halfL, halfW)) - 0.004;

  // One-by-one clockwise reveal as sweep crosses each tick's step.
  float head = clamp(p_sweep * p_span, 0.0, 1.001);
  float beyond = head - tickFrac;
  float inSpan = step(tickFrac, p_span + 0.002);
  float pop = clamp(beyond / max(0.035, 0.5 / n), 0.0, 1.0) * inSpan;

  // Freshly-revealed tick flashes in c1 (accent), then settles into worn chalk controlled by p_inkFade.
  float fresh = (1.0 - smoothstep(0.0, 0.14, max(beyond, 0.0))) * step(0.0, beyond) * step(p_sweep, 0.99);
  float ageAfter = clamp(beyond * 1.4, 0.0, 1.0);
  float wear = mix(1.0, mix(1.0, 0.42, p_inkFade), ageAfter);

  // In flat themes turn inkFade into sleeker worn tick width instead of semi-transparent alpha.
  float dWorn = flatMode > 0.5 ? (dTick + p_inkFade * 0.007 * ageAfter) : dTick;

  float aFill = fillw(dWorn, 0.14) * (flatMode > 0.5 ? step(0.35, pop) : pop * wear);
  float aGlow = flatMode > 0.5 ? 0.0 : EDGE * 0.34 * halo(max(dTick, 0.0), 0.042) * pop * (0.45 + 0.55 * fresh);
  float a = clamp(max(aFill, aGlow), 0.0, 1.0);

  // Keep painted chalk ticks bright and crisp in flat themes (no heavy full-width ink swallowing thin chalk lines).
  vec3 chalkCol = mix(c0, c2, clamp(p_inkFade * 0.48 * ageAfter, 0.0, 0.55));
  chalkCol = mix(chalkCol, c1, clamp(fresh * 0.78 + isMajor * 0.34, 0.0, 0.92));
  vec3 rgb = mix(c1, chalkCol, aFill);
  return vec4(rgb, a);
}`,
});

/**
 * Pivoting pressure-gauge pointer needle with tapered tip, counterweight tail, and machined hub.
 * Points upward (+y) at angle 0; rotate via ShapeSpec.rot (negative = clockwise).
 * c0: tapered pointer blade (accent), c1: counterweight & center collar (primary), c2: center pivot rivet (core).
 */
export const gaugeNeedleShape = defineShape({
  name: 'gauge-needle',
  about: 'A tapered mechanical pressure-gauge pointer needle with counterweight tail and center hub rivet.',
  thin: '',
  params: {
    width: 1.0,
    glowHit: 0,
  },
  glsl: `${SDF_HELPERS}
vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.004);
  float flatMode = step(EDGE, 0.2);
  float wScale = clamp(p_width, 0.55, 1.7);

  // Tapered needle blade from center hub (y=0) up to tip near chalk ticks (y=0.62).
  float tTip = clamp(uv.y / 0.62, 0.0, 1.0);
  float bladeR = max(mix(0.042, 0.011, tTip) * wScale, px * 0.95);
  float dBlade = sdSeg(uv, vec2(0.0, 0.0), vec2(0.0, 0.62)) - bladeR;

  // Short counterweight tail extending below the hub (y=-0.20).
  float dTail = sdSeg(uv, vec2(0.0, 0.0), vec2(0.0, -0.20)) - max(0.032 * wScale, px * 0.95);
  float dTailEnd = length(uv - vec2(0.0, -0.20)) - max(0.052 * wScale, px * 1.2);

  // Center brass pivot hub & specular rivet.
  float hubR = max(0.105 * (0.78 + 0.22 * wScale), px * 2.2);
  float dHub = length(uv) - hubR;
  float dRivet = length(uv) - hubR * 0.46;

  float dAll = min(min(dBlade, min(dTail, dTailEnd)), dHub);
  float aFill = fillw(dAll, 0.20);
  float aGlow = flatMode > 0.5 ? 0.0 : EDGE * 0.35 * halo(max(dAll, 0.0), 0.08);
  float a = max(aFill, aGlow);

  // Shade pointer blade in vivid c0 (accent) with subtle ridge highlight, counterweight & hub in c1 (primary), center rivet in c2 (core).
  float ridge = smoothstep(bladeR, -bladeR * 0.2, uv.x);
  vec3 bladeCol = mix(c0 * 0.78, mix(c0, c2, 0.28 + 0.32 * p_glowHit), ridge);
  vec3 rgb = bladeCol;

  float inTail = fillw(min(dTail, dTailEnd), 0.14);
  rgb = mix(rgb, c1 * 0.92, inTail * step(uv.y, 0.0));

  float inHub = fillw(dHub, 0.14);
  float hubLit = clamp(0.72 + 0.28 * dot(normalize(uv + vec2(1e-4)), vec2(-0.5, 0.86)), 0.55, 1.0);
  rgb = mix(rgb, c1 * hubLit, inHub);

  float inRivet = fillw(dRivet, 0.12);
  rgb = mix(rgb, c2, inRivet);

  // Scale ink distance on the narrow tapered blade so toon outlines frame vivid c0 instead of swallowing it.
  float inkD = dAll * max(1.0, 0.09 / max(bladeR, 0.015));
  rgb = mix(c0, inked(rgb, inkD), aFill);
  return vec4(rgb, a);
}`,
});
