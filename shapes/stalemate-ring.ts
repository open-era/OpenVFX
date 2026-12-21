import { defineShape } from '../core/define.ts';

/** A clean luminous ring band with a soft halo. It keeps its colour when thin in flat themes: no ink outline. */
export const pulseRing = defineShape({
  name: 'pulse-ring',
  about: 'A filled ring band with a soft halo and no ink outline, so a thin expanding ring keeps its colour in flat themes.',
  params: { radius: 0.72, width: 0.14, bloom: 1 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float d = abs(length(uv) - p_radius) - p_width * 0.5;
  float a = max(fill(d), EDGE * 0.5 * p_bloom * halo(max(d, 0.0), p_width * 1.15 + 0.022));
  return vec4(mix(c0, c1, clamp(d / max(p_width, 0.001) + 0.5, 0.0, 1.0)), a);
}`,
});
