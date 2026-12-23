// The clock wipe's screen shapes (transition.clock-wipe): the sweeping wedge cover, its leading clock hand, the
// clock-face dial ticks and the central pivot hub. One shape per part so each can be recoloured, resized or switched
// off independently. uv is -1..1 across the whole screen; (uv - ANCHOR) * vec2(ASPECT, 1.0) gives round, effect-centred
// coordinates in which the screen is 2 units high.
import { defineShape } from '../core/define.ts';

/**
 * Shared polar-sector geometry for `blades` equal sweeping clock wedges starting at `startRad` (radians clockwise
 * from 12 o'clock) turning in `dirSign` (+1 clockwise, -1 counter-clockwise).
 *
 * Returns vec4(bladeTurn, dRayLead, dRayStart, inside):
 *   x = bladeTurn in [0, 1) within this blade's angular sector
 *   y = exact Euclidean distance in uv units to the nearest moving leading half-ray
 *   z = exact Euclidean distance in uv units to the nearest fixed start half-ray
 *   w = 1.0 if this point lies inside the covered sector, 0.0 otherwise
 */
const SECTOR = `const float CLOCK_TAU = 6.28318530718;

vec4 clockSector(vec2 q, float startRad, float dirSign, float blades, float sweep, float phase) {
  float len = length(q);
  float nBlades = max(1.0, floor(blades + 0.5));
  float bladeSpan = CLOCK_TAU / nBlades;
  float rawAng = (atan(q.x, q.y + 1e-6) - startRad) * dirSign;
  float turn = fract(rawAng / CLOCK_TAU);
  float bladeTurn = fract(turn * nBlades);
  float theta = bladeTurn * bladeSpan;
  float sweepAng = sweep * bladeSpan;
  float aLead = mod(theta - sweepAng + 0.5 * bladeSpan, bladeSpan) - 0.5 * bladeSpan;
  float aStart = mod(theta + 0.5 * bladeSpan, bladeSpan) - 0.5 * bladeSpan;
  float dRayLead = cos(aLead) > 0.0 ? abs(sin(aLead)) * len : len;
  float dRayStart = cos(aStart) > 0.0 ? abs(sin(aStart)) * len : len;
  float inside = phase < 0.5 ? step(bladeTurn, sweep) : step(sweep, bladeTurn);
  return vec4(bladeTurn, dRayLead, dRayStart, inside);
}

float clockCoverAlpha(vec4 sec, float sweep, float phase, float softAmt, float px) {
  float moveMask = smoothstep(0.0, 0.05, sweep) * (1.0 - smoothstep(0.95, 1.0, sweep));
  float dEdge = min(sec.y, sec.z);
  float d = (sec.w > 0.5 ? -1.0 : 1.0) * dEdge;
  float cov = fillw(d, max(0.014, 0.14 * softAmt * moveMask));
  cov = mix(cov, step(d, 0.0), step(0.5, px));
  if (phase < 0.5) {
    if (sweep <= 0.0005) cov = 0.0;
    if (sweep >= 0.9995) cov = 1.0;
  } else {
    if (sweep <= 0.0005) cov = 1.0;
    if (sweep >= 0.9995) cov = 0.0;
  }
  return cov;
}
`;

/**
 * The sweeping wedge cover. Paint with color 'primary', color2 'secondary', color3 'accent'.
 *
 * Unrecoloured (`whole` 0) it is the theme's dark ink tinted toward c1 (`secondary`) by `tint`, with a subtle trailing
 * sweep sheen of c2 (`accent`) behind the hand. Recoloured (`whole` 1) it paints c0 (`primary`) shading to c1
 * (`secondary`) toward the screen edges and across the sweep, with a bright trailing wake of c2 (`accent`) behind the
 * moving hand. Soft themes shade smoothly; flat themes (low EDGE or pixel `px` set) step cleanly.
 */
