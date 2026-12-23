// Shapes for ui.scrolling-dive-meter: the rounded gauge housing, the scrolling graded tick scale and the fixed
// readout pointer with its side arrowheads.
import { defineShape } from '../core/define.ts';

/**
 * Rounded vertical gauge housing: a solid frame in c0 around an inset glass window that deepens toward the readout
 * line with c2 and breathes slowly. `cycles` 0 holds the breath still.
 */
export const diveMeterTrack = defineShape({
  name: 'dive-meter-track',
  about: 'A rounded vertical meter housing with a luminous inner band.',
  params: { quadW: 0.9, quadH: 1.94, halfW: 0.68, halfH: 1.72, radius: 0.32, border: 0.09, band: 0.41, cycles: 2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 P = vec2(uv.x * p_quadW, uv.y * p_quadH);
  vec2 q0 = abs(P) - vec2(p_halfW, p_halfH) + p_radius;
  float dOuter = length(max(q0, 0.0)) + min(max(q0.x, q0.y), 0.0) - p_radius;
  float rIn = max(p_radius - p_border * 0.75, 0.02);
  vec2 inner = vec2(max(p_halfW - p_border, 0.03), max(p_halfH - p_border, 0.03));
  vec2 q1 = abs(P) - inner + rIn;
  float dInner = length(max(q1, 0.0)) + min(max(q1.x, q1.y), 0.0) - rIn;
  float dUv = dOuter / max(p_quadH, 0.001);
  float dInUv = dInner / max(p_quadH, 0.001);
  float frameCov = fillw(dUv, 0.45);
  float winCov = fillw(dInUv, 0.45);
  float breathe = 1.0;
  if (p_cycles > 0.5) breathe = 0.86 + 0.14 * sin(U * p_cycles * 6.2831853 - 1.5707963);
  float sheen = clamp(abs(P.y) / max(p_halfH, 0.01), 0.0, 1.0);
  vec3 bodyCol = c2;
  float rb = min(max(p_band, 0.01), p_border * 0.9);
  vec2 bq = abs(P) - vec2(max(inner.x - p_border * 0.25 - rb, 0.01), max(p_band - rb, 0.005));
  float dBand = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0) - rb;
  float dBandUv = dBand / max(p_quadH, 0.001);
  float bandCov = fillw(dBandUv, 0.35) * winCov;
  float soft = smoothstep(0.2, 0.5, EDGE);
  float bandHalo = soft * (0.26 + 0.10 * breathe) * halo(max(dBandUv, 0.0), 0.11) * winCov;
  vec3 winCol = mix(bodyCol, c1, clamp(bandCov + bandHalo, 0.0, 1.0));
  vec3 frameCol = mix(c0, c1, 0.16 * sheen);
  vec3 col = mix(frameCol, winCol, winCov);
  col = inked(col, dUv);
  float haloA = soft * 0.38 * halo(max(dUv, 0.0), 0.10);
  float a = max(frameCov, haloA);
  if (a <= 0.002) return vec4(0.0);
  vec3 outCol = frameCov > 0.001 ? col : mix(c0, c2, 0.4);
  return vec4(outCol, a);
}`,
});

/**
 * Scrolling vertical ruler ticks in uv space: every fourth row is a long major tick and every second is a medium
 * one. Ticks flare toward c2 as they cross the readout line at uv.y = 0, and shrink smoothly as they enter and
 * leave the ends of the scale.
 */
export const diveMeterTicks = defineShape({
  name: 'dive-meter-ticks',
  about: 'Scrolling graduated tick marks that flare near the readout line.',
  params: {
    quadW: 0.86, quadH: 1.62, pitch: 0.324, advance: 12, phase: 0,
    lenMinor: 0.17, lenMid: 0.29, lenMajor: 0.42,
    thickMinor: 0.025, thickMajor: 0.04,
    hotW: 0.41, glow: 0.8, edge: 0.26,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 P = vec2(uv.x * p_quadW, uv.y * p_quadH);
  float H = max(p_quadH, 0.001);
  float q = P.y / max(p_pitch, 0.02) - U * p_advance + p_phase;
  float idx = floor(q + 0.5);
  float localY = (q - idx) * p_pitch;
  float tickY = P.y - localY;
  float rem = mod(abs(idx), 4.0);
  float isMajor = step(rem, 0.5);
  float isMid = step(abs(rem - 2.0), 0.5) * (1.0 - isMajor);
  float len = mix(p_lenMinor, p_lenMid, isMid);
  len = mix(len, p_lenMajor, isMajor);
  float wHot = p_hotW * (tickY < 0.0 ? 1.25 : 0.85);
  float hot = exp(-pow(abs(tickY / max(wHot, 0.02)), 2.0)) * p_glow;
  float hotC = min(hot, 1.4);
  float edge = 1.0 - smoothstep(max(H - p_edge, 0.05 * H), H, abs(P.y));
  len *= (1.0 + 0.07 * hotC) * edge;
  float halfT = mix(p_thickMinor, p_thickMajor, max(isMid, isMajor));
  halfT *= (1.0 + 0.36 * hotC) * edge;
  halfT = max(halfT, PIXEL * H * 0.55);
  if (len <= 0.005 * H || halfT <= 0.0008 * H) return vec4(0.0);
  float d = max(abs(P.x) - len, abs(localY) - halfT) / H;
  float cov = fillw(d, 0.06);
  float soft = smoothstep(0.2, 0.5, EDGE);
  float hr = min(max(0.03, halfT / H * 2.6), 0.09);
  float haloA = soft * (0.08 + 0.56 * hotC) * halo(max(d, 0.0), hr);
  vec3 base = c0;
  float coreMix = clamp(hotC * (0.52 + 0.34 * isMajor) + 0.10 * (1.0 - max(isMid, isMajor)), 0.0, 0.95);
  vec3 col = mix(base, c2, coreMix);
  float a = max(cov, haloA);
  if (a <= 0.002) return vec4(0.0);
  vec3 outCol = cov > 0.001 ? col : mix(base, c2, 0.35 * hotC);
  return vec4(outCol, a);
}`,
});

