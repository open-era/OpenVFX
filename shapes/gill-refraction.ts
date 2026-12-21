import { defineShape } from '../core/define.ts';

// The separate wavelengths travel along the same arched centreline but leave
// the aperture at different angles. Quantise across the fan, not across uv.y.
export const gillSpectrum = defineShape({
  name: 'gill-spectrum',
  about: 'A curved fan of six spectral rays emerging from one narrow slit.',
  params: { bend: 0.42, spread: 0.54, head: 1, tail: 0, open: 1, dispersion: 1, phase: 0 },
  glsl: `vec4 shape(vec2 coord) {
  vec2 uv = coord * 1.22;
  float s = clamp((uv.x + 0.94) / 1.88, 0.0, 1.0);
  float arch = s * (1.0 - s);
  float mid = p_bend * (3.0 * arch - 0.43 * s) + p_phase * s;
  float span = (0.055 + p_spread * s) * p_open;
  float across = (uv.y - mid) / max(0.001, span);
  float lane = clamp((across + 1.0) * 3.0, 0.0, 5.999);
  float band = floor(lane);
  float frac = fract(lane);
  float tip = p_head - 0.035 * abs(band - 2.5) - 0.09 * abs(frac - 0.5);
  float trailing = p_tail * (1.0 + (1.0 - p_tail) * (0.15 * band + 0.6 * abs(frac - 0.5)));
  float edge = max(abs(uv.y - mid) - span, max(uv.x + 0.94 - 1.88 * tip, 1.88 * trailing - uv.x - 0.94));
  float split = (abs(frac - 0.5) - 0.47 + 0.27 * s * s) * span / 3.0;
  float d = max(edge, split);
  float t = band / 5.0;
  vec3 palette = mix(mix(c1, c0, min(1.0, 2.0 * t)), c2, max(0.0, 2.0 * t - 1.0));
  // Rotate the theme pigment about the neutral axis; explicit palettes
  // instead supply the colours in wavelength order without rotation.
  float angle = 1.65 - 4.7 * t;
  vec3 neutral = vec3((c0.r + c0.g + c0.b) / 3.0);
  vec3 chroma = c0 - neutral;
  vec3 spectral = neutral + chroma * cos(angle) + cross(vec3(0.57735027), chroma) * sin(angle);
  vec3 pigment = mix(palette, clamp(spectral, 0.0, 1.0), p_dispersion);
  float a = max(fillw(d, 0.055), 0.32 * EDGE * halo(max(0.0, d), 0.065));
  return vec4(pigment, a * smoothstep(0.0, 0.12, p_open));
}`,
});