export const clockCover = defineShape({
  name: 'clock-cover',
  about: 'The sweeping angular cover of a clock wipe: closes from start around the pivot (phase 0) and uncovers behind the hand (phase 1), with a trailing wake along the moving edge.',
  params: { sweep: 0, phase: 0, start: 0, dir: 1, blades: 1, soft: 0.6, tint: 0.28, wake: 0.28, whole: 0, px: 0 },
  glsl: `${SECTOR}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float len = length(q);
  float dirSign = p_dir < 0.0 ? -1.0 : 1.0;
  vec4 sec = clockSector(q, p_start, dirSign, p_blades, p_sweep, p_phase);
  float cov = clockCoverAlpha(sec, p_sweep, p_phase, p_soft, p_px);
  float moveMask = smoothstep(0.0, 0.05, p_sweep) * (1.0 - smoothstep(0.95, 1.0, p_sweep));
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  float wakeSpan = max(p_wake, 0.01);
  float behind = p_phase < 0.5
    ? clamp((p_sweep - sec.x) / wakeSpan, 0.0, 1.0)
    : clamp((sec.x - p_sweep) / wakeSpan, 0.0, 1.0);
  float wakeSoft = pow(1.0 - behind, 1.5) * 0.78 * moveMask * step(0.01, p_wake);
  float wakeCel = step(behind, 0.62) * 0.68 * step(0.04, moveMask) * step(0.01, p_wake);
  float wakeAmt = mix(wakeSoft, wakeCel, cel);
  float radial = mix(smoothstep(0.32, 1.35, len), step(0.86, len), cel);
  float angGrad = mix(sec.x, step(0.5, sec.x), cel);
  vec3 colour = mix(INK, c1, p_tint * (0.56 + 0.44 * radial));
  vec3 ownWake = mix(c0, c2, 0.35);
  colour = mix(colour, ownWake, wakeAmt * p_tint * 0.92);
  if (p_whole > 0.5) {
    float shade = mix(radial, clamp(0.62 * radial + 0.38 * angGrad, 0.0, 1.0), moveMask);
    float secMix = 0.86 * shade;
    colour = mix(mix(c0, c1, secMix), c2, clamp(wakeAmt * 1.12, 0.0, 1.0));
  }
  return vec4(colour, cov);
}`,
});

/**
 * The bright leading clock hand line sweeping along the moving edge of the cover. Paint with color 'primary',
 * color2 'accent', color3 'core': drawn in c0, or in c1 when `hi` is 1 (whole effect recoloured), with a hot c2 spine.
 */
export const clockHand = defineShape({
  name: 'clock-hand',
  about: 'The sweeping bright clock hand line along the moving edge of a clock wipe, retracting cleanly at the start, hold and end.',
  params: { sweep: 0, phase: 0, start: 0, dir: 1, blades: 1, width: 0.022, units: 4.32, hi: 0, px: 0 },
  glsl: `${SECTOR}
vec4 shape(vec2 uv) {
  float vis = smoothstep(0.0, 0.018, p_sweep) * (1.0 - smoothstep(0.982, 1.0, p_sweep));
  if (vis <= 0.001) return vec4(c0, 0.0);
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float len = length(q);
  float dirSign = p_dir < 0.0 ? -1.0 : 1.0;
  vec4 sec = clockSector(q, p_start, dirSign, p_blades, p_sweep, p_phase);
  float sc = UNIT > 0.0 ? UNIT * p_units : 1.0;
  float baseW = p_width * sc * (1.16 - 0.24 * clamp(len * 0.65, 0.0, 1.0));
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  float wf = baseW * vis;
  float minPxW = hard > 0.5 ? max(wf, PIXEL * 0.88 * step(0.12, vis)) : wf;
  float dRay = sec.y;
  float lineSoft = stroke(dRay, baseW) * vis;
  float glowSoft = EDGE * 0.48 * halo(max(dRay - baseW * 0.45, 0.0), baseW * 1.9 + 0.01) * vis;
  float lineCel = mix(stroke(dRay, wf), step(dRay, minPxW), hard) * step(0.0005, minPxW);
  float alpha = mix(max(lineSoft, glowSoft), lineCel, cel);
  vec3 edgeCol = p_hi > 0.5 ? c1 : c0;
  float spineSoft = smoothstep(baseW * 0.5, 0.0, dRay);
  float spineCel = step(dRay, minPxW * 0.36) * step(PIXEL * 2.1, minPxW);
  vec3 colour = mix(edgeCol, c2, mix(spineSoft, spineCel, cel) * 0.65);
  return vec4(colour, alpha);
}`,
});

/**
 * The clock-face dial ticks and hairline circle appearing on the covered face as the hand sweeps past them.
 * Paint with color 'primary', color2 'secondary', color3 'accent'. Set `ticks` to 0 to draw nothing.
 */