/**
 * Fixed readout pointer: a horizontal bar tapering toward its ends with two inward arrowheads flanking the frame.
 * Its centre runs hot in c2 and its brightness pulses each time a major tick crosses the line.
 */
export const diveMeterPointer = defineShape({
  name: 'dive-meter-pointer',
  about: 'A readout bar with side arrowheads that pulses as major ticks cross.',
  params: { barHalf: 0.529, barT: 0.1, headTip: 0.683, headBase: 0.875, headH: 0.294, advance: 12, phase: 0, pulseAmt: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ax = abs(uv.x);
  float ay = uv.y;
  float ph = fract((U * p_advance - p_phase) * 0.25);
  float pulse = exp(-pow(min(ph, 1.0 - ph) / 0.13, 2.0)) * p_pulseAmt;
  float t = p_barT * (1.0 - 0.42 * smoothstep(0.25, 0.55, ax)) * (1.0 + 0.26 * pulse);
  float dBar = max(ax - p_barHalf, abs(ay) - t);
  float between = (ax - p_headTip) / max(p_headBase - p_headTip, 0.001);
  float hh = p_headH * clamp(between, 0.0, 1.0);
  float dHead = max(max(p_headTip - ax, ax - p_headBase), abs(ay) - hh);
  float d = min(dBar, dHead);
  float cov = fillw(d, 0.12);
  float soft = smoothstep(0.2, 0.5, EDGE);
  float haloA = soft * (0.12 + 0.34 * pulse) * halo(max(d, 0.0), 0.12);
  vec3 barCol = mix(c0, c2, clamp(1.0 - ax / 0.34, 0.0, 1.0) * (0.55 + 0.4 * pulse));
  vec3 headCol = mix(c0, c2, 0.28 * pulse);
  float isBar = step(dBar, dHead);
  vec3 col = mix(headCol, barCol, isBar);
  float a = max(cov, haloA);
  if (a <= 0.002) return vec4(0.0);
  vec3 outCol = cov > 0.001 ? col : mix(c2, c0, 0.45);
  return vec4(outCol, a);
}`,
});
