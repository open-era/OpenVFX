import { defineShape } from '../core/define.ts';

export const silkBlossom = defineShape({
  name: 'silk-blossom',
  about: 'A cupped bud unfolding round, creased petals around a ring of stamens.',
  params: { petals: 5, open: 1, turn: 0, tilt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float f = p_open;
  vec2 q = vec2(uv.x - p_tilt * uv.y, (uv.y - 0.19 * (1.0 - f)) / (0.94 + 0.06 * f));
  float rad = length(q);
  float sector = 6.2831853 / p_petals;
  float a = atan(q.y, q.x + 0.00001) + p_turn;
  float wedge = mod(a + sector * 0.5, sector) - sector * 0.5;
  vec2 leaf = vec2(cos(wedge), sin(wedge)) * rad;
  float breadth = (1.73 / p_petals) * (0.65 + 0.45 * leaf.x);
  float petal = (length(vec2((leaf.x - 0.50) / 0.415, leaf.y / breadth)) - 1.0) * breadth;
  float bud = (length(q * vec2(1.55, 1.0)) - 0.41) * 0.8;
  float d = mix(bud, petal, f);
  float fold = (1.0 - smoothstep(0.0, 0.055, abs(leaf.y))) * (1.0 - smoothstep(0.20, 0.72, rad));
  float shade = 0.66 * (1.0 - smoothstep(0.12, 0.53, rad)) + 0.36 * fold + 0.28 * (1.0 - f);
  vec3 face = mix(c0, c1, shade);
  float seeds = 0.19 + 0.025 * cos(2.0 * a * p_petals);
  float heart = rad - seeds * f;
  vec3 middle = mix(c2, c1, smoothstep(0.10, 0.18, rad));
  vec3 rgb = mix(face, middle, fillw(heart, 0.2));
  float edge = min(d, heart);
  return vec4(inked(rgb, edge), fillw(edge, 0.32));
}`,
});
