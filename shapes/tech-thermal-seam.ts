// Shape for tech.thermal-seam: a ragged frost creep patch with crystal veins and glints. Use on the ground.
import { defineShape } from '../core/define.ts';

/** Ragged frost patch with fern-like crystal veins and glints, laid on the ground under the cold side of a seam. */
export const rime = defineShape({
  name: 'thermal-rime',
  about: 'A ragged frost patch with crystal veins and glints. Use on the ground; animate radius down for melting.',
  params: { radius: 0.9, veins: 9, glint: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float n = fbm(uv * 2.7 + SEED * 13.0);
  float grain = vnoise(uv * 21.0 + SEED * 7.0);
  float edge = p_radius * (0.60 + 0.32 * n);
  float d = r - edge;
  float ang = atan(uv.y, uv.x + 0.00001) / 6.2831853;
  float arms = abs(sin((ang + n * 0.22) * p_veins * 3.1415927 + r * 5.4));
  float vein = smoothstep(0.84, 0.99, arms) * smoothstep(0.04, 0.30, r);
  float glint = step(0.90, grain) * smoothstep(0.18, 0.66, r) * p_glint;
  float bright = clamp(vein * 0.9 + glint * 0.8, 0.0, 1.0) * smoothstep(0.01, -0.10, d);
  vec3 rgb = mix(c0, c2, 0.35 * smoothstep(0.06, 0.55, r) * (1.0 - bright));
  rgb = mix(rgb, c1, bright);
  return vec4(inked(rgb, d), fillw(d, 0.6));
}`
});
