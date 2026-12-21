// Shapes for a doorway built from separate glowing vertical stripes: a tall arched door of bars that pulse in unison,
// and the bright threshold sill beneath it. Both draw separate bars with real gaps and hard geometry, so flat themes
// stay crisp and never leave a ghost when the doorway closes.
import { defineShape } from '../core/define.ts';

/**
 * A doorway of separate vertical bars. Each bar is a straight bar clipped by an arched top, with a dark gap between
 * bars. `open` grows the door from the threshold (height and width), `breath`/`pulse` widen and brighten every bar
 * together. `gaps` is the share of each stripe pitch kept dark between bars.
 */
export const stripeDoor = defineShape({
  name: 'stripe-door',
  about: 'A doorway of separate glowing vertical stripes pulsing together: c0 primary bars with c1 hot cores and c2 outer edges.',
  params: { halfW: 0.625, height: 2.25, stripes: 5, gaps: 0.4, arch: 0.55, open: 1, pulse: 1, breath: 0, bloom: 1, pad: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  float H = max(p_height, 0.05);
  // Authored quad size, so a flat theme shrinking the layer (its fade becomes a shrink) scales the whole door cleanly.
  vec2 sz = vec2(max(p_halfW, 0.05) + p_pad, 0.5 * H + p_pad);
  vec2 p = uv * sz;
  // Local doorway coordinates: y = 0 at the floor threshold, y = H at the top of the doorway.
  float x = p.x;
  float y = p.y + 0.5 * H;
  float openAmt = clamp(p_open, 0.0, 1.0);
  float shown = step(0.015, openAmt);
  float dw = max(p_halfW, 0.05) * (0.24 + 0.76 * openAmt);
  float hO = H * openAmt;
  float n = max(floor(p_stripes + 0.5), 1.0);
  float pitch = 2.0 * dw / n;
  float phase = clamp(p_breath, 0.0, 1.0);
  float depth = clamp(p_pulse, 0.0, 2.0);
  // Every bar widens and narrows together on the shared pulse; the gap between bars stays open.
  float sw = 0.5 * pitch * (1.0 - clamp(p_gaps, 0.05, 0.85)) * (1.0 - min(0.55, 0.40 * depth) * (1.0 - phase));
  // Distance across to the nearest bar centre (continuous triangle wave), plus how far outside the door edge we are.
  float xIn = clamp(x, -dw, dw);
  float c = (xIn + dw) / pitch - 0.5;
  float dxi = abs(c - floor(c + 0.5)) * pitch + max(abs(x) - dw, 0.0);
  // Arched top: depth of the round top follows p_arch, 0 for a square-topped doorway.
  float xn = clamp(x / dw, -1.0, 1.0);
  float rise = 1.0 - 0.03 * min(depth, 1.6) * (1.0 - phase);
  float top = hO * rise - clamp(p_arch, 0.0, 1.0) * dw * (1.0 - sqrt(max(1.0 - xn * xn, 0.0)));
  float dWorld = max(dxi - sw, max(-y, y - top));
  float duv = dWorld / max(sz.y, 1e-4);
  float swUv = max(sw / max(sz.y, 1e-4), 0.02);
  float body = fillw(duv, clamp(swUv, 0.03, 0.4));
  // Colour across each bar: c2 secondary on the outer edges, c0 primary through the body, c1 hot core in the centre.
  float t = clamp(1.0 - dxi / max(sw, 1e-4), 0.0, 1.0);
  float vFrac = clamp(y / max(top, 1e-4), 0.0, 1.0);
  float heat = clamp(0.22 + 0.78 * phase * min(depth, 1.0) - 0.08 * vFrac, 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.18, 0.58, t));
  col = mix(col, c1, smoothstep(0.64, 0.96, t) * heat);
  // Soft bloom around the bars in soft themes only; kept short so the gaps between bars stay visibly dark in neon.
  float glowR = (0.06 + 0.06 * min(depth, 1.2) * (0.25 + 0.75 * phase)) / max(sz.y, 1e-4);
  float glowA = EDGE * max(p_bloom, 0.0) * 0.62 * (0.35 + 0.65 * phase * min(depth, 1.0)) * halo(max(duv, 0.0), max(glowR, 0.02));
  float a = max(body, glowA) * shown;
  return vec4(col, a);
}`,
});

/**
 * The bright threshold sill at the foot of the doorway: a horizontal glowing bar that stretches and pulses with the
 * stripes above it and closes cleanly to nothing on stop.
 */
export const doorSill = defineShape({
  name: 'door-sill',
  about: 'A glowing threshold bar at the foot of a striped doorway: c1 hot centre, c0 primary body and c2 secondary ends.',
  params: { halfW: 0.625, thick: 0.045, open: 1, pulse: 1, breath: 0, bloom: 1, padX: 0.24, padY: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 sz = vec2(max(p_halfW, 0.05) + p_padX, max(p_thick, 0.01) + p_padY);
  vec2 p = uv * sz;
  float openAmt = clamp(p_open, 0.0, 1.0);
  float shown = step(0.015, openAmt);
  float phase = clamp(p_breath, 0.0, 1.0);
  float depth = clamp(p_pulse, 0.0, 2.0);
  float hw = max(p_halfW, 0.05) * (0.25 + 0.75 * openAmt);
  float th = max(p_thick, 0.01) * (0.5 + 0.5 * openAmt) * (0.5 + 0.62 * phase * min(depth, 1.0));
  // Rounded pill bar of half-length hw and radius th.
  vec2 q = abs(p) - vec2(max(hw - th, 0.0), 0.0);
  float dWorld = length(max(q, vec2(0.0))) - th;
  float duv = dWorld / max(sz.y, 1e-4);
  float body = fillw(duv, clamp(th / max(sz.y, 1e-4), 0.03, 0.4));
  float t = clamp(1.0 - abs(p.x) / max(hw, 1e-4), 0.0, 1.0);
  float heat = clamp(0.2 + 0.8 * phase * min(depth, 1.0), 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.14, 0.60, t));
  col = mix(col, c1, smoothstep(0.66, 0.96, t) * heat);
  float glowR = (0.08 + 0.06 * min(depth, 1.0) * (0.3 + 0.7 * phase)) / max(sz.y, 1e-4);
  float glowA = EDGE * max(p_bloom, 0.0) * 0.7 * (0.35 + 0.65 * phase * min(depth, 1.0)) * halo(max(duv, 0.0), max(glowR, 0.02));
  float a = max(body, glowA) * shown;
  return vec4(col, a);
}`,
});
