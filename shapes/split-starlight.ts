import { defineShape } from '../core/define.ts';

/** Four concave diffraction spikes. The two spectral images share an aperture. */
export const splitStarlight = defineShape({
  name: 'split-starlight',
  about: 'Two laterally displaced images of a four-point star, with a common bright centre.',
  params: { split: 0.08, waist: 0.28 },
  glsl: `float starEdge(vec2 v) {
  vec2 q = abs(v) * vec2(1.25, 1.0);
  float a = max(q.x, q.y);
  float b = min(q.x, q.y);
  float t = p_waist * (0.91 - a) / (1.0 + 3.2 * a);
  return max(b - t, (a - 0.91) * 0.45);
}
vec4 shape(vec2 uv) {
  float spread = 1.0 - 0.86 * smoothstep(0.31, 0.93, length(uv));
  vec2 offset = vec2(p_split, 0.36 * p_split) * spread;
  float l = starEdge(uv + offset);
  float r = starEdge(uv - offset);
  float edge = min(l, r);
  float softness = max(0.007, PIXEL * 0.25);
  vec3 wings = mix(c0, c1, smoothstep(-softness, softness, l - r));
  vec3 colour = mix(wings, c2, fillw(max(l, r), 0.11));
  return vec4(inked(colour, edge), fillw(edge, 0.15));
}`,
});
