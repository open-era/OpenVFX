import { defineShape } from '../core/index.ts';

// Light pool cast on the floor under the neon tubing. Soft radial falloff on soft themes; on flat themes (which
// paint solid shapes and dither soft falls) a crisp, un-inked two-tone ellipse with the same colour order.
export const neonPool = defineShape({
  name: 'neon-pool',
  about: 'A pool of light on the ground: soft radial falloff on soft themes, a crisp two-tone ellipse on flat themes.',
  params: { radius: 0.94, power: 1.75 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  if (EDGE <= 0.2) {
    float band = r - p_radius * 0.62;
    vec3 col = mix(c1, c0, smoothstep(-0.03, 0.03, band));
    return vec4(col, fill(r - p_radius));
  }
  float x = clamp(1.0 - r / p_radius, 0.0, 1.0);
  return vec4(mix(c0, c1, x * x), pow(x, p_power));
}`,
});
