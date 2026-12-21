// A pair of curved quotation marks, drawn as filled comma lobes with the theme's ink outline.
import { defineShape } from '../core/define.ts';

export const quotePair = defineShape({
  name: 'quote-pair',
  about: 'Two curved comma-shaped quotation marks side by side.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float d = 1.0e5;
  for (int k = 0; k < 2; k++) {
    float ox = k == 0 ? -0.44 : 0.54;
    d = min(d, length(uv - vec2(ox, 0.32)) - 0.32);
    d = min(d, length(uv - vec2(ox - 0.10, 0.02)) - 0.24);
    d = min(d, length(uv - vec2(ox - 0.24, -0.28)) - 0.17);
    d = min(d, length(uv - vec2(ox - 0.42, -0.52)) - 0.10);
  }
  return vec4(inked(c0, d), fill(d));
}`,
});
