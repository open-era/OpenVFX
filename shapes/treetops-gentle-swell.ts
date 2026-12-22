import { defineShape } from '../core/define.ts';

/** A soft canopy shadow pooled on the floor, with a faint inner ripple that widens as the treetops swell. */
export const treetopShade = defineShape({
  name: 'treetop-shade',
  about: 'A soft shaded canopy shadow on the floor with a faint inner ripple that widens as the treetops lift.',
  params: { ring: 0.56, width: 0.035, ringAlpha: 0, shade: 0.5, lobes: 4 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float bump = 0.028 * sin(a * p_lobes + SEED * 6.2831853) + 0.014 * sin(a * p_lobes * 2.0 - SEED * 11.0);
  float d = r - 0.8 - bump;
  float soft = smoothstep(0.15, 0.45, EDGE);
  // Flat themes keep the shadow solid (no pixel checker, no ghost); soft themes blend it.
  float cover = fillw(d, 0.9) * mix(1.0, p_shade, soft);
  float ripple = stroke(abs(r - p_ring), p_width * 0.5) * p_ringAlpha * soft;
  cover = max(cover, ripple * 0.55);
  vec3 rgb = mix(c0 * mix(0.46, 0.92, soft), c1, clamp(ripple / max(cover, 0.001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
