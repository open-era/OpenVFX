import { defineShape } from '../core/define.ts';

/** A folded lanceolate blade, stem on the left. */
export const surgeLeaf = defineShape({
  name: 'surge-leaf',
  about: 'A bowed wet leaf with a short petiole and branching veins.',
  params: { bow: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * 1.26;
  float x = (p.x + 0.66) / 1.58;
  float y = p.y - p_bow * (1.0 - 4.0 * (x - 0.5) * (x - 0.5));
  float width = 3.0 * x * (1.0 - x) * (1.2 - 0.45 * x);
  float blade = (abs(y) - width) * 0.62;
  float stem = max(abs(y) - 0.053, abs(p.x + 0.69) - 0.24);
  float d = min(blade, stem);
  float ribs = abs(fract((x - abs(y) * 0.29) * 4.0 + 0.5) - 0.5);
  float vein = max(stroke(y, 0.069), 0.53 * stroke(ribs, 0.068) * smoothstep(0.0, 0.19, -blade));
  vec3 leaf = mix(c1, c0, smoothstep(-0.04, 0.04, y));
  return vec4(inked(mix(leaf, c2, vein), d), fillw(d, 0.38));
}`,
});
