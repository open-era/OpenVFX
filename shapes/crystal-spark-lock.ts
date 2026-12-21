import { defineShape } from '../core/define.ts';

/** A double-ended prism with a glint travelling across its cut faces. */
export const lockPrism = defineShape({
  name: 'lock-prism',
  about: 'A hexagonal crystal with a slanted ridge, split pyramidal tips and a passing reflection.',
  params: { waist: 0.5, gleam: -1.2 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / p_waist;
  float y = uv.y;
  float d = max(abs(uv.x) - p_waist, (abs(y) + 0.48 * abs(x) - 0.94) * 0.69);
  float ridge = x + 0.2 - 0.34 * y;
  float cap = abs(y) - 0.28 - 0.18 * abs(x);
  vec3 side = mix(c1, c0, step(0.0, ridge));
  vec3 tip = mix(c0, c2, step(0.0, x - 0.34 * y + 0.2));
  if (y < 0.0) tip = mix(c1, c0, step(0.0, -ridge));
  vec3 col = mix(side, tip, step(0.0, cap));
  float seam = min(abs(cap), abs(ridge) * p_waist);
  float sheen = 1.0 - smoothstep(0.0, 0.16, abs(y - 0.36 * x - p_gleam));
  col = mix(col, c2, 0.65 * sheen + 0.32 * (1.0 - smoothstep(0.01, 0.035, seam)));
  col = mix(col, c2, 0.8 * smoothstep(-0.072, -0.045, d));
  return vec4(inked(col, d), fill(d));
}`,
});
