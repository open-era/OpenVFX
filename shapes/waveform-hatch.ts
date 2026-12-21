// Custom WGSL-portable shape for ui.waveform-diagonal-flicker: flickering diagonal strokes in a band around a
// signal waveform. The corridor around the trace stays clear, and each diagonal line toggles on and off on a
// stepped hash that repeats every loop period.
import { defineShape } from '../core/define.ts';

export const waveformHatch = defineShape({
  name: 'waveform-hatch',
  about:
    'Flickering diagonal hatch lines in a band around a signal waveform, clearing a corridor around its trace.',
  params: {
    /** Stroke width of a hatch line, in effect units. Also the parameter a flat theme thins as the layer fades. */
    width: 0.1,
    /** Spacing between neighbouring diagonal lines along their normal, in effect units. */
    spacing: 0.3,
    /** Angle of the diagonal lines in radians (0.785 is 45 degrees). */
    tilt: 0.785,
    /** Width of the waveform across the hatch, in effect units. */
    span: 4.2,
    /** Peak height of the waveform, in effect units. */
    amp: 1.05,
    /** Oscillations across the waveform span. */
    cycles: 2.6,
    /** Waveform phase in radians. */
    phase: 0,
    /** Clear corridor half-width around the waveform trace, in effect units. */
    gap: 0.3,
    /** Thickness of the hatch band outside the corridor, in effect units. */
    band: 1.05,
    /** Flicker changes per loop period. */
    steps: 8,
    /** 1 for the calm reduced-motion pattern, 0 for the flickering pattern. */
    calm: 0,
  },
  glsl: `
const float WAVE_TAU = 6.2831853;

float hatchWaveY(float x, float span, float amp, float cycles, float phase) {
  float halfSpan = max(span * 0.5, 0.001);
  float t = x / max(span, 0.001) + 0.5;
  float edge = min(t, 1.0 - t) / 0.09;
  float env = smoothstep(0.0, 1.0, clamp(edge, 0.0, 1.0));
  float inside = step(abs(x), halfSpan - 0.0001);
  float k = WAVE_TAU * cycles / max(span, 0.001);
  float w = 0.72 * sin(k * x + phase) + 0.28 * sin(2.13 * k * x - 2.0 * phase + 1.1);
  return amp * env * inside * w;
}

vec4 shape(vec2 uv) {
  float S = max(SIZE.x, 0.001);
  vec2 q = uv * S;
  float tilt = clamp(p_tilt, 0.2, 1.35);
  vec2 dir = vec2(cos(tilt), sin(tilt));
  vec2 nrm = vec2(-dir.y, dir.x);
  float wy = hatchWaveY(q.x, p_span, p_amp, p_cycles, p_phase);
  float dy = abs(q.y - wy);
  float inner = max(p_gap, 0.0);
  float outer = inner + max(p_band, 0.01);

  // Parallel diagonal lines: c / spacing is the line index along the normal.
  float c = dot(q, nrm);
  float sp = max(p_spacing, 0.05);
  float lc = c / sp;
  float idx = floor(lc);
  float off = (fract(lc) - 0.5) * sp;
  // Soft themes lose a little thickness to their soft edge, so keep the strokes a touch heavier there.
  float halfW = max(p_width, 0.0) / S * 0.5 * (1.0 + 0.4 * clamp(EDGE, 0.0, 1.0));
  float lineCov = stroke(abs(off) / S, halfW);

  // Band around the waveform: corridor cleared, x window with a little room past each end.
  float dBand = max(inner - dy, dy - outer);
  float dX = abs(q.x) - (max(p_span, 0.1) * 0.5 + 0.30);
  float maskCov = fill(max(dBand, dX) / S);

  // Per-line flicker: a stepped hash over the loop time, stable across the seam.
  float steps = max(1.0, floor(p_steps + 0.5));
  float slot = mod(floor(U * steps), steps);
  float ii = mod(idx, 53.0);
  float play = floor(PLAY * 37.0);
  float th = mix(0.20, 0.68, hash21(vec2(ii + 1.7, play + 0.5)));
  float h = hash21(vec2(ii + 7.3, slot * 3.1 + play * 0.73 + 0.31));
  float on = step(th, h);
  float calm = clamp(p_calm, 0.0, 1.0);
  float steady = step(0.30, hash21(vec2(ii * 1.13 + 2.9, play + 5.5)));
  on = mix(on, steady, calm);

  // Line colour stays fixed per line: primary, secondary and accent lines mixed together.
  float hc = hash21(vec2(ii * 1.31 + 4.1, play + 9.0));
  vec3 col = hc > 0.70 ? c2 : (hc > 0.44 ? c1 : c0);
  return vec4(col, lineCov * maskCov * on);
}`,
});
