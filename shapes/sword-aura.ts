import { defineShape } from '../core/define.ts';

/**
 * Aura around a lit blade: a soft radial glow in soft themes, a crisp two-tone ring in flat themes so it needs no
 * translucent paint or pixel dither to read. Colours are c0 (outer) and c1 (inner, hotter).
 */
export const swordAura = defineShape({
  name: 'sword-aura',
  about: 'A soft halo of light or a crisp ring around a glowing blade.',
  params: { radius: 0.95, power: 2.1, ring: 0.62, width: 0.13 },
  glsl: `vec4 shape(vec2 uv) {
  if (EDGE > 0.2) {
    float x = clamp(1.0 - length(uv) / p_radius, 0.0, 1.0);
    return vec4(mix(c0, c1, x * x), pow(x, p_power));
  }
  float r = length(uv);
  float d = r - p_ring;
  float a = stroke(d, p_width);
  vec3 col = mix(c1, c0, clamp((d + p_width) / (2.0 * p_width), 0.0, 1.0));
  return vec4(col, a);
}`,
});