export const clockDial = defineShape({
  name: 'clock-dial',
  about: 'Radial hour tick marks and outer dial ring revealed on the covered face of a clock wipe, flashing as the hand passes each mark.',
  params: { sweep: 0, phase: 0, start: 0, dir: 1, blades: 1, ticks: 12, units: 4.32, wake: 0.28, soft: 0.6, hi: 0, px: 0 },
  glsl: `${SECTOR}
vec4 shape(vec2 uv) {
  float nTicks = floor(p_ticks + 0.5);
  if (nTicks < 0.5) return vec4(c0, 0.0);
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float len = length(q);
  float dirSign = p_dir < 0.0 ? -1.0 : 1.0;
  vec4 sec = clockSector(q, p_start, dirSign, p_blades, p_sweep, p_phase);
  float cov = clockCoverAlpha(sec, p_sweep, p_phase, p_soft * 0.45, p_px);
  if (cov <= 0.001) return vec4(c0, 0.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  float sc = UNIT > 0.0 ? clamp(UNIT * p_units, 0.45, 1.6) : 1.0;
  float dialR = 0.64 * clamp(0.72 + 0.28 * sc, 0.5, 1.12);
  float rawAng = (atan(q.x, q.y + 1e-6) - p_start) * dirSign;
  float stepAng = CLOCK_TAU / nTicks;
  float idx = floor(rawAng / stepAng + 0.5);
  float dAng = rawAng - idx * stepAng;
  float dTan = cos(dAng) > 0.0 ? abs(sin(dAng)) * len : len;
  float majStep = max(1.0, floor(nTicks * 0.25 + 0.5));
  float majRem = abs(mod(idx + 0.5 * majStep, majStep) - 0.5 * majStep);
  float isMaj = (nTicks >= 4.0 && majRem < 0.15) ? 1.0 : 0.0;
  float noonRem = abs(mod(idx + 0.5 * nTicks, nTicks) - 0.5 * nTicks);
  float isNoon = noonRem < 0.15 ? 1.0 : 0.0;
  float wTick = (isNoon > 0.5 ? 0.025 : isMaj > 0.5 ? 0.020 : 0.011) * sc;
  wTick = max(wTick, hard > 0.5 ? PIXEL * 0.88 : 0.0);
  float rMid = dialR - (isNoon > 0.5 ? 0.042 : isMaj > 0.5 ? 0.032 : 0.018) * sc;
  float rHalf = (isNoon > 0.5 ? 0.088 : isMaj > 0.5 ? 0.074 : 0.044) * sc;
  float dRad = abs(len - rMid) - rHalf;
  float dTick = max(dTan - wTick, dRad);
  float wRing = max(0.0115 * sc, hard > 0.5 ? PIXEL * 0.92 : 0.0);
  float dRing = abs(len - (dialR + 0.046 * sc)) - wRing;
  float dDial = min(dTick, dRing);
  float softA = max(fillw(dDial, 0.035), EDGE * 0.35 * halo(max(dDial, 0.0), 0.028));
  float hardA = mix(fillw(dDial, 0.026), step(dDial, 0.0), hard);
  float alpha = mix(softA * 0.9, hardA, cel) * cov;
  float moveMask = smoothstep(0.0, 0.04, p_sweep) * (1.0 - smoothstep(0.96, 1.0, p_sweep));
  float wakeSpan = max(p_wake, 0.01);
  float behind = p_phase < 0.5
    ? clamp((p_sweep - sec.x) / wakeSpan, 0.0, 1.0)
    : clamp((sec.x - p_sweep) / wakeSpan, 0.0, 1.0);
  float flash = (1.0 - behind) * moveMask;
  vec3 majCol = p_hi > 0.5 ? c2 : c0;
  vec3 minCol = p_hi > 0.5 ? mix(c0, c2, 0.52) : c1;
  vec3 baseCol = dTick <= dRing ? (isMaj > 0.5 || isNoon > 0.5 ? majCol : minCol) : minCol;
  vec3 colour = mix(baseCol, c2, clamp(flash * 1.2, 0.0, 1.0));
  return vec4(colour, alpha);
}`,
});

/**
 * The central pivot pin & bezel medallion where the clock hand turns. Shrinks to 0 at start and end so flat themes
 * never ghost. Paint with color 'primary', color2 'accent', color3 'core'.
 */
export const clockHub = defineShape({
  name: 'clock-hub',
  about: 'The central pivot pin and bezel ring at the clock wipe\'s anchor.',
  params: { size: 0.06, units: 4.32, hi: 0, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sc = UNIT > 0.0 ? UNIT * p_units : 1.0;
  float r = p_size * sc;
  if (r <= 0.001) return vec4(c0, 0.0);
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float len = length(q);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  float rDraw = hard > 0.5 ? max(r, PIXEL * 2.2) : r;
  float dOuter = len - rDraw;
  float dRing = abs(len - rDraw * 0.72) - rDraw * 0.16;
  float dPin = len - (hard > 0.5 ? max(rDraw * 0.42, PIXEL * 0.95) : rDraw * 0.36);
  float outerA = mix(fillw(dOuter, 0.05), step(dOuter, 0.0), hard);
  float glowA = (1.0 - cel) * EDGE * 0.5 * halo(max(dOuter, 0.0), rDraw * 1.4);
  float alpha = max(outerA, glowA);
  vec3 bodyCol = p_hi > 0.5 ? c1 : c0;
  float ringMask = mix(fillw(dRing, 0.04), 1.0, hard);
  float pinMask = mix(fillw(dPin, 0.04), step(dPin, 0.0), hard);
  vec3 colour = mix(bodyCol * 0.6, bodyCol, ringMask);
  colour = mix(colour, c2, pinMask);
  float inkD = dOuter * max(1.0, 0.16 / max(rDraw, 0.01));
  colour = mix(inked(colour, inkD), colour, hard);
  return vec4(colour, alpha);
}`,
});
