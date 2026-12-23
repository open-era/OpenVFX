import { defineShape } from '../core/define.ts';

// The floor mark under the upright clay joint: a contact shade pressed with clay grain, a seam that lightens as the
// banks part, and the gleam's light pooled and sliding across it with the shifting opening.
export const clayWireFloor = defineShape({
  name: 'clay-wire-floor',
  about: 'Ground shade with clay grain and a sliding pool of gleam light where a parting clay joint stands.',
  params: { shift: 0, pressure: 1, gap: 0.18, grain: 0.7, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float z = uv.y;
  float ridges = vnoise(vec2(6.6 * x + p_phase, 5.4 * z - p_phase));
  float tooth = vnoise(vec2(29.0 * x + p_phase * 2.0, 25.0 * z));
  // Soft contact patch under the joint, its edge pressed out by the clay bank.
  vec2 q = vec2(x * 1.04, z * 1.30) + vec2(0.035 * sin(6.4 * z + p_phase), 0.042 * sin(7.0 * x - p_phase));
  float rim = length(q) - 0.78 + 0.062 * (ridges - 0.5) + 0.018 * sin(15.0 * x + p_phase);
  // A running seam through the middle: the banks part there, so the shade thins and light slips through.
  float seam = abs(z + 0.042 * sin(7.4 * x + p_phase + 1.3));
  float open = p_pressure * (1.0 - smoothstep(0.0, 0.13 + 0.95 * p_gap, seam));
  // Flat themes get a crisp, opaque patch that shrinks with the joint; soft themes keep a graded penumbra.
  float soft = step(0.2, EDGE);
  float crisp = fillw(rim, 0.9);
  float pen = soft * halo(max(rim, 0.0), 0.30);
  // Contact shade: the clay's own shade, dark and mottled by its grain and a pressed fingerprint whorl.
  float mott = clamp(0.46 + 0.44 * (ridges - 0.5) + 0.34 * p_grain * (tooth - 0.5), 0.0, 1.0);
  float whorl = sin(length(q - vec2(0.28, 0.2)) * 31.0 + 3.0 * ridges) * (1.0 - smoothstep(0.24, 0.72, length(q - vec2(0.28, 0.2))));
  mott = clamp(mott + 0.16 * p_grain * whorl, 0.0, 1.0);
  vec3 shade = mix(c0, c1, 0.34) * (0.30 + 0.30 * mott);
  // A faint lighter rim where the clay edge catches the room light.
  shade = mix(shade, c1 * 0.72, 0.28 * smoothstep(0.55, 0.98, ridges) * (1.0 - open));
  // The gleam's spill: a pool of accent light sliding with the shifting opening, brightest at its core.
  vec2 gp = vec2(x - p_shift * 0.92, z * 1.42);
  float pr = length(gp);
  float spill = halo(pr, 0.22 + 0.26 * p_pressure) * (0.24 + 0.76 * p_pressure);
  float core = halo(pr, 0.075 + 0.07 * p_pressure) * p_pressure;
  float streak = open * p_pressure * (0.3 + 0.7 * halo(abs(x - p_shift * 0.92), 0.58));
  vec3 gleamCol = mix(c2, c1, 0.18 + 0.16 * ridges);
  vec3 col = mix(shade, gleamCol, clamp(spill * 0.95, 0.0, 1.0));
  col = mix(col, c2 * 1.35 + c0 * 0.12, clamp(core * 0.72 + streak * 0.42, 0.0, 1.0));
  // Soft themes grade the shade and pool with alpha; flat themes stay opaque and shrink by size.
  float aSoft = clamp(crisp * 0.70 + pen * 0.34, 0.0, 1.0) * (0.88 + 0.08 * (mott - 0.5)) * (1.0 - 0.34 * open);
  float alpha = mix(crisp, aSoft, soft);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`,
});
