import { defineShape } from '../core/define.ts';

/** Snow apron settled on the ground around the two feet of a crescent arch. */
export const archDrift = defineShape({
  name: 'crescent-arch-drift',
  about: 'Soft snow apron gathered around the two feet of an arch, with rounded clumps and a scalloped drift skirt.',
  params: { rough: 0.35, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float n1 = vnoise(uv * 5.5 + p_phase);
  float n2 = vnoise(uv * 12.0 - p_phase * 1.7);
  float roll = 0.5 * sin(7.0 * uv.x + p_phase) + 0.3 * sin(15.0 * uv.x - 1.4 * p_phase);
  float mound = length((q - vec2(0.69, 0.02)) / vec2(0.27, 0.58)) - 1.0;
  mound = mound * 0.30 - p_rough * (0.05 * roll + 0.10 * (n1 - 0.5));
  float skirt = length(uv / vec2(0.90, 0.60)) - 0.80;
  skirt = skirt * 0.30 - p_rough * (0.07 * roll + 0.12 * (n1 - 0.5)) + 0.05 * (1.0 - q.x);
  float d = min(mound, skirt);
  float onMound = 1.0 - smoothstep(-0.05, 0.05, mound);
  float deep = clamp(-d / 0.30, 0.0, 1.0);
  float rim = 1.0 - smoothstep(0.14, 0.54, deep);
  vec3 body = mix(c0, c1, rim * (0.80 + 0.20 * n2));
  body = mix(body, c2, onMound * smoothstep(0.5, 0.95, deep) * (0.4 + 0.6 * n1));
  return vec4(inked(body, d), fill(d));
}`,
});
