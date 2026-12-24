import { defineShape } from '../core/define.ts';

export const hingeRipple = defineShape({
  name: 'hinge-ripple',
  about: 'A thin ring whose edge shivers in shallow lobes, like a ripple shaken by a rattling hinge.',
  params: { radius: 0.7, width: 0.08, wobble: 0.05, lobes: 5, shake: 0, bloom: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 1e-5);
  float waves = 0.6 * sin(a * p_lobes + p_shake) + 0.4 * sin(a * (p_lobes + 3.0) - p_shake * 1.6 + 1.3);
  float edge = p_radius + p_wobble * waves;
  float band = p_width * (0.8 + 0.2 * sin(a * (p_lobes + 1.0) + p_shake * 1.4));
  float d = abs(r - edge) - band * 0.5;
  float inkD = d * max(1.0, 0.12 / max(band, 1e-4));
  float cover = max(fill(d), EDGE * 0.5 * p_bloom * halo(max(d, 0.0), band * 1.7 + 0.02));
  vec3 col = mix(c0, c1, clamp((r - edge) / max(band, 1e-3) + 0.5, 0.0, 1.0));
  return vec4(inked(col, inkD), cover);
}`,
});
