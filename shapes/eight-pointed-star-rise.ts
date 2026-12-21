import { defineShape } from '../core/define.ts';

/**
 * An eight-pointed star: eight slender rays around a white-hot core, with alternating lit facets.
 * c1 fills the inner body, c0 runs out to the tips, c2 is the hot centre. `turn` spins the star.
 */
export const eightStar = defineShape({
  name: 'eight-pointed-star',
  about: 'Eight pointed rays around a white-hot core with alternating lit facets. Use turn to spin it, inner and sharp to shape its points.',
  params: { inner: 0.34, sharp: 2.2, turn: 0, core: 0.24 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x) + p_turn;
  // |cos(4a)| peaks eight times around the circle: one lobe per point.
  float lobe = abs(cos(4.0 * a));
  float edge = mix(p_inner, 0.92, pow(lobe, p_sharp));
  float d = r - edge;
  // Alternate the facets point by point so neighbouring rays catch the light differently.
  float facet = mod(floor(a * 1.27323954 + 0.5), 2.0);
  float t = clamp(r / max(edge, 0.001), 0.0, 1.0);
  vec3 body = mix(c1, c0, smoothstep(0.06, 0.84, t));
  body = mix(body, c0, 0.26 * facet);
  float hot = 1.0 - smoothstep(p_core * 0.45, p_core, r);
  body = mix(body, c2, hot);
  return vec4(inked(body, d), fill(d));
}`,
});
