import { defineShape } from '../core/define.ts';

/** A cast shadow lying on the floor: a rounded band stretching from a base point, with a soft penumbra and an optional round knob at its foot. */
export const latchShadow = defineShape({
  name: 'latch-shadow',
  about: 'A stretched cast floor shadow band with a rounded far end, a soft penumbra and an optional round knob at the foot.',
  params: { reach: 0.94, width: 0.86, knob: 0, knobAt: 0.12, soft: 1.05, grain: 9, taper: 0.72 },
  glsl: `vec4 shape(vec2 uv) {
  // uv.x runs along the half-length axis, uv.y across the half-breadth axis. Work in half-length units (A across).
  float A = 1.0 / max(ASPECT, 0.001);
  float y = uv.y * A;
  float reach = clamp(p_reach, 0.05, 0.98);
  // Keep a margin inside the quad for the rounded ends and the soft penumbra.
  float m = clamp(0.13 * A, 0.05, 0.72);
  float usable = 1.0 - m;
  float x0 = -usable;
  float x1 = x0 + 2.0 * usable * reach;
  float s = clamp((uv.x - x0) / max(x1 - x0, 0.001), 0.0, 1.0);
  float halfW = p_width * A * mix(1.0, p_taper, s);
  float dx = max(x0 - uv.x, uv.x - x1);
  float dy = abs(y) - halfW;
  float r = 0.16 * A;
  float d = length(vec2(max(dx + r, 0.0), max(dy + r, 0.0))) - r;
  float R = min(p_knob * A, min(0.5 * (x1 - x0), 0.8 * usable));
  float kx = clamp(x0 + p_knobAt * (x1 - x0), x0 + R, x1 - R);
  float dK = length(vec2(uv.x - kx, y)) - R;
  if (p_knob > 0.001) d = min(d, dK);
  float penR = min(0.11 * A, 0.85 * m);
  float pen = EDGE * 0.32 * p_soft * halo(max(d, 0.0), penR);
  float cov = max(fillw(d, p_soft), pen);
  if (cov <= 0.002) return vec4(0.0);
  float g = vnoise(vec2(uv.x * p_grain + PLAY * 17.0, y * p_grain * 2.4 + PLAY * 5.0));
  float shade = 0.94 + 0.08 * g;
  vec3 body = mix(c0, c1, clamp(0.12 + 0.7 * s + 0.06 * (g - 0.5), 0.0, 1.0));
  vec3 rgb = inked(body * shade, d);
  // A thin lighter rim along the shadow's far outline, as if catching the edge of the light.
  float rim = smoothstep(-0.07 * A, -0.02 * A, d) * smoothstep(0.34, 0.92, s);
  rgb = mix(rgb, mix(body, c2, 0.55), rim * 0.5);
  return vec4(rgb, cov);
}`,
});
