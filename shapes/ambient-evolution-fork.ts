// Unzipping fork glow for a 3D double helix: marks where the base pairs part.
import { defineShape } from '../core/define.ts';

/**
 * A bright pinch flare marking the unzipping fork where the two strands part.
 * Soft styles draw a radiating glow with a horizontal split streak; flat styles
 * draw a crisp inked diamond.
 */
export const helixFork = defineShape({
  name: 'helix-fork',
  about: 'A glowing pinch flare with a subtle horizontal streak marking the helix unzipping fork.',
  params: { radius: 0.72, power: 1.6, shimmer: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float pulse = 1.0 + p_shimmer * 0.08 * sin(T * 11.0 + SEED * 6.2831853);
  vec2 q = uv / max(pulse, 0.5);
  float pinch = max(abs(q.x) * 0.8 + abs(q.y) * 1.45, length(q) * 0.92);
  float d = pinch - p_radius * 0.42;
  float solidA = fill(d);
  float coreX = clamp(1.0 - r / max(p_radius * 1.35, 0.1), 0.0, 1.0);
  float streak = exp(-abs(q.y) * 7.5) * exp(-abs(q.x) * 2.4);
  float softA = EDGE * clamp(pow(coreX, p_power) * 0.82 + streak * 0.42, 0.0, 1.0) * (1.0 - smoothstep(0.78, 1.0, r));
  vec3 flatCol = inked(mix(c0, c1, smoothstep(0.0, p_radius * 0.42, pinch)), d * 1.2);
  vec3 softCol = mix(c2, mix(c1, c0, clamp(coreX * coreX + streak * 0.55, 0.0, 1.0)), smoothstep(0.0, 0.75, coreX));
  float a = max(solidA, softA);
  vec3 rgb = mix(softCol, flatCol, solidA / max(a, 1e-4));
  return vec4(rgb, a);
}`,
});
